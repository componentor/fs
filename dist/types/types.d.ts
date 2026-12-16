/**
 * Type definitions for the VFS-based filesystem.
 * Mirrors Node.js fs module interfaces.
 */
export type Encoding = 'utf8' | 'utf-8' | 'ascii' | 'base64' | 'base64url' | 'hex' | 'binary' | 'latin1' | 'ucs2' | 'ucs-2' | 'utf16le' | 'utf-16le' | 'buffer';
export interface ReadOptions {
    encoding?: Encoding | null;
    flag?: string;
    signal?: AbortSignal;
}
export interface WriteOptions {
    encoding?: Encoding;
    /** Honoured on the default ('w') flag path, which chmods the file after writing it. */
    mode?: Mode;
    flag?: string;
    flush?: boolean;
    signal?: AbortSignal;
}
/**
 * A file mode, as Node accepts it: a uint32, or an octal *string* ('0700', '777').
 * Parsed by `parseFileMode` — see [mode.ts](./methods/mode.ts).
 */
export type Mode = number | string;
export interface MkdirOptions {
    recursive?: boolean;
    mode?: Mode;
}
export interface RmdirOptions {
    recursive?: boolean;
}
export interface RmOptions {
    recursive?: boolean;
    force?: boolean;
    maxRetries?: number;
    retryDelay?: number;
}
export interface CpOptions {
    /**
     * Called with the absolute source and destination of every entry; return `false` to skip it.
     * Skipping a directory skips its whole subtree, as in node. Was accepted and ignored.
     */
    filter?: (src: string, dest: string) => boolean | Promise<boolean>;
    /**
     * Dereference symlinks (default: false).
     *
     * Node's own behaviour here is inconsistent — under `recursive` it keeps a symlink as a
     * symlink whether or not this is set, and at the top level `cp(link, dst, { dereference: true })`
     * throws `ERR_FS_EISDIR` for a link to an ordinary file. Links are copied as links either way
     * here, which matches node's recursive case and the documented stance in the readme.
     */
    dereference?: boolean;
    /** Throw if destination exists (default: false) */
    errorOnExist?: boolean;
    /** Overwrite existing files/directories (default: true) */
    force?: boolean;
    /** Preserve timestamps from source (default: false) */
    preserveTimestamps?: boolean;
    /** Copy directories recursively (required for directories) */
    recursive?: boolean;
    /** Skip path resolution for symlinks (incompatible with `dereference: true`). */
    verbatimSymlinks?: boolean;
}
export interface ReaddirOptions {
    encoding?: Encoding | null;
    withFileTypes?: boolean;
    recursive?: boolean;
}
export interface StatOptions {
    bigint?: boolean;
    /**
     * When `false`, a missing path yields `undefined` instead of throwing ENOENT (Node 14.17+).
     * Widely used to probe for a file without paying for an exception — TypeScript's own compiler
     * host relies on it. Only ENOENT is suppressed; other errors still throw.
     */
    throwIfNoEntry?: boolean;
}
export interface BigIntStats {
    isFile(): boolean;
    isDirectory(): boolean;
    isBlockDevice(): boolean;
    isCharacterDevice(): boolean;
    isSymbolicLink(): boolean;
    isFIFO(): boolean;
    isSocket(): boolean;
    dev: bigint;
    ino: bigint;
    mode: bigint;
    nlink: bigint;
    uid: bigint;
    gid: bigint;
    rdev: bigint;
    size: bigint;
    blksize: bigint;
    blocks: bigint;
    atimeMs: bigint;
    mtimeMs: bigint;
    ctimeMs: bigint;
    birthtimeMs: bigint;
    atime: Date;
    mtime: Date;
    ctime: Date;
    birthtime: Date;
    atimeNs: bigint;
    mtimeNs: bigint;
    ctimeNs: bigint;
    birthtimeNs: bigint;
}
export interface Stats {
    isFile(): boolean;
    isDirectory(): boolean;
    isBlockDevice(): boolean;
    isCharacterDevice(): boolean;
    isSymbolicLink(): boolean;
    isFIFO(): boolean;
    isSocket(): boolean;
    dev: number;
    ino: number;
    mode: number;
    nlink: number;
    uid: number;
    gid: number;
    rdev: number;
    size: number;
    blksize: number;
    blocks: number;
    atimeMs: number;
    mtimeMs: number;
    ctimeMs: number;
    birthtimeMs: number;
    atime: Date;
    mtime: Date;
    ctime: Date;
    birthtime: Date;
    atimeNs: number;
    mtimeNs: number;
    ctimeNs: number;
    birthtimeNs: number;
}
export interface Dirent {
    name: string;
    /** The directory path that was read (Node 20+). */
    parentPath: string;
    /** @deprecated Alias for `parentPath`. */
    path: string;
    isFile(): boolean;
    isDirectory(): boolean;
    isBlockDevice(): boolean;
    isCharacterDevice(): boolean;
    isSymbolicLink(): boolean;
    isFIFO(): boolean;
    isSocket(): boolean;
}
/** Options for `opendir`/`opendirSync` (node 18.17+ for `recursive`). */
export interface OpendirOptions {
    encoding?: string | null;
    /** Read-ahead hint in node; entries arrive in one response here, so it has no effect. */
    bufferSize?: number;
    /** Walk subdirectories too. Was accepted and ignored before. */
    recursive?: boolean;
}
export interface StatFs {
    type: number;
    bsize: number;
    frsize: number;
    blocks: number;
    bfree: number;
    bavail: number;
    files: number;
    ffree: number;
}
/** `statfs` with `{ bigint: true }` — same fields, every one a `bigint`. */
export type BigIntStatFs = {
    [K in keyof StatFs]: bigint;
};
export interface StatFsOptions {
    bigint?: boolean;
}
export interface GlobOptions {
    /** Base directory to resolve relative patterns against. Default: '/' */
    cwd?: string | URL;
    /**
     * Exclude callback. Called with every candidate path (for `withFileTypes`,
     * called with a Dirent). Returning truthy drops the entry. Matches Node's
     * `fs.glob` behavior.
     */
    exclude?: ((path: string) => boolean) | ((dirent: Dirent) => boolean);
    /** Return Dirent objects instead of path strings. Default: false */
    withFileTypes?: boolean;
}
export type PathLike = string | Uint8Array | URL;
export interface OpenAsBlobOptions {
    type?: string;
}
export interface FSReadStream {
    /** The file path being read. */
    path: string;
    /** Total bytes read so far. */
    bytesRead: number;
    /** Whether the stream is still readable. */
    readable: boolean;
    on(event: string, fn: (...args: unknown[]) => void): this;
    addListener(event: string, fn: (...args: unknown[]) => void): this;
    once(event: string, fn: (...args: unknown[]) => void): this;
    off(event: string, fn: (...args: unknown[]) => void): this;
    removeListener(event: string, fn: (...args: unknown[]) => void): this;
    removeAllListeners(event?: string): this;
    emit(event: string, ...args: unknown[]): boolean;
    pipe<T>(dest: T): T;
    pause(): this;
    resume(): this;
    read(size?: number): Uint8Array | null;
    setEncoding(encoding: string): this;
    destroy(err?: Error): this;
}
export interface ReadStreamOptions {
    flags?: string;
    encoding?: Encoding | null;
    fd?: number | null;
    mode?: number;
    autoClose?: boolean;
    emitClose?: boolean;
    start?: number;
    end?: number;
    highWaterMark?: number;
}
export interface WriteStreamOptions {
    flags?: string;
    encoding?: Encoding;
    fd?: number | null;
    mode?: number;
    autoClose?: boolean;
    emitClose?: boolean;
    start?: number;
    highWaterMark?: number;
    flush?: boolean;
}
export interface FSWriteStream {
    writable: boolean;
    bytesWritten: number;
    path: string;
    cork(): void;
    uncork(): void;
    write(chunk: string | Uint8Array, encodingOrCb?: string | Function, cb?: Function): boolean;
    end(chunk?: string | Uint8Array | Function, encodingOrCb?: string | Function, cb?: Function): this;
    on(event: string, fn: Function): this;
    once(event: string, fn: Function): this;
    off(event: string, fn: Function): this;
    removeListener(event: string, fn: Function): this;
    destroy(err?: Error): this;
    emit(event: string, ...args: unknown[]): boolean;
}
export interface WatchOptions {
    persistent?: boolean;
    recursive?: boolean;
    encoding?: Encoding;
    signal?: AbortSignal;
}
export interface WatchFileOptions {
    persistent?: boolean;
    interval?: number;
}
export interface WatchEventType {
    eventType: 'rename' | 'change';
    filename: string | Uint8Array | null;
}
export interface FileHandle {
    fd: number;
    read(bufferOrOptions?: Uint8Array | {
        buffer?: Uint8Array;
        offset?: number;
        length?: number;
        position?: number | null;
    }, offsetOrOptions?: number | {
        offset?: number;
        length?: number;
        position?: number | null;
    }, length?: number, position?: number | null): Promise<{
        bytesRead: number;
        buffer: Uint8Array;
    }>;
    write(buffer: Uint8Array, offset?: number, length?: number, position?: number | null): Promise<{
        bytesWritten: number;
        buffer: Uint8Array;
    }>;
    write(string: string, position?: number, encoding?: string): Promise<{
        bytesWritten: number;
        buffer: Uint8Array;
    }>;
    readv(buffers: Uint8Array[], position?: number | null): Promise<{
        bytesRead: number;
        buffers: Uint8Array[];
    }>;
    writev(buffers: Uint8Array[], position?: number | null): Promise<{
        bytesWritten: number;
        buffers: Uint8Array[];
    }>;
    readFile(options?: ReadOptions | Encoding | null): Promise<Uint8Array | string>;
    writeFile(data: Uint8Array | string, options?: WriteOptions | Encoding): Promise<void>;
    truncate(len?: number): Promise<void>;
    stat(options?: StatOptions): Promise<Stats | BigIntStats>;
    appendFile(data: string | Uint8Array, options?: WriteOptions | Encoding): Promise<void>;
    chmod(mode: number): Promise<void>;
    chown(uid: number, gid: number): Promise<void>;
    utimes(atime: Date | number, mtime: Date | number): Promise<void>;
    sync(): Promise<void>;
    datasync(): Promise<void>;
    close(): Promise<void>;
    [Symbol.asyncDispose](): Promise<void>;
    /** A read stream over this handle. Closes the handle when it ends unless `autoClose: false`. */
    createReadStream(options?: ReadStreamOptions | Encoding): FSReadStream;
    /** A write stream over this handle. Closes the handle on finish unless `autoClose: false`. */
    createWriteStream(options?: WriteStreamOptions | Encoding): FSWriteStream;
    /** The file's lines, as an async iterable. A trailing newline yields no final empty line. */
    readLines(options?: ReadStreamOptions | Encoding): AsyncIterableIterator<string>;
    /** A WHATWG `ReadableStream` of the file's bytes. */
    readableWebStream(options?: {
        type?: 'bytes';
    }): ReadableStream<Uint8Array>;
    on(event: string, listener: (...args: never[]) => void): FileHandle;
    once(event: string, listener: (...args: never[]) => void): FileHandle;
    off(event: string, listener: (...args: never[]) => void): FileHandle;
    addListener(event: string, listener: (...args: never[]) => void): FileHandle;
    removeListener(event: string, listener: (...args: never[]) => void): FileHandle;
    removeAllListeners(event?: string): FileHandle;
    prependListener(event: string, listener: (...args: never[]) => void): FileHandle;
    prependOnceListener(event: string, listener: (...args: never[]) => void): FileHandle;
    listeners(event: string): Function[];
    rawListeners(event: string): Function[];
    listenerCount(event: string): number;
    eventNames(): string[];
    setMaxListeners(n: number): FileHandle;
    getMaxListeners(): number;
    emit(event: string, ...args: never[]): boolean;
}
export interface Dir {
    path: string;
    read(): Promise<Dirent | null>;
    close(): Promise<void>;
    [Symbol.asyncIterator](): AsyncIterableIterator<Dirent>;
}
/**
 * The `EventEmitter` methods node's watchers carry.
 *
 * Declared here rather than imported from `node:events`, which does not exist in a browser —
 * these are the members `SimpleEventEmitter` implements, which is what both watchers extend.
 */
