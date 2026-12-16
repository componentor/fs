/**
 * `Dir` — the handle returned by `opendir`/`opendirSync`.
 *
 * Previously two separate object literals (one in `methods/opendir.ts`, one inline in
 * `opendirSync`) that between them were missing `readSync()` and `closeSync()`, half of node's
 * `Dir` API. A single class serves both, so the two forms cannot drift apart again.
 *
 * Entries are read eagerly at open. Node's `opendir` opens a real directory handle and streams
 * entries from it; here the entries come from one `readdir`, and reading them up front is what
 * makes the **synchronous** `readSync()` possible on a handle obtained asynchronously. The cost
 * is one extra round trip at open for a caller that opens a directory and never reads it, and
 * one fewer await for every caller that does.
 */
import type { Dirent } from './types.js';
export declare class Dir {
    readonly path: string;
    private _entries;
    private _index;
    private _closed;
    private _onClose;
    constructor(path: string, entries: Dirent[], onClose?: (() => Promise<void>) | null);
    private _assertOpen;
    /** The next entry, or `null` once the directory is exhausted. */
    read(): Promise<Dirent | null>;
    /** The synchronous form. Was missing entirely. */
    readSync(): Dirent | null;
    /**
     * Closing an already-closed handle is `ERR_DIR_CLOSED`, not a no-op.
     *
     * Verified against `node:fs` in every form that reaches it: a second `close()`, a `close()`
     * after `for await` (which closes the handle itself), after an early `break`, and after
     * `Symbol.asyncDispose`. Returning silently here hid the misuse — and hid it *differently*
     * from node, so a `finally { await dir.close() }` that throws in node passed quietly here.
     */
    close(): Promise<void>;
    /** The synchronous form. Was missing entirely. */
    closeSync(): void;
    [Symbol.dispose](): void;
    [Symbol.asyncDispose](): Promise<void>;
    [Symbol.asyncIterator](): AsyncIterableIterator<Dirent>;
}
