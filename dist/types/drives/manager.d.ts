/**
 * DriveManager — the registry the Finder talks to, plus the one generic
 * cross-drive copy/move engine. It only ever uses the `Drive` interface, so any
 * pair of drives (OPFS↔cloud, memory↔USB, …) interoperates with no per-pair code.
 *
 * Self-contained (depends only on ./types). No engine/SAB coupling.
 */
import type { Drive, TransferOptions } from './types.js';
export type DriveEvent = {
    type: 'mounted';
    drive: Drive;
} | {
    type: 'unmounted';
    id: string;
} | {
    type: 'changed';
    id: string;
};
export declare class DriveManager {
    private drives;
    private listeners;
    mount(drive: Drive): Drive;
    unmount(id: string): Promise<void>;
    get(id: string): Drive | undefined;
    list(): Drive[];
    has(id: string): boolean;
    /** drivers call this when a drive's state/label changes (e.g. OAuth completes). */
    notifyChanged(id: string): void;
    on(fn: (e: DriveEvent) => void): () => void;
    private emit;
    /**
     * Copy (or move) a file or directory tree from one drive to another, emitting
     * progress. Pre-walks the source to compute totals so the Finder bar is exact,
     * then copies file-by-file. On `move`, sources are removed only after the whole
     * tree copies successfully (fast in-drive rename when src===dst).
     *
     * Semantics worth knowing:
     * - Directory copies **merge** into an existing destination (per-file overwrite
     *   governed by `opts.overwrite`); they do not replace it wholesale.
     * - A cross-drive `move` is copy-then-delete, so it is **not atomic** — an abort
     *   or error mid-transfer can leave a partial copy at the destination with the
     *   source still intact. Same-drive moves use the drive's atomic `rename`.
     * - `opts.signal` cancels between files and mid-file during streaming, rejecting
     *   with an `AbortError`.
     */
    transfer(src: Drive, srcPath: string, dst: Drive, dstPath: string, opts?: TransferOptions): Promise<void>;
    /** Stream a single file when both ends support it and it's large; else buffer. */
    private copyFile;
    /** Depth-first listing of a path: dirs (parents before children) then files. */
    private walk;
    dispose(): Promise<void>;
}
