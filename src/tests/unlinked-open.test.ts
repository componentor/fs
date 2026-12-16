/**
 * A file that is unlinked, or replaced by a rename, while a descriptor has it open.
 *
 * Its blocks and its inode used to be free at once while the descriptor went on pointing at them, so a
 * write through it landed in whichever file had been given them since.
 */
import { describe, it, expect } from 'vitest';
import type { VFSEngine } from '../src/vfs/engine.js';
import { allocationFault, handleFrom, mount, smallVolume } from './helpers/crash.js';

const filled = (length: number, byte: number) => new Uint8Array(length).fill(byte);
const openFd = (e: VFSEngine, path: string, tab = 'tab') => new DataView(e.open(path, 2, tab).data!.buffer).getUint32(0, true);

const removals: [string, (e: VFSEngine) => void][] = [
  ['unlinked', e => { e.unlink('/t'); }],
  ['replaced by a rename', e => { e.write('/n', filled(10, 3)); e.rename('/n', '/t'); e.unlink('/t'); }],
  ['removed with its directory', e => { e.mkdir('/d'); e.rename('/t', '/d/t'); e.rmdir('/d', 1); }],
];

describe('an open file whose name is gone', () => {
  for (const [how, remove] of removals) {
    it(`${how}: goes on through its descriptor and touches no other file`, () => {
      const disk = handleFrom(smallVolume({ blocks: 8 }));
      const e = mount(disk);
      e.write('/t', filled(5000, 1));
      const fd = openFd(e, '/t');
      remove(e);
      for (let i = 0; i < 5; i++) e.write(`/other-${i}`, filled(4096, 2));

      expect(e.fwrite(fd, filled(4096, 9), 0).status).toBe(0);
      expect(e.fwrite(fd, filled(9000, 8), 5000).status).toBe(0); // and it can grow
      expect(e.ftruncate(fd, 12000).status).toBe(0);
      const back = e.fread(fd, 20000, 0).data!;
      expect(back.length).toBe(12000);
      expect([back[0], back[4500], back[6000]]).toEqual([9, 1, 8]);
      for (let i = 0; i < 5; i++) expect(e.read(`/other-${i}`).data).toEqual(filled(4096, 2));
      expect(new DataView(e.fstat(fd).data!.buffer).getUint32(49, true)).toBe(0); // nlink
      expect(e.getPathForFd(fd)).toBeNull();

      // A tab that goes away now leaves nothing of it.
      const after = handleFrom(disk.snapshot());
      expect(allocationFault(mount(after), after)).toBeNull();

      e.close(fd);
      e.flush();
      expect(allocationFault(e, disk)).toBeNull();
    });
  }

  it('is given up when the tab that had it open is cleaned up, and not before the last descriptor', () => {
    const disk = handleFrom(smallVolume());
    const e = mount(disk);
    e.write('/t', filled(5000, 1));
    const mine = openFd(e, '/t', 'a');
    openFd(e, '/t', 'b');
    e.unlink('/t');
    e.close(mine);
    expect(allocationFault(e, disk)).toMatch(/belongs to nobody/);
    e.cleanupTab('b');
    e.flush();
    expect(allocationFault(e, disk)).toBeNull();
  });
});
