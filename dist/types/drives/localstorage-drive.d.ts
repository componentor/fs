/**
 * localStorage disk — a TreeDrive mirrored into localStorage, ONE key per path
 * (`td.drive.ls.<id>:<path>`) so a single write touches a single key instead of
 * re-serialising the whole tree. Small (~5 MB origin budget) but persistent and
 * synchronous; file bytes are base64'd in each entry.
 */
import { TreeDrive } from './tree-drive.js';
export declare class LocalStorageDrive extends TreeDrive {
    readonly kind: 'localstorage';
    readonly icon = "database";
    private prefix;
    constructor(id: string, label?: string);
    protected quotaBytes(): number;
    private keys;
    protected hydrate(): Promise<void>;
    /** Incremental: write only changed keys, remove only deleted ones. */
    protected commit(puts: Set<string>, dels: Set<string>): Promise<void>;
    dispose(): void;
    /** Wipe persisted contents (when the user removes the disk). */
    destroy(): Promise<void>;
}
