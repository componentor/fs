/**
 * Calls that used to destroy files, where node refuses them.
 *
 * Found by running some 2,400 argument combinations against node:fs. Each is checked against node
 * as well, so that "refuses" means what it means there.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as nodefs from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFsHarness } from './helpers/engine-transport.js';
import { installMockOPFS } from './helpers/mock-opfs.js';
import { OPFSEngine } from '../src/opfs-engine.js';
import { refusePath } from '../src/protocol/dispatch.js';
import { OP } from '../src/protocol/opcodes.js';
import { CODE_TO_STATUS } from '../src/errors.js';

const enc = (s: string) => new TextEncoder().encode(s);
let fs: any;
let root: string;
beforeEach(() => {
  fs = createFsHarness().fs;
  root = nodefs.mkdtempSync(join(tmpdir(), 'guards-'));
  for (const [f, r] of [[fs, ''], [nodefs, root]] as [any, string][]) {
    f.mkdirSync(r + '/src'); f.writeFileSync(r + '/src/new', 'new');
    f.mkdirSync(r + '/dst'); f.writeFileSync(r + '/dst/precious', 'precious');
    f.mkdirSync(r + '/empty'); f.writeFileSync(r + '/file', 'hello world');
  }
});
afterEach(() => nodefs.rmSync(root, { recursive: true, force: true }));

const codeOf = (f: () => unknown) => { try { f(); return 'ok'; } catch (e) { return (e as { code?: string }).code; } };
const codeOfAsync = async (f: () => Promise<unknown>) => { try { await f(); return 'ok'; } catch (e) { return (e as { code?: string }).code; } };
const everything = () => (fs.readdirSync('/', { recursive: true }) as string[]).sort();

describe('an empty path is not the root', () => {
  it('removing it removes nothing', async () => {
    const before = everything();
    for (const options of [undefined, { recursive: true }, { recursive: true, force: true }]) {
      expect(codeOf(() => fs.rmSync('', options))).toBe(codeOf(() => nodefs.rmSync('', options)));
      expect(await codeOfAsync(() => fs.promises.rm('', options))).toBe(await codeOfAsync(() => nodefs.promises.rm('', options)));
    }
    expect(codeOf(() => fs.rmdirSync('', { recursive: true }))).toBe('ENOENT');
    expect(codeOf(() => fs.unlinkSync(''))).toBe('ENOENT');
    expect(codeOf(() => fs.renameSync('/src', ''))).toBe('ENOENT');
    expect(codeOf(() => fs.renameSync('', '/x'))).toBe('ENOENT');
    expect(codeOf(() => fs.copyFileSync('/file', ''))).toBe('ENOENT');
    expect(everything()).toEqual(before);
  });

  it('what destroys nothing still takes it for the root, and mkdtemp for a prefix', () => {
    expect(fs.readdirSync('')).toEqual(fs.readdirSync('/'));
    expect(codeOf(() => fs.mkdirSync('', { recursive: true }))).toBe('ok');
    expect(refusePath(OP.MKDTEMP, '', null)).toBe(0);
    expect(refusePath(OP.FWRITE, '', null)).toBe(0);
  });
});

describe('rename onto a directory that is not empty', () => {
  it('is ENOTEMPTY, and both stay whole', async () => {
    const before = everything();
    expect(codeOf(() => nodefs.renameSync(root + '/src', root + '/dst'))).toBe('ENOTEMPTY');
    expect(codeOf(() => fs.renameSync('/src', '/dst'))).toBe('ENOTEMPTY');
    expect(await codeOfAsync(() => fs.promises.rename('/src', '/dst'))).toBe('ENOTEMPTY');
    expect(everything()).toEqual(before);
    expect(fs.readFileSync('/dst/precious', 'utf8')).toBe('precious');
  });

  it('onto an empty one it works, and so does moving the old one aside first, as Vite does', () => {
    fs.renameSync('/src', '/empty');
    expect(fs.readFileSync('/empty/new', 'utf8')).toBe('new');
    fs.renameSync('/dst', '/dst-old'); fs.renameSync('/empty', '/dst'); fs.rmSync('/dst-old', { recursive: true });
    expect(fs.readdirSync('/dst')).toEqual(['new']);
  });

  it('opfs mode refuses the same renames before it touches anything', async () => {
    const opfs = installMockOPFS();
    try {
      const e = new OPFSEngine();
      await e.init(opfs.root as unknown as FileSystemDirectoryHandle);
      for (const d of ['/src', '/dst', '/empty']) await e.mkdir(d);
      await e.write('/src/new', enc('new')); await e.write('/dst/precious', enc('p')); await e.write('/file', enc('f'));
      expect((await e.rename('/src', '/dst')).status).toBe(CODE_TO_STATUS.ENOTEMPTY);
      expect((await e.rename('/src', '/file')).status).toBe(CODE_TO_STATUS.ENOTDIR);
      expect((await e.rename('/file', '/dst')).status).toBe(CODE_TO_STATUS.EISDIR);
      expect((await e.rename('/src', '/src/inside')).status).toBe(CODE_TO_STATUS.EINVAL);
      for (const p of ['/src/new', '/dst/precious', '/file']) expect((await e.read(p)).status, p).toBe(0);
      expect((await e.rename('/src', '/empty')).status).toBe(0);
      expect((await e.read('/empty/new')).status).toBe(0);
      expect((await e.read('/src/new')).status).not.toBe(0);
    } finally { opfs.restore(); }
  });
});

describe('a null byte in a name', () => {
  it('is refused as node refuses it, by every form', async () => {
    const before = everything();
    for (const p of ['/a\0b', enc('/a\0b'), new URL('file:///a%00b')]) {
      expect(codeOf(() => fs.writeFileSync(p, 'x'))).toBe(codeOf(() => nodefs.writeFileSync(p as any, 'x')));
      expect(await codeOfAsync(() => fs.promises.writeFile(p, 'x'))).toBe('ERR_INVALID_ARG_VALUE');
    }
    expect(codeOf(() => fs.mkdirSync('/d\0'))).toBe('ERR_INVALID_ARG_VALUE');
    expect(codeOf(() => fs.renameSync('/file', '/f\0'))).toBe('ERR_INVALID_ARG_VALUE');
    expect(codeOf(() => fs.symlinkSync('a\0', '/l'))).toBe('ERR_INVALID_ARG_VALUE');
    expect(fs.existsSync('/a\0b')).toBe(false);
    expect(everything()).toEqual(before);
    expect(refusePath(OP.WRITE, '/a\0b', null)).toBe(CODE_TO_STATUS.EINVAL); // from an older client
  });
});

describe('a position or length that is not a whole number', () => {
  const positions = [NaN, 1.5, Infinity, -Infinity, 2 ** 53, -1, undefined, null];

  it('a write goes to the current position, as in node', async () => {
    for (const pos of positions) for (const write of ['writeSync', 'writevSync', 'string']) {
      const run = (f: any, r: string) => {
        f.writeFileSync(r + '/w', 'hello world');
        const fd = f.openSync(r + '/w', 'r+');
        try {
          if (write === 'writeSync') f.writeSync(fd, enc('ab'), 0, 2, pos);
          else if (write === 'string') f.writeSync(fd, 'ab', pos);
          else f.writevSync(fd, [enc('a'), enc('b')], pos);
        } finally { f.closeSync(fd); }
        return f.readFileSync(r + '/w', 'utf8');
      };
      expect(run(fs, ''), `${write} ${pos}`).toBe(run(nodefs, root));
    }
    for (const pos of positions) {
      fs.writeFileSync('/w', 'hello world');
      const handle = await fs.promises.open('/w', 'r+');
      await handle.writev([enc('a'), enc('b')], pos);
      await handle.close();
      expect(fs.readFileSync('/w', 'utf8'), `handle ${pos}`).toBe('abllo world');
    }
  });

  it('a truncate is refused, and the file keeps what it had', async () => {
    for (const len of [NaN, 1.5, Infinity, '3', true]) {
      const expected = codeOf(() => nodefs.truncateSync(root + '/file', len as number));
      expect(codeOf(() => fs.truncateSync('/file', len)), String(len)).toBe(expected);
      expect(await codeOfAsync(() => fs.promises.truncate('/file', len)), String(len)).toBe(expected);
      const fd = fs.openSync('/file', 'r+');
      expect(codeOf(() => fs.ftruncateSync(fd, len)), String(len)).toBe(expected);
      fs.closeSync(fd);
      const handle = await fs.promises.open('/file', 'r+');
      expect(await codeOfAsync(() => handle.truncate(len)), String(len)).toBe(expected);
      await handle.close();
    }
    expect(fs.readFileSync('/file', 'utf8')).toBe('hello world');
    fs.truncateSync('/file', -5);
    expect(fs.statSync('/file').size).toBe(0);
  });
});
