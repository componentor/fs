/**
 * When a volume cannot be read the filesystem goes on in `opfs` mode, in the directory the volume
 * is in. The volume's file is then the only copy of what was in it, and nothing a program does
 * through the filesystem may reach it.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { OPFSEngine } from '../src/opfs-engine.js';
import { installMockOPFS, snapshot, type MockDirectoryHandle } from './helpers/mock-opfs.js';

const O_RDWR = 2, O_CREAT = 64, O_TRUNC = 512;
const enc = (s: string) => new TextEncoder().encode(s);

let opfs: { root: MockDirectoryHandle; restore: () => void };
let engine: OPFSEngine;
const volume = new Uint8Array(5000).fill(7);

beforeEach(async () => {
  opfs = installMockOPFS();
  for (const name of ['.vfs.bin', '.vfs.bin.tmp']) (await opfs.root.getFileHandle(name, { create: true })).setBytes(volume);
  engine = new OPFSEngine();
  await engine.init(opfs.root as unknown as FileSystemDirectoryHandle);
  await engine.write('/mine', enc('x'));
});
afterEach(() => opfs.restore());

describe('opfs mode beside a volume it could not read', () => {
  it('does not show the volume', async () => {
    const { data } = await engine.readdir('/');
    expect(new DataView(data!.buffer).getUint32(0, true)).toBe(1);
    expect((await engine.exists('/.vfs.bin')).data![0]).toBe(0);
    expect((await engine.stat('/.vfs.bin')).status).not.toBe(0);
    expect((await engine.read('/.vfs.bin')).status).not.toBe(0);
  });

  it('leaves it byte for byte, whatever is asked', async () => {
    for (const path of ['/.vfs.bin', '/.vfs.bin.tmp', '/x/../.vfs.bin']) {
      const results = [
        await engine.write(path, enc('gone')),
        await engine.append(path, enc('gone')),
        await engine.truncate(path, 0),
        await engine.open(path, O_RDWR | O_CREAT | O_TRUNC, 'tab'),
        await engine.rename('/mine', path),
        await engine.rename(path, '/elsewhere'),
        await engine.copy('/mine', path),
        await engine.mkdir(path),
        await engine.rmdir(path, 1),
        await engine.unlink(path),
      ];
      expect(results.map(r => r.status === 0), path).toEqual(results.map(() => false));
    }
    for (const name of ['.vfs.bin', '.vfs.bin.tmp']) {
      expect(snapshot((await opfs.root.getFileHandle(name)).handle)).toEqual(volume);
    }
    expect((await engine.read('/mine')).data).toEqual(enc('x'));
  });
});
