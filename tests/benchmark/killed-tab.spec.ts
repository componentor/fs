/**
 * A tab goes away in the middle of writing, again and again, over one volume.
 *
 * src/tests/crash-injection.test.ts tries every cut between two writes on a model of the storage.
 * This is the same claim on the real one: after each kill the next tab opens the volume, every write
 * that was acknowledged is there, and no file is a mixture of two versions.
 *
 * On real storage few kills land between two writes, so most of the proof is in that test; what this
 * one adds is the browser's own handles, workers and locks.
 *
 * The relay worker is terminated before its page is closed: a page that is merely closed still gets
 * to hand the volume back, and then nothing is cut short.
 */
import { test, expect } from './fixtures';

const KILLS = 12;

interface Round { faults: string[]; acked: [string, number][]; version: number; logLength: number; writes: number }

test.setTimeout(180_000);

test('a volume survives its tab being killed mid-write', async ({ page }) => {
  const context = page.context();
  let state: Round = { faults: [], acked: [], version: 0, logLength: 0, writes: 0 };

  for (let kill = 0; kill <= KILLS && state.faults.length === 0; kill++) {
    const tab = await context.newPage();
    await tab.goto('/correctness.html');
    state = await tab.evaluate(async ({ state, kill, last }) => {
      const { faults, acked: ackedList } = state;
      let { version, logLength, writes } = state;
      /** name → the newest version acknowledged. */
      const acked = new Map(ackedList);
      const done = () => ({ faults, acked: [...acked], version, logLength, writes });
      if (kill === 0) {
        const root = await navigator.storage.getDirectory();
        try { await root.removeEntry('killed-tab', { recursive: true }); } catch { /* fresh */ }
      }
      const { VFSFileSystem } = await import('/index.js' as string) as any;

      // A file says which version it is in its first bytes, and every other byte repeats it.
      const record = (v: number, length: number) => {
        const bytes = new Uint8Array(length).fill(v % 251);
        new DataView(bytes.buffer).setUint32(0, v, true);
        new DataView(bytes.buffer).setUint32(4, length, true);
        return bytes;
      };
      const versionOf = (bytes: Uint8Array): number | null => {
        const view = new DataView(bytes.buffer, bytes.byteOffset);
        const v = view.getUint32(0, true);
        if (view.getUint32(4, true) !== bytes.length) return null;
        for (let i = 8; i < bytes.length; i++) if (bytes[i] !== v % 251) return null;
        return v;
      };

      const fs = new VFSFileSystem({ root: '/killed-tab', mode: 'vfs' });
      try { await fs.init(); } catch (err) { faults.push(`kill ${kill}: ${(err as Error).message}`); return done(); }
      for (const [name, atLeast] of acked) {
        try {
          const found = versionOf(await fs.promises.readFile(name));
          if (found === null) faults.push(`kill ${kill}: ${name} is a mixture`);
          else if (found < atLeast) faults.push(`kill ${kill}: ${name} is version ${found}, ${atLeast} was acknowledged`);
        } catch (err) { faults.push(`kill ${kill}: ${name}: ${(err as Error).message}`); }
      }
      const log: Uint8Array = await fs.promises.readFile('/log').catch(() => new Uint8Array(0));
      if (log.length % 100 !== 0 || log.length < logLength) faults.push(`kill ${kill}: the log has ${log.length} bytes, ${logLength} were acknowledged`);
      logLength = log.length;
      if (last || faults.length) return done();

      let stop = false;
      const writer = (async () => {
        while (!stop) {
          const v = ++version;
          const name = `/file-${v % 7}`;
          const bytes = record(v, 8 + (v * 7919) % 30000);
          if (v % 3 === 0) {
            await fs.promises.writeFile('/tmp', bytes);
            await fs.promises.rename('/tmp', name);
          } else {
            await fs.promises.writeFile(name, bytes);
          }
          acked.set(name, v);
          await fs.promises.appendFile('/log', new Uint8Array(100).fill(v));
          logLength += 100;
          await fs.promises.writeFile(`/new-${v}`, bytes);
          if (v > 5) await fs.promises.unlink(`/new-${v - 5}`).catch(() => {});
          writes++;
        }
      })().catch(() => { /* the kill */ });
      await new Promise(r => setTimeout(r, 60 + (kill * 37) % 90));
      // Every other time the tab is idle when it goes, with a file it has only just opened. That is
      // the case that does not depend on luck: builds before 4.3.7 had not counted the new name, and
      // lost the volume every time. A kill that lands between two writes is rare (none in 180 here).
      if (kill % 2 === 1) {
        stop = true;
        await writer;
        await fs.promises.open(`/opened-${kill}`, 'a');
      }
      fs.syncWorker.terminate();
      await new Promise(r => setTimeout(r, 50)); // answers that were already on their way
      stop = true;
      return done();
    }, { state, kill, last: kill === KILLS });
    await tab.close();
  }

  expect(state.faults).toEqual([]);
  expect(state.writes).toBeGreaterThan(KILLS); // it really was writing when it was killed
});
