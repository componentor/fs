/**
 * VfsDrive — exposes a `VFSFileSystem` (the OPFS-backed VFS engine) as a `Drive`.
 * This is the Phase-2 bridge: instead of refactoring the SAB/OPFS engine behind a
 * block-backend seam, we wrap its existing async API. One VfsDrive = one disk;
 * pass a sub-`root` to scope a disk to a sub-tree (multiple independent OPFS
 * disks), or a separately-configured `VFSFileSystem` for a different medium.
 *
 * Unlike the leaf drives, this one DOES import the engine (it's the bridge) and
 * it honours `EntryType: 'symlink'` — the VFS has real symlinks (lstat/readlink),
 * so they surface here rather than being flattened to files.
 */
import type { VFSFileSystem } from '../filesystem.js';
import type { Drive, DriveCapabilities, DriveEntry, DriveReadable, DriveStat, DriveWritable } from './types.js';
export declare class VfsDrive implements Drive {
    readonly id: string;
    label: string;
    private vfs;
    private root;
    readonly kind: Drive['kind'];
    readonly icon: string;
    readonly capabilities: DriveCapabilities;
    state: Drive['state'];
    /**
     * @param id     drive id
     * @param label  sidebar label
     * @param vfs    the VFS engine instance
     * @param root   kernel root for this disk ("/" = whole VFS; "/Volumes/x" scoped)
     * @param scoped marks a scoped sub-tree disk (icon/kind differ)
     */
    constructor(id: string, label: string, vfs: VFSFileSystem, root?: string, scoped?: boolean);
    private get p();
    private abs;
    private entryType;
    /** Ensure the scoped root exists (no-op for the whole-VFS disk). */
    ensureRoot(): Promise<void>;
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
    usage(): Promise<{
        total: number;
        used: number;
    } | null>;
    createReadable(path: string): Promise<DriveReadable>;
    createWritable(path: string): Promise<DriveWritable>;
}
