/**
 * A second tab's first calls, many at once, without crossOriginIsolated (promises only).
 *
 * The leader is healthy and answers them one by one, which takes longer than the one second a new
 * connection is given to prove itself. 4.3.6 counted that second from the moment each call was sent,
 * and failed the calls at the back of the queue with EIO.
 */
import { test, expect } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';

const PORT = 3151;
const BASE = `http://localhost:${PORT}`;
let server: ChildProcess | null = null;

test.beforeAll(async () => {
  server = spawn(process.execPath, ['tests/benchmark/server.js', '--no-coep'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(BASE + '/correctness.html')).ok) return; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error('test server did not start');
});
test.afterAll(() => { server?.kill(); });

test('a follower\'s first burst of calls all succeed behind a busy, healthy leader', async ({ browser, browserName }) => {
  test.setTimeout(120_000);
  test.skip(browserName === 'webkit', 'OPFS setup fails in a fresh non-isolated WebKit context (see silent-leader)');
  const context = await browser.newContext();
  const start = async () => {
    const page = await context.newPage();
    await page.goto(BASE + '/correctness.html');
    await page.evaluate(async () => {
      const { VFSFileSystem } = await import('/index.js' as string) as any;
      const fs = new VFSFileSystem({ root: '/burst-spec', mode: 'vfs' });
      await fs.init();
      (self as any).__fs = fs;
    });
    return page;
  };
  const a = await start();
  // Enough calls for this machine to be busy for about three seconds.
  const calls = await a.evaluate(async () => {
    const { promises } = (self as any).__fs;
    await promises.writeFile('/big', new Uint8Array(8 << 20).fill(7));
    const started = performance.now();
    for (let i = 0; i < 40; i++) await promises.copyFile('/big', `/copy-${i % 4}`);
    return Math.min(20_000, Math.max(200, Math.ceil(3000 / ((performance.now() - started) / 40))));
  });
  const b = await start();
  const result = await b.evaluate(async (calls) => {
    const fs = (self as any).__fs;
    const started = Date.now();
    const settled = await Promise.allSettled(Array.from({ length: calls }, (_, i) => fs.promises.copyFile('/big', `/copy-${i % 4}`)));
    const failed = settled.filter(s => s.status === 'rejected') as PromiseRejectedResult[];
    return { follower: fs.isFollower, ms: Date.now() - started, failed: failed.length, first: failed[0]?.reason?.code ?? null };
  }, calls);
  expect(result.follower).toBe(true);
  expect(result).toMatchObject({ failed: 0, first: null });
  expect(result.ms).toBeGreaterThan(1000); // or it would not have reached the deadline
  await context.close();
});
