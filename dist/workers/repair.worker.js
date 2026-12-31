// src/vfs/layout.ts
var VFS_MAGIC = 1447449377;
var VFS_VERSION = 1;
var VFS_VERSION_GROWING_INODES = 257;
var VFS_VERSION_GROWING_PATHS = 258;
var DEFAULT_BLOCK_SIZE = 4096;
var DEFAULT_INODE_COUNT = 1e5;
var INODE_SIZE = 64;
var SUPERBLOCK = {
  SIZE: 64,
  MAGIC: 0,
  // uint32 - 0x56465321
  VERSION: 4,
  // uint32
  INODE_COUNT: 8,
  // uint32 - total inodes allocated
  BLOCK_SIZE: 12,
  // uint32 - data block size (default 4096)
  TOTAL_BLOCKS: 16,
  // uint32 - total data blocks
  FREE_BLOCKS: 20,
  // uint32 - available data blocks
  INODE_OFFSET: 24,
  // float64 - byte offset to inode table
  PATH_OFFSET: 32,
  // float64 - byte offset to path table
  DATA_OFFSET: 40,
  // float64 - byte offset to data region
  BITMAP_OFFSET: 48,
  // float64 - byte offset to free block bitmap
  PATH_USED: 56,
  // uint32 - bytes used in path table
  CRC32: 60
  // uint32 - CRC-32 of superblock bytes 0..59.
  //   0 = legacy file written before checksumming existed
  //   (validation skipped; upgraded on next superblock write).
};
var INODE = {
  TYPE: 0,
  // uint8 - 0=free, 1=file, 2=directory, 3=symlink, 4=hard link
  FLAGS: 1,
  // uint8 - 0, or INODE_FLAG_LEFT_OUT
  /**
   * Directories only, and only while a rename is being carried through its contents: the length of
   * the path the directory had. The path itself is still in the path table, at FIRST_BLOCK (a
   * directory owns no blocks; BLOCK_COUNT stays 0, so nothing can take the field for a block run).
   * 0 = no rename pending. See VFSEngine.completeDirectoryMove.
   */
  MOVED_FROM_LENGTH: 2,
  // uint16
  PATH_OFFSET: 4,
  // uint32 - byte offset into path table
  PATH_LENGTH: 8,
  // uint16 - length of path string
  NLINK: 10,
  // uint16 - hard link count
  MODE: 12,
  // uint32 - permissions (e.g. 0o100644)
  SIZE: 16,
  // float64 - file content size in bytes (using f64 for >4GB)
  FIRST_BLOCK: 24,
  // uint32 - index of first data block
  /**
   * Alias of FIRST_BLOCK, used only by INODE_TYPE.HARDLINK entries: the index of
   * the inode this name is a second name for. A hard-link entry owns no data
   * blocks (BLOCK_COUNT is 0 and SIZE is 0), so the field is free to carry the
   * pointer — which is what lets a second name survive a remount without adding
   * a field to the 64-byte record or changing anything an older volume wrote.
   */
  LINK_TARGET: 24,
  // uint32 - HARDLINK only: index of the target inode
  MOVED_FROM: 24,
  // uint32 - DIRECTORY with MOVED_FROM_LENGTH only: offset of its old path
  BLOCK_COUNT: 28,
  // uint32 - number of contiguous data blocks
  MTIME: 32,
  // float64 - last modification time (ms since epoch)
  CTIME: 40,
  // float64 - creation/change time (ms since epoch)
  ATIME: 48,
  // float64 - last access time (ms since epoch)
  UID: 56,
  // uint32 - owner
  GID: 60
  // uint32 - group
};
var INODE_FLAG_LEFT_OUT = 1;
var INODE_TYPE = {
  FREE: 0,
  FILE: 1,
  DIRECTORY: 2,
  SYMLINK: 3,
  HARDLINK: 4
};
var DEFAULT_FILE_MODE = 33188;
var DEFAULT_DIR_MODE = 16877;
var DEFAULT_SYMLINK_MODE = 41471;
var DEFAULT_UMASK = 18;
var S_IFMT = 61440;
var S_IFREG = 32768;
var S_IFDIR = 16384;
var MAX_SYMLINK_DEPTH = 40;
var INITIAL_PATH_TABLE_SIZE = 256 * 1024;
var INITIAL_DATA_BLOCKS = 1024;
var MAX_DATA_BLOCKS = 4e6;
function calculateLayout(inodeCount = DEFAULT_INODE_COUNT, blockSize = DEFAULT_BLOCK_SIZE, totalBlocks = INITIAL_DATA_BLOCKS, maxBlocks = MAX_DATA_BLOCKS) {
  const inodeTableOffset = SUPERBLOCK.SIZE;
  const inodeTableSize = inodeCount * INODE_SIZE;
  const pathTableOffset = inodeTableOffset + inodeTableSize;
  const pathTableSize = INITIAL_PATH_TABLE_SIZE;
  const bitmapOffset = pathTableOffset + pathTableSize;
  const bitmapRegionSize = Math.ceil(maxBlocks / 8);
  const bitmapSize = Math.ceil(totalBlocks / 8);
  const dataOffset = Math.ceil((bitmapOffset + bitmapRegionSize) / blockSize) * blockSize;
  const totalSize = dataOffset + totalBlocks * blockSize;
  return {
    inodeTableOffset,
    inodeTableSize,
    pathTableOffset,
    pathTableSize,
    bitmapOffset,
    bitmapSize,
    bitmapRegionSize,
    dataOffset,
    totalSize,
    totalBlocks
  };
}

// src/vfs/crc32.ts
var TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();
function crc32(bytes, start = 0, end = bytes.byteLength) {
  let crc = 4294967295;
  for (let i = start; i < end; i++) {
    crc = TABLE[(crc ^ bytes[i]) & 255] ^ crc >>> 8;
  }
  return (crc ^ 4294967295) >>> 0;
}

// src/vfs/file-size.ts
var growth = { truncateUpTo: 960 * 1024 * 1024 };
function setFileSize(handle, size) {
  if (size <= growth.truncateUpTo) return handle.truncate(size);
  const now = handle.getSize();
  if (size < now) {
    handle.truncate(size);
  } else if (size > now) {
    const written = handle.write(new Uint8Array(1), { at: size - 1 });
    if (written !== 1) throw new Error(`ENOSPC: the file did not grow from ${now} to ${size} bytes`);
  }
}

// src/vfs/reconcile.ts
function setBits(bitmap, start, count) {
  let fresh = 0;
  for (let i = start; i < start + count; i++) {
    const bit = 1 << (i & 7);
    if (!(bitmap[i >>> 3] & bit)) {
      bitmap[i >>> 3] |= bit;
      fresh++;
    }
  }
  return fresh;
}
function clearBits(bitmap, start, count) {
  let freed = 0;
  for (let i = start; i < start + count; i++) {
    const bit = 1 << (i & 7);
    if (bitmap[i >>> 3] & bit) {
      bitmap[i >>> 3] &= ~bit;
      freed++;
    }
  }
  return freed;
}
function pathTableExtent(table, inodeCount, pathTableSize) {
  let extent = 0;
  for (let off = 0; off < inodeCount * INODE_SIZE; off += INODE_SIZE) {
    if (table.getUint8(off + INODE.TYPE) === INODE_TYPE.FREE) continue;
    const end = table.getUint32(off + INODE.PATH_OFFSET, true) + table.getUint16(off + INODE.PATH_LENGTH, true);
    if (end > extent && end <= pathTableSize) extent = end;
  }
  return extent;
}
function reconcile(table, paths, geometry) {
  const view = new DataView(table.buffer, table.byteOffset, table.byteLength);
  const strict = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  const names = /* @__PURE__ */ new Map();
  const changed = [];
  const moves = [];
  const repairs = [];
  const replaced = [];
  const nameless = /* @__PURE__ */ new Set();
  const links = [];
  const setAside = /* @__PURE__ */ new Set();
  let { totalBlocks } = geometry;
  const at = (slot) => slot * INODE_SIZE;
  const typeOf = (slot) => view.getUint8(at(slot) + INODE.TYPE);
  const pathOffset = (slot) => view.getUint32(at(slot) + INODE.PATH_OFFSET, true);
  const target = (slot) => view.getUint32(at(slot) + INODE.LINK_TARGET, true);
  const firstBlock = (slot) => view.getUint32(at(slot) + INODE.FIRST_BLOCK, true);
  const blockCount = (slot) => view.getUint32(at(slot) + INODE.BLOCK_COUNT, true);
  const holdsData = (slot) => typeOf(slot) === INODE_TYPE.FILE || typeOf(slot) === INODE_TYPE.SYMLINK;
  const pathAt = (offset, length) => {
    if (length === 0 || offset + length > paths.length) return null;
    try {
      const path = strict.decode(paths.subarray(offset, offset + length));
      return path.charCodeAt(0) === 47 && !path.includes("\0") ? path : null;
    } catch {
      return null;
    }
  };
  const free = (slot) => {
    view.setUint8(at(slot) + INODE.TYPE, INODE_TYPE.FREE);
    changed.push(slot);
  };
  const leaveOut = (slot, why) => {
    setAside.add(slot);
    view.setUint8(at(slot) + INODE.FLAGS, INODE_FLAG_LEFT_OUT);
    changed.push(slot);
    repairs.push(`inode ${slot} left out (${why}); the rest of the volume is unaffected`);
  };
  for (let slot = 0; slot < table.length / INODE_SIZE; slot++) {
    const type = typeOf(slot);
    if (type === INODE_TYPE.FREE) continue;
    if (view.getUint8(at(slot) + INODE.FLAGS) === INODE_FLAG_LEFT_OUT) {
      setAside.add(slot);
      continue;
    }
    if (type > INODE_TYPE.HARDLINK) {
      leaveOut(slot, `unknown type ${type}`);
      continue;
    }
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
      else leaveOut(slot, "its name cannot be read");
      continue;
    }
    if (pathOffset(slot) + length > geometry.pathTableUsed) {
      repairs.push(`"${path}" was complete but not counted yet`);
    }
    if (type === INODE_TYPE.HARDLINK) links.push(slot);
    const other = names.get(path);
    if (other === void 0) {
      names.set(path, slot);
      continue;
    }
    const newer = pathOffset(slot) > pathOffset(other) || pathOffset(slot) === pathOffset(other) && typeOf(other) === INODE_TYPE.HARDLINK ? slot : other;
    names.set(path, newer);
    replaced.push(newer === slot ? other : slot);
    repairs.push(`"${path}": the entry it replaced was still there`);
  }
  const dropped = new Set(replaced);
  const linksTo = /* @__PURE__ */ new Map();
  for (const link of links) {
    if (dropped.has(link)) continue;
    const to = target(link);
    const known = linksTo.get(to);
    if (known) known.push(link);
    else linksTo.set(to, [link]);
  }
  const adoptLinkName = (slot) => {
    const link = linksTo.get(slot)?.shift();
    if (link === void 0) return false;
    const path = pathAt(pathOffset(link), view.getUint16(at(link) + INODE.PATH_LENGTH, true));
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
    else leaveOut(slot, "its name cannot be read");
  }
  for (const [to, entries] of linksTo) {
    if (entries.length === 0) continue;
    if (at(to) < table.length && holdsData(to) && !setAside.has(to)) continue;
    for (const link of entries) {
      for (const [path, slot] of names) if (slot === link) {
        names.delete(path);
        break;
      }
      leaveOut(link, `a hard link to inode ${to}, which is not there`);
    }
  }
  for (const [path, slot] of names) {
    const length = view.getUint16(at(slot) + INODE.MOVED_FROM_LENGTH, true);
    if (typeOf(slot) !== INODE_TYPE.DIRECTORY || length === 0) continue;
    const from = pathAt(view.getUint32(at(slot) + INODE.MOVED_FROM, true), length);
    if (from === null) continue;
    moves.push({ slot, from, to: path });
    repairs.push(`the rename of "${from}" to "${path}" was carried through`);
  }
  if (totalBlocks > geometry.blocksInFile) {
    repairs.push(`the superblock counts ${totalBlocks} blocks and the file has ${geometry.blocksInFile}`);
    totalBlocks = geometry.blocksInFile;
  }
  const inUse = [...new Set(names.values())].filter(holdsData);
  const reserved = [...setAside].filter((slot) => typeOf(slot) !== INODE_TYPE.DIRECTORY && typeOf(slot) !== INODE_TYPE.HARDLINK && firstBlock(slot) + blockCount(slot) <= geometry.blocksInFile);
  for (const slot of [...inUse, ...reserved]) totalBlocks = Math.max(totalBlocks, firstBlock(slot) + blockCount(slot));
  const bitmap = new Uint8Array(Math.ceil(totalBlocks / 8));
  const sharing = [];
  let usedBlocks = 0;
  for (const slot of inUse) {
    const fresh = setBits(bitmap, firstBlock(slot), blockCount(slot));
    if (fresh < blockCount(slot)) sharing.push(slot);
    usedBlocks += fresh;
  }
  for (const slot of reserved) usedBlocks += setBits(bitmap, firstBlock(slot), blockCount(slot));
  return { names, changed, moves, sharing, totalBlocks, bitmap, usedBlocks, repairs };
}

// src/vfs/table-growth.ts
var COPY_CHUNK = 4 * 1024 * 1024;
var MAX_STEPS = 32;
function worthwhileGrowth(wanted, moving) {
  return Math.max(wanted, Math.ceil(moving / MAX_STEPS));
}
function seal(sb, view) {
  view.setUint32(SUPERBLOCK.CRC32, crc32(sb, 0, SUPERBLOCK.CRC32), true);
}
function copyWithin(handle, from, to, length) {
  const scratch = new Uint8Array(Math.min(COPY_CHUNK, length));
  for (let done = 0; done < length; ) {
    const n = Math.min(scratch.length, length - done);
    const piece = n < scratch.length ? scratch.subarray(0, n) : scratch;
    handle.read(piece, { at: from + done });
    handle.write(piece, { at: to + done });
    done += n;
  }
}
function growTable(handle, table, growth2) {
  const sb = new Uint8Array(SUPERBLOCK.SIZE);
  handle.read(sb, { at: 0 });
  const view = new DataView(sb.buffer);
  const { from, end } = movingPart(view, table);
  if (handle.getSize() < end + growth2) {
    setFileSize(handle, end + growth2);
    handle.flush();
  }
  view.setUint32(SUPERBLOCK.VERSION, table === "inodes" ? VFS_VERSION_GROWING_INODES : VFS_VERSION_GROWING_PATHS, true);
  view.setFloat64(SUPERBLOCK.INODE_OFFSET, growth2, true);
  view.setFloat64(SUPERBLOCK.PATH_OFFSET, end - from, true);
  seal(sb, view);
  handle.write(sb, { at: 0 });
  carryOn(handle, sb, view, table);
}
function finishTableGrowth(handle) {
  const sb = new Uint8Array(SUPERBLOCK.SIZE);
  if (handle.read(sb, { at: 0 }) < SUPERBLOCK.SIZE) return false;
  const view = new DataView(sb.buffer);
  const version = view.getUint32(SUPERBLOCK.VERSION, true);
  if (version !== VFS_VERSION_GROWING_INODES && version !== VFS_VERSION_GROWING_PATHS) return false;
  if (crc32(sb, 0, SUPERBLOCK.CRC32) !== view.getUint32(SUPERBLOCK.CRC32, true)) return false;
  const table = version === VFS_VERSION_GROWING_INODES ? "inodes" : "paths";
  const { from, end } = movingPart(view, table);
  const growth2 = view.getFloat64(SUPERBLOCK.INODE_OFFSET, true);
  const remaining = view.getFloat64(SUPERBLOCK.PATH_OFFSET, true);
  if (!(growth2 > 0) || !(remaining >= 0 && remaining <= end - from) || handle.getSize() < end + growth2) {
    throw new Error(`Corrupt VFS: unusable record of a growing ${table} table (growth=${growth2}, remaining=${remaining})`);
  }
  carryOn(handle, sb, view, table);
  return true;
}
function movingPart(view, table) {
  const from = table === "inodes" ? SUPERBLOCK.SIZE + view.getUint32(SUPERBLOCK.INODE_COUNT, true) * INODE_SIZE : view.getFloat64(SUPERBLOCK.BITMAP_OFFSET, true);
  const end = view.getFloat64(SUPERBLOCK.DATA_OFFSET, true) + view.getUint32(SUPERBLOCK.TOTAL_BLOCKS, true) * view.getUint32(SUPERBLOCK.BLOCK_SIZE, true);
  return { from, end };
}
function carryOn(handle, sb, view, table) {
  const { from } = movingPart(view, table);
  const growth2 = view.getFloat64(SUPERBLOCK.INODE_OFFSET, true);
  let remaining = view.getFloat64(SUPERBLOCK.PATH_OFFSET, true);
  while (remaining > 0) {
    const step = Math.min(growth2, remaining);
    remaining -= step;
    copyWithin(handle, from + remaining, from + remaining + growth2, step);
    handle.flush();
    view.setFloat64(SUPERBLOCK.PATH_OFFSET, remaining, true);
    seal(sb, view);
    handle.write(sb, { at: 0 });
    handle.flush();
  }
  let inodeCount = view.getUint32(SUPERBLOCK.INODE_COUNT, true);
  if (table === "inodes") {
    const zeros = new Uint8Array(Math.min(COPY_CHUNK, growth2));
    for (let done = 0; done < growth2; done += zeros.length) {
      handle.write(zeros.subarray(0, Math.min(zeros.length, growth2 - done)), { at: from + done });
    }
    handle.flush();
    inodeCount += growth2 / INODE_SIZE;
  }
  view.setUint32(SUPERBLOCK.VERSION, VFS_VERSION, true);
  view.setUint32(SUPERBLOCK.INODE_COUNT, inodeCount, true);
  view.setFloat64(SUPERBLOCK.INODE_OFFSET, SUPERBLOCK.SIZE, true);
  view.setFloat64(SUPERBLOCK.PATH_OFFSET, SUPERBLOCK.SIZE + inodeCount * INODE_SIZE, true);
  view.setFloat64(SUPERBLOCK.BITMAP_OFFSET, view.getFloat64(SUPERBLOCK.BITMAP_OFFSET, true) + growth2, true);
  view.setFloat64(SUPERBLOCK.DATA_OFFSET, view.getFloat64(SUPERBLOCK.DATA_OFFSET, true) + growth2, true);
  seal(sb, view);
  handle.write(sb, { at: 0 });
  handle.flush();
}

// src/errors.ts
var CODE_TO_STATUS = {
  OK: 0,
  ENOENT: 1,
  EEXIST: 2,
  EISDIR: 3,
  ENOTDIR: 4,
  ENOTEMPTY: 5,
  EACCES: 6,
  EINVAL: 7,
  EBADF: 8,
  ELOOP: 9,
  ENOSPC: 10,
  EIO: 11,
  ENOTSUP: 12,
  EPERM: 13
};

