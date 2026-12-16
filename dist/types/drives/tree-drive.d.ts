/**
 * TreeDrive — a complete in-RAM POSIX tree (Map<path, node>, each dir carrying a
 * `children` set so list/remove/rename touch only a subtree) implementing the
 * full `Drive` surface. Subclasses (localStorage, IndexedDB) override
 * `hydrate()` + `commit(puts, dels)` to mirror the tree into a durable store
 * incrementally (only changed/removed records per flush); the path/tree logic
 * lives here once. `MemoryDrive` is just this base with the no-op default store.
 */
import type { Drive, DriveCapabilities, DriveEntry, DriveReadable, DriveStat, DriveWritable } from './types.js';
export interface FileNode {
    type: 'file';
    data: Uint8Array;
    mtimeMs: number;
    ctimeMs: number;
}
export interface DirNode {
    type: 'dir';
    mtimeMs: number;
    ctimeMs: number;
    children: Set<string>;
}
export type TreeNode = FileNode | DirNode;
export declare abstract class TreeDrive implements Drive {
    readonly id: string;
    label: string;
    abstract readonly kind: Drive['kind'];
    abstract readonly icon: string;
    readonly capabilities: DriveCapabilities;
    state: Drive['state'];
    protected nodes: Map<string, TreeNode>;
    protected now: () => number;
    constructor(id: string, label: string);
    /**
     * Load the whole node set from the backing store into `this.nodes` (records
     * only — the base rebuilds dir `children` sets centrally in `ready()`). Default:
     * no-op (a pure RAM disk).
     */
    protected hydrate(): Promise<void>;
    /**
     * Commit just what changed since the last flush: write/replace every node at a
     * path in `puts`, delete every path in `dels`. Default: no-op. This is the seam
     * that makes a single small write touch a single record, not the whole tree.
     */
    protected commit(_puts: Set<string>, _dels: Set<string>): Promise<void>;
    private dirtyPuts;
    private dirtyDels;
    private markPut;
    private markDel;
    /** >0 while a multi-step op (copy / batch) is in flight — coalesces its writes
     *  into a single commit instead of one store round-trip per file. */
    private suspend;
    private save;
    /**
     * Run `fn` with persistence suspended, then commit once. Lets a caller (e.g.
     * `DriveManager.transfer`) collapse a whole burst of writes into a single
     * commit. Nests safely; commits on the outermost exit even if `fn` throws.
     */
    batch<T>(fn: () => Promise<T>): Promise<T>;
    private readyOnce;
    protected ready(): Promise<void>;
    /** Reconstruct every dir's `children` set from the flat path set (the store
     *  persists records, not edges) — so subclasses' `hydrate` only loads nodes. */
    private rebuildChildren;
    private link;
    private unlink;
    private descendants;
    private requireDirOf;
    stat(path: string): Promise<DriveStat>;
    exists(path: string): Promise<boolean>;
    list(path: string): Promise<DriveEntry[]>;
    readFile(path: string): Promise<Uint8Array>;
    writeFile(path: string, data: Uint8Array): Promise<void>;
    mkdir(path: string, opts?: {
        recursive?: boolean;
    }): Promise<void>;
    remove(path: string, opts?: {
        recursive?: boolean;
    }): Promise<void>;
    rename(from: string, to: string): Promise<void>;
    copy(from: string, to: string): Promise<void>;
    private copyInto;
    createReadable(path: string): Promise<DriveReadable>;
    createWritable(path: string): Promise<DriveWritable>;
    usage(): Promise<{
        total: number;
        used: number;
    } | null>;
    protected quotaBytes(): number;
    dispose(): void;
}
