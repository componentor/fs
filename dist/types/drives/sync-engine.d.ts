/**
 * SyncEngine — mirror a folder on one drive into a folder on another (typically a
 * cloud/remote drive ↔ a local OPFS-backed cache), one-way or two-way, emitting a
 * per-path `SyncStatus` the UI badges. Works on ANY pair of drives (uses only the
 * `Drive` interface).
 *
 * Change detection uses a manifest (rel → { rMtime, lMtime, size }) persisted in
 * the LOCAL drive at `<localPath>/.tdsync.json`. Because writing a file changes
 * the destination's mtime, we store BOTH sides' observed mtimes after each sync
 * and flag a side "changed" when its CURRENT mtime differs from the stored one —
 * so a copy doesn't look like an edit on the next pass.
 */
import type { Drive, SyncStatus } from './types.js';
export type SyncDirection = 'pull' | 'push' | 'two-way';
export interface SyncOptions {
    direction?: SyncDirection;
    onStatus?: (relPath: string, status: SyncStatus) => void;
    onProgress?: (done: number, total: number) => void;
    signal?: AbortSignal;
}
export interface SyncResult {
    downloaded: number;
    uploaded: number;
    deleted: number;
    conflicts: string[];
    errors: Array<{
        path: string;
        error: string;
    }>;
}
export declare class SyncEngine {
    private remote;
    private remotePath;
    private local;
    private localPath;
    /** live per-path status (rel → status), readable by the UI between syncs. */
    readonly statuses: Map<string, SyncStatus>;
    private running;
    constructor(remote: Drive, remotePath: string, local: Drive, localPath: string);
    status(rel: string): SyncStatus;
    sync(opts?: SyncOptions): Promise<SyncResult>;
    private download;
    private upload;
    /** Re-stat both sides after an op and store their current mtimes/size. */
    private record;
    private readManifest;
    private writeManifest;
    /** Depth-first relative listing of a tree (paths relative to `root`). */
    private walk;
}