export interface WatcherEvents {
    on(event: string, listener: (...args: any[]) => void): this;
    once(event: string, listener: (...args: any[]) => void): this;
    off(event: string, listener: (...args: any[]) => void): this;
    addListener(event: string, listener: (...args: any[]) => void): this;
    removeListener(event: string, listener: (...args: any[]) => void): this;
    removeAllListeners(event?: string): this;
    prependListener(event: string, listener: (...args: any[]) => void): this;
    prependOnceListener(event: string, listener: (...args: any[]) => void): this;
    emit(event: string, ...args: any[]): boolean;
    listenerCount(event: string): number;
    listeners(event: string): Function[];
    rawListeners(event: string): Function[];
    eventNames(): string[];
    setMaxListeners(n: number): this;
    getMaxListeners(): number;
}
/** What `fs.watch` returns. Emits `'change'` (eventType, filename) and `'close'`. */
export interface FSWatcher extends WatcherEvents {
    close(): void;
    ref(): this;
    unref(): this;
}
/** What `fs.watchFile` returns. Emits `'change'` (curr, prev), like node's `StatWatcher`. */
export interface StatWatcher extends WatcherEvents {
    stop(): void;
    ref(): this;
    unref(): this;
}
export type WatchListener = (eventType: 'rename' | 'change', filename: string | Uint8Array | null) => void;
export type WatchFileListener = (curr: Stats, prev: Stats) => void;
/** Filesystem operating mode:
 *  - 'hybrid' (default): VFS binary + bidirectional OPFS sync. Best of both worlds.
 *  - 'vfs': VFS binary only, no OPFS mirroring. Fastest, but data lives only in .vfs.bin.
 *  - 'opfs': Pure OPFS files, no VFS binary. Slowest but most resilient.
 *    Automatically selected as fallback when VFS corruption is detected in hybrid mode.
 */
