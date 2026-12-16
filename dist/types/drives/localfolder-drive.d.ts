/**
 * Local folder / USB disk — a real directory on the user's machine via the File
 * System Access API. A mounted USB stick is just a picked folder (no web API
 * mounts a USB filesystem directly). The picked handle is stashed in IndexedDB so
 * the disk can be re-attached across reloads (re-prompting for permission).
 */
import type { Drive, DriveCapabilities, DriveEntry, DriveReadable, DriveStat, DriveWritable } from './types.js';
export declare function loadHandle(id: string): Promise<FileSystemDirectoryHandle | null>;
export declare function dropHandle(id: string): Promise<void>;
export declare function localFolderSupported(): boolean;
export declare function pickDirectory(): Promise<FileSystemDirectoryHandle>;
export declare class LocalFolderDrive implements Drive {
    readonly id: string;
    label: string;
    private root;
    readonly kind: 'localfolder';
    readonly icon = "usb";
    readonly capabilities: DriveCapabilities;
    state: Drive['state'];
    constructor(id: string, label: string, root: FileSystemDirectoryHandle | null);
    connect(): Promise<void>;
    private ensurePermission;
    private dirHandle;
    private fileHandle;
    stat(path: string): Promise<DriveStat>;
    exists(path: string): Promise<boolean>;
    list(path: string): Promise<DriveEntry[]>;
    readFile(path: string): Promise<Uint8Array>;
    writeFile(path: string, data: Uint8Array): Promise<void>;
    createReadable(path: string): Promise<DriveReadable>;
    createWritable(path: string): Promise<DriveWritable>;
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
    dispose(): void;
    destroy(): Promise<void>;
}
