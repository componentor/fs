/**
 * No file is made longer with `truncate`.
 *
 * Chromium dies, every window of it, when a `truncate` grows an OPFS file of more than about 1 GiB
 * in an Incognito window (see src/vfs/file-size.ts). The handle here refuses such a call at any
 * size, so the volume does not have to be that large for the test.
 */
import { describe, expect, it } from 'vitest';
import { VFSEngine } from '../src/vfs/engine.js';
import { setFileSize } from '../src/vfs/file-size.js';
import { MockSyncHandle } from './helpers/mock-handle.js';

class IncognitoHandle extends MockSyncHandle {
  constructor(private room = Infinity) { super(0); }
  override truncate(size: number): void {
    if (size > this.getSize()) throw new Error(`browser gone: truncate from ${this.getSize()} to ${size}`);
    super.truncate(size);
  }
  override write(buf: Uint8Array, opts?: { at?: number }): number {
    if ((opts?.at ?? 0) + buf.byteLength > this.room) throw new DOMException('No space available for this operation', 'QuotaExceededError');
    return super.write(buf, opts);
  }
}

const opened = (handle: MockSyncHandle) => {
  const engine = new VFSEngine();
  engine.init(handle as unknown as FileSystemSyncAccessHandle);
  return engine;
};
const text = (engine: VFSEngine, path: string) => engine.read(path).data!;

describe('setFileSize', () => {
  it('grows with zeros, shrinks, and leaves a file of the right length alone', () => {
    const h = new IncognitoHandle();
    h.write(new Uint8Array(100).fill(7));
    h.truncate(10); // the mock keeps the old bytes: they must not come back
    const handle = h as unknown as FileSystemSyncAccessHandle;
    setFileSize(handle, 100);
    const all = new Uint8Array(100);
    expect(h.read(all)).toBe(100);
    expect([...all]).toEqual([...new Array(10).fill(7), ...new Array(90).fill(0)]);
    setFileSize(handle, 100);
    expect(h.read(all)).toBe(100);
    setFileSize(handle, 0);
    expect(h.getSize()).toBe(0);
  });

  it('says so when the file did not grow', () => {
    const h = new IncognitoHandle();
    h.write = () => 0;
    expect(() => setFileSize(h as unknown as FileSystemSyncAccessHandle, 5)).toThrow('ENOSPC');
  });
});

describe('a volume grows without truncate', () => {
  it('on format, for file data, for more inodes, ahead of need, and is whole when opened again', () => {
    const handle = new IncognitoHandle();
    const engine = opened(handle);
    const big = new Uint8Array(12 << 20).map((_, i) => i * 31);
    expect(engine.write('/big', big).status).toBe(0);
    for (let i = 0; i < 12_000; i++) expect(engine.write(`/a-name-long-enough-to-fill-the-table-${i}`, new Uint8Array([i])).status).toBe(0);
    expect(engine.maybePreGrow(true)).toBe(true);
    engine.flush();

    const again = opened(handle);
    expect(Buffer.compare(Buffer.from(text(again, '/big')), Buffer.from(big))).toBe(0);
    expect([...text(again, '/a-name-long-enough-to-fill-the-table-11999')]).toEqual([11_999 & 255]);
  });

  it('takes what it needs when there is no room for twice the volume', () => {
    const handle = new IncognitoHandle();
    const engine = opened(handle);
    const start = handle.getSize();
    const blocks = (n: number) => new Uint8Array(n * 4096).fill(n);
    (handle as unknown as { room: number }).room = start + 600 * 4096;
    expect(engine.write('/first', blocks(900)).status).toBe(0);
    expect(engine.write('/second', blocks(500)).status).toBe(0); // 1024 blocks at first: doubling is refused
    expect(() => engine.write('/third', blocks(500))).toThrow('No space');
    engine.flush();
    const again = opened(handle);
    expect(text(again, '/first').every((b) => b === (900 & 255))).toBe(true);
    expect(text(again, '/second').every((b) => b === (500 & 255))).toBe(true);
  });

  it('does not ask for headroom again at once when it was refused', () => {
    const handle = new IncognitoHandle();
    const engine = opened(handle);
    (handle as unknown as { room: number }).room = handle.getSize();
    expect(() => engine.maybePreGrow(true)).toThrow('No space');
    expect(engine.maybePreGrow(true)).toBe(false);
  });
});
