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

describe('4.4.0 Node.js parity fixes', () => {
  describe('URL, path, and symlink/rename/link semantics', () => {
    it('rejects non-file URLs with ERR_INVALID_URL_SCHEME and encoded slashes with ERR_INVALID_FILE_URL_PATH', () => {
      expect(codeOf(() => fs.statSync(new URL('https://example.com/a')))).toBe('ERR_INVALID_URL_SCHEME');
      expect(codeOf(() => fs.readFileSync(new URL('file:///a%2Fb')))).toBe('ERR_INVALID_FILE_URL_PATH');
      expect(codeOf(() => fs.readFileSync(new URL('file:///a%5Cb')))).toBe('ERR_INVALID_FILE_URL_PATH');
    });

    it('rejects empty path with ENOENT in chmod, chown, lchown, utimes, lutimes', async () => {
      expect(codeOf(() => fs.chmodSync('', 0o644))).toBe('ENOENT');
      expect(await codeOfAsync(() => fs.promises.chmod('', 0o644))).toBe('ENOENT');
      expect(codeOf(() => fs.chownSync('', 0, 0))).toBe('ENOENT');
      expect(await codeOfAsync(() => fs.promises.chown('', 0, 0))).toBe('ENOENT');
      expect(codeOf(() => fs.lchownSync('', 0, 0))).toBe('ENOENT');
      expect(await codeOfAsync(() => fs.promises.lchown('', 0, 0))).toBe('ENOENT');
      expect(codeOf(() => fs.utimesSync('', 0, 0))).toBe('ENOENT');
      expect(await codeOfAsync(() => fs.promises.utimes('', 0, 0))).toBe('ENOENT');
      expect(codeOf(() => fs.lutimesSync('', 0, 0))).toBe('ENOENT');
      expect(await codeOfAsync(() => fs.promises.lutimes('', 0, 0))).toBe('ENOENT');
    });

    it('rejects trailing slash on rename file target and readlink', () => {
      fs.writeFileSync('/f', 'hi');
      fs.mkdirSync('/d');
      fs.symlinkSync('/d', '/ld');
      expect(codeOf(() => fs.renameSync('/f', '/x/'))).toBe('ENOENT');
      expect(codeOf(() => fs.renameSync('/f', '/x/.'))).toBe('ENOENT');
      expect(codeOf(() => fs.renameSync('/f', '/d/'))).toBe('EISDIR');
      expect(codeOf(() => fs.readlinkSync('/ld/'))).toBe('EINVAL');
      expect(codeOf(() => fs.readlinkSync('/ld/.'))).toBe('EINVAL');
      expect(fs.readlinkSync('/ld')).toBe('/d');
    });

    it('returns EPERM when hard-linking a directory and validates symlink type', async () => {
      fs.mkdirSync('/dir');
      expect(codeOf(() => fs.linkSync('/dir', '/dir2'))).toBe('EPERM');
      expect(await codeOfAsync(() => fs.promises.link('/dir', '/dir2'))).toBe('EPERM');
      expect(codeOf(() => fs.symlinkSync('/dir', '/s', 'bogus' as any))).toBe('ERR_INVALID_ARG_VALUE');
      expect(await codeOfAsync(() => fs.promises.symlink('/dir', '/s', 'bogus' as any))).toBe('ERR_INVALID_ARG_VALUE');
    });
  });

  describe('FileHandle and Dir parity', () => {
    it('supports fh.read() defaults, fh.stat({ bigint: true }), idempotent close, and webStream lock', async () => {
      fs.writeFileSync('/hello.txt', 'hello world');
      const fh = await fs.promises.open('/hello.txt', 'r');

      const r1 = await fh.read();
      expect(r1.bytesRead).toBe(11);
      expect(r1.buffer.byteLength).toBe(16384);

      const r2 = await fh.read({ position: 0, length: 5 });
      expect(r2.bytesRead).toBe(5);
      expect(new TextDecoder().decode(r2.buffer.subarray(0, 5))).toBe('hello');

      const buf = new Uint8Array(4);
      const r3 = await fh.read(buf, { position: 6 });
      expect(r3.bytesRead).toBe(4);
      expect(new TextDecoder().decode(buf)).toBe('worl');

      const st = await fh.stat({ bigint: true });
      expect(st.size).toBe(11n);

      const ws = fh.readableWebStream();
      expect(ws).toBeInstanceOf(ReadableStream);
      expect(codeOf(() => fh.readableWebStream())).toBe('ERR_INVALID_STATE');

      await fh.close();
      expect(fh.fd).toBe(-1);
      await expect(fh.close()).resolves.toBeUndefined();
      expect(await codeOfAsync(() => fh.read())).toBe('EBADF');
    });

    it('rejects null length in truncateSync, ftruncateSync, and fh.truncate', async () => {
      fs.writeFileSync('/t.txt', 'abc');
      expect(codeOf(() => fs.truncateSync('/t.txt', null as any))).toBe('ERR_INVALID_ARG_TYPE');
      const fd = fs.openSync('/t.txt', 'r+');
      try {
        expect(codeOf(() => fs.ftruncateSync(fd, null as any))).toBe('ERR_INVALID_ARG_TYPE');
      } finally {
        fs.closeSync(fd);
      }
      const fh = await fs.promises.open('/t.txt', 'r+');
      try {
        expect(await codeOfAsync(() => fh.truncate(null as any))).toBe('ERR_INVALID_ARG_TYPE');
      } finally {
        await fh.close();
      }
    });

    it('supports Dir[Symbol.dispose], Dir[Symbol.asyncDispose], and validates opendir bufferSize', async () => {
      fs.mkdirSync('/d');
      fs.writeFileSync('/d/a', '1');

      expect(codeOf(() => fs.opendirSync('/d', { bufferSize: 0 }))).toBe('ERR_OUT_OF_RANGE');
      expect(await codeOfAsync(() => fs.promises.opendir('/d', { bufferSize: -1 }))).toBe('ERR_OUT_OF_RANGE');

      const d1 = fs.opendirSync('/d');
      d1[Symbol.dispose]();
      expect(codeOf(() => d1.readSync())).toBe('ERR_DIR_CLOSED');

      const d2 = await fs.promises.opendir('/d');
      await d2[Symbol.asyncDispose]();
      expect(await codeOfAsync(() => d2.read())).toBe('ERR_DIR_CLOSED');
    });
  });

  describe('cp, readdir, streams, AbortSignal, and callback errors', () => {
    it('matches Node cpSync and promises.cp behavior for parent dirs, conflicts, options, and filter', async () => {
      fs.writeFileSync('/f', 'file');
      fs.mkdirSync('/d');
      fs.writeFileSync('/d/a', 'a');
      fs.mkdirSync('/e');

      // Creates missing parent dirs
      fs.cpSync('/f', '/p/q/x');
      expect(fs.readFileSync('/p/q/x', 'utf8')).toBe('file');

      // Incompatible option pair
      expect(codeOf(() => fs.cpSync('/f', '/f2', { dereference: true, verbatimSymlinks: true }))).toBe('ERR_INCOMPATIBLE_OPTION_PAIR');
      expect(await codeOfAsync(() => fs.promises.cp('/f', '/f2', { dereference: true, verbatimSymlinks: true }))).toBe('ERR_INCOMPATIBLE_OPTION_PAIR');

      // Dir <-> non-dir conflicts
      expect(codeOf(() => fs.cpSync('/d', '/f', { recursive: true }))).toBe('ERR_FS_CP_DIR_TO_NON_DIR');
      expect(codeOf(() => fs.cpSync('/f', '/e'))).toBe('ERR_FS_CP_NON_DIR_TO_DIR');
      expect(codeOf(() => fs.cpSync('/f', '/e', { force: false }))).toBe('ERR_FS_CP_NON_DIR_TO_DIR');
      expect(await codeOfAsync(() => fs.promises.cp('/d', '/f'))).toBe('ERR_FS_CP_DIR_TO_NON_DIR');
      expect(await codeOfAsync(() => fs.promises.cp('/f', '/e'))).toBe('ERR_FS_CP_NON_DIR_TO_DIR');

      // force:false + errorOnExist:true on existing directory
      expect(codeOf(() => fs.cpSync('/d', '/e', { recursive: true, force: false, errorOnExist: true }))).toBe('ERR_FS_CP_EEXIST');
      expect(await codeOfAsync(() => fs.promises.cp('/d', '/e', { recursive: true, force: false, errorOnExist: true }))).toBe('ERR_FS_CP_EEXIST');

      // force:true + errorOnExist:true overwrites without throwing
      fs.writeFileSync('/g', 'old');
      fs.cpSync('/f', '/g', { force: true, errorOnExist: true });
      expect(fs.readFileSync('/g', 'utf8')).toBe('file');

      // Filter validation
      expect(codeOf(() => fs.cpSync('/f', '/f3', { filter: 'bad' as any }))).toBe('ERR_INVALID_ARG_TYPE');
      expect(codeOf(() => fs.cpSync('/f', '/f3', { filter: (async () => true) as any }))).toBe('ERR_INVALID_RETURN_VALUE');
    });

    it('returns Uint8Array names for readdir with encoding: buffer and withFileTypes: true', async () => {
      fs.mkdirSync('/bufdir');
      fs.writeFileSync('/bufdir/hello.txt', '1');
      const syncEntries = fs.readdirSync('/bufdir', { encoding: 'buffer', withFileTypes: true }) as any[];
      expect(syncEntries[0].name).toBeInstanceOf(Uint8Array);
      expect(new TextDecoder().decode(syncEntries[0].name)).toBe('hello.txt');

      const asyncEntries = await fs.promises.readdir('/bufdir', { encoding: 'buffer', withFileTypes: true }) as any[];
      expect(asyncEntries[0].name).toBeInstanceOf(Uint8Array);
      expect(new TextDecoder().decode(asyncEntries[0].name)).toBe('hello.txt');
    });

    it('validates createReadStream start > end and exposes stream state properties', async () => {
      fs.writeFileSync('/s.txt', 'abcdef');
      expect(codeOf(() => fs.createReadStream('/s.txt', { start: 5, end: 2 }))).toBe('ERR_OUT_OF_RANGE');

      const rs = fs.createReadStream('/s.txt', { encoding: 'utf8' }) as any;
      expect(rs.pending).toBe(true);
      expect(rs.closed).toBe(false);
      await new Promise<void>((resolve, reject) => {
        rs.on('close', () => resolve());
        rs.on('error', reject);
        rs.on('data', () => {});
      });
      expect(rs.pending).toBe(false);
      expect(rs.readableEnded).toBe(true);
      expect(rs.closed).toBe(true);

      const ws = fs.createWriteStream('/w.txt') as any;
      expect(ws.pending).toBe(true);
      expect(ws.closed).toBe(false);
      await new Promise<void>((resolve, reject) => {
        ws.on('close', () => resolve());
        ws.on('error', reject);
        ws.end('xyz');
      });
      expect(ws.pending).toBe(false);
      expect(ws.writableEnded).toBe(true);
      expect(ws.writableFinished).toBe(true);
      expect(ws.closed).toBe(true);
    });

    it('sets code ABORT_ERR on aborted readFile/writeFile and ERR_INVALID_ARG_TYPE on bad callbacks', async () => {
      fs.writeFileSync('/a.txt', 'data');
      const ac = new AbortController();
      ac.abort();

      try {
        await fs.promises.readFile('/a.txt', { signal: ac.signal });
        expect.unreachable();
      } catch (e: any) {
        expect(e).toBeInstanceOf(DOMException);
        expect(e.name).toBe('AbortError');
        expect(e.code).toBe('ABORT_ERR');
      }

      expect(codeOf(() => (fs as any).stat('/a.txt', {}, 'not-a-fn'))).toBe('ERR_INVALID_ARG_TYPE');
      expect(codeOf(() => (fs as any).readFile('/a.txt', {}, 'not-a-fn'))).toBe('ERR_INVALID_ARG_TYPE');
      expect(codeOf(() => (fs as any).unlink('/a.txt', 'not-a-fn'))).toBe('ERR_INVALID_ARG_TYPE');
    });
  });
});
