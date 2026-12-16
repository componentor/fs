/**
 * VFS Binary Layout Constants
 *
 * Defines the on-disk structure of the virtual filesystem binary file.
 * All reads/writes go through a FileSystemSyncAccessHandle.
 */

// Magic number: "VFS!" in ASCII
export const VFS_MAGIC = 0x56465321;
export const VFS_VERSION = 1;

/** The files a volume is kept in, at the OPFS root of its instance: itself, and a repair's copy. */
export const VOLUME_FILE = '.vfs.bin';
export const VOLUME_TMP_FILE = '.vfs.bin.tmp';

/**
 * Versions a superblock carries only while a table is being made larger (see table-growth.ts).
 *
 * Everything behind the table moves then, and until the move is over part of it is at the old place
 * and part at the new one. A build that does not know these values refuses the volume as an unknown
 * version and leaves it alone, where reading it with either layout would hand out the wrong bytes.
 */
export const VFS_VERSION_GROWING_INODES = 0x101;
export const VFS_VERSION_GROWING_PATHS = 0x102;

// Default sizes
export const DEFAULT_BLOCK_SIZE = 4096;
export const DEFAULT_INODE_COUNT = 100000;
export const INODE_SIZE = 64; // bytes per inode entry

// Superblock layout (64 bytes)
export const SUPERBLOCK = {
  SIZE: 64,
  MAGIC: 0,           // uint32 - 0x56465321
  VERSION: 4,         // uint32
  INODE_COUNT: 8,     // uint32 - total inodes allocated
  BLOCK_SIZE: 12,     // uint32 - data block size (default 4096)
  TOTAL_BLOCKS: 16,   // uint32 - total data blocks
  FREE_BLOCKS: 20,    // uint32 - available data blocks
  INODE_OFFSET: 24,   // float64 - byte offset to inode table
  PATH_OFFSET: 32,    // float64 - byte offset to path table
  DATA_OFFSET: 40,    // float64 - byte offset to data region
  BITMAP_OFFSET: 48,  // float64 - byte offset to free block bitmap
  PATH_USED: 56,      // uint32 - bytes used in path table
  CRC32: 60,          // uint32 - CRC-32 of superblock bytes 0..59.
                      //   0 = legacy file written before checksumming existed
                      //   (validation skipped; upgraded on next superblock write).
} as const;

// Inode entry layout (64 bytes each)
export const INODE = {
  TYPE: 0,            // uint8 - 0=free, 1=file, 2=directory, 3=symlink, 4=hard link
  FLAGS: 1,           // uint8 - 0, or INODE_FLAG_LEFT_OUT
  /**
   * Directories only, and only while a rename is being carried through its contents: the length of
   * the path the directory had. The path itself is still in the path table, at FIRST_BLOCK (a
   * directory owns no blocks; BLOCK_COUNT stays 0, so nothing can take the field for a block run).
   * 0 = no rename pending. See VFSEngine.completeDirectoryMove.
   */
  MOVED_FROM_LENGTH: 2, // uint16
  PATH_OFFSET: 4,     // uint32 - byte offset into path table
  PATH_LENGTH: 8,     // uint16 - length of path string
  NLINK: 10,          // uint16 - hard link count
  MODE: 12,           // uint32 - permissions (e.g. 0o100644)
  SIZE: 16,           // float64 - file content size in bytes (using f64 for >4GB)
  FIRST_BLOCK: 24,    // uint32 - index of first data block
  /**
   * Alias of FIRST_BLOCK, used only by INODE_TYPE.HARDLINK entries: the index of
   * the inode this name is a second name for. A hard-link entry owns no data
   * blocks (BLOCK_COUNT is 0 and SIZE is 0), so the field is free to carry the
   * pointer — which is what lets a second name survive a remount without adding
   * a field to the 64-byte record or changing anything an older volume wrote.
   */
  LINK_TARGET: 24,    // uint32 - HARDLINK only: index of the target inode
  MOVED_FROM: 24,     // uint32 - DIRECTORY with MOVED_FROM_LENGTH only: offset of its old path
  BLOCK_COUNT: 28,    // uint32 - number of contiguous data blocks
  MTIME: 32,          // float64 - last modification time (ms since epoch)
  CTIME: 40,          // float64 - creation/change time (ms since epoch)
  ATIME: 48,          // float64 - last access time (ms since epoch)
  UID: 56,            // uint32 - owner
  GID: 60,            // uint32 - group
} as const;

