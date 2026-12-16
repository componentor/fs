/**
 * What a mount does with an inode table it finds: decide which entries stand, and finish or set
 * aside the ones an interrupted write left behind.
 *
 * The inode table is the truth. An inode is written only after everything it refers to, so the
 * superblock's counts and the block bitmap can lag behind it and are derived from it here. (Builds
 * before 4.3.7 wrote them last, so a kill between the two left an inode "past the end of the path
 * table", which refused the whole volume, or blocks in use that counted as free.)
 *
 * Nothing here deletes a file. An entry that cannot be read (its name is not a name, its blocks are
 * not in the file) keeps its record and its blocks, marked so that it stays out, and the volume goes
 * on without it: a damaged byte must not turn into an erased file, and `repairVFS` can still look at
 * it. The only entries freed are the ones a finished operation had already replaced:
 *
 *  - two entries with one name: paths are only ever appended to the path table, so the entry whose
 *    path lies further in was renamed over the other, and the other is what it replaced;
 *  - an inode and a link entry sharing one stored path: the inode took the name over from the link.
 */
import { INODE, INODE_FLAG_LEFT_OUT, INODE_SIZE, INODE_TYPE } from './layout.js';

export interface TableGeometry {
  blockSize: number;
  /** Blocks the superblock counts. */
  totalBlocks: number;
  /** Blocks that can exist: whole blocks in the file, within the bitmap's region and the limits. */
  blocksInFile: number;
  /** Bytes of the path table the superblock counts. */
  pathTableUsed: number;
}

export interface PendingMove { slot: number; from: string; to: string }

export interface Reconciled {
  /** Every name on the volume → the inode slot that stores it (a link's own entry, not its target). */
  names: Map<string, number>;
  /** Slots whose record changed in `table`, in the order they have to be written. */
  changed: number[];
  /** Directories whose contents still have to follow them to a new name. */
  moves: PendingMove[];
  /** Inodes holding blocks that another inode holds as well. */
  sharing: number[];
  totalBlocks: number;
  bitmap: Uint8Array;
  usedBlocks: number;
  /** What was found and done, for a person to read. */
  repairs: string[];
}

/** Set `count` bits from `start`; returns how many were clear. */
export function setBits(bitmap: Uint8Array, start: number, count: number): number {
  let fresh = 0;
  for (let i = start; i < start + count; i++) {
    const bit = 1 << (i & 7);
    if (!(bitmap[i >>> 3] & bit)) { bitmap[i >>> 3] |= bit; fresh++; }
  }
  return fresh;
}

/** Clear `count` bits from `start`; returns how many were set. */
export function clearBits(bitmap: Uint8Array, start: number, count: number): number {
  let freed = 0;
  for (let i = start; i < start + count; i++) {
    const bit = 1 << (i & 7);
    if (bitmap[i >>> 3] & bit) { bitmap[i >>> 3] &= ~bit; freed++; }
  }
  return freed;
}

/** How far into the path table the inodes reach, which can be further than the superblock counts. */
export function pathTableExtent(table: DataView, inodeCount: number, pathTableSize: number): number {
  let extent = 0;
  for (let off = 0; off < inodeCount * INODE_SIZE; off += INODE_SIZE) {
    if (table.getUint8(off + INODE.TYPE) === INODE_TYPE.FREE) continue;
    const end = table.getUint32(off + INODE.PATH_OFFSET, true) + table.getUint16(off + INODE.PATH_LENGTH, true);
    if (end > extent && end <= pathTableSize) extent = end;
  }
  return extent;
}

/**
 * @param table the inode table; records that need a change are changed in it
 * @param paths the path table, as far as the superblock or an inode reaches ({@link pathTableExtent})
 */
