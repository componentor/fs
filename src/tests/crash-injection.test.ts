/**
 * A tab closed or killed between any two writes must not cost a file.
 *
 * Every scenario builds a volume, records the writes of one operation, and mounts what each cut
 * through that sequence leaves behind (see helpers/crash.ts). After each cut:
 *
 *  - the volume mounts;
 *  - every file outside the operation is there, byte for byte;
 *  - the operation is whole or absent (or, where POSIX itself promises no more, one of the steps it
 *    is made of: see `between`);
 *  - no two files share a block, and the bitmap and the free count agree with the inodes;
 *  - mounting again finds the same volume with nothing left to repair.
 */
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { writeFileSync } from 'node:fs';
import type { VFSEngine } from '../src/vfs/engine.js';
import {
  allocationFault, handleFrom, killPoints, mount, powerPoints, sameTree, smallVolume, treeOf,
  type CrashPoint, type Tree,
} from './helpers/crash.js';

const O_RDWR = 2, O_CREAT = 64, O_TRUNC = 512, O_APPEND = 1024;
const TAB = 'tab';

/** Deterministic bytes, different for every seed. */
function bytes(length: number, seed: number): Uint8Array {
  const out = new Uint8Array(length);
  let x = seed * 2654435761 >>> 0 || 1;
  for (let i = 0; i < length; i++) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; out[i] = x; }
  return out;
}

function openFd(e: VFSEngine, path: string, flags: number): number {
  const r = e.open(path, flags, TAB);
  if (r.status !== 0) throw new Error(`open ${path}: ${r.status}`);
  return new DataView(r.data!.buffer, r.data!.byteOffset).getUint32(0, true);
}

interface Scenario {
  name: string;
  volume?: Parameters<typeof smallVolume>[0];
  setup?: (e: VFSEngine) => void;
  op: (e: VFSEngine) => void;
  /** Accepts a tree that is neither the one before nor the one after. */
  between?: (tree: Tree, before: Tree, after: Tree) => boolean;
}

/** Files every scenario starts with; none of them is ever touched by the operation. */
function bystanders(e: VFSEngine): void {
  e.mkdir('/keep');
  e.write('/keep/small', bytes(700, 1));
  e.write('/keep/large', bytes(9000, 2));
  e.write('/keep/empty', new Uint8Array(0));
  e.symlink('small', '/keep/link');
  e.link('/keep/large', '/keep/large-too');
}

/** Every name in `tree` is as it was before or as it is after: a sequence of steps, partly done. */
const stepwise = (tree: Tree, before: Tree, after: Tree): boolean => {
  for (const [path, what] of tree) if (before.get(path) !== what && after.get(path) !== what) return false;
  for (const path of before.keys()) if (after.has(path) && !tree.has(path)) return false;
  for (const path of tree.keys()) {
    const parent = path.slice(0, path.lastIndexOf('/')) || '/';
    if (!tree.has(parent)) return false;
  }
  return true;
};

/** Bytes written in place through a descriptor: only that file's contents may be in between. */
const onlyContentsOf = (file: string) => (tree: Tree, before: Tree): boolean => {
  if (tree.size !== before.size) return false;
  for (const [path, what] of before) if (path !== file && tree.get(path) !== what) return false;
  return tree.has(file);
};