/** An entry a mount could not read and goes on without: see reconcile.ts. */
export const INODE_FLAG_LEFT_OUT = 1;

/**
 * Inode type constants.
 *
 * `HARDLINK` is a *directory entry*, not a file: it stores a path of its own and
 * points at the inode that path is a second name for (see INODE.LINK_TARGET). The
 * path index maps its path straight to the target, so every read, write and stat
 * through either name reaches one inode — and because the entry lives in the inode
 * table, the second name is rebuilt on mount instead of vanishing with the tab.
 *
 * The volume format version is deliberately NOT bumped for it. Nothing about the
 * records an older build wrote changes, so new code mounts old volumes unchanged;
 * an older build meeting a volume that *does* contain hard links rejects it as
 * corrupt and hands it to the repair worker, which recovers every file under its
 * own name and drops only the extra link names.
 */
export const INODE_TYPE = {
  FREE: 0,
  FILE: 1,
  DIRECTORY: 2,
  SYMLINK: 3,
  HARDLINK: 4,
} as const;

// Default file modes
export const DEFAULT_FILE_MODE = 0o100644;
export const DEFAULT_DIR_MODE = 0o040755;
export const DEFAULT_SYMLINK_MODE = 0o120777;
export const DEFAULT_UMASK = 0o022;

// POSIX file type bits
export const S_IFMT = 0o170000;
export const S_IFREG = 0o100000;
export const S_IFDIR = 0o040000;
export const S_IFLNK = 0o120000;

// Max symlink depth for cycle detection
export const MAX_SYMLINK_DEPTH = 40;

// Path table compaction threshold (25% dead space)
export const PATH_COMPACTION_THRESHOLD = 0.25;

// Initial path table size (256KB)
export const INITIAL_PATH_TABLE_SIZE = 256 * 1024;

// Initial data blocks (1024 blocks = 4MB with 4KB blocks)
export const INITIAL_DATA_BLOCKS = 1024;

// Maximum data blocks the VFS can ever grow to. The free-block bitmap region is
// reserved for THIS many blocks at format time so the bitmap can never overflow
// into the data region as `totalBlocks` grows (4_000_000 blocks ≈ 16 GB with 4 KB
// blocks; the reserved bitmap is ceil(4_000_000 / 8) = 500 KB). Must match the
// engine's default `maxBlocks`.
export const MAX_DATA_BLOCKS = 4_000_000;

/**
 * Calculate section offsets for a fresh VFS.
 *
 * `maxBlocks` sizes the *reserved* bitmap region (so the bitmap never grows past
 * `dataOffset` and collides with file data), while `totalBlocks` sizes the
 * initial in-memory bitmap and the initial file length. They are intentionally
 * decoupled: the region is reserved for the maximum, the file starts small.
 */
export function calculateLayout(
  inodeCount: number = DEFAULT_INODE_COUNT,
  blockSize: number = DEFAULT_BLOCK_SIZE,
  totalBlocks: number = INITIAL_DATA_BLOCKS,
  maxBlocks: number = MAX_DATA_BLOCKS,
) {
  const inodeTableOffset = SUPERBLOCK.SIZE;
  const inodeTableSize = inodeCount * INODE_SIZE;
  const pathTableOffset = inodeTableOffset + inodeTableSize;
  const pathTableSize = INITIAL_PATH_TABLE_SIZE;
  const bitmapOffset = pathTableOffset + pathTableSize;
  // Reserve the bitmap region for the MAXIMUM block count, not the initial one.
  // The data region begins after the full reservation, so growing `totalBlocks`
  // (allocateBlocks / maybePreGrow) never pushes the bitmap into file data.
  const bitmapRegionSize = Math.ceil(maxBlocks / 8);
  const bitmapSize = Math.ceil(totalBlocks / 8); // currently-used portion
  // Align data region to block boundary, after the full reserved bitmap region.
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
    totalBlocks,
  };
}