export function reconcile(table: Uint8Array, paths: Uint8Array, geometry: TableGeometry): Reconciled {
  const view = new DataView(table.buffer, table.byteOffset, table.byteLength);
  const strict = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
  const names = new Map<string, number>();
  const changed: number[] = [];
  const moves: PendingMove[] = [];
  const repairs: string[] = [];
  const replaced: number[] = [];
  /** Files that can be read but have no readable name of their own; a link may still name one. */
  const nameless = new Set<number>();
  /** Link entries, and the names still reaching each inode through one. */
  const links: number[] = [];
  const setAside = new Set<number>();
  let { totalBlocks } = geometry;

  const at = (slot: number) => slot * INODE_SIZE;
  const typeOf = (slot: number) => view.getUint8(at(slot) + INODE.TYPE);
  const pathOffset = (slot: number) => view.getUint32(at(slot) + INODE.PATH_OFFSET, true);
  const target = (slot: number) => view.getUint32(at(slot) + INODE.LINK_TARGET, true);
  const firstBlock = (slot: number) => view.getUint32(at(slot) + INODE.FIRST_BLOCK, true);
  const blockCount = (slot: number) => view.getUint32(at(slot) + INODE.BLOCK_COUNT, true);
  const holdsData = (slot: number) => typeOf(slot) === INODE_TYPE.FILE || typeOf(slot) === INODE_TYPE.SYMLINK;

  const pathAt = (offset: number, length: number): string | null => {
    if (length === 0 || offset + length > paths.length) return null;
    try {
      const path = strict.decode(paths.subarray(offset, offset + length));
      return path.charCodeAt(0) === 47 /* '/' */ && !path.includes('\0') ? path : null;
    } catch {
      return null;
    }
  };
  const free = (slot: number) => {
    view.setUint8(at(slot) + INODE.TYPE, INODE_TYPE.FREE);
    changed.push(slot);
  };
  const leaveOut = (slot: number, why: string) => {
    setAside.add(slot);
    // Marked, not just skipped: the bytes it points at may be anything by the next visit, and an
    // entry that cannot be read now must not turn up then as a file it never was.
    view.setUint8(at(slot) + INODE.FLAGS, INODE_FLAG_LEFT_OUT);
    changed.push(slot);
    repairs.push(`inode ${slot} left out (${why}); the rest of the volume is unaffected`);
  };

  // ---- Every entry on its own, and which entry each name belongs to ----
  for (let slot = 0; slot < table.length / INODE_SIZE; slot++) {
    const type = typeOf(slot);
    if (type === INODE_TYPE.FREE) continue;
    if (view.getUint8(at(slot) + INODE.FLAGS) === INODE_FLAG_LEFT_OUT) { setAside.add(slot); continue; }
    if (type > INODE_TYPE.HARDLINK) { leaveOut(slot, `unknown type ${type}`); continue; }

    if (holdsData(slot)) {
      const count = blockCount(slot);
      if (count > 0 && firstBlock(slot) + count > geometry.blocksInFile) {
        leaveOut(slot, `its blocks ${firstBlock(slot)}+${count} are past the end of the file`);
        continue;
      }
      const size = view.getFloat64(at(slot) + INODE.SIZE, true);
      if (!(size >= 0 && size <= count * geometry.blockSize)) {
        leaveOut(slot, `size ${size} in ${count} block(s)`);
        continue;
      }
    }

    const length = view.getUint16(at(slot) + INODE.PATH_LENGTH, true);
    const path = pathAt(pathOffset(slot), length);
    if (path === null) {
      if (holdsData(slot)) nameless.add(slot);
      else leaveOut(slot, 'its name cannot be read');
      continue;
    }
    if (pathOffset(slot) + length > geometry.pathTableUsed) {
      repairs.push(`"${path}" was complete but not counted yet`);
    }
    if (type === INODE_TYPE.HARDLINK) links.push(slot);

    const other = names.get(path);
    if (other === undefined) { names.set(path, slot); continue; }
    const newer = pathOffset(slot) > pathOffset(other) ||
      (pathOffset(slot) === pathOffset(other) && typeOf(other) === INODE_TYPE.HARDLINK) ? slot : other;
    names.set(path, newer);
    replaced.push(newer === slot ? other : slot);
    repairs.push(`"${path}": the entry it replaced was still there`);
  }

  // ---- Hard links ----
  const dropped = new Set(replaced);
  const linksTo = new Map<number, number[]>();
  for (const link of links) {
    if (dropped.has(link)) continue;
    const to = target(link);
    const known = linksTo.get(to);
    if (known) known.push(link); else linksTo.set(to, [link]);
  }
  /** An inode that lost its own name lives on under a link's, whose entry that makes redundant. */
  const adoptLinkName = (slot: number): boolean => {
    const link = linksTo.get(slot)?.shift();
    if (link === undefined) return false;
    const path = pathAt(pathOffset(link), view.getUint16(at(link) + INODE.PATH_LENGTH, true))!;
    view.setUint32(at(slot) + INODE.PATH_OFFSET, pathOffset(link), true);
    view.setUint16(at(slot) + INODE.PATH_LENGTH, view.getUint16(at(link) + INODE.PATH_LENGTH, true), true);
    changed.push(slot);
    free(link);
    names.set(path, slot);
    return true;
  };
  for (const slot of replaced) {
    if (typeOf(slot) === INODE_TYPE.HARDLINK || !adoptLinkName(slot)) free(slot);
  }
  for (const slot of nameless) {
    if (adoptLinkName(slot)) repairs.push(`inode ${slot} had lost its name and goes by that of its hard link`);
    else leaveOut(slot, 'its name cannot be read');
  }
  for (const [to, entries] of linksTo) {
    if (entries.length === 0) continue;
    if (at(to) < table.length && holdsData(to) && !setAside.has(to)) continue;
    for (const link of entries) {
      for (const [path, slot] of names) if (slot === link) { names.delete(path); break; }
      leaveOut(link, `a hard link to inode ${to}, which is not there`);
    }
  }

  // ---- Directory renames that had not reached the contents ----
  for (const [path, slot] of names) {
    const length = view.getUint16(at(slot) + INODE.MOVED_FROM_LENGTH, true);
    if (typeOf(slot) !== INODE_TYPE.DIRECTORY || length === 0) continue;
    const from = pathAt(view.getUint32(at(slot) + INODE.MOVED_FROM, true), length);
    if (from === null) continue;
    moves.push({ slot, from, to: path });
    repairs.push(`the rename of "${from}" to "${path}" was carried through`);
  }

  // ---- Blocks ----
  if (totalBlocks > geometry.blocksInFile) {
    // The file is cut before the count goes down only by builds before 4.3.7.
    repairs.push(`the superblock counts ${totalBlocks} blocks and the file has ${geometry.blocksInFile}`);
    totalBlocks = geometry.blocksInFile;
  }
  const inUse = [...new Set(names.values())].filter(holdsData);
  // (An unknown type may be a file's with a damaged byte; a directory and a link own no blocks.)
  const reserved = [...setAside].filter(slot => typeOf(slot) !== INODE_TYPE.DIRECTORY && typeOf(slot) !== INODE_TYPE.HARDLINK && firstBlock(slot) + blockCount(slot) <= geometry.blocksInFile);
  for (const slot of [...inUse, ...reserved]) totalBlocks = Math.max(totalBlocks, firstBlock(slot) + blockCount(slot));

  const bitmap = new Uint8Array(Math.ceil(totalBlocks / 8));
  const sharing: number[] = [];
  let usedBlocks = 0;
  for (const slot of inUse) {
    const fresh = setBits(bitmap, firstBlock(slot), blockCount(slot));
    if (fresh < blockCount(slot)) sharing.push(slot);
    usedBlocks += fresh;
  }
  for (const slot of reserved) usedBlocks += setBits(bitmap, firstBlock(slot), blockCount(slot));

  return { names, changed, moves, sharing, totalBlocks, bitmap, usedBlocks, repairs };
}
