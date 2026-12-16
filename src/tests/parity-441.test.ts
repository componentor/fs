import { describe, it, expect, beforeEach } from 'vitest';
import { createFsHarness } from './helpers/engine-transport.js';
import type { VFSFileSystem } from '../src/filesystem.js';

let fs: VFSFileSystem;

beforeEach(() => {
  fs = createFsHarness().fs;
});

function codeOf(fn: () => unknown): string {
  try {
    fn();
    return 'OK';
  } catch (e: any) {
    return e?.code ?? e?.name ?? 'UNKNOWN';
  }
}

async function codeOfAsync(fn: () => Promise<unknown>): Promise<string> {
  try {
    await fn();
    return 'OK';
  } catch (e: any) {
    return e?.code ?? e?.name ?? 'UNKNOWN';
  }
}

describe('4.4.1 Node.js parity fixes', () => {
  describe('glob / globSync dotfiles, symlinks, and root matching', () => {
    beforeEach(() => {
      fs.mkdirSync('/root');
      fs.mkdirSync('/root/d');
      fs.writeFileSync('/root/d/.hid', 'h');
      fs.writeFileSync('/root/d/a', 'a');
      fs.writeFileSync('/root/f', 'f');
      fs.symlinkSync('/root/d', '/root/ld');
      fs.symlinkSync('/root/nope', '/root/dang');
    });

    it('excludes dotfiles unless explicitly matched, does not traverse symlinked dirs, and reports "." for root', async () => {
      const syncAll = (fs.globSync('**', { cwd: '/root' }) as string[]).sort();
      expect(syncAll).toEqual(['.', 'd', 'd/a', 'dang', 'f', 'ld']);

      const asyncAll = (await Array.fromAsync(fs.promises.glob('**', { cwd: '/root' })) as string[]).sort();
      expect(asyncAll).toEqual(['.', 'd', 'd/a', 'dang', 'f', 'ld']);

      // Explicit dot pattern still matches dotfiles
      expect(fs.globSync('d/.*', { cwd: '/root' })).toEqual(['d/.hid']);

      // withFileTypes reports symlinked dir as symlink, not directory
      const dirents = fs.globSync('*', { cwd: '/root', withFileTypes: true }) as any[];
      const ld = dirents.find((e) => e.name === 'ld');
      expect(ld.isSymbolicLink()).toBe(true);
      expect(ld.isDirectory()).toBe(false);
    });
  });

  describe('trailing-slash and empty-path checks', () => {
    it('rejects open/rm on a file with trailing slash and rmdir on "."', async () => {
      fs.writeFileSync('/f', 'hello');
      fs.mkdirSync('/e');

      expect(codeOf(() => fs.openSync('/f/', 'r'))).toBe('ENOTDIR');
      expect(await codeOfAsync(() => fs.promises.open('/f/', 'r'))).toBe('ENOTDIR');
      expect(codeOf(() => fs.rmSync('/f/'))).toBe('ENOTDIR');
      expect(await codeOfAsync(() => fs.promises.rm('/f/'))).toBe('ENOTDIR');
      expect(codeOf(() => fs.rmdirSync('/e/.'))).toBe('EINVAL');
      expect(await codeOfAsync(() => fs.promises.rmdir('/e/.'))).toBe('EINVAL');
    });

    it('rejects empty path with ENOENT in open, access, and statfs', async () => {
      expect(codeOf(() => fs.openSync('', 'r'))).toBe('ENOENT');
      expect(await codeOfAsync(() => fs.promises.open('', 'r'))).toBe('ENOENT');
      expect(codeOf(() => fs.accessSync(''))).toBe('ENOENT');
      expect(await codeOfAsync(() => fs.promises.access(''))).toBe('ENOENT');
      expect(codeOf(() => fs.statfsSync(''))).toBe('ENOENT');
      expect(await codeOfAsync(() => fs.promises.statfs(''))).toBe('ENOENT');
    });
  });

  describe('readSync and writeSync bounds validation', () => {
    it('rejects negative, fractional, or wrong-type offset, length, and position', () => {
      fs.writeFileSync('/rw', 'hello world');
      const fd = fs.openSync('/rw', 'r+');
      try {
        const buf = new Uint8Array(8);
        expect(codeOf(() => fs.readSync(fd, buf, -1, 4, 0))).toBe('ERR_OUT_OF_RANGE');
        expect(codeOf(() => fs.readSync(fd, buf, 1.5, 4, 0))).toBe('ERR_OUT_OF_RANGE');
        expect(codeOf(() => fs.readSync(fd, buf, 0, -1, 0))).toBe('ERR_OUT_OF_RANGE');
        expect(codeOf(() => fs.readSync(fd, buf, 0, 4, 1.5))).toBe('ERR_OUT_OF_RANGE');
        expect(codeOf(() => fs.readSync(fd, buf, 'x' as any, 4, 0))).toBe('ERR_INVALID_ARG_TYPE');

        const wbuf = new TextEncoder().encode('abcd');
        expect(codeOf(() => fs.writeSync(fd, wbuf, -1, 2, 0))).toBe('ERR_OUT_OF_RANGE');
        expect(codeOf(() => fs.writeSync(fd, wbuf, 0, -1, 0))).toBe('ERR_OUT_OF_RANGE');
        expect(codeOf(() => fs.writeSync(fd, wbuf, 1.5, 2, 0))).toBe('ERR_OUT_OF_RANGE');
        expect(codeOf(() => fs.writeSync(fd, wbuf, 'x' as any, 2, 0))).toBe('ERR_INVALID_ARG_TYPE');
      } finally {
        fs.closeSync(fd);
      }
    });
  });

  describe('option validation across statfs, watch, access, rm, rmdir, mkdtemp', () => {
    it('validates arguments and options with Node error codes', async () => {
      fs.writeFileSync('/f', 'x');
      fs.mkdirSync('/d');

      expect(codeOf(() => (fs as any).statfsSync(undefined))).toBe('ERR_INVALID_ARG_TYPE');
      expect(await codeOfAsync(() => (fs.promises as any).statfs(undefined))).toBe('ERR_INVALID_ARG_TYPE');
      expect(codeOf(() => (fs as any).statfs(undefined, () => {}))).toBe('ERR_INVALID_ARG_TYPE');

      expect(codeOf(() => fs.accessSync('/f', -1))).toBe('ERR_OUT_OF_RANGE');
      expect(codeOf(() => fs.accessSync('/f', 'r' as any))).toBe('ERR_INVALID_ARG_TYPE');

      expect(codeOf(() => fs.rmSync('/f', 5 as any))).toBe('ERR_INVALID_ARG_TYPE');
      expect(codeOf(() => fs.rmSync('/f', { recursive: 5 as any }))).toBe('ERR_INVALID_ARG_TYPE');
      expect(codeOf(() => fs.rmSync('/f', { maxRetries: -1 }))).toBe('ERR_OUT_OF_RANGE');

      expect(codeOf(() => fs.rmdirSync('/d', 5 as any))).toBe('ERR_INVALID_ARG_TYPE');
      expect(codeOf(() => fs.rmdirSync('/d', { recursive: 5 as any }))).toBe('ERR_INVALID_ARG_TYPE');
      expect(codeOf(() => fs.rmdirSync('/d', { maxRetries: -1 }))).toBe('ERR_OUT_OF_RANGE');

      expect(codeOf(() => fs.mkdtempSync('/d/p-', 5 as any))).toBe('ERR_INVALID_ARG_TYPE');

      expect(codeOf(() => fs.watch('/d', 5 as any))).toBe('ERR_INVALID_ARG_TYPE');
      expect(codeOf(() => fs.watch('/d', 'bogus-enc' as any))).toBe('ERR_INVALID_ARG_VALUE');
      expect(codeOf(() => fs.watch('/d', { signal: {} as any }))).toBe('ERR_INVALID_ARG_TYPE');
    });
  });
});