const scenarios: Scenario[] = [
  { name: 'create', op: e => e.write('/new', bytes(5000, 10)) },
  { name: 'create, empty', op: e => e.write('/new', new Uint8Array(0)) },
  { name: 'create by open(O_CREAT)', op: e => openFd(e, '/new', O_RDWR | O_CREAT) },
  { name: 'create by open(O_CREAT|O_TRUNC)', op: e => openFd(e, '/new', O_RDWR | O_CREAT | O_TRUNC) },
  { name: 'mkdir', op: e => e.mkdir('/dir') },
  { name: 'mkdir, recursive', op: e => e.mkdir('/a/b/c/d', 1), between: stepwise },
  { name: 'mkdtemp', op: e => e.mkdtemp('/tmp-'), between: (tree, before) => tree.size === before.size + 1 },
  { name: 'symlink', op: e => e.symlink('keep/small', '/sym') },
  { name: 'link', setup: e => e.write('/f', bytes(300, 10)), op: e => e.link('/f', '/hard') },

  { name: 'overwrite, same size', setup: e => e.write('/f', bytes(6000, 10)), op: e => e.write('/f', bytes(6000, 11)) },
  { name: 'overwrite, smaller', setup: e => e.write('/f', bytes(20000, 10)), op: e => e.write('/f', bytes(300, 11)) },
  { name: 'overwrite, larger', setup: e => e.write('/f', bytes(300, 10)), op: e => e.write('/f', bytes(20000, 11)) },
  { name: 'overwrite, to empty', setup: e => e.write('/f', bytes(6000, 10)), op: e => e.write('/f', new Uint8Array(0)) },
  { name: 'overwrite through a hard link', setup: e => { e.write('/f', bytes(6000, 10)); e.link('/f', '/g'); }, op: e => e.write('/g', bytes(9000, 11)) },

  { name: 'append, within the block', setup: e => e.write('/f', bytes(300, 10)), op: e => e.append('/f', bytes(300, 11)) },
  { name: 'append, to a larger run', setup: e => e.write('/f', bytes(4000, 10)), op: e => e.append('/f', bytes(9000, 11)) },
  { name: 'write at a position, within the file', setup: e => e.write('/f', bytes(20000, 10)), op: e => e.fwrite(openFd(e, '/f', O_RDWR), bytes(5000, 11), 6000), between: onlyContentsOf('/f') },
  { name: 'write at a position, past the end', setup: e => e.write('/f', bytes(300, 10)), op: e => e.fwrite(openFd(e, '/f', O_RDWR), bytes(5000, 11), 9000) },
  { name: 'write through O_APPEND', setup: e => e.write('/f', bytes(4000, 10)), op: e => e.fwrite(openFd(e, '/f', O_RDWR | O_APPEND), bytes(500, 11), null) },

  { name: 'truncate, to empty', setup: e => e.write('/f', bytes(20000, 10)), op: e => e.truncate('/f', 0) },
  { name: 'truncate, shorter', setup: e => e.write('/f', bytes(20000, 10)), op: e => e.truncate('/f', 5000) },
  { name: 'truncate, longer within the block', setup: e => e.write('/f', bytes(300, 10)), op: e => e.truncate('/f', 900) },
  { name: 'truncate, longer', setup: e => e.write('/f', bytes(300, 10)), op: e => e.truncate('/f', 30000) },
  { name: 'truncate by open(O_TRUNC)', setup: e => e.write('/f', bytes(20000, 10)), op: e => openFd(e, '/f', O_RDWR | O_TRUNC) },

  { name: 'copy', op: e => e.copy('/keep/large', '/copy') },
  { name: 'copy over a file', setup: e => e.write('/copy', bytes(300, 10)), op: e => e.copy('/keep/large', '/copy') },

  { name: 'rename', setup: e => e.write('/f', bytes(6000, 10)), op: e => e.rename('/f', '/g') },
  { name: 'rename over a file', setup: e => { e.write('/f', bytes(6000, 10)); e.write('/g', bytes(9000, 11)); }, op: e => e.rename('/f', '/g') },
  { name: 'rename over a newer file', setup: e => { e.write('/g', bytes(9000, 11)); e.write('/f', bytes(6000, 10)); }, op: e => e.rename('/f', '/g') },
  { name: 'rename over a file with another name', setup: e => { e.write('/f', bytes(6000, 10)); e.write('/g', bytes(9000, 11)); e.link('/g', '/h'); }, op: e => e.rename('/f', '/g') },
  { name: 'rename over a hard link', setup: e => { e.write('/f', bytes(6000, 10)); e.write('/h', bytes(9000, 11)); e.link('/h', '/g'); }, op: e => e.rename('/f', '/g') },
  { name: 'rename of a hard link over a file', setup: e => { e.write('/h', bytes(6000, 10)); e.link('/h', '/f'); e.write('/g', bytes(9000, 11)); }, op: e => e.rename('/f', '/g') },
  { name: 'rename of a directory', setup: tree('/d'), op: e => e.rename('/d', '/moved') },
  { name: 'rename of a directory over a directory', setup: e => { tree('/d')(e); tree('/moved', 30)(e); e.write('/moved/only-there', bytes(500, 40)); }, op: e => e.rename('/d', '/moved', true) },
  {
    name: 'rename of a directory over one it shares hard links with',
    setup: e => {
      tree('/d')(e); tree('/moved', 30)(e);
      e.link('/moved/one', '/d/linked'); e.link('/d/one', '/moved/linked'); e.link('/moved/sub/two', '/outside');
    },
    op: e => e.rename('/d', '/moved', true),
  },

  { name: 'unlink', setup: e => e.write('/f', bytes(9000, 10)), op: e => e.unlink('/f') },
  { name: 'unlink of a hard link', setup: e => { e.write('/f', bytes(9000, 10)); e.link('/f', '/g'); }, op: e => e.unlink('/g') },
  { name: 'unlink of the first name', setup: e => { e.write('/f', bytes(9000, 10)); e.link('/f', '/g'); e.link('/f', '/h'); }, op: e => e.unlink('/f') },
  { name: 'rmdir', setup: e => e.mkdir('/d'), op: e => e.rmdir('/d') },
  { name: 'rmdir, recursive', setup: tree('/d'), op: e => e.rmdir('/d', 1), between: stepwise },

  { name: 'the path table grows', volume: { pathBytes: 256 }, setup: e => e.write('/f', bytes(30000, 10)), op: e => e.write('/' + 'n'.repeat(200), bytes(5000, 11)) },
  { name: 'the path table grows in a rename', volume: { pathBytes: 256 }, setup: e => e.write('/f', bytes(30000, 10)), op: e => e.rename('/f', '/' + 'n'.repeat(200)) },
  { name: 'the inode table grows', volume: { inodes: 8 }, setup: e => e.write('/f', bytes(30000, 10)), op: e => e.write('/g', bytes(5000, 11)) },
  { name: 'the data region grows', volume: { blocks: 8 }, setup: e => e.write('/f', bytes(6000, 10)), op: e => e.write('/g', bytes(30000, 11)) },
  { name: 'the data region grows in an append', volume: { blocks: 8 }, setup: e => e.write('/f', bytes(6000, 10)), op: e => e.append('/f', bytes(30000, 11)) },
  { name: 'the data region is trimmed', volume: { blocks: 20000, blockSize: 512 }, setup: e => e.write('/f', bytes(3000000, 10)), op: e => e.unlink('/f') },
  { name: 'the data region grows while idle', op: e => e.maybePreGrow(true), volume: { blockSize: 512 } },
  {
    name: 'a burst of changes', between: stepwiseBurst(),
    op: e => burst(e),
  },
];

