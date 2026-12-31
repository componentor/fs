/**
 * Making the inode table or the path table larger.
 *
 * The sections of a volume lie one after the other, so a larger table means moving everything
 * behind it (up to all of the file data) towards the end of the file, over itself. Cut short, that
 * leaves neither the old layout nor the new one. So the superblock says how far the move has come,
 * and the next mount carries it on from there.
 *
 * The move goes from the back in steps of at most `growth` bytes. A step therefore never writes over
 * the bytes it is reading, only over those of the steps before it, whose new place the superblock
 * already records. Each step is flushed on both sides of that record: this is the one operation
 * where a write that reaches the disk before an earlier one would scramble every file, and it
 * happens a handful of times in the life of a volume.
 *
 * While it runs the superblock keeps the OLD layout, with two fields that are derivable (and checked
 * to be so on every mount) put to another use:
 *   INODE_OFFSET → how many bytes everything moves by
 *   PATH_OFFSET  → how many bytes, from the front of the moving part, are still at the old place
 */
import {
  INODE_SIZE, SUPERBLOCK, VFS_VERSION, VFS_VERSION_GROWING_INODES, VFS_VERSION_GROWING_PATHS,
} from './layout.js';
import { crc32 } from './crc32.js';
import { setFileSize } from './file-size.js';

/** Largest piece held in memory at once, however large a step is. */
const COPY_CHUNK = 4 * 1024 * 1024;

/** The most steps a move is cut into, by making the table at least this fraction larger. */
const MAX_STEPS = 32;

export type GrowingTable = 'inodes' | 'paths';

/** Bytes to grow a table by so that `moving` bytes behind it are moved in few, bounded steps. */
export function worthwhileGrowth(wanted: number, moving: number): number {
  return Math.max(wanted, Math.ceil(moving / MAX_STEPS));
}

function seal(sb: Uint8Array, view: DataView): void {
  view.setUint32(SUPERBLOCK.CRC32, crc32(sb, 0, SUPERBLOCK.CRC32), true);
}

/** Copy `length` bytes of the volume from `from` to `to`; the two ranges must not overlap. */
export function copyWithin(handle: FileSystemSyncAccessHandle, from: number, to: number, length: number): void {
  const scratch = new Uint8Array(Math.min(COPY_CHUNK, length));
  for (let done = 0; done < length;) {
    const n = Math.min(scratch.length, length - done);
    const piece = n < scratch.length ? scratch.subarray(0, n) : scratch;
    handle.read(piece, { at: from + done });
    handle.write(piece, { at: to + done });
    done += n;
  }
}

/**
 * Grow `table` by `growth` bytes. The superblock on disk must be current; afterwards it describes
 * the new layout and the caller updates its own offsets to match.
 */
export function growTable(handle: FileSystemSyncAccessHandle, table: GrowingTable, growth: number): void {
  const sb = new Uint8Array(SUPERBLOCK.SIZE);
  handle.read(sb, { at: 0 });
  const view = new DataView(sb.buffer);
  const { from, end } = movingPart(view, table);
  // Room first: until the superblock changes, a longer file is the same volume.
  if (handle.getSize() < end + growth) {
    setFileSize(handle, end + growth);
    handle.flush();
  }
  view.setUint32(SUPERBLOCK.VERSION, table === 'inodes' ? VFS_VERSION_GROWING_INODES : VFS_VERSION_GROWING_PATHS, true);
  view.setFloat64(SUPERBLOCK.INODE_OFFSET, growth, true);
  view.setFloat64(SUPERBLOCK.PATH_OFFSET, end - from, true);
  seal(sb, view);
  handle.write(sb, { at: 0 });
  carryOn(handle, sb, view, table);
}

/**
 * Finish a growth that was cut short, if there is one: call before reading anything else of the
 * volume. Returns whether there was.
 */
