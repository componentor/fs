/**
 * Volumes as earlier builds (and broken disks) leave them, and what a mount makes of each.
 *
 * crash-injection.test.ts covers what this build can leave behind. Here the damage is made by hand,
 * the way builds before 4.3.7 made it, and the point is as much what a mount does not do: it does not
 * refuse a volume for one entry, and it does not lose or overwrite a file that is whole.
 */
import { describe, it, expect, vi, beforeEach, afterEach, type MockInstance } from 'vitest';
import { VFSEngine } from '../src/vfs/engine.js';
import { INODE, INODE_FLAG_LEFT_OUT, INODE_SIZE, INODE_TYPE, SUPERBLOCK } from '../src/vfs/layout.js';
import { crc32 } from '../src/vfs/crc32.js';
import { allocationFault, handleFrom, killPoints, mount, RecordingHandle, smallVolume, treeOf } from './helpers/crash.js';

const enc = (s: string) => new TextEncoder().encode(s);
const filled = (length: number, byte: number) => new Uint8Array(length).fill(byte);

let warn: MockInstance;
beforeEach(() => { warn = vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => { vi.restoreAllMocks(); });
const said = () => warn.mock.calls.map(c => c.join(' ')).join('\n');

/** A volume built by `build`, as bytes with the fields the tests damage. */
class Image {
  readonly bytes: Uint8Array;
  readonly view: DataView;
  constructor(build: (e: VFSEngine) => void, volume?: Parameters<typeof smallVolume>[0]) {
    const disk = handleFrom(smallVolume(volume));
    const engine = mount(disk);
    build(engine);
    engine.flush();
    this.bytes = disk.snapshot();
    this.view = new DataView(this.bytes.buffer);
  }
  get pathTable() { return this.view.getFloat64(SUPERBLOCK.PATH_OFFSET, true); }
  get bitmap() { return this.view.getFloat64(SUPERBLOCK.BITMAP_OFFSET, true); }
  get data() { return this.view.getFloat64(SUPERBLOCK.DATA_OFFSET, true); }
  /** Offset of the record storing `path`. */
  record(path: string): number {
    for (let at = SUPERBLOCK.SIZE; at < this.pathTable; at += INODE_SIZE) {
      if (this.bytes[at] === INODE_TYPE.FREE) continue;
      const from = this.pathTable + this.view.getUint32(at + INODE.PATH_OFFSET, true);
      const stored = this.bytes.subarray(from, from + this.view.getUint16(at + INODE.PATH_LENGTH, true));
      if (new TextDecoder().decode(stored) === path) return at;
    }
    throw new Error(`no record for ${path}`);
  }
  seal(): void { this.view.setUint32(SUPERBLOCK.CRC32, crc32(this.bytes, 0, SUPERBLOCK.CRC32), true); }
  open(): { disk: RecordingHandle; engine: VFSEngine } {
    const disk = handleFrom(this.bytes);
    return { disk, engine: mount(disk) };
  }
}

const read = (e: VFSEngine, path: string) => { const r = e.read(path); expect(r.status, path).toBe(0); return r.data!; };

describe('a kill under an earlier build', () => {
  it('the last name is not counted yet: the file is there', () => {
    const image = new Image(e => { e.write('/old', filled(5000, 1)); e.write('/new', filled(700, 2)); });
    image.view.setUint32(SUPERBLOCK.PATH_USED, image.view.getUint32(image.record('/new') + INODE.PATH_OFFSET, true), true);
    image.seal();
    const { disk, engine } = image.open();
    expect(read(engine, '/old')).toEqual(filled(5000, 1));
    expect(read(engine, '/new')).toEqual(filled(700, 2));
    expect(allocationFault(engine, disk)).toBeNull();
    expect(said()).toMatch(/"\/new" was complete but not counted/);
    // The next name goes behind it, not over it.
    engine.write('/third', filled(10, 3));
    expect([...treeOf(mount(disk)).keys()].sort()).toEqual(['/', '/new', '/old', '/third']);
  });

  it('a file that grew has blocks marked free: the next file does not get them', () => {
    const image = new Image(e => { e.write('/grown', filled(20000, 1)); });
    image.bytes.fill(0, image.bitmap, image.bitmap + 8);
    const { disk, engine } = image.open();
    expect(said()).toMatch(/were marked free/);
    expect(allocationFault(engine, disk)).toBeNull();
    engine.write('/other', filled(20000, 2));
    expect(read(engine, '/grown')).toEqual(filled(20000, 1));
    expect(read(engine, '/other')).toEqual(filled(20000, 2));
  });

  it('two files already hold the same blocks: both stay, apart from now on, and both are named', () => {
    const image = new Image(e => { e.write('/a', filled(12000, 1)); e.write('/b', filled(9000, 2)); });
    const a = image.record('/a'), b = image.record('/b');
    // /b starts in /a's second block, as if it had been given a run /a still holds.
    const from = image.view.getUint32(a + INODE.FIRST_BLOCK, true) + 1;
    image.view.setUint32(b + INODE.FIRST_BLOCK, from, true);
    image.bytes.fill(2, image.data + from * 4096, image.data + from * 4096 + 9000);
    const { disk, engine } = image.open();
    expect(said()).toMatch(/"\/b" and "\/a" held the same blocks, so the contents of one of them are lost/);
    expect(allocationFault(engine, disk)).toBeNull();

    const before = read(engine, '/a').slice();
    expect(read(engine, '/b')).toEqual(filled(9000, 2));
    engine.write('/b', filled(9000, 3));
    const fd = new DataView(engine.open('/a', 2, 't').data!.buffer).getUint32(0, true);
    engine.fwrite(fd, filled(1, 9), 0);
    before[0] = 9;
    expect(read(engine, '/a')).toEqual(before);
    expect(read(engine, '/b')).toEqual(filled(9000, 3));
  });

  it('the file was cut before its new size was written down', () => {
    const image = new Image(e => { e.write('/f', filled(5000, 1)); });
    image.view.setUint32(SUPERBLOCK.TOTAL_BLOCKS, 60000, true);
    image.view.setUint32(SUPERBLOCK.FREE_BLOCKS, 59998, true);
    image.seal();
    const { disk, engine } = image.open();
    expect(read(engine, '/f')).toEqual(filled(5000, 1));
    expect(allocationFault(engine, disk)).toBeNull();
  });
});

describe('an entry that cannot be read', () => {
  const build = (e: VFSEngine) => { e.write('/good', filled(5000, 1)); e.write('/bad', filled(5000, 2)); e.mkdir('/dir'); };
  const damages: [string, (i: Image, at: number) => void][] = [
    ['an unknown type', (i, at) => { i.bytes[at + INODE.TYPE] = 77; }],
    ['a name that is zeros', (i, at) => { i.bytes.fill(0, i.pathTable + i.view.getUint32(at + INODE.PATH_OFFSET, true), i.pathTable + i.view.getUint32(at + INODE.PATH_OFFSET, true) + 4); }],
    ['a name that is not UTF-8', (i, at) => { i.bytes[i.pathTable + i.view.getUint32(at + INODE.PATH_OFFSET, true) + 1] = 0xff; }],
    ['a name past the path table', (i, at) => { i.view.setUint32(at + INODE.PATH_OFFSET, 1e9, true); }],
    ['blocks past the end of the file', (i, at) => { i.view.setUint32(at + INODE.FIRST_BLOCK, 1e6, true); }],
    ['a size its blocks cannot hold', (i, at) => { i.view.setFloat64(at + INODE.SIZE, 1e9, true); }],
  ];
  for (const [what, damage] of damages) {
    it(`${what}: only that one is missing, and nothing of it is erased`, () => {
      const image = new Image(build);
      const at = image.record('/bad');
      damage(image, at);
      const { disk, engine } = image.open();
      expect([...treeOf(engine).keys()].sort()).toEqual(['/', '/dir', '/good']);
      expect(read(engine, '/good')).toEqual(filled(5000, 1));
      expect(said()).toMatch(/left out/);

      // Its record is as it was, but for the mark, and its blocks are not given away.
      const record = disk.snapshot().slice(at, at + INODE_SIZE);
      const expected = image.bytes.slice(at, at + INODE_SIZE);
      expected[INODE.FLAGS] = INODE_FLAG_LEFT_OUT;
      expect(record).toEqual(expected);
      for (let i = 0; i < 20; i++) engine.write(`/more-${i}`, filled(4096, 5));
      const block = image.view.getUint32(at + INODE.FIRST_BLOCK, true);
      if (block < 1e6) expect(disk.snapshot().slice(image.data + block * 4096, image.data + block * 4096 + 5000)).toEqual(filled(5000, 2));

      // Once is enough to be told.
      warn.mockClear();
      mount(disk);
      expect(said()).toBe('');
    });
  }

  it('a hard link whose file is gone', () => {
    const image = new Image(e => { e.write('/a', enc('x')); e.link('/a', '/b'); e.write('/c', enc('y')); });
    image.bytes[image.record('/a') + INODE.TYPE] = INODE_TYPE.FREE;
    const { engine } = image.open();
    expect([...treeOf(engine).keys()].sort()).toEqual(['/', '/c']);
  });

  it('a file that lost its name goes by its hard link', () => {
    const image = new Image(e => { e.write('/a', enc('x')); e.link('/a', '/b'); });
    image.bytes[image.pathTable + image.view.getUint32(image.record('/a') + INODE.PATH_OFFSET, true)] = 0;
    const { engine } = image.open();
    expect(read(engine, '/b')).toEqual(enc('x'));
  });

  it('the root directory itself: it is made again and everything is in it', () => {
    const image = new Image(build);
    image.bytes[image.record('/') + INODE.TYPE] = INODE_TYPE.FREE;
    const { engine } = image.open();
    expect(read(engine, '/good')).toEqual(filled(5000, 1));
    expect(engine.mkdir('/more').status).toBe(0);
  });
});

describe('what a mount does not touch', () => {
  it('a healthy volume: it only reads', () => {
    const image = new Image(e => { e.mkdir('/d'); e.write('/d/f', filled(5000, 1)); e.link('/d/f', '/g'); e.unlink('/d/f'); });
    const { disk } = image.open();
    expect(disk.ops).toEqual([]);
    expect(said()).toBe('');
  });

  it('a volume it refuses: not one byte is written', () => {
    const cases: ((i: Image) => void)[] = [
      i => { i.bytes.fill(0, 0, SUPERBLOCK.SIZE); },                              // the superblock is gone
      i => { i.bytes[0] = 1; },                                                   // not a volume
      i => { i.bytes[20] ^= 1; },                                                 // checksum
      i => { i.view.setUint32(SUPERBLOCK.VERSION, 9, true); i.seal(); },
      i => { i.view.setUint32(SUPERBLOCK.PATH_USED, 1e9, true); i.seal(); },
    ];
    for (const damage of cases) {
      const image = new Image(e => e.write('/f', filled(5000, 1)));
      damage(image);
      const disk = handleFrom(image.bytes);
      expect(() => mount(disk)).toThrow(/^Corrupt VFS/);
      expect(disk.ops).toEqual([]);
    }
  });

  it('a short read is an error, not an empty file', () => {
    const image = new Image(e => e.write('/f', filled(5000, 1)));
    const disk = handleFrom(image.bytes);
    const whole = disk.read.bind(disk);
    disk.read = (buf, opts) => (buf.byteLength > 64 ? whole(buf.subarray(0, 64), opts) : whole(buf, opts));
    expect(() => mount(disk)).toThrow(/cut short/);
    expect(disk.ops).toEqual([]);
  });
});

describe('a first visit cut short', () => {
  it('is an empty volume, at every point of the format', () => {
    const fresh = new RecordingHandle(0);
    mount(fresh);
    for (const point of killPoints(new Uint8Array(0), fresh.ops)) {
      const disk = handleFrom(point.image);
      const engine = mount(disk);
      expect([...treeOf(engine).keys()], point.label).toEqual(['/']);
      expect(engine.write('/f', enc('x')).status, point.label).toBe(0);
    }
  });

  it('is one as earlier builds formatted as well, superblock first', () => {
    const fresh = new RecordingHandle(0);
    mount(fresh);
    const bytes = fresh.snapshot();
    const view = new DataView(bytes.buffer);
    view.setUint32(SUPERBLOCK.PATH_USED, 0, true);
    view.setUint32(SUPERBLOCK.CRC32, crc32(bytes, 0, SUPERBLOCK.CRC32), true);
    bytes.fill(0, SUPERBLOCK.SIZE, SUPERBLOCK.SIZE + INODE_SIZE);
    expect([...treeOf(mount(handleFrom(bytes))).keys()]).toEqual(['/']);
  });
});

describe('room', () => {
  it('a full volume is overwritten in place rather than grown for a second copy', () => {
    const disk = handleFrom(smallVolume({ blocks: 8 }));
    const engine = mount(disk);
    engine.write('/f', filled(7 * 4096, 1));
    const size = disk.getSize();
    expect(engine.write('/f', filled(7 * 4096, 2)).status).toBe(0);
    expect(engine.write('/f', filled(8 * 4096, 3)).status).toBe(0);
    expect(read(engine, '/f')).toEqual(filled(8 * 4096, 3));
    expect(allocationFault(engine, disk)).toBeNull();
    expect(disk.getSize()).toBe(size);
  });

  it('a table does not grow past the size a mount accepts', () => {
    const limits = { maxInodes: 64, maxPathTable: 8192 };
    const disk = handleFrom(smallVolume());
    const engine = new VFSEngine();
    engine.init(disk as unknown as FileSystemSyncAccessHandle, { limits });
    const fill = (name: (i: number) => string) => { for (let i = 0; i < 200; i++) engine.write(name(i), enc('x')); };
    expect(() => fill(i => `/${i}`)).toThrow(/ENOSPC/);
    expect(() => { for (let i = 0; i < 200; i++) engine.rename(`/${i % 40}`, `/${'n'.repeat(200)}${i}`); }).toThrow(/ENOSPC/);
    const again = new VFSEngine();
    expect(() => again.init(disk as unknown as FileSystemSyncAccessHandle, { limits })).not.toThrow();
    expect(sortedTree(again)).toEqual(sortedTree(engine));
  });
});

const sortedTree = (e: VFSEngine) => [...treeOf(e)].sort();

describe('the bitmap and the superblock are written ahead', () => {
  const SIZES = { inodes: 1024, pathBytes: 16384, blocks: 1500 };

  it('a kill at any moment leaves them claiming too much, never too little, and is put right in silence', () => {
    const disk = handleFrom(smallVolume(SIZES));
    const engine = mount(disk);
    for (let i = 0; i < 700; i++) {   // past the end of both reserves
      engine.write(`/some-longer-name-${i}`, filled(1 + (i % 3) * 4096, i % 251));
      if (i % 5 === 4) engine.unlink(`/some-longer-name-${i - 2}`);
      if (i % 23) continue;

      const image = disk.snapshot();
      const v = new DataView(image.buffer);
      const bitmapAt = v.getFloat64(SUPERBLOCK.BITMAP_OFFSET, true);
      const total = v.getUint32(SUPERBLOCK.TOTAL_BLOCKS, true);
      const used = (b: number) => (image[bitmapAt + (b >>> 3)] >>> (b & 7)) & 1;
      // What a build that trusts these fields needs of them.
      for (let at = SUPERBLOCK.SIZE; at < SUPERBLOCK.SIZE + SIZES.inodes * INODE_SIZE; at += INODE_SIZE) {
        if (image[at] === INODE_TYPE.FREE) continue;
        expect(v.getUint32(at + INODE.PATH_OFFSET, true) + v.getUint16(at + INODE.PATH_LENGTH, true)).toBeLessThanOrEqual(v.getUint32(SUPERBLOCK.PATH_USED, true));
        const first = v.getUint32(at + INODE.FIRST_BLOCK, true);
        for (let b = first; b < first + v.getUint32(at + INODE.BLOCK_COUNT, true); b++) expect(used(b)).toBe(1);
      }
      let free = 0;
      for (let b = 0; b < total; b++) free += 1 - used(b);
      expect(v.getUint32(SUPERBLOCK.FREE_BLOCKS, true)).toBeLessThanOrEqual(free);

      const next = handleFrom(image);
      const mounted = mount(next);
      expect(treeOf(mounted)).toEqual(treeOf(engine));
      expect(allocationFault(mounted, next)).toBeNull();
      expect(said()).toBe('');
    }
  });

  it('flush writes what is exact: nothing is left for a mount to do', () => {
    const disk = handleFrom(smallVolume(SIZES));
    const engine = mount(disk);
    for (let i = 0; i < 20; i++) engine.write(`/f${i}`, filled(5000, i));
    engine.flush();
    const next = handleFrom(disk.snapshot());
    mount(next);
    expect(next.ops).toEqual([]);
  });
});