function tree(root: string, seed = 20): (e: VFSEngine) => void {
  return e => {
    e.mkdir(root);
    e.write(`${root}/one`, bytes(5000, seed));
    e.mkdir(`${root}/sub`);
    e.write(`${root}/sub/two`, bytes(200, seed + 1));
    e.symlink('one', `${root}/sub/three`);
  };
}

/** Operations back to back, each reusing what the one before gave up. */
const burstSteps: ((e: VFSEngine) => void)[] = [
  e => e.write('/b1', bytes(9000, 50)),
  e => e.write('/b2', bytes(5000, 51)),
  e => e.unlink('/b1'),
  e => e.write('/b3', bytes(9000, 52)),
  e => e.append('/b2', bytes(9000, 53)),
  e => e.rename('/b3', '/b2'),
  e => e.write('/b4', bytes(60000, 54)),
  e => e.write('/b2', bytes(12000, 55)),
  e => e.truncate('/b4', 100),
  e => e.write('/b5', bytes(50000, 56)),
];
function burst(e: VFSEngine): void { for (const step of burstSteps) step(e); }

/** The burst's only legal states are the ones between its steps. */
function stepwiseBurst() {
  let states: Tree[] | null = null;
  return (tree: Tree) => {
    if (!states) {
      const e = mount(handleFrom(smallVolume()));
      bystanders(e);
      states = burstSteps.map(step => { step(e); return treeOf(e); });
    }
    return states.some(s => sameTree(s, tree));
  };
}

type Verdict = 'does not mount' | 'a later write damages a file' | 'a bystander is damaged' | 'half done' | 'allocation is wrong' | 'not repaired for good';

function judge(point: CrashPoint, s: Scenario, before: Tree, after: Tree): { verdict: Verdict; why: string } | null {
  const disk = handleFrom(point.image);
  let engine: VFSEngine;
  try { engine = mount(disk); } catch (err) { return { verdict: 'does not mount', why: (err as Error).message }; }

  const now = treeOf(engine);
  for (const [path, what] of before) {
    if (path.startsWith('/keep') && now.get(path) !== what) return { verdict: 'a bystander is damaged', why: `${path}: ${now.get(path)}, was ${what}` };
  }
  const victim = laterWriteDamages(point, now);
  if (victim) return { verdict: 'a later write damages a file', why: victim };
  const fault = allocationFault(engine, disk);
  if (fault) return { verdict: 'allocation is wrong', why: fault };
  if (!sameTree(now, before) && !sameTree(now, after) && !s.between?.(now, before, after)) {
    return { verdict: 'half done', why: JSON.stringify([...now].filter(([p, w]) => before.get(p) !== w || after.get(p) !== w)) };
  }

  disk.startRecording();
  const again = mount(disk);
  if (disk.ops.length) return { verdict: 'not repaired for good', why: `a second mount still wrote ${disk.ops.map(o => o.kind === 'write' ? `${o.bytes.length}@${o.at}` : o.kind).join(', ')}` };
  if (!sameTree(treeOf(again), now)) return { verdict: 'not repaired for good', why: 'a second mount found another tree' };
  return null;
}