export function finishTableGrowth(handle: FileSystemSyncAccessHandle): boolean {
  const sb = new Uint8Array(SUPERBLOCK.SIZE);
  if (handle.read(sb, { at: 0 }) < SUPERBLOCK.SIZE) return false;
  const view = new DataView(sb.buffer);
  const version = view.getUint32(SUPERBLOCK.VERSION, true);
  if (version !== VFS_VERSION_GROWING_INODES && version !== VFS_VERSION_GROWING_PATHS) return false;
  if (crc32(sb, 0, SUPERBLOCK.CRC32) !== view.getUint32(SUPERBLOCK.CRC32, true)) return false;

  const table = version === VFS_VERSION_GROWING_INODES ? 'inodes' : 'paths';
  const { from, end } = movingPart(view, table);
  const growth = view.getFloat64(SUPERBLOCK.INODE_OFFSET, true);
  const remaining = view.getFloat64(SUPERBLOCK.PATH_OFFSET, true);
  if (!(growth > 0) || !(remaining >= 0 && remaining <= end - from) || handle.getSize() < end + growth) {
    throw new Error(`Corrupt VFS: unusable record of a growing ${table} table (growth=${growth}, remaining=${remaining})`);
  }
  carryOn(handle, sb, view, table);
  return true;
}

/** Where the part behind `table` lies in the old layout. */
function movingPart(view: DataView, table: GrowingTable): { from: number; end: number } {
  const from = table === 'inodes'
    ? SUPERBLOCK.SIZE + view.getUint32(SUPERBLOCK.INODE_COUNT, true) * INODE_SIZE
    : view.getFloat64(SUPERBLOCK.BITMAP_OFFSET, true);
  const end = view.getFloat64(SUPERBLOCK.DATA_OFFSET, true) +
    view.getUint32(SUPERBLOCK.TOTAL_BLOCKS, true) * view.getUint32(SUPERBLOCK.BLOCK_SIZE, true);
  return { from, end };
}

function carryOn(handle: FileSystemSyncAccessHandle, sb: Uint8Array, view: DataView, table: GrowingTable): void {
  const { from } = movingPart(view, table);
  const growth = view.getFloat64(SUPERBLOCK.INODE_OFFSET, true);
  let remaining = view.getFloat64(SUPERBLOCK.PATH_OFFSET, true);
  while (remaining > 0) {
    const step = Math.min(growth, remaining);
    remaining -= step;
    copyWithin(handle, from + remaining, from + remaining + growth, step);
    handle.flush();
    view.setFloat64(SUPERBLOCK.PATH_OFFSET, remaining, true);
    seal(sb, view);
    handle.write(sb, { at: 0 });
    handle.flush();
  }

  // Everything is at its new place. The room this made in the inode table still holds what was
  // there before; zeros are what a free inode is.
  let inodeCount = view.getUint32(SUPERBLOCK.INODE_COUNT, true);
  if (table === 'inodes') {
    const zeros = new Uint8Array(Math.min(COPY_CHUNK, growth));
    for (let done = 0; done < growth; done += zeros.length) {
      handle.write(zeros.subarray(0, Math.min(zeros.length, growth - done)), { at: from + done });
    }
    handle.flush();
    inodeCount += growth / INODE_SIZE;
  }

  view.setUint32(SUPERBLOCK.VERSION, VFS_VERSION, true);
  view.setUint32(SUPERBLOCK.INODE_COUNT, inodeCount, true);
  view.setFloat64(SUPERBLOCK.INODE_OFFSET, SUPERBLOCK.SIZE, true);
  view.setFloat64(SUPERBLOCK.PATH_OFFSET, SUPERBLOCK.SIZE + inodeCount * INODE_SIZE, true);
  view.setFloat64(SUPERBLOCK.BITMAP_OFFSET, view.getFloat64(SUPERBLOCK.BITMAP_OFFSET, true) + growth, true);
  view.setFloat64(SUPERBLOCK.DATA_OFFSET, view.getFloat64(SUPERBLOCK.DATA_OFFSET, true) + growth, true);
  seal(sb, view);
  handle.write(sb, { at: 0 });
  handle.flush();
}
