/**
 * Crash injection for the VFS engine.
 *
 * A tab can be closed or killed between any two of the engine's writes. {@link RecordingHandle}
 * keeps every write and truncate an operation makes; {@link crashPoints} replays them up to each
 * point and hands back the volume as the next visit would find it.
 *
 * Two classes are kept apart:
 *
 *  - **kill**: the process dies. The OS still holds every write that returned, in order, so the
 *    volume is an exact prefix of the sequence. A write larger than a page can be cut at a page
 *    boundary, so those are also replayed half done.
 *  - **power**: the machine dies. Writes since the last flush reach the disk in any order, or not
 *    at all, so the volume is any subset of them.
 */
import { VFSEngine } from '../../src/vfs/engine.js';
import { INODE, INODE_FLAG_LEFT_OUT, INODE_SIZE, INODE_TYPE, SUPERBLOCK, VFS_MAGIC, VFS_VERSION } from '../../src/vfs/layout.js';
import { crc32 } from '../../src/vfs/crc32.js';
import { MockSyncHandle } from './mock-handle.js';

export type DiskOp =
  | { kind: 'write'; at: number; bytes: Uint8Array }
  | { kind: 'truncate'; size: number }
  | { kind: 'flush' };

const PAGE = 4096;

export class RecordingHandle extends MockSyncHandle {
  ops: DiskOp[] = [];
  bytesWritten = 0;

  /** The volume as it is now, copied. */
  snapshot(): Uint8Array {
    const image = new Uint8Array(this.getSize());
    this.read(image, { at: 0 });
    return image;
  }

  /** Forget what was recorded so far: the next operation is the one under test. */
  startRecording(): void {
    this.ops = [];
    this.bytesWritten = 0;
  }

  override write(buf: Uint8Array, opts?: { at?: number }): number {
    this.ops.push({ kind: 'write', at: opts?.at ?? 0, bytes: buf.slice() });
    this.bytesWritten += buf.byteLength;
    return super.write(buf, opts);
  }

  override truncate(size: number): void {
    this.ops.push({ kind: 'truncate', size });
    super.truncate(size);
  }

  override flush(): void {
    this.ops.push({ kind: 'flush' });
    super.flush();
  }
}

export function handleFrom(image: Uint8Array): RecordingHandle {
  const handle = new RecordingHandle(0);
  handle.write(image, { at: 0 });
  handle.startRecording();
  return handle;
}

export function mount(handle: MockSyncHandle): VFSEngine {
  const engine = new VFSEngine();
  engine.init(handle as unknown as FileSystemSyncAccessHandle);
  return engine;
}

/**
 * An empty volume with tables small enough that a test can make them grow.
 *
 * `format` always lays out 100,000 inodes and a 256 KB path table; the mount accepts any sizes the
 * superblock declares.
 */
export function smallVolume(opts: { inodes?: number; pathBytes?: number; blocks?: number; maxBlocks?: number; blockSize?: number } = {}): Uint8Array {
  const { inodes = 32, pathBytes = 2048, blocks = 64, maxBlocks = 65536, blockSize = 4096 } = opts;
  const pathOffset = SUPERBLOCK.SIZE + inodes * INODE_SIZE;
  const bitmapOffset = pathOffset + pathBytes;
  const dataOffset = Math.ceil((bitmapOffset + Math.ceil(maxBlocks / 8)) / blockSize) * blockSize;
  const image = new Uint8Array(dataOffset + blocks * blockSize);
  const v = new DataView(image.buffer);
  v.setUint32(SUPERBLOCK.MAGIC, VFS_MAGIC, true);
  v.setUint32(SUPERBLOCK.VERSION, VFS_VERSION, true);
  v.setUint32(SUPERBLOCK.INODE_COUNT, inodes, true);
  v.setUint32(SUPERBLOCK.BLOCK_SIZE, blockSize, true);
  v.setUint32(SUPERBLOCK.TOTAL_BLOCKS, blocks, true);
  v.setUint32(SUPERBLOCK.FREE_BLOCKS, blocks, true);
  v.setFloat64(SUPERBLOCK.INODE_OFFSET, SUPERBLOCK.SIZE, true);
  v.setFloat64(SUPERBLOCK.PATH_OFFSET, pathOffset, true);
  v.setFloat64(SUPERBLOCK.DATA_OFFSET, dataOffset, true);
  v.setFloat64(SUPERBLOCK.BITMAP_OFFSET, bitmapOffset, true);
  v.setUint32(SUPERBLOCK.PATH_USED, 1, true);
  v.setUint32(SUPERBLOCK.CRC32, crc32(image, 0, SUPERBLOCK.CRC32), true);
  // The root directory, in slot 0.
  const root = SUPERBLOCK.SIZE;
  v.setUint8(root + INODE.TYPE, INODE_TYPE.DIRECTORY);
  v.setUint16(root + INODE.PATH_LENGTH, 1, true);
  v.setUint16(root + INODE.NLINK, 2, true);
  v.setUint32(root + INODE.MODE, 0o040755, true);
  image[pathOffset] = 47; // '/'
  return image;
}