/**
 * What a wrong bitmap leads to: the next visit writes files of its own into the space it believes
 * is free. Nothing that was there may change. Done on a copy, so the mount itself is judged as is.
 */
function laterWriteDamages(point: CrashPoint, now: Tree): string | null {
  const engine = mount(handleFrom(point.image));
  const { freeBlocks, blockSize } = engine as unknown as { freeBlocks: number; blockSize: number };
  const added = new Map<string, Uint8Array>();
  for (let i = 0; i < Math.min(freeBlocks, 64); i++) {
    const data = bytes(blockSize, 900 + i);
    if (engine.write(`/later-${i}`, data).status !== 0) return `cannot write /later-${i}`;
    added.set(`/later-${i}`, data);
  }
  const then = treeOf(engine);
  for (const [path, what] of now) if (then.get(path) !== what) return path;
  for (const [path, data] of added) {
    const got = engine.read(path).data!;
    if (got.length !== data.length || got.some((b, i) => b !== data[i])) return path;
  }
  return null;
}

function record(s: Scenario) {
  const disk = handleFrom(smallVolume(s.volume));
  const engine = mount(disk);
  bystanders(engine);
  s.setup?.(engine);
  engine.flush();
  const image = disk.snapshot();
  const before = treeOf(engine);
  disk.startRecording();
  s.op(engine);
  return { image, before, after: treeOf(engine), ops: disk.ops };
}

/**
 * Cut the mount's own repairs short as well: whatever they leave, the next mount must finish.
 * At every write, or at some spread over a long repair: carrying on a table's growth writes exactly
 * what the growth itself would have, and those cuts are tried on their own.
 */
function judgeRepairs(point: CrashPoint, s: Scenario, before: Tree, after: Tree) {
  const disk = handleFrom(point.image);
  mount(disk);
  if (disk.ops.length === 0) return null;
  const every = FULL ? 1 : Math.ceil(disk.ops.length / 12);
  let at = 0;
  for (const inner of killPoints(point.image, disk.ops)) {
    if (at++ % every) continue;
    const fault = judge(inner, s, before, after);
    if (fault) return { verdict: fault.verdict, why: `the repair cut short ${inner.label}: ${fault.why}` };
  }
  return null;
}

/** `CRASH_REPORT=<file>` writes one line per scenario: failed cuts, cuts, and how they failed.
 *  `CRASH_SUBSETS=<n>` tries n subsets per flush in the power-loss class, and every cut of every
 *  repair in the other. */
const FULL = process.env.CRASH_SUBSETS !== undefined;
const report: string[] = [];
afterAll(() => { if (process.env.CRASH_REPORT) writeFileSync(process.env.CRASH_REPORT, report.join('\n') + '\n'); });

// Hundreds of mounts per test, and a loaded machine: the default 5 s is no measure of a hang.
vi.setConfig({ testTimeout: 60_000 });

beforeAll(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterAll(() => { vi.restoreAllMocks(); });

describe('a kill between any two writes', () => {
  for (const s of scenarios) {
    it(s.name, () => {
      const { image, before, after, ops } = record(s);
      const failures: string[] = [];
      const counts = new Map<string, number>();
      let points = 0;
      for (const point of killPoints(image, ops)) {
        points++;
        const fault = judge(point, s, before, after) ?? judgeRepairs(point, s, before, after);
        if (!fault) continue;
        counts.set(fault.verdict, (counts.get(fault.verdict) ?? 0) + 1);
        failures.push(`${point.label}: ${fault.verdict}: ${fault.why}`);
      }
      report.push(`kill\t${s.name}\t${failures.length}/${points}\t${[...counts].map(([k, n]) => `${n} ${k}`).join(', ')}`);
      expect(failures).toEqual([]);
    });
  }
});

describe('a power loss: any subset of the writes since the last flush', () => {
  // Without a flush the disk promises no order, and the engine does not buy one per operation. What
  // is promised is that nothing already flushed is lost and that the volume mounts; the interrupted
  // operation itself may be incomplete (a name without its data reads as whatever the disk held).
  for (const s of scenarios) {
    it(s.name, () => {
      const { image, before, after, ops } = record(s);
      const failures: string[] = [];
      let points = 0, incomplete = 0;
      for (const point of powerPoints(image, ops, Number(process.env.CRASH_SUBSETS ?? 48))) {
        points++;
        const fault = judge(point, s, before, after);
        if (!fault) continue;
        if (fault.verdict === 'half done') incomplete++;
        else failures.push(`${point.label}: ${fault.verdict}: ${fault.why}`);
      }
      report.push(`power\t${s.name}\t${failures.length}/${points}\t${incomplete} incomplete`);
      expect(failures).toEqual([]);
    });
  }
});