// src/vfs/engine.ts
var encoder = new TextEncoder();
var PREGROW_HEADROOM_BLOCKS = 16384;
var PREGROW_REFUSED_MS = 3e4;
var decoder = new TextDecoder();
var DIR_TIMES_PERSIST_MS = 1e3;
function samePrefix(a, b, n) {
  for (let i = 0; i < n; i++) if (a.charCodeAt(i) !== b.charCodeAt(i)) return false;
  return true;
}
function isUnder(child, parent) {
  return parent === "/" ? child !== "/" : child.startsWith(parent + "/");
}
function decodeInode(v, at) {
  return {
    type: v.getUint8(at + INODE.TYPE),
    pathOffset: v.getUint32(at + INODE.PATH_OFFSET, true),
    pathLength: v.getUint16(at + INODE.PATH_LENGTH, true),
    nlink: v.getUint16(at + INODE.NLINK, true) || 1,
    mode: v.getUint32(at + INODE.MODE, true),
    size: v.getFloat64(at + INODE.SIZE, true),
    firstBlock: v.getUint32(at + INODE.FIRST_BLOCK, true),
    blockCount: v.getUint32(at + INODE.BLOCK_COUNT, true),
    mtime: v.getFloat64(at + INODE.MTIME, true),
    ctime: v.getFloat64(at + INODE.CTIME, true),
    atime: v.getFloat64(at + INODE.ATIME, true),
    uid: v.getUint32(at + INODE.UID, true),
    gid: v.getUint32(at + INODE.GID, true)
  };
}
var BITMAP_WRITE_SPAN = 4096;
var RESERVED_BITMAP_BYTES = 64;
var RESERVED_PATH_BYTES = 4096;
var REPAIRS_NAMED = 20;
var VFSEngine = class _VFSEngine {
  handle;
  pathIndex = /* @__PURE__ */ new Map();
  // path → inode index
  inodeCount = 0;
  blockSize = DEFAULT_BLOCK_SIZE;
  totalBlocks = 0;
  freeBlocks = 0;
  inodeTableOffset = 0;
  pathTableOffset = 0;
  pathTableUsed = 0;
  pathTableSize = 0;
  bitmapOffset = 0;
  dataOffset = 0;
  umask = DEFAULT_UMASK;
  processUid = 0;
  processGid = 0;
  strictPermissions = false;
  debug = false;
  // File descriptor table
  fdTable = /* @__PURE__ */ new Map();
  nextFd = 3;
  // 0=stdin, 1=stdout, 2=stderr reserved
  /**
   * Inodes whose last name is gone while a descriptor still has them open. As on any unix they go on
   * working through it: the slot and the blocks stay taken, in memory only, until it is closed. On
   * disk they are free at once, so a tab that goes away first leaves nothing behind.
   */
  orphans = /* @__PURE__ */ new Set();
  /**
   * Whether an fd's open flags permit reading / writing.
   *
   * The low two bits of the flags are the access mode (O_RDONLY=0, O_WRONLY=1, O_RDWR=2). These
   * were not enforced: reading from a descriptor opened `'w'` returned 0 bytes instead of EBADF,
   * and writing through one opened `'r'` succeeded. Both are errors in Node, and code that
   * relies on the error to detect a mis-opened file saw silence instead. Found by the fd fuzzer.
   */
  static isReadable(flags) {
    const mode = flags & 3;
    return mode === 0 || mode === 2;
  }
  static isWritable(flags) {
    const mode = flags & 3;
    return mode === 1 || mode === 2;
  }
  // Reusable buffers to avoid allocations
  inodeBuf = new Uint8Array(INODE_SIZE);
  inodeView = new DataView(this.inodeBuf.buffer);
  // Directory mtime/ctime changes are applied to the cached inode at once (so stat is always right)
  // and written to disk in batches: at most once per DIR_TIMES_PERSIST_MS from commitPending, and
  // always on flush(). A burst of creates in one directory therefore costs no extra I/O per create.
  // MTIME and CTIME are adjacent in the inode record, so each directory is one 16-byte write.
  dirTimesDirty = /* @__PURE__ */ new Set();
  dirTimesPersistedAt = 0;
  dirTimesLatest = 0;
  // time of the latest pending change, so commitPending needs no clock read
  // ensureParent's lookup, reused by createInode when nothing in the namespace changed since.
  parentHintPath = null;
  parentHintIdx = -1;
  parentHintGen = -1;
  dirTimesBuf = new Uint8Array(16);
  dirTimesView = new DataView(this.dirTimesBuf.buffer);
  // Inode slot → (inode index of the directory holding that name) + 1; 0 = not known. The slot is
  // the one owning the name: the inode itself, or the hard-link record for a link name. Lets
  // unlink/rename stamp the parent directory without a path lookup. In memory only: filled as names
  // are created or moved, cleared when a slot is freed; an unknown entry falls back to a lookup.
  nameParent = new Int32Array(0);
  // In-memory inode cache — eliminates disk reads for hot inodes
  inodeCache = /* @__PURE__ */ new Map();
  superblockBuf = new Uint8Array(SUPERBLOCK.SIZE);
  superblockView = new DataView(this.superblockBuf.buffer);
  // In-memory bitmap cache — eliminates bitmap reads from OPFS
  bitmap = null;
  bitmapDirtyLo = Infinity;
  // lowest dirty byte index
  bitmapDirtyHi = -1;
  // highest dirty byte index (inclusive)
  /** The layout changed. A changed free count alone does not need writing at once. */
  superblockDirty = false;
  freeBlocksOnDisk = 0;
  /** PATH_USED as the disk has it: at least what any inode on disk refers to. */
  pathUsedOnDisk = 0;
  /** Bitmap bytes [lo, hi) that are all ones on disk, whatever memory says. Always within the dirty range. */
  reservedLo = 0;
  reservedHi = 0;
  /** Bitmap bytes holding blocks allocated since commitAllocations last ran (inclusive). */
  allocatedLo = Infinity;
  allocatedHi = -1;
  // Free inode hint — skip O(n) scan
  freeInodeHint = 0;
  // Implicit directory support — tracks all directory prefixes implied by file paths.
  // Rebuilt lazily when pathIndex changes (tracked via generation counter).
  // Map value is the stable timestamp (ms since epoch) assigned when the implicit
  // dir was first discovered, so that stat() returns consistent mtime/ctime/atime
  // across repeated calls.
  implicitDirs = /* @__PURE__ */ new Map();
  implicitDirsGen = -1;
  // generation when implicitDirs was last rebuilt
  pathIndexGen = 0;
  // bumped on every pathIndex mutation
  // Incrementally maintained "number of pathIndex entries that have this
  // path as a strict ancestor" map. Lets `isImplicitDirectory` answer in
  // O(1) — an implicit dir P is exactly !pathIndex.has(P) && descCount[P] > 0.
  // Without this, every `isImplicitDirectory` call triggered an O(N×depth)
  // rebuild of `implicitDirs`, and the 3.0.49 fix put one of those calls on
  // the hot path of every fresh write/symlink/link/copy — making batch
  // writes O(N²) on total path count.
  descCount = /* @__PURE__ */ new Map();
  // descCount is in sync with pathIndex iff descCountGen >= pathIndexGen.
  // Helpers `setPathIndex`/`deletePathIndex` keep them in sync. Code that
  // mutates `pathIndex` directly (only test scaffolding does this in
  // practice — see the implicit-directory tests in vfs-engine.test.ts)
  // bumps `pathIndexGen` without going through the helpers, which leaves
  // descCount stale; `isImplicitDirectory` notices the mismatch and
  // recomputes descCount on demand.
  descCountGen = 0;
  // Incrementally maintained directory-children index: parent dir path →
  // (child name → number of pathIndex entries whose path passes through
  // parent/name). Lets getDirectChildren / getDirectChildrenWithImplicit
  // answer in O(children) instead of scanning every path in the volume,
  // which made readdir and directory-stat O(total files) per call.
  // A child name with refcount > 0 but no pathIndex entry of its own is an
  // implicit directory. Same staleness contract as descCount: in sync iff
  // childIndexGen >= pathIndexGen, rebuilt from scratch on demand when test
  // scaffolding mutates pathIndex directly.
  childIndex = /* @__PURE__ */ new Map();
  childIndexGen = 0;
  // ---- Hard links ----
  //
  // A hard link is a second NAME for an existing inode, stored on disk as its own
  // INODE_TYPE.HARDLINK entry holding that name plus the target's inode index. The
  // path index maps the link's path straight to the TARGET inode, so read, write,
  // stat, truncate and every other path operation reach one shared inode with no
  // special-casing anywhere. These two maps hold the part the path index cannot
  // express — which names are links, and which inode owns which name:
  //
  //   linkInodes        link path → the HARDLINK inode that owns that directory entry
  //   linkPathsByTarget target idx → every link path pointing at it
  //
  // Both are rebuilt from the inode table in `rebuildIndex`, which is what makes the
  // second name survive a reload. An earlier attempt registered the extra name only
  // in `pathIndex`; since the index is rebuilt by scanning inodes, and an inode
  // stores exactly one path, that name silently disappeared on the next mount.
  linkInodes = /* @__PURE__ */ new Map();
  linkPathsByTarget = /* @__PURE__ */ new Map();
  /** Where the next block search resumes — see allocateBlocks. Reset on mount/format. */
  allocCursor = 0;
  /**
   * Set when path resolution gave up because a symlink chain exceeded MAX_SYMLINK_DEPTH.
   *
   * The resolvers return `undefined` for both "not there" and "went in circles", which every
   * caller then reported as ENOENT — so a symlink pointing at itself looked like a missing file
   * instead of the ELOOP Node reports. Reset at the start of every top-level resolve and read
   * immediately after, via `resolveFailureStatus`.
   */
  symlinkLoopDetected = false;
  /** ENOENT, or ELOOP when the last resolve gave up on a symlink cycle. */
  resolveFailureStatus() {
    return this.symlinkLoopDetected ? CODE_TO_STATUS.ELOOP : CODE_TO_STATUS.ENOENT;
  }
  // Configurable upper bounds
  maxInodes = 4e6;
  // Default ceiling on data blocks. The on-disk bitmap region is reserved for
  // this many blocks at format time (see calculateLayout), so the effective
  // limit and the reserved bitmap capacity stay in lock-step. Sourced from the
  // shared layout constant so both agree.
  maxBlocks = MAX_DATA_BLOCKS;
  maxPathTable = 256 * 1024 * 1024;
  // 256MB
  maxVFSSize = 100 * 1024 * 1024 * 1024;
  // 100GB
  init(handle, opts) {
    this.handle = handle;
    this.formatted = false;
    this.processUid = opts?.uid ?? 0;
    this.processGid = opts?.gid ?? 0;
    this.umask = opts?.umask ?? DEFAULT_UMASK;
    this.strictPermissions = opts?.strictPermissions ?? false;
    this.debug = opts?.debug ?? false;
    if (opts?.limits) {
      if (opts.limits.maxInodes != null) this.maxInodes = opts.limits.maxInodes;
      if (opts.limits.maxBlocks != null) this.maxBlocks = opts.limits.maxBlocks;
      if (opts.limits.maxPathTable != null) this.maxPathTable = opts.limits.maxPathTable;
      if (opts.limits.maxVFSSize != null) this.maxVFSSize = opts.limits.maxVFSSize;
    }
    const size = handle.getSize();
    if (size === 0) {
      this.format();
    } else {
      try {
        this.mount();
      } catch (err) {
        const msg = err.message ?? String(err);
        if (msg.startsWith("Corrupt VFS:")) throw err;
        throw new Error(`Corrupt VFS: ${msg}`);
      }
    }
  }
  /** Release the sync access handle (call on fatal error or shutdown) */
  closeHandle() {
    try {
      this.writeBack();
    } catch (_) {
    }
    try {
      this.handle?.close();
    } catch (_) {
    }
  }
  /** Whether init() made a new, empty volume rather than mounting one. */
  formatted = false;
  /** Format a fresh VFS */
  format() {
    this.formatted = true;
    this.bitmapDirtyLo = this.allocatedLo = Infinity;
    this.bitmapDirtyHi = this.allocatedHi = -1;
    this.reservedLo = this.reservedHi = 0;
    const layout = calculateLayout(DEFAULT_INODE_COUNT, DEFAULT_BLOCK_SIZE, INITIAL_DATA_BLOCKS, this.maxBlocks);
    this.linkInodes.clear();
    this.linkPathsByTarget.clear();
    this.inodeCount = DEFAULT_INODE_COUNT;
    this.nameParent = new Int32Array(this.inodeCount);
    this.blockSize = DEFAULT_BLOCK_SIZE;
    this.totalBlocks = layout.totalBlocks;
    this.freeBlocks = layout.totalBlocks;
    this.inodeTableOffset = layout.inodeTableOffset;
    this.pathTableOffset = layout.pathTableOffset;
    this.pathTableSize = layout.pathTableSize;
    this.pathTableUsed = 0;
    this.bitmapOffset = layout.bitmapOffset;
    this.dataOffset = layout.dataOffset;
    setFileSize(this.handle, layout.totalSize);
    this.handle.write(new Uint8Array(layout.inodeTableSize), { at: this.inodeTableOffset });
    this.bitmap = new Uint8Array(layout.bitmapSize);
    this.handle.write(this.bitmap, { at: this.bitmapOffset });
    this.publishInode(this.prepareInode("/", INODE_TYPE.DIRECTORY, DEFAULT_DIR_MODE, 0));
    this.writeSuperblock();
    this.handle.flush();
  }
  /**
   * Whether a format was cut short: there is no superblock, and no inode but perhaps the root.
   *
   * Checked by the tables rather than taken from the missing superblock alone, which a damaged
   * volume full of files could lack as well.
   */
  isUnfinishedFormat(fileSize) {
    const v = this.superblockView;
    const { inodeTableOffset, inodeTableSize, pathTableSize } = calculateLayout();
    const early = v.getUint32(SUPERBLOCK.MAGIC, true) === VFS_MAGIC && v.getUint32(SUPERBLOCK.INODE_COUNT, true) === DEFAULT_INODE_COUNT && v.getUint32(SUPERBLOCK.PATH_USED, true) === 0;
    if (!early && this.superblockBuf.some((b) => b !== 0)) return false;
    const tables = new Uint8Array(Math.max(0, Math.min(inodeTableSize + pathTableSize, fileSize - inodeTableOffset)));
    this.handle.read(tables, { at: inodeTableOffset });
    const empty = (from, to) => !tables.subarray(from, to).some((b) => b !== 0);
    return empty(INODE_SIZE, inodeTableSize) && empty(inodeTableSize + 1, tables.length);
  }
  /** Mount an existing VFS from disk — validates superblock integrity */
  mount() {
    let fileSize = this.handle.getSize();
    if (fileSize < SUPERBLOCK.SIZE) {
      throw new Error(`Corrupt VFS: file too small (${fileSize} bytes, need at least ${SUPERBLOCK.SIZE})`);
    }
    if (finishTableGrowth(this.handle)) fileSize = this.handle.getSize();
    this.handle.read(this.superblockBuf, { at: 0 });
    const v = this.superblockView;
    if (this.isUnfinishedFormat(fileSize)) {
      this.format();
      return;
    }
    const magic = v.getUint32(SUPERBLOCK.MAGIC, true);
    if (magic !== VFS_MAGIC) {
      throw new Error(`Corrupt VFS: bad magic 0x${magic.toString(16)} (expected 0x${VFS_MAGIC.toString(16)})`);
    }
    const version = v.getUint32(SUPERBLOCK.VERSION, true);
    if (version !== VFS_VERSION) {
      throw new Error(`Corrupt VFS: unsupported version ${version} (expected ${VFS_VERSION})`);
    }
    const storedCrc = v.getUint32(SUPERBLOCK.CRC32, true);
    if (storedCrc !== 0) {
      const computedCrc = crc32(this.superblockBuf, 0, SUPERBLOCK.CRC32);
      if (computedCrc !== storedCrc) {
        throw new Error(
          `Corrupt VFS: superblock checksum mismatch (stored 0x${storedCrc.toString(16)}, computed 0x${computedCrc.toString(16)})`
        );
      }
    }
    const inodeCount = v.getUint32(SUPERBLOCK.INODE_COUNT, true);
    const blockSize = v.getUint32(SUPERBLOCK.BLOCK_SIZE, true);
    const totalBlocks = v.getUint32(SUPERBLOCK.TOTAL_BLOCKS, true);
    const freeBlocks = v.getUint32(SUPERBLOCK.FREE_BLOCKS, true);
    const inodeTableOffset = v.getFloat64(SUPERBLOCK.INODE_OFFSET, true);
    const pathTableOffset = v.getFloat64(SUPERBLOCK.PATH_OFFSET, true);
    const dataOffset = v.getFloat64(SUPERBLOCK.DATA_OFFSET, true);
    const bitmapOffset = v.getFloat64(SUPERBLOCK.BITMAP_OFFSET, true);
    const pathUsed = v.getUint32(SUPERBLOCK.PATH_USED, true);
    if (blockSize === 0 || (blockSize & blockSize - 1) !== 0) {
      throw new Error(`Corrupt VFS: invalid block size ${blockSize} (must be power of 2)`);
    }
    if (inodeCount === 0) {
      throw new Error("Corrupt VFS: inode count is 0");
    }
    if (freeBlocks > totalBlocks) {
      throw new Error(`Corrupt VFS: free blocks (${freeBlocks}) exceeds total blocks (${totalBlocks})`);
    }
    if (inodeCount > this.maxInodes) {
      throw new Error(`Corrupt VFS: inode count ${inodeCount} exceeds maximum ${this.maxInodes}`);
    }
    if (totalBlocks > this.maxBlocks) {
      throw new Error(`Corrupt VFS: total blocks ${totalBlocks} exceeds maximum ${this.maxBlocks}`);
    }
    if (fileSize > this.maxVFSSize) {
      throw new Error(`Corrupt VFS: file size ${fileSize} exceeds maximum ${this.maxVFSSize}`);
    }
    if (!Number.isFinite(inodeTableOffset) || inodeTableOffset < 0 || !Number.isFinite(pathTableOffset) || pathTableOffset < 0 || !Number.isFinite(bitmapOffset) || bitmapOffset < 0 || !Number.isFinite(dataOffset) || dataOffset < 0) {
      throw new Error(`Corrupt VFS: non-finite or negative section offset`);
    }
    if (inodeTableOffset !== SUPERBLOCK.SIZE) {
      throw new Error(`Corrupt VFS: inode table offset ${inodeTableOffset} (expected ${SUPERBLOCK.SIZE})`);
    }
    const expectedPathOffset = inodeTableOffset + inodeCount * INODE_SIZE;
    if (pathTableOffset !== expectedPathOffset) {
      throw new Error(`Corrupt VFS: path table offset ${pathTableOffset} (expected ${expectedPathOffset})`);
    }
    if (bitmapOffset <= pathTableOffset) {
      throw new Error(`Corrupt VFS: bitmap offset ${bitmapOffset} must be after path table ${pathTableOffset}`);
    }
    if (dataOffset <= bitmapOffset) {
      throw new Error(`Corrupt VFS: data offset ${dataOffset} must be after bitmap ${bitmapOffset}`);
    }
    if (totalBlocks > (dataOffset - bitmapOffset) * 8) {
      throw new Error(`Corrupt VFS: total blocks (${totalBlocks}) exceed bitmap region capacity (${(dataOffset - bitmapOffset) * 8})`);
    }
    const pathTableSize = bitmapOffset - pathTableOffset;
    if (pathUsed > pathTableSize) {
      throw new Error(`Corrupt VFS: path used (${pathUsed}) exceeds path table size (${pathTableSize})`);
    }
    if (pathTableSize > this.maxPathTable) {
      throw new Error(`Corrupt VFS: path table size ${pathTableSize} exceeds maximum ${this.maxPathTable}`);
    }
    const expectedSize = dataOffset + totalBlocks * blockSize;
    if (expectedSize > this.maxVFSSize) {
      throw new Error(`Corrupt VFS: computed layout size ${expectedSize} exceeds maximum ${this.maxVFSSize}`);
    }
    if (fileSize < dataOffset) {
      throw new Error(`Corrupt VFS: file size ${fileSize} too small for layout (the tables alone need ${dataOffset})`);
    }
    this.inodeCount = inodeCount;
    this.blockSize = blockSize;
    this.totalBlocks = totalBlocks;
    this.freeBlocks = this.freeBlocksOnDisk = freeBlocks;
    this.inodeTableOffset = inodeTableOffset;
    this.pathTableOffset = pathTableOffset;
    this.dataOffset = dataOffset;
    this.bitmapOffset = bitmapOffset;
    this.pathTableUsed = this.pathUsedOnDisk = pathUsed;
    this.pathTableSize = pathTableSize;
    this.load(fileSize);
  }
  /** `ahead`: cover what is reserved as well, rather than exactly what is in use. */
  writeSuperblock(ahead = false) {
    const freeBlocks = ahead ? this.freeBlocks - this.freeInReserve() : this.freeBlocks;
    const pathUsed = ahead ? Math.min(this.pathTableUsed + RESERVED_PATH_BYTES, this.pathTableSize) : this.pathTableUsed;
    const v = this.superblockView;
    v.setUint32(SUPERBLOCK.MAGIC, VFS_MAGIC, true);
    v.setUint32(SUPERBLOCK.VERSION, VFS_VERSION, true);
    v.setUint32(SUPERBLOCK.INODE_COUNT, this.inodeCount, true);
    v.setUint32(SUPERBLOCK.BLOCK_SIZE, this.blockSize, true);
    v.setUint32(SUPERBLOCK.TOTAL_BLOCKS, this.totalBlocks, true);
    v.setUint32(SUPERBLOCK.FREE_BLOCKS, freeBlocks, true);
    v.setFloat64(SUPERBLOCK.INODE_OFFSET, this.inodeTableOffset, true);
    v.setFloat64(SUPERBLOCK.PATH_OFFSET, this.pathTableOffset, true);
    v.setFloat64(SUPERBLOCK.DATA_OFFSET, this.dataOffset, true);
    v.setFloat64(SUPERBLOCK.BITMAP_OFFSET, this.bitmapOffset, true);
    v.setUint32(SUPERBLOCK.PATH_USED, pathUsed, true);
    v.setUint32(SUPERBLOCK.CRC32, crc32(this.superblockBuf, 0, SUPERBLOCK.CRC32), true);
    this.handle.write(this.superblockBuf, { at: 0 });
    this.superblockDirty = false;
    this.freeBlocksOnDisk = freeBlocks;
    this.pathUsedOnDisk = pathUsed;
  }
  markBitmapDirty(lo, hi) {
    const span = Math.max(hi, this.bitmapDirtyHi) - Math.min(lo, this.bitmapDirtyLo);
    if (this.bitmapDirtyHi >= 0 && span >= BITMAP_WRITE_SPAN) this.writeBitmap();
    if (lo < this.bitmapDirtyLo) this.bitmapDirtyLo = lo;
    if (hi > this.bitmapDirtyHi) this.bitmapDirtyHi = hi;
  }
  /** Blocks the disk has as used only because they are reserved. */
  freeInReserve() {
    let free = 0;
    for (let i = this.reservedLo; i < this.reservedHi; i++) {
      for (let clear = ~this.bitmap[i] & 255; clear; clear &= clear - 1) free++;
    }
    return free;
  }
  /** Write the part of the bitmap that changed since it was last written, as it is. */
  writeBitmap() {
    if (this.bitmapDirtyHi < 0) return;
    const lo = this.bitmapDirtyLo;
    this.handle.write(this.bitmap.subarray(lo, this.bitmapDirtyHi + 1), { at: this.bitmapOffset + lo });
    this.bitmapDirtyLo = Infinity;
    this.bitmapDirtyHi = -1;
    this.reservedLo = this.reservedHi = 0;
  }
  /** Write what changed in the bitmap, and everything from the last allocation some way on as used. */
  writeBitmapAhead() {
    if (this.allocatedHi >= 0) {
      const end = Math.min(this.allocatedHi + RESERVED_BITMAP_BYTES, this.totalBlocks >>> 3);
      this.reservedLo = this.allocatedHi;
      this.reservedHi = Math.max(end, this.reservedLo);
    }
    if (this.bitmapDirtyHi < 0) return;
    const { reservedLo, reservedHi } = this;
    const lo = this.bitmapDirtyLo;
    const bytes = this.bitmap.slice(lo, Math.max(this.bitmapDirtyHi + 1, reservedHi));
    if (reservedHi > reservedLo) bytes.fill(255, reservedLo - lo, reservedHi - lo);
    this.handle.write(bytes, { at: this.bitmapOffset + lo });
    this.bitmapDirtyLo = reservedHi > reservedLo ? reservedLo : Infinity;
    this.bitmapDirtyHi = reservedHi > reservedLo ? reservedHi - 1 : -1;
  }
  /**
   * Make the bitmap and the superblock on disk cover what was allocated, which they may do already.
   * Comes before the inode record that refers to it: see "Write order" above.
   */
  commitAllocations() {
    const blocksCovered = this.allocatedHi < 0 || this.allocatedLo >= this.reservedLo && this.allocatedHi < this.reservedHi;
    if (!blocksCovered || this.superblockDirty || this.pathTableUsed > this.pathUsedOnDisk) {
      this.writeBitmapAhead();
      this.writeSuperblock(true);
    }
    this.allocatedLo = Infinity;
    this.allocatedHi = -1;
  }
  /** End of an operation. Blocks given up may stay pending: a mount finds them by itself. */
  commitPending() {
    if (this.blocksFreedsinceTrim) {
      this.trimTrailingBlocks();
      this.blocksFreedsinceTrim = false;
    }
    if (this.superblockDirty) this.commitAllocations();
    if (this.dirTimesDirty.size && this.dirTimesLatest - this.dirTimesPersistedAt >= DIR_TIMES_PERSIST_MS) {
      this.persistDirTimes();
    }
  }
  /** Write everything that is only in memory. */
  writeBack() {
    if (!this.bitmap) return;
    this.writeBitmap();
    if (this.superblockDirty || this.freeBlocks !== this.freeBlocksOnDisk || this.pathTableUsed !== this.pathUsedOnDisk) this.writeSuperblock();
    if (this.dirTimesDirty.size) this.persistDirTimes();
  }
  /** Find the last used block index (-1 if the data region is empty). */
  findLastUsedBlock() {
    const bitmap = this.bitmap;
    for (let byteIdx = Math.ceil(this.totalBlocks / 8) - 1; byteIdx >= 0; byteIdx--) {
      if (bitmap[byteIdx] !== 0) {
        for (let bit = 7; bit >= 0; bit--) {
          const blockIdx = byteIdx * 8 + bit;
          if (blockIdx < this.totalBlocks && bitmap[byteIdx] & 1 << bit) {
            return blockIdx;
          }
        }
      }
    }
    return -1;
  }
  /** Shrink the OPFS file by removing trailing free blocks from the data region.
   *  Keeps PREGROW_HEADROOM_BLOCKS of free tail (see maybePreGrow) so trim and
   *  idle pre-growth don't oscillate — each truncate is a storage-IPC round
   *  trip that can stall badly on WebKit while a sync caller spins. */
  trimTrailingBlocks() {
    const lastUsed = this.findLastUsedBlock();
    const newTotal = Math.max(lastUsed + 1 + PREGROW_HEADROOM_BLOCKS, INITIAL_DATA_BLOCKS);
    if (newTotal >= this.totalBlocks) return;
    this.writeBitmap();
    this.bitmap = this.bitmap.slice(0, Math.ceil(newTotal / 8));
    this.freeBlocks -= this.totalBlocks - newTotal;
    this.totalBlocks = newTotal;
    this.writeSuperblock();
    this.handle.truncate(this.dataOffset + newTotal * this.blockSize);
  }
  // Throttle for maybePreGrow's tail scan (cheap, but no need to run it
  // thousands of times per second from the dispatch loop's idle phase).
  lastPreGrowCheck = 0;
  preGrowNotBefore = 0;
  /**
   * Idle-time data-region pre-growth — call from the dispatch loop when no
   * request is pending.
   *
   * Growing the VFS file (`handle.truncate`) is the one engine operation
   * that can block on a storage-IPC round trip for ~20 seconds on WebKit
   * while a sync caller busy-spins the page's main thread (observed:
   * FWRITE engine time of exactly ~20s when allocation landed on a growth
   * boundary). Growing during idle — when nobody is spinning — takes
   * milliseconds. This keeps PREGROW_HEADROOM_BLOCKS of CONTIGUOUS trailing
   * free space (allocation is contiguous, so scattered free blocks don't
   * prevent an in-request growth), so request-path growth only happens for
   * single writes larger than the headroom.
   *
   * Returns true if the file was grown.
   */
  maybePreGrow(force = false) {
    if (!this.bitmap) return false;
    const now = Date.now();
    if (now < this.preGrowNotBefore) return false;
    if (!force && now - this.lastPreGrowCheck < 250) return false;
    this.lastPreGrowCheck = now;
    const trailingFree = this.totalBlocks - (this.findLastUsedBlock() + 1);
    if (trailingFree >= PREGROW_HEADROOM_BLOCKS) return false;
    const hardCap = Math.min(this.maxBlocks, this.bitmapCapacityBlocks());
    const wanted = Math.ceil((PREGROW_HEADROOM_BLOCKS - trailingFree) / 8) * 8;
    const addedBlocks = Math.min(wanted, hardCap - this.totalBlocks);
    if (addedBlocks <= 0) return false;
    const newTotal = this.totalBlocks + addedBlocks;
    try {
      setFileSize(this.handle, this.dataOffset + newTotal * this.blockSize);
    } catch (err) {
      this.preGrowNotBefore = now + PREGROW_REFUSED_MS;
      throw err;
    }
    const newBitmapSize = Math.ceil(newTotal / 8);
    if (newBitmapSize > this.bitmap.byteLength) {
      const newBitmap = new Uint8Array(newBitmapSize);
      newBitmap.set(this.bitmap);
      this.bitmap = newBitmap;
    }
    this.totalBlocks = newTotal;
    this.freeBlocks += addedBlocks;
    this.superblockDirty = true;
    this.commitPending();
    return true;
  }
  /** Read `length` bytes of the volume. A short read is an error: what is missing is not zeros. */
  readTable(at, length, what) {
    const buf = new Uint8Array(length);
    const got = this.handle.read(buf, { at });
    if (got < length) throw new Error(`Corrupt VFS: ${what} cut short (${got} of ${length} bytes)`);
    return buf;
  }
  /**
   * Build the in-memory state from the inode table, and put right on disk what an interrupted write
   * left behind (reconcile.ts). On a volume with nothing to repair this only reads: the inode table
   * and the path table in one call each, and the bitmap.
   */
  load(fileSize) {
    this.pathIndex.clear();
    this.inodeCache.clear();
    this.nameParent = new Int32Array(this.inodeCount);
    this.linkInodes.clear();
    this.linkPathsByTarget.clear();
    this.dirTimesDirty.clear();
    this.orphans.clear();
    this.allocCursor = 0;
    this.freeInodeHint = 0;
    this.bitmapDirtyLo = this.allocatedLo = Infinity;
    this.bitmapDirtyHi = this.allocatedHi = -1;
    this.reservedLo = this.reservedHi = 0;
    const table = this.readTable(this.inodeTableOffset, this.inodeCount * INODE_SIZE, "inode table");
    const view = new DataView(table.buffer);
    const counted = this.pathTableUsed;
    this.pathTableUsed = pathTableExtent(view, this.inodeCount, this.pathTableSize);
    const paths = this.readTable(this.pathTableOffset, this.pathTableUsed, "path table");
    const found = reconcile(table, paths, {
      blockSize: this.blockSize,
      totalBlocks: this.totalBlocks,
      blocksInFile: Math.min(
        Math.floor((fileSize - this.dataOffset) / this.blockSize),
        this.bitmapCapacityBlocks(),
        this.maxBlocks
      ),
      pathTableUsed: counted
    });
    const { names, repairs } = found;
    const rootMissing = !names.has("/");
    if (rootMissing && names.size === 0) {
      throw new Error('Corrupt VFS: root directory "/" not found in inode table');
    }
    const cache = (slot) => {
      const known = this.inodeCache.get(slot);
      if (known) return known;
      const inode = decodeInode(view, slot * INODE_SIZE);
      this.inodeCache.set(slot, inode);
      return inode;
    };
    for (const [path, slot] of names) {
      const inode = cache(slot);
      if (inode.type !== INODE_TYPE.HARDLINK) {
        this.setPathIndex(path, slot);
        continue;
      }
      cache(inode.firstBlock);
      this.setPathIndex(path, inode.firstBlock);
      this.linkInodes.set(path, slot);
      this.trackLinkPath(inode.firstBlock, path);
    }
    this.pathIndexGen++;
    for (const slot of found.changed) {
      this.handle.write(table.subarray(slot * INODE_SIZE, (slot + 1) * INODE_SIZE), { at: this.inodeTableOffset + slot * INODE_SIZE });
    }
    const onDisk = this.readTable(this.bitmapOffset, found.bitmap.length, "block bitmap");
    let unmarked = 0;
    this.bitmap = found.bitmap;
    for (let i = 0; i < onDisk.length; i++) {
      if (onDisk[i] === this.bitmap[i]) continue;
      this.markBitmapDirty(i, i);
      if (this.bitmap[i] & ~onDisk[i]) unmarked++;
    }
    if (unmarked) repairs.push("blocks that files hold were marked free");
    this.superblockDirty ||= found.totalBlocks !== this.totalBlocks;
    this.totalBlocks = found.totalBlocks;
    this.freeBlocks = found.totalBlocks - found.usedBlocks;
    this.writeBack();
    if (rootMissing) {
      this.createInode("/", INODE_TYPE.DIRECTORY, DEFAULT_DIR_MODE, 0);
      repairs.push("the root directory was missing");
    }
    for (const slot of found.sharing) repairs.push(this.separate(slot));
    for (const move of found.moves) this.completeDirectoryMove(move.slot, move.from, move.to);
    this.commitPending();
    this.writeBack();
    if (repairs.length) {
      const more = repairs.length > REPAIRS_NAMED ? `; and ${repairs.length - REPAIRS_NAMED} more` : "";
      console.warn(`[VFS] volume repaired after an interrupted write: ${repairs.slice(0, REPAIRS_NAMED).join("; ")}${more}`);
    }
  }
  /**
   * Give an inode its own copy of blocks another inode holds as well. Builds before 4.3.7 could hand
   * a file's blocks to a second file after a kill. Which of the two wrote them last is not on record,
   * so both keep what is there now, neither can damage the other further, and both are named.
   */
  separate(slot) {
    const inode = this.readInode(slot);
    const { firstBlock, blockCount } = inode;
    const nameOf = (i) => `"${this.readPath(i.pathOffset, i.pathLength)}"`;
    const others = [];
    for (const other of new Set(this.pathIndex.values())) {
      const o = this.readInode(other);
      if (other !== slot && o.type !== INODE_TYPE.DIRECTORY && o.firstBlock < firstBlock + blockCount && firstBlock < o.firstBlock + o.blockCount) others.push(o);
    }
    if (others.length === 0) return `${nameOf(inode)} shared blocks with a file that has its own copy now`;
    const names = `${nameOf(inode)} and ${others.map(nameOf).join(", ")} held the same blocks, so the contents of one of them are lost`;
    try {
      const own = this.allocateBlocks(blockCount);
      copyWithin(this.handle, this.dataOffset + firstBlock * this.blockSize, this.dataOffset + own * this.blockSize, blockCount * this.blockSize);
      this.commitAllocations();
      inode.firstBlock = own;
      this.writeInode(slot, inode);
      this.freeBlockRange(firstBlock, blockCount);
      for (const o of others) this.reserveBlocks(o.firstBlock, o.blockCount);
      return names;
    } catch (err) {
      return `${names}, and they still do (${err.message})`;
    }
  }
  // ========== Low-level inode I/O ==========
  /** ensureParent's resolved parent for `path`, if that was the last lookup; consumes it. */
  takeParentHint(path) {
    const idx = this.parentHintPath === path ? this.parentHintIdx : -1;
    this.parentHintPath = null;
    return idx;
  }
  /** The inode slot that owns this name: its hard-link record, or the inode itself. */
  nameSlot(path, idx) {
    return this.linkInodes.size === 0 ? idx : this.linkInodes.get(path) ?? idx;
  }
  /**
   * rename(2): both directories changed — one directory when it stays in the same one.
   * Returns the new parent's inode index (-1 if it has none), like touchParentDir.
   */
  touchRenameDirs(oldPath, newPath, now, newParentIdx, oldParentIdx) {
    const newParent = this.touchParentDir(newPath, now, newParentIdx);
    if (oldParentIdx >= 0) {
      if (oldParentIdx !== newParent) this.touchParentDir(oldPath, now, oldParentIdx);
      return newParent;
    }
    const slash = oldPath.lastIndexOf("/");
    if (slash !== newPath.lastIndexOf("/") || !samePrefix(oldPath, newPath, slash)) {
      this.touchParentDir(oldPath, now, -1);
    }
    return newParent;
  }
  /**
   * A directory's entries changed (a name was added, removed or renamed in it): like POSIX, its
   * mtime and ctime move to `now`. Updates the cached inode; persistDirTimes writes it later.
   * Implicit directories have no inode, so there is nothing to update. `knownParentIdx` skips the
   * lookup when the caller already has the parent. Returns the parent's inode index, or -1.
   */
  touchParentDir(path, now, knownParentIdx) {
    let idx = knownParentIdx;
    if (idx < 0) {
      const slash = path.lastIndexOf("/");
      const found = this.pathIndex.get(slash > 0 ? path.substring(0, slash) : "/");
      if (found === void 0) return -1;
      idx = found;
    }
    const dir = this.readInode(idx);
    if (dir.type !== INODE_TYPE.DIRECTORY) return -1;
    if (dir.mtime === now && dir.ctime === now) return idx;
    dir.mtime = dir.ctime = now;
    this.dirTimesDirty.add(idx);
    this.dirTimesLatest = now;
    return idx;
  }
  /** Write the pending directory timestamps (the cached values) to the inode table. */
  persistDirTimes() {
    for (const idx of this.dirTimesDirty) {
      const dir = this.inodeCache.get(idx);
      if (!dir || dir.type !== INODE_TYPE.DIRECTORY) continue;
      this.dirTimesView.setFloat64(0, dir.mtime, true);
      this.dirTimesView.setFloat64(8, dir.ctime, true);
      this.handle.write(this.dirTimesBuf, { at: this.inodeTableOffset + idx * INODE_SIZE + INODE.MTIME });
    }
    this.dirTimesDirty.clear();
    this.dirTimesPersistedAt = this.dirTimesLatest;
  }
  readInode(idx) {
    const cached = this.inodeCache.get(idx);
    if (cached) return cached;
    this.handle.read(this.inodeBuf, { at: this.inodeTableOffset + idx * INODE_SIZE });
    const inode = decodeInode(this.inodeView, 0);
    this.inodeCache.set(idx, inode);
    return inode;
  }
  /** `movedFrom`: the old path of a directory whose contents have yet to follow it. */
  writeInode(idx, inode, movedFrom) {
    if (this.orphans.has(idx)) return;
    if (inode.type === INODE_TYPE.FREE) {
      this.inodeCache.delete(idx);
    } else {
      this.inodeCache.set(idx, inode);
    }
    const v = this.inodeView;
    v.setUint8(INODE.TYPE, inode.type);
    v.setUint8(INODE.FLAGS, 0);
    v.setUint16(INODE.MOVED_FROM_LENGTH, movedFrom?.length ?? 0, true);
    v.setUint32(INODE.PATH_OFFSET, inode.pathOffset, true);
    v.setUint16(INODE.PATH_LENGTH, inode.pathLength, true);
    v.setUint16(INODE.NLINK, inode.nlink, true);
    v.setUint32(INODE.MODE, inode.mode, true);
    v.setFloat64(INODE.SIZE, inode.size, true);
    v.setUint32(INODE.FIRST_BLOCK, movedFrom?.offset ?? inode.firstBlock, true);
    v.setUint32(INODE.BLOCK_COUNT, inode.blockCount, true);
    v.setFloat64(INODE.MTIME, inode.mtime, true);
    v.setFloat64(INODE.CTIME, inode.ctime, true);
    v.setFloat64(INODE.ATIME, inode.atime, true);
    v.setUint32(INODE.UID, inode.uid, true);
    v.setUint32(INODE.GID, inode.gid, true);
    const offset = this.inodeTableOffset + idx * INODE_SIZE;
    this.handle.write(this.inodeBuf, { at: offset });
  }
  // ========== Path table I/O ==========
  readPath(offset, length) {
    const buf = new Uint8Array(length);
    this.handle.read(buf, { at: this.pathTableOffset + offset });
    return decoder.decode(buf);
  }
  appendPath(path) {
    const bytes = encoder.encode(path);
    const offset = this.pathTableUsed;
    if (offset + bytes.byteLength > this.pathTableSize) {
      this.growPathTable(offset + bytes.byteLength);
    }
    this.handle.write(bytes, { at: this.pathTableOffset + offset });
    this.pathTableUsed += bytes.byteLength;
    return { offset, length: bytes.byteLength };
  }
  /** Make room in the path table for `needed` bytes in all. */
  growPathTable(needed) {
    const moving = this.dataOffset + this.totalBlocks * this.blockSize - this.bitmapOffset;
    const wanted = worthwhileGrowth(Math.max(this.pathTableSize, needed + INITIAL_PATH_TABLE_SIZE - this.pathTableSize), moving);
    const growth2 = Math.min(wanted, this.maxPathTable - this.pathTableSize);
    if (this.pathTableSize + growth2 < needed) {
      throw new Error(`ENOSPC: path table cannot hold ${needed} bytes (limit ${this.maxPathTable})`);
    }
    this.writeBack();
    growTable(this.handle, "paths", growth2);
    this.pathTableSize += growth2;
    this.bitmapOffset += growth2;
    this.dataOffset += growth2;
  }
  // ========== Bitmap I/O ==========
  // Write `length` zero bytes at absolute file offset `at` via a small
  // reusable scratch buffer. Used to materialize POSIX "holes" when a
  // write starts past the current file size — those bytes must read as
  // zeros rather than whatever stale data happened to live in the
  // underlying storage blocks.
  zeroFileRange(at, length, knownZeroFrom = Infinity) {
    if (length <= 0) return;
    const end = Math.min(at + length, knownZeroFrom);
    if (end <= at) return;
    const CHUNK = 4 * 1024 * 1024;
    const total = end - at;
    const zeros = new Uint8Array(Math.min(total, CHUNK));
    let written = 0;
    while (written < total) {
      const n = Math.min(CHUNK, total - written);
      const slice = n < zeros.length ? zeros.subarray(0, n) : zeros;
      this.handle.write(slice, { at: at + written });
      written += n;
    }
  }
  /**
   * Find and reserve `count` contiguous free blocks.
   *
   * Next-fit: the search resumes where the last allocation ended and wraps once, rather than
   * restarting at block 0 every time. Restarting meant each allocation first walked past every
   * block already in use, so creating files into a filling volume cost O(allocated) each and
   * O(n²) overall — measured at 8 µs per create on an empty volume rising to 16 µs by 16k files.
   * With a cursor, sequential allocation is O(count).
   *
   * Wrapping preserves the old guarantee that the volume only grows when no contiguous run
   * exists anywhere: the second pass covers everything below the cursor, extended by `count - 1`
   * so a run straddling the cursor is still found.
   */
  allocateBlocks(count) {
    if (count === 0) return 0;
    const start = this.findRun(count);
    if (start < 0) return this.growAndAllocate(count);
    return this.takeRun(start, count);
  }
  takeRun(start, count) {
    this.reserveBlocks(start, count);
    this.allocCursor = start + count >= this.totalBlocks ? 0 : start + count;
    return start;
  }
  reserveBlocks(start, count) {
    if (count === 0) return;
    this.freeBlocks -= setBits(this.bitmap, start, count);
    const lo = start >>> 3;
    const hi = start + count - 1 >>> 3;
    this.markBitmapDirty(lo, hi);
    if (lo < this.allocatedLo) this.allocatedLo = lo;
    if (hi > this.allocatedHi) this.allocatedHi = hi;
  }
  /**
   * Find blocks for new contents of a file, to be written while the old contents are still whole.
   *
   * That takes room for both at once. When there is none the volume is not grown for it (growing
   * while a synchronous caller waits is what deadlocks WebKit, see PREGROW_HEADROOM_BLOCKS): the
   * old blocks are then part of what may be used, and an interrupted write can leave the file with
   * some of its new bytes, as a write in place does on any filesystem.
   */
  allocateForReplacement(inode, count) {
    if (count === 0) return 0;
    let start = this.findRun(count);
    if (start < 0 && inode.blockCount > 0) {
      const { firstBlock, blockCount } = inode;
      if (count <= blockCount) return firstBlock;
      clearBits(this.bitmap, firstBlock, blockCount);
      start = this.findRun(count);
      setBits(this.bitmap, firstBlock, blockCount);
    }
    return start < 0 ? this.growAndAllocate(count) : this.takeRun(start, count);
  }
  /** Start of a free run of `count` blocks, searched from the cursor round, or -1. */
  findRun(count) {
    const start = this.scanForRun(this.allocCursor, this.totalBlocks, count);
    if (start >= 0 || this.allocCursor === 0) return start;
    return this.scanForRun(0, Math.min(this.allocCursor + count - 1, this.totalBlocks), count);
  }
  /**
   * First index in [from, to) starting a run of `count` free blocks, or -1.
   *
   * Fully-allocated bytes are skipped eight blocks at a time. That matters on a filling volume,
   * where the overwhelming majority of the bitmap the scan crosses is solid 0xFF.
   */
  scanForRun(from, to, count) {
    const bitmap = this.bitmap;
    let run = 0;
    let start = from;
    for (let i = from; i < to; i++) {
      if (run === 0 && (i & 7) === 0 && bitmap[i >>> 3] === 255) {
        i += 7;
        start = i + 1;
        continue;
      }
      if (bitmap[i >>> 3] >>> (i & 7) & 1) {
        run = 0;
        start = i + 1;
      } else if (++run === count) {
        return start;
      }
    }
    return -1;
  }
  /** Highest block count the reserved on-disk bitmap region can represent.
   *  The bitmap lives in [bitmapOffset, dataOffset); each byte covers 8 blocks.
   *  Growing past this would write bitmap bytes into the data region (silent
   *  corruption) — the bug fixed by reserving the region for maxBlocks at
   *  format. This is the authoritative ceiling for any layout, new or legacy. */
  bitmapCapacityBlocks() {
    return (this.dataOffset - this.bitmapOffset) * 8;
  }
  growAndAllocate(count) {
    const oldTotal = this.totalBlocks;
    const hardCap = Math.min(this.maxBlocks, this.bitmapCapacityBlocks());
    let newTotal = Math.max(oldTotal * 2, oldTotal + count);
    if (newTotal > hardCap) newTotal = hardCap;
    if (newTotal < oldTotal + count) {
      throw new Error(`ENOSPC: cannot allocate ${count} blocks (total ${oldTotal}, ceiling ${hardCap})`);
    }
    try {
      setFileSize(this.handle, this.dataOffset + newTotal * this.blockSize);
    } catch (err) {
      if (newTotal === oldTotal + count) throw err;
      newTotal = oldTotal + count;
      setFileSize(this.handle, this.dataOffset + newTotal * this.blockSize);
    }
    const addedBlocks = newTotal - oldTotal;
    const newBitmapSize = Math.ceil(newTotal / 8);
    const newBitmap = new Uint8Array(newBitmapSize);
    newBitmap.set(this.bitmap);
    this.bitmap = newBitmap;
    this.totalBlocks = newTotal;
    this.freeBlocks += addedBlocks;
    this.superblockDirty = true;
    this.reserveBlocks(oldTotal, count);
    return oldTotal;
  }
  blocksFreedsinceTrim = false;
  /** Give blocks up. Only once the inode that held them has been written without them. */
  freeBlockRange(start, count) {
    if (count === 0) return;
    this.freeBlocks += clearBits(this.bitmap, start, count);
    this.markBitmapDirty(start >>> 3, start + count - 1 >>> 3);
    this.blocksFreedsinceTrim = true;
  }
  /**
   * Point a file at `count` blocks from `first`, holding `size` bytes that are already written, and
   * give up the blocks it had and does not keep. The one way a file's contents move or change length.
   */
  setContents(idx, inode, first, count, size) {
    const { firstBlock: oldFirst, blockCount: oldCount } = inode;
    if (first !== oldFirst || count > oldCount) this.commitAllocations();
    inode.firstBlock = count === 0 ? 0 : first;
    inode.blockCount = count;
    inode.size = size;
    inode.mtime = inode.ctime = Date.now();
    this.writeInode(idx, inode);
    const oldEnd = oldFirst + oldCount;
    if (count === 0 || first >= oldEnd || first + count <= oldFirst) {
      this.freeBlockRange(oldFirst, oldCount);
    } else {
      this.freeBlockRange(oldFirst, Math.max(0, first - oldFirst));
      this.freeBlockRange(first + count, Math.max(0, oldEnd - (first + count)));
    }
  }
  /** Move a file's bytes to a run of `count` free blocks, for the caller to add to; returns its start. */
  copyToLargerRun(inode, count) {
    const first = this.allocateBlocks(count);
    copyWithin(this.handle, this.blockAt(inode.firstBlock), this.blockAt(first), inode.size);
    return first;
  }
  blockAt(block) {
    return this.dataOffset + block * this.blockSize;
  }
  // ========== Inode allocation ==========
  findFreeInode() {
    for (let i = this.freeInodeHint; i < this.inodeCount; i++) {
      if (this.inodeCache.has(i)) continue;
      const offset = this.inodeTableOffset + i * INODE_SIZE;
      const typeBuf = new Uint8Array(1);
      this.handle.read(typeBuf, { at: offset });
      if (typeBuf[0] === INODE_TYPE.FREE) {
        this.freeInodeHint = i + 1;
        return i;
      }
    }
    const idx = this.growInodeTable();
    this.freeInodeHint = idx + 1;
    return idx;
  }
  growInodeTable() {
    const oldCount = this.inodeCount;
    const moving = this.dataOffset + this.totalBlocks * this.blockSize - this.pathTableOffset;
    const wanted = Math.ceil(worthwhileGrowth(oldCount * INODE_SIZE, moving) / INODE_SIZE);
    const newCount = Math.min(oldCount + wanted, this.maxInodes);
    if (newCount <= oldCount) throw new Error(`ENOSPC: no free inode (limit ${this.maxInodes})`);
    const growth2 = (newCount - oldCount) * INODE_SIZE;
    this.writeBack();
    growTable(this.handle, "inodes", growth2);
    this.pathTableOffset += growth2;
    this.bitmapOffset += growth2;
    this.dataOffset += growth2;
    this.inodeCount = newCount;
    const nameParent = new Int32Array(newCount);
    nameParent.set(this.nameParent.subarray(0, Math.min(this.nameParent.length, newCount)));
    this.nameParent = nameParent;
    return oldCount;
  }
  // ========== Data I/O ==========
  readData(firstBlock, blockCount, size) {
    const buf = new Uint8Array(size);
    const offset = this.dataOffset + firstBlock * this.blockSize;
    this.handle.read(buf, { at: offset });
    return buf;
  }
  writeData(firstBlock, data) {
    const offset = this.dataOffset + firstBlock * this.blockSize;
    this.handle.write(data, { at: offset });
  }
  // ========== Path resolution ==========
  resolvePath(path, depth = 0) {
    if (depth === 0) this.symlinkLoopDetected = false;
    if (depth > MAX_SYMLINK_DEPTH) {
      this.symlinkLoopDetected = true;
      return void 0;
    }
    const idx = this.pathIndex.get(path);
    if (idx === void 0) {
      return this.resolvePathComponents(path, true, depth);
    }
    const inode = this.readInode(idx);
    if (inode.type === INODE_TYPE.SYMLINK) {
      const target = decoder.decode(this.readData(inode.firstBlock, inode.blockCount, inode.size));
      const resolved = target.startsWith("/") ? target : this.resolveRelative(path, target);
      return this.resolvePath(resolved, depth + 1);
    }
    return idx;
  }
  /** Resolve symlinks in intermediate path components */
  resolvePathComponents(path, followLast = true, depth = 0) {
    const result = this.resolvePathFull(path, followLast, depth);
    return result?.idx;
  }
  /**
   * Resolve a path following symlinks, returning both the inode index AND the
   * fully resolved path. This is needed by readdir: when listing a symlinked
   * directory, we must search for children under the resolved target path
   * (where files actually exist in pathIndex), not under the symlink path.
   */
  resolvePathFull(path, followLast = true, depth = 0) {
    if (depth === 0) this.symlinkLoopDetected = false;
    if (depth > MAX_SYMLINK_DEPTH) {
      this.symlinkLoopDetected = true;
      return void 0;
    }
    const parts = path.split("/").filter(Boolean);
    let current = "/";
    for (let i = 0; i < parts.length; i++) {
      const isLast = i === parts.length - 1;
      current = current === "/" ? "/" + parts[i] : current + "/" + parts[i];
      const idx = this.pathIndex.get(current);
      if (idx === void 0) return void 0;
      const inode = this.readInode(idx);
      if (inode.type === INODE_TYPE.SYMLINK && (!isLast || followLast)) {
        const target = decoder.decode(this.readData(inode.firstBlock, inode.blockCount, inode.size));
        const resolved = target.startsWith("/") ? target : this.resolveRelative(current, target);
        if (isLast) {
          return this.resolvePathFull(resolved, true, depth + 1);
        }
        const remaining = parts.slice(i + 1).join("/");
        const newPath = resolved + (remaining ? "/" + remaining : "");
        return this.resolvePathFull(newPath, followLast, depth + 1);
      }
    }
    const finalIdx = this.pathIndex.get(current);
    if (finalIdx === void 0) return void 0;
    return { idx: finalIdx, resolvedPath: current };
  }
  /**
   * Follow a symlink chain to the path a *create* should land on.
   *
   * `resolvePathFull` gives up when the final target does not exist, which is exactly the
   * dangling-link case: `writeFileSync('/link', …)` where `/link` → `t3` and `t3` is absent.
   * Callers then created a file at `/link` itself, destroying the symlink — Node follows the
   * link and creates `/t3`, leaving the link intact.
   *
   * Returns `path` unchanged when it is not a symlink, so callers on the common path pay a
   * single Map lookup, and `null` when the chain exceeds MAX_SYMLINK_DEPTH — a cycle, which
   * callers must report as ELOOP rather than writing to wherever the walk happened to stop.
   */
  resolveDanglingLink(path, depth = 0) {
    if (depth > MAX_SYMLINK_DEPTH) return null;
    const idx = this.pathIndex.get(path);
    if (idx === void 0) return path;
    const inode = this.readInode(idx);
    if (inode.type !== INODE_TYPE.SYMLINK) return path;
    const target = decoder.decode(this.readData(inode.firstBlock, inode.blockCount, inode.size));
    const resolved = target.startsWith("/") ? target : this.resolveRelative(path, target);
    return this.resolveDanglingLink(resolved, depth + 1);
  }
  resolveRelative(from, target) {
    const dir = from.substring(0, from.lastIndexOf("/")) || "/";
    const parts = (dir + "/" + target).split("/").filter(Boolean);
    const resolved = [];
    for (const p of parts) {
      if (p === ".") continue;
      if (p === "..") {
        resolved.pop();
        continue;
      }
      resolved.push(p);
    }
    return "/" + resolved.join("/");
  }
  // ========== Core inode creation helper ==========
  createInode(path, type, mode, size, data) {
    const prepared = this.prepareInode(path, type, mode, size, data);
    this.commitAllocations();
    return this.publishInode(prepared);
  }
  /** Write everything a new inode will refer to. Until it is published nothing refers to any of it. */
  prepareInode(path, type, mode, size, data) {
    const idx = this.findFreeInode();
    const { offset: pathOffset, length: pathLength } = this.appendPath(path);
    const now = Date.now();
    let firstBlock = 0;
    let blockCount = 0;
    if (data && data.byteLength > 0) {
      blockCount = Math.ceil(data.byteLength / this.blockSize);
      firstBlock = this.allocateBlocks(blockCount);
      this.writeData(firstBlock, data);
    }
    const inode = {
      type,
      pathOffset,
      pathLength,
      nlink: type === INODE_TYPE.DIRECTORY ? 2 : 1,
      mode,
      size,
      firstBlock,
      blockCount,
      mtime: now,
      ctime: now,
      atime: now,
      uid: this.processUid,
      gid: this.processGid
    };
    return { idx, path, inode };
  }
  publishInode({ idx, path, inode }) {
    const knownParentIdx = path === this.parentHintPath && this.pathIndexGen === this.parentHintGen ? this.parentHintIdx : -1;
    this.parentHintPath = null;
    this.writeInode(idx, inode);
    this.setPathIndex(path, idx);
    this.pathIndexGen++;
    this.nameParent[idx] = this.touchParentDir(path, inode.mtime, knownParentIdx) + 1;
    return idx;
  }
  // ========== Hard links ==========
  /**
   * Create the on-disk record for a second name.
   *
   * Unlike {@link createInode} this does NOT register the path against the entry it
   * writes: the name has to resolve to `targetIdx`, so the caller sets the path index.
   * The entry carries no metadata of its own — mode, size, ownership and timestamps all
   * belong to the target and are read through it — so only the path and the target
   * pointer are meaningful.
   */
  createLinkInode(path, targetIdx) {
    const idx = this.findFreeInode();
    const { offset: pathOff, length: pathLen } = this.appendPath(path);
    const now = Date.now();
    const inode = {
      type: INODE_TYPE.HARDLINK,
      pathOffset: pathOff,
      pathLength: pathLen,
      nlink: 1,
      mode: 0,
      size: 0,
      firstBlock: targetIdx,
      // INODE.LINK_TARGET
      blockCount: 0,
      mtime: now,
      ctime: now,
      atime: now,
      uid: this.processUid,
      gid: this.processGid
    };
    this.commitAllocations();
    this.writeInode(idx, inode);
    return idx;
  }
  trackLinkPath(targetIdx, linkPath) {
    let paths = this.linkPathsByTarget.get(targetIdx);
    if (!paths) {
      paths = /* @__PURE__ */ new Set();
      this.linkPathsByTarget.set(targetIdx, paths);
    }
    paths.add(linkPath);
  }
  untrackLinkPath(targetIdx, linkPath) {
    const paths = this.linkPathsByTarget.get(targetIdx);
    if (!paths) return;
    paths.delete(linkPath);
    if (paths.size === 0) this.linkPathsByTarget.delete(targetIdx);
  }
  /**
   * How many names reach this inode: the one it stores itself, plus every hard link.
   *
   * This is what `stat` reports as `nlink`, in preference to the stored NLINK field.
   * Deriving it means the count cannot drift from the names that actually exist, and it
   * corrects volumes written before links were real — where `link()` copied the file and
   * stamped `nlink: 2` on two inodes that were never related.
   */
  nameCount(idx) {
    if (this.orphans.has(idx)) return 0;
    return 1 + (this.linkPathsByTarget.get(idx)?.size ?? 0);
  }
  /** Mark an inode slot free and make it available to the next allocation. */
  releaseInode(idx, inode) {
    inode.type = INODE_TYPE.FREE;
    this.writeInode(idx, inode);
    this.nameParent[idx] = 0;
    if (idx < this.freeInodeHint) this.freeInodeHint = idx;
  }
  /**
   * Remove ONE name for `idx`, freeing exactly what that name owned.
   *
   * Every path that destroys a directory entry — `unlink`, the target-replacement and
   * descendant sweeps in `rename`, recursive `rmdir` — goes through here, because
   * "free the blocks and mark the inode free" is only correct for the *last* name. With
   * hard links there are three cases:
   *
   *  - the name is a hard link → free the link entry alone; the file is untouched;
   *  - the name is the one the inode stores, and links remain → promote a link to be
   *    the inode's own name (the inode adopts its path, that link entry is freed), so
   *    the data keeps a name that still resolves after a remount;
   *  - it was the last name → free the data blocks and the inode.
   *
   * The decision is made from the link registry rather than the stored `nlink`, so a
   * stale or bogus count on an old volume can neither leak blocks nor free live ones.
   *
   * The caller still owns `pathIndexGen++` and `commitPending()` — one bump and one
   * commit per logical operation, not per name.
   */
  removeName(path, idx) {
    const linkIdx = this.linkInodes.size === 0 ? void 0 : this.linkInodes.get(path);
    if (linkIdx !== void 0) {
      this.linkInodes.delete(path);
      this.untrackLinkPath(idx, path);
      this.releaseInode(linkIdx, this.readInode(linkIdx));
      const target = this.readInode(idx);
      target.nlink = this.nameCount(idx);
      target.ctime = Date.now();
      this.writeInode(idx, target);
      this.deletePathIndex(path);
      return;
    }
    const inode = this.readInode(idx);
    const links = this.linkPathsByTarget.size === 0 ? void 0 : this.linkPathsByTarget.get(idx);
    if (links && links.size > 0) {
      const promoted = links.values().next().value;
      const promotedLinkIdx = this.linkInodes.get(promoted);
      this.nameParent[idx] = this.nameParent[promotedLinkIdx];
      this.linkInodes.delete(promoted);
      this.untrackLinkPath(idx, promoted);
      const link = this.readInode(promotedLinkIdx);
      inode.pathOffset = link.pathOffset;
      inode.pathLength = link.pathLength;
      inode.nlink = this.nameCount(idx);
      inode.ctime = Date.now();
      this.writeInode(idx, inode);
      this.releaseInode(promotedLinkIdx, link);
      this.deletePathIndex(path);
      return;
    }
    inode.nlink = 0;
    if (this.isOpen(idx)) {
      const open = { ...inode };
      this.writeInode(idx, { ...inode, type: INODE_TYPE.FREE });
      this.inodeCache.set(idx, open);
      this.orphans.add(idx);
    } else {
      this.releaseInode(idx, inode);
      this.freeBlockRange(inode.firstBlock, inode.blockCount);
    }
    this.deletePathIndex(path);
  }
  /**
   * Give the directory entry `oldPath` the path at `to`, on disk: in whichever inode owns the name,
   * the hard-link entry if it is a second name, otherwise the inode itself. Renaming a link must not
   * touch the file it names, and renaming the file must not disturb the links pointing at it.
   */
  writeNewPath(oldPath, idx, to, ctimeNow, movedFrom) {
    const ownerIdx = this.nameSlot(oldPath, idx);
    const owner = this.readInode(ownerIdx);
    owner.pathOffset = to.offset;
    owner.pathLength = to.length;
    if (ctimeNow) owner.ctime = ctimeNow;
    this.writeInode(ownerIdx, owner, movedFrom);
  }
  /** The same move in memory: the path index and the link registry. `newPath` must be free. */
  moveName(oldPath, newPath, idx) {
    const linkIdx = this.linkInodes.size === 0 ? void 0 : this.linkInodes.get(oldPath);
    if (linkIdx !== void 0) {
      this.linkInodes.delete(oldPath);
      this.linkInodes.set(newPath, linkIdx);
      this.untrackLinkPath(idx, oldPath);
      this.trackLinkPath(idx, newPath);
    }
    this.deletePathIndex(oldPath);
    this.setPathIndex(newPath, idx);
  }
  /**
   * Everything a directory rename does after the directory itself: remove what the old directory at
   * `to` still holds, and move what is under `from` along.
   *
   * Every entry stores its full path, so this is one write per entry, and a tab can go away among
   * them. The directory's own record, written first, therefore says where it came from until this is
   * done, and the next mount calls this again for whatever is left. Paths are only ever appended to
   * the path table, so an entry under `to` whose path lies before the directory's own was there
   * before the rename, and one behind it has already been moved.
   */
  completeDirectoryMove(dirIdx, from, to) {
    const dir = this.readInode(dirIdx);
    const oldPrefix = from + "/";
    const newPrefix = to + "/";
    if (this.hasDescendants(to)) {
      const replaced = [];
      for (const [path, idx] of this.pathIndex) {
        if (path.startsWith(newPrefix) && this.readInode(this.nameSlot(path, idx)).pathOffset < dir.pathOffset) replaced.push(path);
      }
      for (const path of replaced) this.removeName(path, this.pathIndex.get(path));
    }
    const moving = [];
    for (const [path, idx] of this.pathIndex) {
      if (path.startsWith(oldPrefix)) moving.push({ path, idx, to: this.appendPath(to + path.substring(from.length)) });
    }
    this.commitAllocations();
    for (const { path, idx, to: ref } of moving) {
      const newPath = to + path.substring(from.length);
      const there = this.pathIndex.get(newPath);
      if (there !== void 0) this.removeName(newPath, there);
      this.writeNewPath(path, idx, ref, 0);
      this.moveName(path, newPath, idx);
    }
    this.pathIndexGen++;
    this.writeInode(dirIdx, dir);
  }
  /**
   * Every OTHER name that reaches the same inode as `path`.
   *
   * Empty for the overwhelmingly common case of a file with one name, and answered
   * from a single map probe in that case. The OPFS mirror needs it: a write through
   * one name changes the bytes behind all of them, but OPFS has no hard links, so each
   * name is a separate file over there and has to be re-mirrored.
   */
  linkNamesFor(path) {
    if (this.linkPathsByTarget.size === 0) return [];
    path = this.normalizePath(path);
    const idx = this.pathIndex.get(path);
    if (idx === void 0) return [];
    const links = this.linkPathsByTarget.get(idx);
    if (!links || links.size === 0) return [];
    const names = [];
    const inode = this.readInode(idx);
    const primary = this.readPath(inode.pathOffset, inode.pathLength);
    if (primary !== path) names.push(primary);
    for (const link of links) if (link !== path) names.push(link);
    return names;
  }
  // ========== Public API — called by server worker dispatch ==========
  /** Normalize a path: ensure leading /, resolve . and .. */
  normalizePath(p) {
    if (p.charCodeAt(0) !== 47) p = "/" + p;
    if (p.length === 1) return p;
    if (p.indexOf("/.") === -1 && p.indexOf("//") === -1 && p.charCodeAt(p.length - 1) !== 47) {
      return p;
    }
    const parts = p.split("/").filter(Boolean);
    const resolved = [];
    for (const part of parts) {
      if (part === ".") continue;
      if (part === "..") {
        resolved.pop();
        continue;
      }
      resolved.push(part);
    }
    return "/" + resolved.join("/");
  }
  // ---- READ ----
  read(path) {
    const t0 = this.debug ? performance.now() : 0;
    path = this.normalizePath(path);
    let idx = this.pathIndex.get(path);
    if (idx !== void 0) {
      const inode2 = this.inodeCache.get(idx);
      if (inode2) {
        if (inode2.type === INODE_TYPE.SYMLINK) {
          idx = this.resolvePathComponents(path, true);
        } else if (inode2.type === INODE_TYPE.DIRECTORY) {
          return { status: CODE_TO_STATUS.EISDIR, data: null };
        } else {
          const data2 = inode2.size > 0 ? this.readData(inode2.firstBlock, inode2.blockCount, inode2.size) : new Uint8Array(0);
          if (this.debug) {
            const t1 = performance.now();
            console.log(`[VFS read] path=${path} size=${inode2.size} TOTAL=${(t1 - t0).toFixed(3)}ms (fast)`);
          }
          return { status: 0, data: data2 };
        }
      }
    }
    if (idx === void 0) idx = this.resolvePathComponents(path, true);
    if (idx === void 0) return { status: this.resolveFailureStatus(), data: null };
    const inode = this.readInode(idx);
    if (inode.type === INODE_TYPE.DIRECTORY) return { status: CODE_TO_STATUS.EISDIR, data: null };
    const data = inode.size > 0 ? this.readData(inode.firstBlock, inode.blockCount, inode.size) : new Uint8Array(0);
    if (this.debug) {
      const t1 = performance.now();
      console.log(`[VFS read] path=${path} size=${inode.size} TOTAL=${(t1 - t0).toFixed(3)}ms (slow path)`);
    }
    return { status: 0, data };
  }
  /**
   * The file a write to `path` lands in: an existing one (`idx`), or the path to create. Neither is
   * a directory.
   */
  resolveWriteTarget(path) {
    const parentStatus = this.ensureParent(path);
    if (parentStatus !== 0) return { status: parentStatus, path };
    let idx = this.resolvePathComponents(path, true);
    if (idx === void 0) {
      const linkTarget = this.resolveDanglingLink(path);
      if (linkTarget === null) return { status: CODE_TO_STATUS.ELOOP, path };
      if (linkTarget !== path) {
        path = linkTarget;
        const targetParentStatus = this.ensureParent(path);
        if (targetParentStatus !== 0) return { status: targetParentStatus, path };
        idx = this.resolvePathComponents(path, true);
      }
    }
    const isDirectory = idx === void 0 ? this.isImplicitDirectory(path) : this.readInode(idx).type === INODE_TYPE.DIRECTORY;
    return { status: isDirectory ? CODE_TO_STATUS.EISDIR : 0, path, idx };
  }
  // ---- WRITE ----
  write(path, data, flags = 0) {
    const t0 = this.debug ? performance.now() : 0;
    path = this.normalizePath(path);
    const t1 = this.debug ? performance.now() : 0;
    const target = this.resolveWriteTarget(path);
    if (target.status !== 0) return { status: target.status };
    path = target.path;
    const existingIdx = target.idx;
    const t3 = this.debug ? performance.now() : 0;
    let tAlloc = t3, tData = t3, tInode = t3;
    if (existingIdx !== void 0) {
      const inode = this.readInode(existingIdx);
      const neededBlocks = Math.ceil(data.byteLength / this.blockSize);
      const first = this.allocateForReplacement(inode, neededBlocks);
      tAlloc = this.debug ? performance.now() : 0;
      if (neededBlocks > 0) this.writeData(first, data);
      tData = this.debug ? performance.now() : 0;
      this.setContents(existingIdx, inode, first, neededBlocks, data.byteLength);
      tInode = this.debug ? performance.now() : 0;
    } else {
      const mode = DEFAULT_FILE_MODE & ~(this.umask & 511);
      this.createInode(path, INODE_TYPE.FILE, mode, data.byteLength, data);
      tAlloc = this.debug ? performance.now() : 0;
      tData = tAlloc;
      tInode = tAlloc;
    }
    this.commitPending();
    if (flags & 1) this.flush();
    const tFlush = this.debug ? performance.now() : 0;
    if (this.debug) {
      const existing = existingIdx !== void 0;
      console.log(`[VFS write] path=${path} size=${data.byteLength} ${existing ? "UPDATE" : "CREATE"} normalize=${(t1 - t0).toFixed(3)}ms resolve=${(t3 - t1).toFixed(3)}ms alloc=${(tAlloc - t3).toFixed(3)}ms data=${(tData - tAlloc).toFixed(3)}ms inode=${(tInode - tData).toFixed(3)}ms flush=${(tFlush - tInode).toFixed(3)}ms TOTAL=${(tFlush - t0).toFixed(3)}ms`);
    }
    return { status: 0 };
  }
  // ---- APPEND ----
  append(path, data) {
    path = this.normalizePath(path);
    const existingIdx = this.resolvePathComponents(path, true);
    if (existingIdx === void 0) {
      return this.write(path, data);
    }
    const inode = this.readInode(existingIdx);
    if (inode.type === INODE_TYPE.DIRECTORY) return { status: CODE_TO_STATUS.EISDIR };
    const combinedSize = inode.size + data.byteLength;
    const neededBlocks = Math.ceil(combinedSize / this.blockSize);
    if (neededBlocks <= inode.blockCount) {
      this.handle.write(data, { at: this.dataOffset + inode.firstBlock * this.blockSize + inode.size });
      this.setContents(existingIdx, inode, inode.firstBlock, inode.blockCount, combinedSize);
      this.commitPending();
      return { status: 0 };
    }
    const first = this.copyToLargerRun(inode, neededBlocks);
    this.handle.write(data, { at: this.blockAt(first) + inode.size });
    this.setContents(existingIdx, inode, first, neededBlocks, combinedSize);
    this.commitPending();
    return { status: 0 };
  }
  // ---- UNLINK ----
  unlink(path) {
    if (!path) return { status: CODE_TO_STATUS.ENOENT };
    const trailingSlash = path.length > 1 && (path.endsWith("/") || path.endsWith("/."));
    path = this.normalizePath(path);
    const idx = this.pathIndex.get(path);
    if (idx === void 0) {
      if (trailingSlash && this.isImplicitDirectory(path)) return { status: CODE_TO_STATUS.EISDIR };
      return { status: CODE_TO_STATUS.ENOENT };
    }
    const inode = this.readInode(idx);
    if (inode.type === INODE_TYPE.DIRECTORY) return { status: CODE_TO_STATUS.EISDIR };
    if (trailingSlash) return { status: CODE_TO_STATUS.ENOTDIR };
    const parentIdx = this.nameParent[this.nameSlot(path, idx)] - 1;
    this.removeName(path, idx);
    this.pathIndexGen++;
    this.touchParentDir(path, Date.now(), parentIdx);
    this.commitPending();
    return { status: 0 };
  }
  // ---- STAT ----
  stat(path) {
    path = this.normalizePath(path);
    const idx = this.resolvePathComponents(path, true);
    if (idx === void 0) {
      const failure = this.resolveFailureStatus();
      if (this.isImplicitDirectory(path)) {
        return this.encodeImplicitDirStatResponse(path);
      }
      return { status: failure, data: null };
    }
    return this.encodeStatResponse(idx);
  }
  // ---- LSTAT (no symlink follow for the FINAL component) ----
  lstat(path) {
    path = this.normalizePath(path);
    let idx = this.resolvePathComponents(path, false);
    if (idx === void 0) {
      idx = this.resolvePathComponents(path, true);
      if (idx === void 0) {
        if (this.isImplicitDirectory(path)) {
          return this.encodeImplicitDirStatResponse(path);
        }
        return { status: CODE_TO_STATUS.ENOENT, data: null };
      }
    }
    return this.encodeStatResponse(idx);
  }
  encodeStatResponse(idx) {
    const inode = this.readInode(idx);
    const nlink = inode.type === INODE_TYPE.DIRECTORY ? 2 + this.countSubdirectories(this.readPath(inode.pathOffset, inode.pathLength)) : this.nameCount(idx);
    const buf = new Uint8Array(53);
    const view = new DataView(buf.buffer);
    view.setUint8(0, inode.type);
    view.setUint32(1, inode.mode, true);
    view.setFloat64(5, inode.size, true);
    view.setFloat64(13, inode.mtime, true);
    view.setFloat64(21, inode.ctime, true);
    view.setFloat64(29, inode.atime, true);
    view.setUint32(37, inode.uid, true);
    view.setUint32(41, inode.gid, true);
    view.setUint32(45, idx, true);
    view.setUint32(49, nlink, true);
    return { status: 0, data: buf };
  }
  // ---- MKDIR ----
  /**
   * mkdir(2). `reqMode` is the caller's requested permission mode; the umask is subtracted from it
   * here exactly as the kernel does. It defaults to 0o777 so an omitted mode still lands on the
   * historical 0o755 under the default 0o022 umask.
   *
   * Honouring the mode is not cosmetic: software that creates a private directory and then stats it
   * back treats a widened mode as a security failure and aborts. Chrome's ProcessSingleton is the
   * canonical case — it mkdtemp()s its socket directory and CHECKs that the mode is exactly 0700,
   * killing the browser at startup when the filesystem silently returns 0755.
   */
  mkdir(path, flags = 0, reqMode = 511) {
    path = this.normalizePath(path);
    const recursive = (flags & 1) !== 0;
    if (recursive) {
      return this.mkdirRecursive(path, reqMode);
    }
    if (this.pathIndex.has(path) || this.isImplicitDirectory(path)) {
      return { status: CODE_TO_STATUS.EEXIST, data: null };
    }
    const parentStatus = this.ensureParent(path);
    if (parentStatus !== 0) return { status: parentStatus, data: null };
    this.createInode(path, INODE_TYPE.DIRECTORY, this.dirModeFor(reqMode), 0);
    this.commitPending();
    return { status: 0, data: null };
  }
  /** Permission bits a new directory gets: the request minus the umask, plus the S_IFDIR type. */
  dirModeFor(reqMode) {
    return S_IFDIR | reqMode & 4095 & ~(this.umask & 511);
  }
  /** Same, for a newly created regular file. Node's open defaults reqMode to 0o666 → 0o644. */
  fileModeFor(reqMode) {
    return S_IFREG | reqMode & 4095 & ~(this.umask & 511);
  }
  mkdirRecursive(path, reqMode = 511) {
    const parts = path.split("/").filter(Boolean);
    let current = "";
    const missing = [];
    let parentIdx = -1;
    for (const part of parts) {
      current += "/" + part;
      if (this.pathIndex.has(current)) {
        const idx = this.pathIndex.get(current);
        const inode = this.readInode(idx);
        if (inode.type !== INODE_TYPE.DIRECTORY) {
          return { status: CODE_TO_STATUS.ENOTDIR, data: null };
        }
        parentIdx = idx;
        continue;
      }
      missing.push(this.prepareInode(current, INODE_TYPE.DIRECTORY, this.dirModeFor(reqMode), 0));
    }
    if (missing.length) this.commitAllocations();
    for (const dir of missing) {
      if (parentIdx >= 0) {
        this.parentHintPath = dir.path;
        this.parentHintIdx = parentIdx;
        this.parentHintGen = this.pathIndexGen;
      }
      parentIdx = this.publishInode(dir);
    }
    this.commitPending();
    return { status: 0, data: missing.length ? encoder.encode(missing[0].path) : null };
  }
  // ---- RMDIR ----
  rmdir(path, flags = 0) {
    if (!path) return { status: CODE_TO_STATUS.ENOENT };
    if (path === "." || path.endsWith("/.")) return { status: CODE_TO_STATUS.EINVAL };
    path = this.normalizePath(path);
    const recursive = (flags & 1) !== 0;
    const idx = this.pathIndex.get(path);
    if (idx === void 0) {
      if (this.isImplicitDirectory(path)) {
        const children2 = this.getDirectChildrenWithImplicit(path);
        if (children2.length > 0) {
          if (!recursive) return { status: CODE_TO_STATUS.ENOTEMPTY };
          for (const desc of this.getAllDescendants(path)) {
            this.removeName(desc, this.pathIndex.get(desc));
          }
          this.pathIndexGen++;
          this.commitPending();
        }
        return { status: 0 };
      }
      return { status: CODE_TO_STATUS.ENOENT };
    }
    const inode = this.readInode(idx);
    if (inode.type !== INODE_TYPE.DIRECTORY) return { status: CODE_TO_STATUS.ENOTDIR };
    const children = this.getDirectChildren(path);
    if (children.length > 0) {
      if (!recursive) return { status: CODE_TO_STATUS.ENOTEMPTY };
      for (const child of this.getAllDescendants(path)) {
        this.removeName(child, this.pathIndex.get(child));
      }
    }
    if (path === "/") {
      this.pathIndexGen++;
      this.commitPending();
      return { status: 0 };
    }
    const parentIdx = this.nameParent[idx] - 1;
    this.removeName(path, idx);
    this.pathIndexGen++;
    this.touchParentDir(path, Date.now(), parentIdx);
    this.commitPending();
    return { status: 0 };
  }
  // ---- READDIR ----
  readdir(path, flags = 0) {
    path = this.normalizePath(path);
    const resolved = this.resolvePathFull(path, true);
    let effectiveDirPath;
    if (resolved) {
      const inode = this.readInode(resolved.idx);
      if (inode.type !== INODE_TYPE.DIRECTORY) return { status: CODE_TO_STATUS.ENOTDIR, data: null };
      effectiveDirPath = resolved.resolvedPath;
    } else if (this.isImplicitDirectory(path)) {
      effectiveDirPath = path;
    } else {
      return { status: CODE_TO_STATUS.ENOENT, data: null };
    }
    const withFileTypes = (flags & 1) !== 0;
    if (withFileTypes) {
      this.ensureChildIndex();
      const typedNames = this.childIndex.get(effectiveDirPath);
      if (!typedNames) return { status: 0, data: new Uint8Array([0, 0, 0, 0]) };
      const names2 = [...typedNames.keys()].sort();
      const prefix = effectiveDirPath === "/" ? "/" : effectiveDirPath + "/";
      let capacity2 = 4;
      for (const name of names2) capacity2 += 3 + name.length * 3;
      const buf2 = new Uint8Array(capacity2);
      const view2 = new DataView(buf2.buffer);
      view2.setUint32(0, names2.length, true);
      let offset2 = 4;
      for (const name of names2) {
        const { written } = encoder.encodeInto(name, buf2.subarray(offset2 + 2));
        view2.setUint16(offset2, written, true);
        offset2 += 2 + written;
        const childIdx = this.pathIndex.get(prefix + name);
        buf2[offset2++] = childIdx === void 0 ? INODE_TYPE.DIRECTORY : this.readInode(childIdx).type;
      }
      return { status: 0, data: buf2.subarray(0, offset2) };
    }
    this.ensureChildIndex();
    const childNames = this.childIndex.get(effectiveDirPath);
    if (!childNames) return { status: 0, data: new Uint8Array([0, 0, 0, 0]) };
    const names = [...childNames.keys()].sort();
    let capacity = 4;
    for (const name of names) capacity += 2 + name.length * 3;
    const buf = new Uint8Array(capacity);
    const view = new DataView(buf.buffer);
    view.setUint32(0, names.length, true);
    let offset = 4;
    for (const name of names) {
      const { written } = encoder.encodeInto(name, buf.subarray(offset + 2));
      view.setUint16(offset, written, true);
      offset += 2 + written;
    }
    return { status: 0, data: buf.subarray(0, offset) };
  }
  // ---- RENAME ----
  /**
   * `replaceContents` is what builds before 4.3.8 did when a directory was renamed onto one that is
   * not empty: everything in it was deleted. rename(2) and node refuse, and so does every caller now.
   * It remains because a volume can still arrive with such a rename half done, which a mount
   * completes ({@link completeDirectoryMove}), and the crash tests have to be able to make one.
   */
  rename(oldPath, newPath, replaceContents = false) {
    if (!oldPath || !newPath) return { status: CODE_TO_STATUS.ENOENT };
    const dstTrailingSlash = newPath.length > 1 && (newPath.endsWith("/") || newPath.endsWith("/."));
    oldPath = this.normalizePath(oldPath);
    newPath = this.normalizePath(newPath);
    const idx = this.pathIndex.get(oldPath);
    if (idx === void 0) return { status: CODE_TO_STATUS.ENOENT };
    if (dstTrailingSlash && this.readInode(idx).type !== INODE_TYPE.DIRECTORY) {
      const dstIdx = this.pathIndex.get(newPath);
      if (dstIdx === void 0 && !this.isImplicitDirectory(newPath)) {
        return { status: CODE_TO_STATUS.ENOENT };
      }
      if (dstIdx !== void 0 && this.readInode(dstIdx).type !== INODE_TYPE.DIRECTORY) {
        return { status: CODE_TO_STATUS.ENOTDIR };
      }
      return { status: CODE_TO_STATUS.EISDIR };
    }
    if (oldPath === newPath) return { status: 0 };
    if (this.pathIndex.get(newPath) === idx) return { status: 0 };
    if (this.readInode(idx).type === INODE_TYPE.DIRECTORY) {
      if (isUnder(newPath, oldPath)) return { status: CODE_TO_STATUS.EINVAL };
      if (isUnder(oldPath, newPath)) return { status: CODE_TO_STATUS.ENOTEMPTY };
    }
    const parentStatus = this.ensureParent(newPath);
    if (parentStatus !== 0) return { status: parentStatus };
    const newParentIdx = this.takeParentHint(newPath);
    const existingIdx = this.pathIndex.get(newPath);
    const targetIsImplicitDir = existingIdx === void 0 && this.isImplicitDirectory(newPath);
    if (existingIdx !== void 0 || targetIsImplicitDir) {
      const srcIsDir = this.readInode(idx).type === INODE_TYPE.DIRECTORY;
      const dstIsDir = targetIsImplicitDir || existingIdx !== void 0 && this.readInode(existingIdx).type === INODE_TYPE.DIRECTORY;
      if (srcIsDir && !dstIsDir) return { status: CODE_TO_STATUS.ENOTDIR };
      if (!srcIsDir && dstIsDir) return { status: CODE_TO_STATUS.EISDIR };
      if (dstIsDir && !replaceContents && this.hasDescendants(newPath)) return { status: CODE_TO_STATUS.ENOTEMPTY };
    }
    const inode = this.readInode(idx);
    const slot = this.nameSlot(oldPath, idx);
    const oldParentIdx = this.nameParent[slot] - 1;
    const now = Date.now();
    const contentsMove = inode.type === INODE_TYPE.DIRECTORY && (this.hasDescendants(oldPath) || this.hasDescendants(newPath));
    const oldRef = { offset: inode.pathOffset, length: inode.pathLength };
    const newRef = this.appendPath(newPath);
    this.commitAllocations();
    this.writeNewPath(oldPath, idx, newRef, now, contentsMove ? oldRef : void 0);
    if (existingIdx !== void 0) this.removeName(newPath, existingIdx);
    this.moveName(oldPath, newPath, idx);
    this.pathIndexGen++;
    if (contentsMove) this.completeDirectoryMove(idx, oldPath, newPath);
    this.nameParent[slot] = this.touchRenameDirs(oldPath, newPath, now, newParentIdx, oldParentIdx) + 1;
    this.commitPending();
    return { status: 0 };
  }
  // ---- EXISTS ----
  exists(path) {
    path = this.normalizePath(path);
    const idx = this.resolvePathComponents(path, true);
    const buf = new Uint8Array(1);
    buf[0] = idx !== void 0 || this.isImplicitDirectory(path) ? 1 : 0;
    return { status: 0, data: buf };
  }
  // ---- TRUNCATE ----
  truncate(path, len = 0) {
    path = this.normalizePath(path);
    const idx = this.resolvePathComponents(path, true);
    if (idx === void 0) return { status: this.resolveFailureStatus() };
    return this.truncateInode(idx, len);
  }
  truncateInode(idx, len) {
    const inode = this.readInode(idx);
    if (inode.type === INODE_TYPE.DIRECTORY) return { status: CODE_TO_STATUS.EISDIR };
    const neededBlocks = Math.ceil(len / this.blockSize);
    let first = inode.firstBlock;
    if (len > inode.size) {
      const knownZeroFrom = this.handle.getSize();
      if (neededBlocks > inode.blockCount) first = this.copyToLargerRun(inode, neededBlocks);
      this.zeroFileRange(this.blockAt(first) + inode.size, len - inode.size, knownZeroFrom);
    }
    this.setContents(idx, inode, first, neededBlocks, len);
    this.commitPending();
    return { status: 0 };
  }
  // ---- COPY ----
  copy(srcPath, destPath, flags = 0) {
    srcPath = this.normalizePath(srcPath);
    destPath = this.normalizePath(destPath);
    const srcIdx = this.resolvePathComponents(srcPath, true);
    if (srcIdx === void 0) return { status: this.resolveFailureStatus() };
    const srcInode = this.readInode(srcIdx);
    if (srcInode.type === INODE_TYPE.DIRECTORY) return { status: CODE_TO_STATUS.ENOTSUP };
    if (flags & 1 && (this.pathIndex.has(destPath) || this.isImplicitDirectory(destPath))) {
      return { status: CODE_TO_STATUS.EEXIST };
    }
    if (srcPath === destPath) return { status: 0 };
    const dest = this.resolveWriteTarget(destPath);
    if (dest.status !== 0) return { status: dest.status };
    const mode = S_IFREG | srcInode.mode & 4095;
    const { size } = srcInode;
    const blockCount = Math.ceil(size / this.blockSize);
    const prepared = dest.idx === void 0 ? this.prepareInode(dest.path, INODE_TYPE.FILE, mode, size) : { idx: dest.idx, path: dest.path, inode: this.readInode(dest.idx) };
    const { inode } = prepared;
    const first = dest.idx === void 0 || dest.idx === srcIdx ? this.allocateBlocks(blockCount) : this.allocateForReplacement(inode, blockCount);
    copyWithin(this.handle, this.blockAt(srcInode.firstBlock), this.blockAt(first), size);
    if (dest.idx === void 0) {
      inode.firstBlock = first;
      inode.blockCount = blockCount;
      this.commitAllocations();
      this.publishInode(prepared);
    } else {
      inode.mode = inode.mode & S_IFMT | srcInode.mode & 4095;
      this.setContents(dest.idx, inode, first, blockCount, size);
    }
    this.commitPending();
    return { status: 0 };
  }
  // ---- ACCESS ----
  access(path, mode = 0) {
    if (!path) return { status: CODE_TO_STATUS.ENOENT };
    path = this.normalizePath(path);
    const idx = this.resolvePathComponents(path, true);
    if (idx === void 0) {
      const failure = this.resolveFailureStatus();
      if (this.isImplicitDirectory(path)) return { status: 0 };
      return { status: failure };
    }
    if (mode === 0) return { status: 0 };
    if (!this.strictPermissions) return { status: 0 };
    const inode = this.readInode(idx);
    const filePerm = this.getEffectivePermission(inode);
    if (mode & 4 && !(filePerm & 4)) return { status: CODE_TO_STATUS.EACCES };
    if (mode & 2 && !(filePerm & 2)) return { status: CODE_TO_STATUS.EACCES };
    if (mode & 1 && !(filePerm & 1)) return { status: CODE_TO_STATUS.EACCES };
    return { status: 0 };
  }
  getEffectivePermission(inode) {
    const modeBits = inode.mode & 511;
    if (this.processUid === inode.uid) return modeBits >>> 6 & 7;
    if (this.processGid === inode.gid) return modeBits >>> 3 & 7;
    return modeBits & 7;
  }
  // ---- REALPATH ----
  realpath(path) {
    path = this.normalizePath(path);
    const idx = this.resolvePathComponents(path, true);
    if (idx === void 0) {
      const failure = this.resolveFailureStatus();
      if (this.isImplicitDirectory(path)) {
        return { status: 0, data: encoder.encode(path) };
      }
      return { status: failure, data: null };
    }
    const inode = this.readInode(idx);
    const resolvedPath = this.readPath(inode.pathOffset, inode.pathLength);
    return { status: 0, data: encoder.encode(resolvedPath) };
  }
  // ---- CHMOD ----
  /**
   * `follow: false` is `lchmod` — act on the symlink itself rather than what it points at.
   *
   * This used to have no such parameter and `lchmod` simply called `chmod`, so it changed the
   * **target's** permissions: the one thing the `l` prefix exists to prevent. `resolvePathComponents`
   * already distinguishes the two, exactly as `stat` and `lstat` do.
   */
  chmod(path, mode, follow = true) {
    if (!path) return { status: CODE_TO_STATUS.ENOENT };
    path = this.normalizePath(path);
    const idx = this.resolvePathComponents(path, follow);
    if (idx === void 0) return { status: this.resolveFailureStatus() };
    const inode = this.readInode(idx);
    inode.mode = inode.mode & S_IFMT | mode & 4095;
    inode.ctime = Date.now();
    this.writeInode(idx, inode);
    return { status: 0 };
  }
  // ---- CHOWN ----
  /** `follow: false` is `lchown` — the link's own ownership, not its target's. */
  chown(path, uid, gid, follow = true) {
    if (!path) return { status: CODE_TO_STATUS.ENOENT };
    path = this.normalizePath(path);
    const idx = this.resolvePathComponents(path, follow);
    if (idx === void 0) return { status: this.resolveFailureStatus() };
    const inode = this.readInode(idx);
    inode.uid = uid;
    inode.gid = gid;
    inode.ctime = Date.now();
    this.writeInode(idx, inode);
    return { status: 0 };
  }
  // ---- UTIMES ----
  /** `follow: false` is `lutimes` — timestamps on the symlink itself, not on its target. */
  utimes(path, atime, mtime, follow = true) {
    if (!path) return { status: CODE_TO_STATUS.ENOENT };
    path = this.normalizePath(path);
    const idx = this.resolvePathComponents(path, follow);
    if (idx === void 0) return { status: this.resolveFailureStatus() };
    const inode = this.readInode(idx);
    inode.atime = atime;
    inode.mtime = mtime;
    inode.ctime = Date.now();
    this.writeInode(idx, inode);
    return { status: 0 };
  }
  // ---- SYMLINK ----
  symlink(target, linkPath) {
    linkPath = this.normalizePath(linkPath);
    if (this.pathIndex.has(linkPath) || this.isImplicitDirectory(linkPath)) {
      return { status: CODE_TO_STATUS.EEXIST };
    }
    const parentStatus = this.ensureParent(linkPath);
    if (parentStatus !== 0) return { status: parentStatus };
    const targetBytes = encoder.encode(target);
    this.createInode(linkPath, INODE_TYPE.SYMLINK, DEFAULT_SYMLINK_MODE, targetBytes.byteLength, targetBytes);
    this.commitPending();
    return { status: 0 };
  }
  // ---- READLINK ----
  readlink(path) {
    if (!path) return { status: CODE_TO_STATUS.ENOENT, data: null };
    const trailingSlash = path.length > 1 && (path.endsWith("/") || path.endsWith("/."));
    path = this.normalizePath(path);
    if (trailingSlash) {
      const resolved = this.resolvePathComponents(path, true);
      if (resolved === void 0) return { status: this.resolveFailureStatus(), data: null };
      return { status: CODE_TO_STATUS.EINVAL, data: null };
    }
    const idx = this.pathIndex.get(path);
    if (idx === void 0) return { status: CODE_TO_STATUS.ENOENT, data: null };
    const inode = this.readInode(idx);
    if (inode.type !== INODE_TYPE.SYMLINK) return { status: CODE_TO_STATUS.EINVAL, data: null };
    const target = this.readData(inode.firstBlock, inode.blockCount, inode.size);
    return { status: 0, data: target };
  }
  /**
   * link(2) — a real second name for one inode, not a copy.
   *
   * `newPath` becomes an INODE_TYPE.HARDLINK entry holding that name and the target's
   * inode index, and the path index maps it straight to the target. So the two names
   * share an inode number, a write through either is visible through the other, and
   * `nlink` counts the names that exist. The entry is in the inode table, so the mount
   * scan rebuilds the second name — the property the previous in-memory-only attempt
   * lacked, which made every link vanish on reload.
   *
   * Linking a directory is EPERM, as it is on Linux. The final component of
   * `existingPath` is resolved through symlinks (long-standing behaviour here), so a
   * link to a symlink names the file the symlink points at.
   */
  link(existingPath, newPath) {
    existingPath = this.normalizePath(existingPath);
    newPath = this.normalizePath(newPath);
    const srcIdx = this.resolvePathComponents(existingPath, true);
    if (srcIdx === void 0) return { status: this.resolveFailureStatus() };
    const srcInode = this.readInode(srcIdx);
    if (srcInode.type === INODE_TYPE.DIRECTORY) return { status: CODE_TO_STATUS.EPERM };
    if (this.pathIndex.has(newPath) || this.isImplicitDirectory(newPath)) {
      return { status: CODE_TO_STATUS.EEXIST };
    }
    const parentStatus = this.ensureParent(newPath);
    if (parentStatus !== 0) return { status: parentStatus };
    const newParentIdx = this.takeParentHint(newPath);
    const linkIdx = this.createLinkInode(newPath, srcIdx);
    this.linkInodes.set(newPath, linkIdx);
    this.trackLinkPath(srcIdx, newPath);
    this.setPathIndex(newPath, srcIdx);
    this.pathIndexGen++;
    srcInode.nlink = this.nameCount(srcIdx);
    srcInode.ctime = Date.now();
    this.writeInode(srcIdx, srcInode);
    this.nameParent[linkIdx] = this.touchParentDir(newPath, srcInode.ctime, newParentIdx) + 1;
    this.commitPending();
    return { status: 0 };
  }
  // ---- OPEN (file descriptor) ----
  /**
   * open(2). `reqMode` is the mode an O_CREAT open asks for; the umask is subtracted from it
   * here, as the kernel does. It defaults to 0o666 — Node's default for `open` — so an omitted
   * mode still lands on the historical 0o644 under the default 0o022 umask.
   *
   * The mode applies **only when the file is created**. Re-opening an existing file with a
   * different mode leaves its permissions alone, matching open(2) and Node.
   */
  open(path, flags, tabId, reqMode = 438) {
    if (!path) return { status: CODE_TO_STATUS.ENOENT, data: null };
    const trailingSlash = path.length > 1 && (path.endsWith("/") || path.endsWith("/."));
    path = this.normalizePath(path);
    const hasCreate = (flags & 64) !== 0;
    const hasTrunc = (flags & 512) !== 0;
    const hasExcl = (flags & 128) !== 0;
    let idx = this.resolvePathComponents(path, true);
    if (trailingSlash && idx !== void 0 && this.readInode(idx).type !== INODE_TYPE.DIRECTORY) {
      return { status: CODE_TO_STATUS.ENOTDIR, data: null };
    }
    if (idx === void 0) {
      const linkTarget = this.resolveDanglingLink(path);
      if (linkTarget === null) return { status: CODE_TO_STATUS.ELOOP, data: null };
      if (linkTarget !== path) {
        path = linkTarget;
        idx = this.resolvePathComponents(path, true);
      }
    }
    if (_VFSEngine.isWritable(flags)) {
      const isDirectory = idx !== void 0 ? this.readInode(idx).type === INODE_TYPE.DIRECTORY : this.isImplicitDirectory(path);
      if (isDirectory) return { status: CODE_TO_STATUS.EISDIR, data: null };
    }
    if (idx === void 0) {
      if (!hasCreate) return { status: this.resolveFailureStatus(), data: null };
      const parentStatus = this.ensureParent(path);
      if (parentStatus !== 0) return { status: parentStatus, data: null };
      idx = this.createInode(path, INODE_TYPE.FILE, this.fileModeFor(reqMode), 0);
      this.commitPending();
    } else if (hasExcl && hasCreate) {
      return { status: CODE_TO_STATUS.EEXIST, data: null };
    } else if (hasTrunc) {
      this.truncate(path, 0);
    }
    const fd = this.nextFd++;
    this.fdTable.set(fd, { tabId, inodeIdx: idx, position: 0, flags });
    const buf = new Uint8Array(4);
    new DataView(buf.buffer).setUint32(0, fd, true);
    return { status: 0, data: buf };
  }
  // ---- CLOSE ----
  close(fd) {
    const entry = this.fdTable.get(fd);
    if (!entry) return { status: CODE_TO_STATUS.EBADF };
    this.fdTable.delete(fd);
    this.dropOrphan(entry.inodeIdx);
    return { status: 0 };
  }
  isOpen(idx) {
    for (const entry of this.fdTable.values()) if (entry.inodeIdx === idx) return true;
    return false;
  }
  /** Give up an inode without a name when its last descriptor is closed. */
  dropOrphan(idx) {
    if (!this.orphans.has(idx) || this.isOpen(idx)) return;
    const { firstBlock, blockCount } = this.readInode(idx);
    this.orphans.delete(idx);
    this.inodeCache.delete(idx);
    this.nameParent[idx] = 0;
    if (idx < this.freeInodeHint) this.freeInodeHint = idx;
    this.freeBlockRange(firstBlock, blockCount);
  }
  // ---- FREAD ----
  fread(fd, length, position) {
    const entry = this.fdTable.get(fd);
    if (!entry) return { status: CODE_TO_STATUS.EBADF, data: null };
    if (!_VFSEngine.isReadable(entry.flags)) return { status: CODE_TO_STATUS.EBADF, data: null };
    const inode = this.readInode(entry.inodeIdx);
    if (inode.type === INODE_TYPE.DIRECTORY) return { status: CODE_TO_STATUS.EISDIR, data: null };
    const pos = position ?? entry.position;
    const readLen = Math.min(length, inode.size - pos);
    if (readLen <= 0) return { status: 0, data: new Uint8Array(0) };
    const dataOffset = this.dataOffset + inode.firstBlock * this.blockSize + pos;
    const buf = new Uint8Array(readLen);
    this.handle.read(buf, { at: dataOffset });
    if (position === null) {
      entry.position += readLen;
    }
    return { status: 0, data: buf };
  }
  // ---- FWRITE ----
  fwrite(fd, data, position) {
    const entry = this.fdTable.get(fd);
    if (!entry) return { status: CODE_TO_STATUS.EBADF, data: null };
    if (!_VFSEngine.isWritable(entry.flags)) return { status: CODE_TO_STATUS.EBADF, data: null };
    const inode = this.readInode(entry.inodeIdx);
    const isAppend = (entry.flags & 1024) !== 0;
    const pos = isAppend ? inode.size : position ?? entry.position;
    const endPos = pos + data.byteLength;
    const neededBlocks = Math.ceil(endPos / this.blockSize);
    let { firstBlock: first, blockCount } = inode;
    const knownZeroFrom = neededBlocks > blockCount ? this.handle.getSize() : Infinity;
    if (neededBlocks > blockCount) {
      first = this.copyToLargerRun(inode, neededBlocks);
      blockCount = neededBlocks;
    }
    this.zeroFileRange(this.blockAt(first) + inode.size, pos - inode.size, knownZeroFrom);
    this.handle.write(data, { at: this.blockAt(first) + pos });
    this.setContents(entry.inodeIdx, inode, first, blockCount, Math.max(inode.size, endPos));
    if (position === null) {
      entry.position = endPos;
    }
    this.commitPending();
    const buf = new Uint8Array(4);
    new DataView(buf.buffer).setUint32(0, data.byteLength, true);
    return { status: 0, data: buf };
  }
  // ---- FSTAT ----
  fstat(fd) {
    const entry = this.fdTable.get(fd);
    if (!entry) return { status: CODE_TO_STATUS.EBADF, data: null };
    if (entry.implicitPath) return this.encodeImplicitDirStatResponse(entry.implicitPath);
    return this.encodeStatResponse(entry.inodeIdx);
  }
  // ---- FTRUNCATE ----
  ftruncate(fd, len = 0) {
    const entry = this.fdTable.get(fd);
    if (!entry) return { status: CODE_TO_STATUS.EBADF };
    if (!_VFSEngine.isWritable(entry.flags)) return { status: CODE_TO_STATUS.EINVAL };
    return this.truncateInode(entry.inodeIdx, len);
  }
  // ---- FSYNC ----
  /**
   * Real volume statistics.
   *
   * `statfs` used to be answered by the filesystem layer with fixed constants — always ~4 GB
   * capacity and ~2 GB free, whatever the volume actually held — so anything checking free space
   * before a large write got a number unrelated to reality. These come from the superblock the
   * allocator maintains.
   *
   * Payload: [type u32][bsize u32][blocks u32][bfree u32][files u32][ffree u32].
   */
  statfs(path = "/") {
    if (!path) return { status: CODE_TO_STATUS.ENOENT, data: null };
    path = this.normalizePath(path);
    if (this.resolvePathComponents(path, true) === void 0 && !this.isImplicitDirectory(path)) {
      return { status: this.resolveFailureStatus(), data: null };
    }
    const usedInodes = new Set(this.pathIndex.values()).size + this.linkInodes.size;
    const buf = new Uint8Array(24);
    const dv = new DataView(buf.buffer);
    dv.setUint32(0, VFS_MAGIC, true);
    dv.setUint32(4, this.blockSize, true);
    dv.setUint32(8, this.totalBlocks, true);
    dv.setUint32(12, this.freeBlocks, true);
    dv.setUint32(16, this.inodeCount, true);
    dv.setUint32(20, Math.max(0, this.inodeCount - usedInodes), true);
    return { status: 0, data: buf };
  }
  /**
   * fsync(2) / fdatasync(2).
   *
   * Everything here is committed to one backing handle, so there is nothing per-descriptor to
   * flush — but the descriptor still has to be *checked*. `fs.fsyncSync(fd)` on a closed or
   * never-opened fd answers EBADF in node, and reporting success instead turns a use-after-close
   * into silence at the one call whose entire job is to confirm the data is safe.
   *
   * `fd` is optional because the volume-wide flush behind `promises.flush()` has no descriptor
   * to name, and because a request encoded by an older worker carries no fd payload.
   */
  fsync(fd) {
    if (fd !== void 0 && !this.fdTable.has(fd)) return { status: CODE_TO_STATUS.EBADF };
    this.flush();
    return { status: 0 };
  }
  // ---- FCHMOD ----
  // fd-based chmod: look up the inode directly from the fd table and mutate
  // its mode bits. Native Node does the same thing at the libuv layer.
  fchmod(fd, mode) {
    const entry = this.fdTable.get(fd);
    if (!entry) return { status: CODE_TO_STATUS.EBADF };
    if (entry.implicitPath) return { status: 0 };
    const inode = this.readInode(entry.inodeIdx);
    inode.mode = inode.mode & S_IFMT | mode & 4095;
    inode.ctime = Date.now();
    this.writeInode(entry.inodeIdx, inode);
    return { status: 0 };
  }
  // ---- FCHOWN ----
  fchown(fd, uid, gid) {
    const entry = this.fdTable.get(fd);
    if (!entry) return { status: CODE_TO_STATUS.EBADF };
    if (entry.implicitPath) return { status: 0 };
    const inode = this.readInode(entry.inodeIdx);
    inode.uid = uid;
    inode.gid = gid;
    inode.ctime = Date.now();
    this.writeInode(entry.inodeIdx, inode);
    return { status: 0 };
  }
  // ---- FUTIMES ----
  futimes(fd, atime, mtime) {
    const entry = this.fdTable.get(fd);
    if (!entry) return { status: CODE_TO_STATUS.EBADF };
    if (entry.implicitPath) return { status: 0 };
    const inode = this.readInode(entry.inodeIdx);
    inode.atime = atime;
    inode.mtime = mtime;
    inode.ctime = Date.now();
    this.writeInode(entry.inodeIdx, inode);
    return { status: 0 };
  }
  // ---- OPENDIR ----
  opendir(path, tabId) {
    path = this.normalizePath(path);
    const idx = this.resolvePathComponents(path, true);
    if (idx === void 0) {
      if (this.isImplicitDirectory(path)) {
        const fd2 = this.nextFd++;
        this.fdTable.set(fd2, { tabId, inodeIdx: -1, position: 0, flags: 0, implicitPath: path });
        const buf2 = new Uint8Array(4);
        new DataView(buf2.buffer).setUint32(0, fd2, true);
        return { status: 0, data: buf2 };
      }
      return { status: CODE_TO_STATUS.ENOENT, data: null };
    }
    const inode = this.readInode(idx);
    if (inode.type !== INODE_TYPE.DIRECTORY) return { status: CODE_TO_STATUS.ENOTDIR, data: null };
    const fd = this.nextFd++;
    this.fdTable.set(fd, { tabId, inodeIdx: idx, position: 0, flags: 0 });
    const buf = new Uint8Array(4);
    new DataView(buf.buffer).setUint32(0, fd, true);
    return { status: 0, data: buf };
  }
  // ---- MKDTEMP ----
  mkdtemp(prefix) {
    const suffix = Math.random().toString(36).substring(2, 8);
    const path = this.normalizePath(prefix + suffix);
    const parentPath = path.substring(0, path.lastIndexOf("/")) || "/";
    if (parentPath !== "/" && this.resolvePathComponents(parentPath, true) === void 0 && !this.isImplicitDirectory(parentPath)) {
      return { status: CODE_TO_STATUS.ENOENT, data: null };
    }
    this.createInode(path, INODE_TYPE.DIRECTORY, this.dirModeFor(448), 0);
    this.commitPending();
    return { status: 0, data: encoder.encode(path) };
  }
  // ========== Helpers ==========
  getDirectChildren(dirPath) {
    this.ensureChildIndex();
    const names = this.childIndex.get(dirPath);
    if (!names) return [];
    const prefix = dirPath === "/" ? "/" : dirPath + "/";
    const children = [];
    for (const name of names.keys()) {
      const full = prefix + name;
      if (this.pathIndex.has(full)) children.push(full);
    }
    return children.sort();
  }
  /**
   * Rebuild the set of all implicit directory paths.
   * An implicit directory is any ancestor path of a file/symlink in pathIndex
   * that doesn't itself have an explicit inode entry.
   * Only rebuilt when pathIndex has changed (tracked via generation counter).
   */
  rebuildImplicitDirs() {
    if (this.implicitDirsGen === this.pathIndexGen) return;
    const now = Date.now();
    const prev = this.implicitDirs;
    this.implicitDirs = /* @__PURE__ */ new Map();
    for (const filePath of this.pathIndex.keys()) {
      let pos = filePath.length;
      while (true) {
        pos = filePath.lastIndexOf("/", pos - 1);
        if (pos <= 0) break;
        const ancestor = filePath.substring(0, pos);
        if (this.implicitDirs.has(ancestor)) break;
        if (!this.pathIndex.has(ancestor)) {
          this.implicitDirs.set(ancestor, prev.get(ancestor) ?? now);
        }
      }
    }
    this.implicitDirsGen = this.pathIndexGen;
  }
  /**
   * Check if a path is an implicit directory (exists because files exist under it,
   * but no explicit directory inode was created for it).
   *
   * O(1) via the incrementally maintained `descCount` map (an implicit dir
   * is exactly !pathIndex.has(P) && descCount[P] > 0). If `pathIndex` was
   * mutated directly without going through the helpers (test scaffolding),
   * descCount is stale and we rebuild it from scratch — once — to resync.
   */
  isImplicitDirectory(path) {
    if (path === "/") return false;
    return !this.pathIndex.has(path) && this.hasDescendants(path);
  }
  /** Whether anything lies under `path` (any path but the root, which is not counted for). */
  hasDescendants(path) {
    if (this.descCountGen < this.pathIndexGen) this.rebuildDescCount();
    return (this.descCount.get(path) ?? 0) > 0;
  }
  /**
   * Recompute `descCount` from scratch by walking every pathIndex entry's
   * ancestor chain. O(N×depth). Only triggered when something bypassed the
   * setPathIndex/deletePathIndex helpers — in production code that's
   * never; the tests exercise this path.
   */
  rebuildDescCount() {
    this.descCount.clear();
    for (const path of this.pathIndex.keys()) {
      this.bumpDescCount(path);
    }
    this.descCountGen = this.pathIndexGen;
  }
  // ---- pathIndex helpers — keep `descCount` in sync ----
  // Every pathIndex.set/delete in the engine MUST go through these so the
  // `descCount` map (used by `isImplicitDirectory`) stays correct. We
  // anticipate the caller's `pathIndexGen++` by setting `descCountGen` to
  // `pathIndexGen + 1`; idempotent across multiple helper calls within a
  // single logical op (e.g. rmdir doing N deletes then one bump). Test
  // code that mutates `pathIndex` directly leaves descCountGen behind,
  // which is what triggers the rebuild path in `isImplicitDirectory`.
  setPathIndex(path, idx) {
    const had = this.pathIndex.has(path);
    this.pathIndex.set(path, idx);
    if (!had) {
      this.bumpDescCount(path);
      this.bumpChildIndex(path);
    }
    this.descCountGen = this.pathIndexGen + 1;
    this.childIndexGen = this.pathIndexGen + 1;
  }
  deletePathIndex(path) {
    const had = this.pathIndex.delete(path);
    if (had) {
      this.decDescCount(path);
      this.decChildIndex(path);
    }
    this.descCountGen = this.pathIndexGen + 1;
    this.childIndexGen = this.pathIndexGen + 1;
    return had;
  }
  bumpDescCount(path) {
    let pos = path.length;
    while (true) {
      pos = path.lastIndexOf("/", pos - 1);
      if (pos <= 0) break;
      const ancestor = path.substring(0, pos);
      this.descCount.set(ancestor, (this.descCount.get(ancestor) ?? 0) + 1);
    }
  }
  decDescCount(path) {
    let pos = path.length;
    while (true) {
      pos = path.lastIndexOf("/", pos - 1);
      if (pos <= 0) break;
      const ancestor = path.substring(0, pos);
      const cur = this.descCount.get(ancestor);
      if (cur === void 0) break;
      if (cur <= 1) this.descCount.delete(ancestor);
      else this.descCount.set(ancestor, cur - 1);
    }
  }
  // ---- children index maintenance ----
  // For path /a/b/c.txt, registers: '/'→'a', '/a'→'b', '/a/b'→'c.txt',
  // each with a refcount of how many pathIndex entries pass through that edge.
  bumpChildIndex(path) {
    if (path === "/" || path.length === 0) return;
    let parent = "/";
    let start = 1;
    let flat = path.charCodeAt(0) === 47;
    while (start <= path.length) {
      let end = path.indexOf("/", start);
      if (end === -1) end = path.length;
      const name = path.substring(start, end);
      if (name.length > 0) {
        let children = this.childIndex.get(parent);
        if (!children) {
          children = /* @__PURE__ */ new Map();
          this.childIndex.set(parent, children);
        }
        children.set(name, (children.get(name) ?? 0) + 1);
        parent = flat ? path.substring(0, end) : parent === "/" ? "/" + name : parent + "/" + name;
      } else {
        flat = false;
      }
      start = end + 1;
    }
  }
  decChildIndex(path) {
    if (path === "/" || path.length === 0) return;
    let parent = "/";
    let start = 1;
    let flat = path.charCodeAt(0) === 47;
    while (start <= path.length) {
      let end = path.indexOf("/", start);
      if (end === -1) end = path.length;
      const name = path.substring(start, end);
      if (name.length > 0) {
        const children = this.childIndex.get(parent);
        if (!children) break;
        const cur = children.get(name);
        if (cur === void 0) break;
        if (cur <= 1) {
          children.delete(name);
          if (children.size === 0) this.childIndex.delete(parent);
        } else {
          children.set(name, cur - 1);
        }
        parent = flat ? path.substring(0, end) : parent === "/" ? "/" + name : parent + "/" + name;
      } else {
        flat = false;
      }
      start = end + 1;
    }
  }
  /**
   * Resync childIndex with pathIndex if test scaffolding (or repair paths)
   * mutated pathIndex directly. Mirrors the descCount staleness contract.
   */
  ensureChildIndex() {
    if (this.childIndexGen >= this.pathIndexGen) return;
    this.childIndex.clear();
    for (const path of this.pathIndex.keys()) {
      this.bumpChildIndex(path);
    }
    this.childIndexGen = this.pathIndexGen;
  }
  /**
   * Get direct children of a directory path, including implicit subdirectories.
   * Returns unique child full paths. Each entry is tagged with whether it's a
   * real inode or an implicit directory.
   */
  /**
   * How many direct children of `dirPath` are directories — the `nlink` a directory reports
   * (`2 + subdirectories`, as on a real filesystem).
   *
   * Counting through {@link getDirectChildrenWithImplicit} meant every `stat` on a directory
   * allocated one object and one string per child, built an array, and then **sorted** it, all to
   * arrive at a single integer. The sort in particular is entirely wasted: order cannot change a
   * count. This walks the child index directly and allocates nothing per child beyond the lookup
   * key, which is why `stat` on a directory was ~40× the cost of `stat` on a file.
   */
  countSubdirectories(dirPath) {
    this.ensureChildIndex();
    const names = this.childIndex.get(dirPath);
    if (!names) return 0;
    const prefix = dirPath === "/" ? "/" : dirPath + "/";
    let subdirs = 0;
    for (const name of names.keys()) {
      const childIdx = this.pathIndex.get(prefix + name);
      if (childIdx === void 0) subdirs++;
      else if (this.readInode(childIdx).type === INODE_TYPE.DIRECTORY) subdirs++;
    }
    return subdirs;
  }
  getDirectChildrenWithImplicit(dirPath) {
    this.ensureChildIndex();
    const names = this.childIndex.get(dirPath);
    if (!names) return [];
    const prefix = dirPath === "/" ? "/" : dirPath + "/";
    const result = [];
    for (const name of names.keys()) {
      const full = prefix + name;
      result.push({ path: full, type: this.pathIndex.has(full) ? "real" : "implicit" });
    }
    result.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
    return result;
  }
  /**
   * Encode a synthetic stat response for an implicit directory.
   * Returns directory stats with default mode, zero size, current timestamps.
   */
  encodeImplicitDirStatResponse(path) {
    this.rebuildImplicitDirs();
    const ts = this.implicitDirs.get(path) ?? Date.now();
    const mode = DEFAULT_DIR_MODE & ~(this.umask & 511);
    const nlink = 2 + this.countSubdirectories(path);
    const buf = new Uint8Array(53);
    const view = new DataView(buf.buffer);
    view.setUint8(0, INODE_TYPE.DIRECTORY);
    view.setUint32(1, mode, true);
    view.setFloat64(5, 0, true);
    view.setFloat64(13, ts, true);
    view.setFloat64(21, ts, true);
    view.setFloat64(29, ts, true);
    view.setUint32(37, this.processUid, true);
    view.setUint32(41, this.processGid, true);
    view.setUint32(45, 0, true);
    view.setUint32(49, nlink, true);
    return { status: 0, data: buf };
  }
  getAllDescendants(dirPath) {
    const prefix = dirPath === "/" ? "/" : dirPath + "/";
    const descendants = [];
    for (const path of this.pathIndex.keys()) {
      if (path !== dirPath && path.startsWith(prefix)) descendants.push(path);
    }
    return descendants.sort((a, b) => {
      const da = a.split("/").length;
      const db = b.split("/").length;
      return db - da;
    });
  }
  ensureParent(path) {
    const lastSlash = path.lastIndexOf("/");
    if (lastSlash <= 0) return 0;
    const parentPath = path.substring(0, lastSlash);
    const parentIdx = this.pathIndex.get(parentPath);
    if (parentIdx === void 0) {
      if (this.isImplicitDirectory(parentPath)) return 0;
      return CODE_TO_STATUS.ENOENT;
    }
    const parentInode = this.readInode(parentIdx);
    if (parentInode.type !== INODE_TYPE.DIRECTORY) return CODE_TO_STATUS.ENOTDIR;
    this.parentHintPath = path;
    this.parentHintIdx = parentIdx;
    this.parentHintGen = this.pathIndexGen;
    return 0;
  }
  /** Clean up all fds owned by a tab */
  cleanupTab(tabId) {
    for (const [fd, entry] of this.fdTable) {
      if (entry.tabId === tabId) this.close(fd);
    }
  }
  /** Get all file paths and their data for OPFS sync */
  getAllFiles() {
    const files = [];
    for (const [path, idx] of this.pathIndex) {
      files.push({ path, idx });
    }
    return files;
  }
  /** Get file path for a file descriptor (used by OPFS sync for FD-based ops) */
  getPathForFd(fd) {
    const entry = this.fdTable.get(fd);
    if (!entry || this.orphans.has(entry.inodeIdx)) return null;
    const inode = this.readInode(entry.inodeIdx);
    return this.readPath(inode.pathOffset, inode.pathLength);
  }
  /** Get file data by inode index */
  getInodeData(idx) {
    const inode = this.readInode(idx);
    const data = inode.size > 0 ? this.readData(inode.firstBlock, inode.blockCount, inode.size) : new Uint8Array(0);
    return { type: inode.type, data, mtime: inode.mtime };
  }
  /** Export all files/dirs/symlinks from the VFS */
  exportAll() {
    const result = [];
    for (const [path, idx] of this.pathIndex) {
      const inode = this.readInode(idx);
      let data = null;
      if (inode.type === INODE_TYPE.FILE || inode.type === INODE_TYPE.SYMLINK) {
        data = inode.size > 0 ? this.readData(inode.firstBlock, inode.blockCount, inode.size) : new Uint8Array(0);
      }
      result.push({ path, type: inode.type, data, mode: inode.mode, mtime: inode.mtime });
    }
    result.sort((a, b) => {
      if (a.type === INODE_TYPE.DIRECTORY && b.type !== INODE_TYPE.DIRECTORY) return -1;
      if (a.type !== INODE_TYPE.DIRECTORY && b.type === INODE_TYPE.DIRECTORY) return 1;
      return a.path.localeCompare(b.path);
    });
    return result;
  }
  flush() {
    this.writeBack();
    this.handle.flush();
  }
};

