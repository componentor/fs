/**
 * Cloud disk — ONE linked account on Google Drive / Dropbox / OneDrive, brokered
 * by the HOST service (which holds the OAuth tokens encrypted and exposes
 * `${baseUrl}/drives/:connId/*`). The lib never sees a provider token: it just
 * speaks the proxy protocol. Keyed by the backend CONNECTION id so a user can
 * link several accounts per provider. Files live in the provider, so every entry
 * is reported `synced` (badged by the host UI).
 *
 * The proxy contract (all relative to `${baseUrl}/drives/:connId`):
 *   GET  list?path=   → { entries:[{name,type,size,mtimeMs}] }
 *   GET  stat?path=   → { type,size,mtimeMs }
 *   GET  read?path=   → raw bytes
 *   PUT  write?path=  → (raw body)
 *   POST mkdir|remove?path= ; rename|copy?from=&to= ; GET usage
 */
import type { Drive, DriveCapabilities, DriveEntry, DriveStat } from './types.js';
export type CloudProvider = 'gdrive' | 'dropbox' | 'onedrive';
export interface CloudDriveOptions {
    id: string;
    label: string;
    provider: CloudProvider;
    /** host service base URL (no trailing slash). */
    baseUrl: string;
    /** backend connection id (the linked account). */
    connectionId: string;
    /** icon key for the UI (defaults per provider). */
    icon?: string;
    /** custom fetch (defaults to global fetch with credentials:'include'). */
    fetch?: typeof fetch;
}
export declare class CloudDrive implements Drive {
    readonly id: string;
    label: string;
    readonly kind: Drive['kind'];
    readonly icon: string;
    readonly capabilities: DriveCapabilities;
    state: Drive['state'];
    private base;
    private connId;
    readonly provider: CloudProvider;
    private _fetch;
    constructor(opts: CloudDriveOptions);
    connect(): Promise<void>;
    private url;
    private api;
    stat(path: string): Promise<DriveStat>;
    exists(path: string): Promise<boolean>;
    list(path: string): Promise<DriveEntry[]>;
    readFile(path: string): Promise<Uint8Array>;
    writeFile(path: string, data: Uint8Array): Promise<void>;
    mkdir(path: string): Promise<void>;
    remove(path: string): Promise<void>;
    rename(from: string, to: string): Promise<void>;
    copy(from: string, to: string): Promise<void>;
    usage(): Promise<{
        total: number;
        used: number;
    } | null>;
}