export type FSMode = 'hybrid' | 'vfs' | 'opfs';
/** Upper bounds for VFS validation. Prevents corrupt data from causing OOM/hangs. */
export interface VFSLimits {
    /** Maximum number of inodes (default: 4,000,000) */
    maxInodes?: number;
    /** Maximum number of data blocks (default: 4,000,000) */
    maxBlocks?: number;
    /** Maximum path table size in bytes (default: 256MB) */
    maxPathTable?: number;
    /** Maximum total VFS file size in bytes (default: 100GB) */
    maxVFSSize?: number;
    /** Maximum single SAB payload size in bytes (default: 2GB) */
    maxPayload?: number;
}
/** VFS configuration options */
export interface VFSConfig {
    root?: string;
    /** Filesystem mode. Defaults to 'hybrid'. */
    mode?: FSMode;
    /** @deprecated Use `mode` instead. When set, overrides mode's OPFS sync behavior. */
    opfsSync?: boolean;
    opfsSyncRoot?: string;
    uid?: number;
    gid?: number;
    umask?: number;
    strictPermissions?: boolean;
    sabSize?: number;
    debug?: boolean;
    /** Override the relay worker's `IS_WEBKIT` auto-detection for the three
     *  WebKit-only dispatch-loop workarounds (busy-poll spin, starvation-timer
     *  yield, 5ms-sliced response wait). `undefined` = auto (spin only on WebKit);
     *  `true`/`false` force them on/off — for A/B testing the sync hot path on a
     *  given device without a rebuild. Mirrors the `self.__fs_force_spin` runtime
     *  escape hatch, but settable from the embedding app's config. */
    forceSpin?: boolean;
    /** URL of the service worker script. Defaults to `'./workers/service.worker.js'`
     *  relative to `import.meta.url`. Override when the library is bundled and the
     *  default relative URL no longer resolves to the correct location. */
    swUrl?: string;
    /** Scope for the internal service worker registration. Defaults to
     *  `'./${ns}/'` (relative to the SW script URL) so it won't collide
     *  with the host application's service worker. */
    swScope?: string;
    /**
     * Service-worker broker bridge port, for running a VFS instance INSIDE a
     * worker (e.g. an OS/runtime worker that needs `readFileSync` to work in a
     * follower tab on Safari).
     *
     * `navigator.serviceWorker` is unavailable in worker scopes on Safari and
     * Firefox, so a worker-hosted instance cannot broker its own multi-tab
     * connection. Provide a `MessagePort` whose peer is driven on the main
     * thread by `createServiceWorkerBridge(peerPort, { swUrl, swScope })`; the
     * instance forwards its SW `postMessage`s (with transferred ports) through
     * this port. Return-path messages flow directly through the transferred
     * MessageChannel ports, so the bridge only forwards outbound.
     *
     * Why this matters: a follower's synchronous FS op busy-waits. On the main
     * thread that means a spin-loop, and WebKit gates a worker's MessagePort
     * delivery on the parent main thread's event loop — so the leader's reply
     * can never arrive and the op fails (EIO). In a worker the wait is a real
     * `Atomics.wait`, the main thread stays free to pump delivery, and follower
     * sync works on Safari too.
     */
    swBridge?: MessagePort;
    /** Upper bounds for VFS validation (prevents corrupt data from causing OOM/hangs). */
    limits?: VFSLimits;
}