// ---------- What a volume holds ----------

/** name → everything a program can see of it except times. Hard links share a `group`. */
export type Tree = Map<string, string>;

interface Internals {
  pathIndex: Map<string, number>;
  inodeCache: Map<number, { type: number; size: number; firstBlock: number; blockCount: number }>;
  bitmap: Uint8Array;
  inodeCount: number;
  totalBlocks: number;
  freeBlocks: number;
  bitmapOffset: number;
  dataOffset: number;
  blockSize: number;
}
const internals = (engine: VFSEngine) => engine as unknown as Internals;

function digest(bytes: Uint8Array | null): string {
  return bytes ? `${bytes.byteLength}:${crc32(bytes).toString(16)}` : '-';
}

export function treeOf(engine: VFSEngine): Tree {
  const { pathIndex } = internals(engine);
  const groups = new Map<number, string[]>();
  for (const [path, idx] of pathIndex) {
    const names = groups.get(idx);
    if (names) names.push(path); else groups.set(idx, [path]);
  }
  const tree: Tree = new Map();
  for (const e of engine.exportAll()) {
    const names = groups.get(pathIndex.get(e.path)!)!;
    tree.set(e.path, `${e.type} ${e.mode.toString(8)} ${digest(e.data)} [${names.slice().sort().join(' ')}]`);
  }
  return tree;
}

export function sameTree(a: Tree, b: Tree): boolean {
  if (a.size !== b.size) return false;
  for (const [path, what] of a) if (b.get(path) !== what) return false;
  return true;
}

/** Why the mounted volume's allocation is wrong, or null. */
export function allocationFault(engine: VFSEngine, handle: MockSyncHandle): string | null {
  const e = internals(engine);
  const owner = new Map<number, number>();
  for (const idx of new Set(e.pathIndex.values())) {
    const inode = e.inodeCache.get(idx)!;
    if (inode.type === INODE_TYPE.DIRECTORY) continue;
    for (let b = inode.firstBlock; b < inode.firstBlock + inode.blockCount; b++) {
      if (owner.has(b)) return `block ${b} belongs to inode ${owner.get(b)} and inode ${idx}`;
      owner.set(b, idx);
    }
  }
  // An entry the mount had to leave out keeps its blocks: nobody's, but not free either.
  const leftOut = new Set<number>();
  const table = new Uint8Array(e.inodeCount * INODE_SIZE);
  handle.read(table, { at: SUPERBLOCK.SIZE });
  const v = new DataView(table.buffer);
  for (let at = 0; at < table.length; at += INODE_SIZE) {
    if (table[at + INODE.FLAGS] !== INODE_FLAG_LEFT_OUT) continue;
    const first = v.getUint32(at + INODE.FIRST_BLOCK, true);
    for (let i = 0; i < v.getUint32(at + INODE.BLOCK_COUNT, true); i++) leftOut.add(first + i);
  }
  const onDisk = new Uint8Array(Math.ceil(e.totalBlocks / 8));
  handle.read(onDisk, { at: e.bitmapOffset });
  let free = 0;
  for (let b = 0; b < e.totalBlocks; b++) {
    const used = (e.bitmap[b >>> 3] >>> (b & 7)) & 1;
    if (!used) free++;
    if (owner.has(b) && !used) return `block ${b} of inode ${owner.get(b)} is marked free`;
    if (!owner.has(b) && used && !leftOut.has(b)) return `block ${b} is marked used and belongs to nobody`;
    if (owner.has(b) && !((onDisk[b >>> 3] >>> (b & 7)) & 1)) return `block ${b} of inode ${owner.get(b)} is marked free on disk`;
  }
  if (free !== e.freeBlocks) return `free count ${e.freeBlocks}, but ${free} blocks are free`;
  if (e.dataOffset + e.totalBlocks * e.blockSize > handle.getSize()) return 'the file is shorter than its layout';
  return null;
}

