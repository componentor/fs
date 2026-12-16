/**
 * `fs.Utf8Stream` — node 24's buffered append-only stream for writing text to a file.
 *
 * Node added this in v24 as the engine behind fast logging (it is `sonic-boom` absorbed into
 * core). It buffers writes and flushes them in batches, which is the whole point: a logger that
 * issued one syscall per line would dominate the cost of whatever it was logging.
 *
 * It was the last `node:fs` export this library did not provide. The surface here — six methods
 * and twelve getters — was read off a live `fs.Utf8Stream` rather than the docs, including the
 * defaults (`append: true`, `contentMode: 'utf8'`, `minLength: 0`, `mode: undefined`) and the
 * event order, which is `write` → `ready` → `drain`, then `finish` → `close` on `end()`.
 *
 * The one structural difference from node's: node's is a free function over the real filesystem,
 * while this one has to be bound to a `VFSFileSystem` instance, so it is exposed as
 * `fs.Utf8Stream` rather than as a module export. That is also why it is built by a factory.
 */
export interface Utf8StreamOptions {
    /** Path to write to. Either this or `fd` is required. */
    dest?: string;
    /** An already-open descriptor to write to, instead of opening `dest`. */
    fd?: number;
    /** Buffer until at least this many bytes are pending. `0` writes through. */
    minLength?: number;
    /** Drop writes once this many bytes are pending. `0` means no limit. */
    maxLength?: number;
    /** Append to the file rather than truncating it. Default `true`. */
    append?: boolean;
    /** Mode for a file this stream creates. */
    mode?: number;
    /** Create the parent directory if it is missing. Default `false`. */
    mkdir?: boolean;
    /** Use the synchronous API for every write. Default `false`. */
    sync?: boolean;
    /** `fsync` after each flush. Default `false`. */
    fsync?: boolean;
    /** Flush automatically every N ms. `0` disables. */
    periodicFlush?: number;
    /** `'utf8'` accepts strings; `'buffer'` accepts `Uint8Array`. Default `'utf8'`. */
    contentMode?: 'utf8' | 'buffer';
}
/**
 * The public shape, declared explicitly.
 *
 * Needed because the class is produced by a factory: TypeScript cannot emit a declaration for an
 * anonymous class that has private fields, so the factory states what it returns instead. That
 * it doubles as the documented surface is a fair trade.
 */
export interface Utf8StreamInstance {
    readonly fd: number;
    readonly file: string | undefined;
    readonly minLength: number;
    readonly maxLength: number;
    readonly writing: boolean;
    readonly sync: boolean;
    readonly fsync: boolean;
    readonly append: boolean;
    readonly mode: number | undefined;
    readonly mkdir: boolean;
    readonly periodicFlush: number;
    readonly contentMode: 'utf8' | 'buffer';
    write(chunk: string | Uint8Array): boolean;
    flush(callback?: (err?: Error | null) => void): void;
    flushSync(): void;
    reopen(dest?: string): void;
    end(): void;
    destroy(): void;
    on(event: string, fn: (...args: unknown[]) => void): this;
    once(event: string, fn: (...args: unknown[]) => void): this;
    off(event: string, fn: (...args: unknown[]) => void): this;
    addListener(event: string, fn: (...args: unknown[]) => void): this;
    removeListener(event: string, fn: (...args: unknown[]) => void): this;
    removeAllListeners(event?: string): this;
    listenerCount(event: string): number;
    eventNames(): string[];
    emit(event: string, ...args: unknown[]): boolean;
}
export type Utf8StreamConstructor = new (options?: Utf8StreamOptions) => Utf8StreamInstance;
/** The filesystem operations a `Utf8Stream` needs, so the class does not import the world. */
export interface Utf8StreamHost {
    openSync(path: string, flags: string, mode?: number): number;
    writeSync(fd: number, data: Uint8Array): number;
    closeSync(fd: number): void;
    fsyncSync(fd: number): void;
    mkdirSync(path: string, options: {
        recursive: boolean;
    }): void;
    dirname(path: string): string;
}
export declare function createUtf8StreamClass(host: Utf8StreamHost): Utf8StreamConstructor;
export type Utf8Stream = Utf8StreamInstance;
