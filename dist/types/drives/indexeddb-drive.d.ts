/**
 * IndexedDB disk — a TreeDrive mirrored into an IDB object store (one record per
 * path). Persistent, large, works WITHOUT cross-origin isolation / OPFS. File
 * bytes are stored as native Uint8Array (no base64).
 */
import { TreeDrive } from './tree-drive.js';
export declare class IndexedDbDrive extends TreeDrive {
    readonly kind: 'indexeddb';
    readonly icon = "database";
    private dbName;
    private db;
    constructor(id: string, label?: string);
    private getDb;
    protected hydrate(): Promise<void>;
    /** Incremental: write only changed records, delete only removed ones — one tx. */
    protected commit(puts: Set<string>, dels: Set<string>): Promise<void>;
    dispose(): void;
    destroy(): Promise<void>;
}