// ---------- Crash points ----------

export interface CrashPoint { label: string; image: Uint8Array }

function apply(image: RecordingHandle, op: DiskOp, half = false): void {
  if (op.kind === 'truncate') MockSyncHandle.prototype.truncate.call(image, op.size);
  else if (op.kind === 'write') {
    const bytes = half ? op.bytes.subarray(0, Math.floor(op.bytes.byteLength / 2 / PAGE) * PAGE || PAGE) : op.bytes;
    MockSyncHandle.prototype.write.call(image, bytes, { at: op.at });
  }
}

function name(op: DiskOp): string {
  return op.kind === 'write' ? `write ${op.bytes.byteLength}@${op.at}` : op.kind === 'truncate' ? `truncate ${op.size}` : 'flush';
}

/** Every state a kill can leave: after 0, 1, … n writes, and each large write half done. */
export function* killPoints(before: Uint8Array, ops: DiskOp[]): Generator<CrashPoint> {
  const disk = handleFrom(before);
  yield { label: 'before the first write', image: disk.snapshot() };
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    if (op.kind === 'flush') continue;
    if (op.kind === 'write' && op.bytes.byteLength > PAGE) {
      const torn = handleFrom(disk.snapshot());
      apply(torn, op, true);
      yield { label: `write ${i + 1}/${ops.length} half done (${name(op)})`, image: torn.snapshot() };
    }
    apply(disk, op);
    yield { label: `after ${i + 1}/${ops.length} (${name(op)})`, image: disk.snapshot() };
  }
}

/** States a power loss can leave: subsets of the writes since the last flush. Exhaustive up to
 *  `limit` subsets, sampled (with a fixed seed) beyond. */
export function* powerPoints(before: Uint8Array, ops: DiskOp[], limit = 256): Generator<CrashPoint> {
  let durable = handleFrom(before);
  let epoch: DiskOp[] = [];
  let seed = 1;
  const random = () => { seed = Math.imul(seed ^ (seed >>> 15), 1 | seed) + 0x6d2b79f5 | 0; return (seed >>> 0) / 4294967296; };

  const subsets = function* (): Generator<CrashPoint> {
    const all = epoch.length <= 30 && 2 ** epoch.length <= limit;
    const count = all ? 2 ** epoch.length : limit;
    for (let s = 0; s < count; s++) {
      const disk = handleFrom(durable.snapshot());
      const kept: number[] = [];
      for (let i = 0; i < epoch.length; i++) {
        if (all ? (s >> i) & 1 : random() < 0.5) { apply(disk, epoch[i]); kept.push(i + 1); }
      }
      yield { label: `only writes ${kept.join(',') || 'none'} of ${epoch.length} (${epoch.map(name).join('; ')})`, image: disk.snapshot() };
    }
  };

  for (const op of ops) {
    if (op.kind !== 'flush') { epoch.push(op); continue; }
    if (epoch.length) yield* subsets();
    const next = handleFrom(durable.snapshot());
    for (const done of epoch) apply(next, done);
    durable = next;
    epoch = [];
  }
  if (epoch.length) yield* subsets();
}