// src/workers/repair.worker.ts
self.onmessage = async (event) => {
  try {
    const msg = event.data;
    if (msg.type === "repair") {
      self.postMessage(await handleRepair(msg.root));
    } else if (msg.type === "load") {
      self.postMessage(await handleLoad(msg.root));
    } else {
      throw new Error(`Unknown message type: ${msg.type}`);
    }
  } catch (err) {
    self.postMessage({ error: err.message || String(err) });
  }
};
async function navigateToRoot(root) {
  let dir = await navigator.storage.getDirectory();
  if (root && root !== "/") {
    for (const seg of root.split("/").filter(Boolean)) {
      dir = await dir.getDirectoryHandle(seg, { create: true });
    }
  }
  return dir;
}
async function readOPFSRecursive(dir, prefix, skip) {
  const result = [];
  for await (const [name, handle] of dir.entries()) {
    if (prefix === "" && skip.has(name)) continue;
    const fullPath = prefix ? `${prefix}/${name}` : `/${name}`;
    if (handle.kind === "directory") {
      result.push({ path: fullPath, type: "directory" });
      const children = await readOPFSRecursive(handle, fullPath, skip);
      result.push(...children);
    } else {
      const file = await handle.getFile();
      const data = await file.arrayBuffer();
      result.push({ path: fullPath, type: "file", data });
    }
  }
  return result;
}
async function cleanupTmpFile(rootDir) {
  try {
    await rootDir.removeEntry(".vfs.bin.tmp");
  } catch {
  }
}
async function verifyVFS(fileHandle) {
  const handle = await fileHandle.createSyncAccessHandle();
  try {
    const engine = new VFSEngine();
    engine.init(handle);
  } finally {
    handle.close();
  }
}
async function swapTmpToVFS(rootDir, tmpFileHandle) {
  await verifyVFS(tmpFileHandle);
  const vfsFileHandle = await rootDir.getFileHandle(".vfs.bin", { create: true });
  const srcHandle = await tmpFileHandle.createSyncAccessHandle();
  const dstHandle = await vfsFileHandle.createSyncAccessHandle();
  try {
    const size = srcHandle.getSize();
    dstHandle.write(new Uint8Array(SUPERBLOCK.SIZE), { at: 0 });
    dstHandle.flush();
    setFileSize(dstHandle, size);
    const CHUNK = 1024 * 1024;
    const buf = new Uint8Array(CHUNK);
    for (let off = SUPERBLOCK.SIZE; off < size; ) {
      const n = srcHandle.read(buf, { at: off });
      if (n <= 0) throw new Error(`read of the repaired volume stopped at ${off} of ${size} bytes`);
      dstHandle.write(n < CHUNK ? buf.subarray(0, n) : buf, { at: off });
      off += n;
    }
    dstHandle.flush();
    const superblock = new Uint8Array(SUPERBLOCK.SIZE);
    srcHandle.read(superblock, { at: 0 });
    dstHandle.write(superblock, { at: 0 });
    dstHandle.flush();
  } finally {
    dstHandle.close();
    srcHandle.close();
  }
  try {
    await rootDir.removeEntry(".vfs.bin.tmp");
  } catch {
  }
}
async function resumeSwap(rootDir) {
  let tmp;
  let current;
  try {
    tmp = await rootDir.getFileHandle(".vfs.bin.tmp");
    current = await rootDir.getFileHandle(".vfs.bin");
  } catch {
    return;
  }
  const handle = await current.createSyncAccessHandle();
  const superblock = new Uint8Array(SUPERBLOCK.SIZE);
  try {
    if (handle.getSize() < SUPERBLOCK.SIZE) return;
    handle.read(superblock, { at: 0 });
  } finally {
    handle.close();
  }
  if (superblock.some((b) => b !== 0)) return;
  try {
    await swapTmpToVFS(rootDir, tmp);
  } catch {
  }
}
async function handleRepair(root) {
  const rootDir = await navigateToRoot(root);
  await resumeSwap(rootDir);
  await cleanupTmpFile(rootDir);
  const vfsFileHandle = await rootDir.getFileHandle(".vfs.bin");
  const growing = await vfsFileHandle.createSyncAccessHandle();
  try {
    finishTableGrowth(growing);
  } finally {
    growing.close();
  }
  const file = await vfsFileHandle.getFile();
  const raw = new Uint8Array(await file.arrayBuffer());
  const fileSize = raw.byteLength;
  if (fileSize < SUPERBLOCK.SIZE) {
    throw new Error(`VFS file too small to repair (${fileSize} bytes)`);
  }
  const view = new DataView(raw.buffer);
  let inodeCount;
  let blockSize;
  let totalBlocks;
  let inodeTableOffset;
  let pathTableOffset;
  let dataOffset;
  let bitmapOffset;
  let pathTableSize;
  const magic = view.getUint32(SUPERBLOCK.MAGIC, true);
  const version = view.getUint32(SUPERBLOCK.VERSION, true);
  const storedCrc = view.getUint32(SUPERBLOCK.CRC32, true);
  const crcValid = storedCrc === 0 || crc32(raw, 0, SUPERBLOCK.CRC32) === storedCrc;
  const superblockValid = magic === VFS_MAGIC && version === VFS_VERSION && crcValid;
  if (superblockValid) {
    inodeCount = view.getUint32(SUPERBLOCK.INODE_COUNT, true);
    blockSize = view.getUint32(SUPERBLOCK.BLOCK_SIZE, true);
    totalBlocks = view.getUint32(SUPERBLOCK.TOTAL_BLOCKS, true);
    inodeTableOffset = view.getFloat64(SUPERBLOCK.INODE_OFFSET, true);
    pathTableOffset = view.getFloat64(SUPERBLOCK.PATH_OFFSET, true);
    dataOffset = view.getFloat64(SUPERBLOCK.DATA_OFFSET, true);
    bitmapOffset = view.getFloat64(SUPERBLOCK.BITMAP_OFFSET, true);
    pathTableSize = bitmapOffset - pathTableOffset;
    if (blockSize === 0 || (blockSize & blockSize - 1) !== 0 || inodeCount === 0 || inodeTableOffset >= fileSize || pathTableOffset >= fileSize || dataOffset >= fileSize || pathTableSize <= 0) {
      const layout = calculateLayout(DEFAULT_INODE_COUNT, DEFAULT_BLOCK_SIZE, INITIAL_DATA_BLOCKS);
      inodeCount = DEFAULT_INODE_COUNT;
      blockSize = DEFAULT_BLOCK_SIZE;
      totalBlocks = INITIAL_DATA_BLOCKS;
      inodeTableOffset = layout.inodeTableOffset;
      pathTableOffset = layout.pathTableOffset;
      dataOffset = layout.dataOffset;
      bitmapOffset = layout.bitmapOffset;
      pathTableSize = bitmapOffset - pathTableOffset;
    }
  } else {
    const layout = calculateLayout(DEFAULT_INODE_COUNT, DEFAULT_BLOCK_SIZE, INITIAL_DATA_BLOCKS);
    inodeCount = DEFAULT_INODE_COUNT;
    blockSize = DEFAULT_BLOCK_SIZE;
    totalBlocks = INITIAL_DATA_BLOCKS;
    inodeTableOffset = layout.inodeTableOffset;
    pathTableOffset = layout.pathTableOffset;
    dataOffset = layout.dataOffset;
    bitmapOffset = layout.bitmapOffset;
    pathTableSize = bitmapOffset - pathTableOffset;
  }
  const decoder2 = new TextDecoder("utf-8", { fatal: true });
  const recovered = [];
  const hardlinks = [];
  const byInode = /* @__PURE__ */ new Map();
  const nameless = /* @__PURE__ */ new Map();
  const recoveredLinks = [];
  let lost = 0;
  const maxInodes = Math.min(inodeCount, Math.floor((fileSize - inodeTableOffset) / INODE_SIZE));
  for (let i = 0; i < maxInodes; i++) {
    const off = inodeTableOffset + i * INODE_SIZE;
    if (off + INODE_SIZE > fileSize) break;
    const type = raw[off + INODE.TYPE];
    if (type < INODE_TYPE.FILE || type > INODE_TYPE.HARDLINK) continue;
    const inodeView = new DataView(raw.buffer, off, INODE_SIZE);
    const pathOff = inodeView.getUint32(INODE.PATH_OFFSET, true);
    const pathLength = inodeView.getUint16(INODE.PATH_LENGTH, true);
    const size = inodeView.getFloat64(INODE.SIZE, true);
    const firstBlock = inodeView.getUint32(INODE.FIRST_BLOCK, true);
    const absPathOffset = pathTableOffset + pathOff;
    let entryPath = null;
    if (pathLength > 0 && pathLength <= 4096 && absPathOffset + pathLength <= fileSize && pathOff + pathLength <= pathTableSize) {
      try {
        const decoded = decoder2.decode(raw.subarray(absPathOffset, absPathOffset + pathLength));
        if (decoded.startsWith("/") && !decoded.includes("\0")) entryPath = decoded;
      } catch {
      }
    }
    if (type === INODE_TYPE.HARDLINK) {
      if (entryPath === null) {
        lost++;
        continue;
      }
      hardlinks.push({ path: entryPath, targetIdx: firstBlock });
      continue;
    }
    if (type === INODE_TYPE.DIRECTORY) {
      if (entryPath === null) {
        lost++;
        continue;
      }
      byInode.set(i, { path: entryPath, type, size: 0 });
      recovered.push({ path: entryPath, type, dataOffset: 0, dataSize: 0, contentLost: false });
      continue;
    }
    if (size < 0 || size > fileSize || !isFinite(size)) {
      lost++;
      continue;
    }
    const blockCount = inodeView.getUint32(INODE.BLOCK_COUNT, true);
    const dataStart = dataOffset + firstBlock * blockSize;
    const outOfBounds = dataStart + size > fileSize || firstBlock >= totalBlocks || blockCount > 0 && firstBlock + blockCount > totalBlocks;
    const content = outOfBounds ? { dataOffset: 0, dataSize: 0, contentLost: true } : { dataOffset: dataStart, dataSize: size, contentLost: false };
    if (entryPath === null) {
      nameless.set(i, { type, ...content });
      continue;
    }
    if (outOfBounds) lost++;
    byInode.set(i, { path: entryPath, type, size: content.dataSize });
    recovered.push({ path: entryPath, type, ...content });
  }
  for (const [idx, entry] of nameless) {
    const at = hardlinks.findIndex((l) => l.targetIdx === idx);
    if (at === -1) {
      lost++;
      continue;
    }
    const [adopted] = hardlinks.splice(at, 1);
    if (entry.contentLost) lost++;
    byInode.set(idx, { path: adopted.path, type: entry.type, size: entry.dataSize });
    recovered.push({ path: adopted.path, type: entry.type, dataOffset: entry.dataOffset, dataSize: entry.dataSize, contentLost: entry.contentLost });
  }
  const tmpFileHandle = await rootDir.getFileHandle(".vfs.bin.tmp", { create: true });
  const tmpHandle = await tmpFileHandle.createSyncAccessHandle();
  let repairOk = false;
  let criticalErrors = 0;
  const MAX_CRITICAL_ERRORS = 5;
  try {
    const engine = new VFSEngine();
    engine.init(tmpHandle);
    const dirs = recovered.filter((e) => e.type === INODE_TYPE.DIRECTORY && e.path !== "/").sort((a, b) => a.path.localeCompare(b.path));
    const files = recovered.filter((e) => e.type === INODE_TYPE.FILE);
    const symlinks = recovered.filter((e) => e.type === INODE_TYPE.SYMLINK);
    for (const dir of dirs) {
      if (engine.mkdir(dir.path, 1, 493).status !== 0) {
        criticalErrors++;
        lost++;
        if (criticalErrors >= MAX_CRITICAL_ERRORS) {
          throw new Error(`Repair aborted: too many critical errors (${criticalErrors} mkdir failures)`);
        }
      }
    }
    for (const f of files) {
      const data = f.dataSize > 0 ? raw.subarray(f.dataOffset, f.dataOffset + f.dataSize) : new Uint8Array(0);
      if (engine.write(f.path, data).status !== 0) {
        lost++;
      }
    }
    for (const sym of symlinks) {
      if (sym.dataSize === 0 && sym.contentLost) {
        lost++;
        continue;
      }
      const data = sym.dataSize > 0 ? raw.subarray(sym.dataOffset, sym.dataOffset + sym.dataSize) : new Uint8Array(0);
      let target;
      try {
        target = decoder2.decode(data);
      } catch {
        lost++;
        continue;
      }
      if (target.length === 0 || target.includes("\0")) {
        lost++;
        continue;
      }
      if (engine.symlink(target, sym.path).status !== 0) lost++;
    }
    for (const link of hardlinks) {
      const target = byInode.get(link.targetIdx);
      if (!target) {
        lost++;
        continue;
      }
      if (engine.link(target.path, link.path).status !== 0) lost++;
      else recoveredLinks.push({ path: link.path, size: target.size });
    }
    engine.flush();
    repairOk = true;
  } finally {
    tmpHandle.close();
    if (!repairOk) {
      await cleanupTmpFile(rootDir);
    }
  }
  try {
    await swapTmpToVFS(rootDir, tmpFileHandle);
  } catch (err) {
    await cleanupTmpFile(rootDir);
    throw new Error(`Repair built a VFS but verification failed: ${err.message}`);
  }
  const entries = recovered.filter((e) => e.path !== "/").map((e) => ({
    path: e.path,
    type: e.type === INODE_TYPE.FILE ? "file" : e.type === INODE_TYPE.DIRECTORY ? "directory" : "symlink",
    size: e.dataSize,
    contentLost: e.contentLost
  })).concat(recoveredLinks.map((l) => ({
    path: l.path,
    type: "file",
    size: l.size,
    contentLost: false
  })));
  return { recovered: entries.length, lost, entries };
}
async function handleLoad(root) {
  const rootDir = await navigateToRoot(root);
  await cleanupTmpFile(rootDir);
  const opfsEntries = await readOPFSRecursive(rootDir, "", /* @__PURE__ */ new Set([".vfs.bin", ".vfs.bin.tmp"]));
  const tmpFileHandle = await rootDir.getFileHandle(".vfs.bin.tmp", { create: true });
  const tmpHandle = await tmpFileHandle.createSyncAccessHandle();
  let buildOk = false;
  let files = 0;
  let directories = 0;
  try {
    const engine = new VFSEngine();
    engine.init(tmpHandle);
    const dirs = opfsEntries.filter((e) => e.type === "directory").sort((a, b) => a.path.localeCompare(b.path));
    for (const dir of dirs) {
      if (engine.mkdir(dir.path, 1, 493).status === 0) {
        directories++;
      }
    }
    const fileEntries = opfsEntries.filter((e) => e.type === "file");
    for (const file of fileEntries) {
      if (engine.write(file.path, new Uint8Array(file.data ?? new ArrayBuffer(0))).status === 0) {
        files++;
      }
    }
    engine.flush();
    buildOk = true;
  } finally {
    tmpHandle.close();
    if (!buildOk) {
      await cleanupTmpFile(rootDir);
    }
  }
  try {
    await swapTmpToVFS(rootDir, tmpFileHandle);
  } catch (err) {
    await cleanupTmpFile(rootDir);
    throw new Error(`Load built a VFS but verification failed: ${err.message}`);
  }
  return { files, directories };
}
//# sourceMappingURL=repair.worker.js.map