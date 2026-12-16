/**
 * Minimal Node.js-compatible stream classes for use in browser/OPFS environments.
 *
 * These do NOT depend on Node.js built-ins — they provide just enough API surface
 * for libraries that expect `.on('data')`, `.pipe()`, `.write()`, `.end()`, etc.
 */
type Listener = (...args: unknown[]) => void;
export declare class SimpleEventEmitter {
    /**
     * Listeners as `{ fn, once }` records rather than bare functions.
     *
     * `once`-ness used to live in a `WeakSet` keyed by the function alone, which is wrong in two
     * ways that both show up with ordinary code. Sharing one handler across two events —
     * `once('a', f)` plus `on('b', f)` — meant firing `'b'` found `f` in the set and removed a
     * listener that was supposed to be permanent. And registering the same function twice with
     * `once` collapsed to one set entry, so the second registration was silently promoted to
     * permanent. Node wraps each registration separately; these records do the same.
     */
    private _listeners;
    on(event: string, fn: Listener): this;
    addListener(event: string, fn: Listener): this;
    once(event: string, fn: Listener): this;
    prependListener(event: string, fn: Listener): this;
    prependOnceListener(event: string, fn: Listener): this;
    /**
     * The single registration path. `protected` because `NodeReadable` hooks it to start flowing
     * when a `'data'` listener appears — it used to override `on()`, which `once()` reached by
     * delegating to it. Now that `once`/`prepend*` build their records directly, overriding `on()`
     * would miss them, and `stream.once('data', …)` would never start the stream.
     */
    protected _add(event: string, fn: Listener, once: boolean, prepend: boolean): this;
    off(event: string, fn: Listener): this;
    removeListener(event: string, fn: Listener): this;
    removeAllListeners(event?: string): this;
    emit(event: string, ...args: unknown[]): boolean;
    listenerCount(event: string): number;
    listeners(event: string): Function[];
    rawListeners(event: string): Function[];
    /** Node caps listeners per emitter and warns past it; there is no cap here. Shape only. */
    setMaxListeners(_n: number): this;
    getMaxListeners(): number;
    eventNames(): string[];
}
export interface NodeReadableOptions {
    highWaterMark?: number;
    /** Byte offset to start reading from */
    start?: number;
    /** Byte offset to stop reading at (inclusive, Node.js convention) */
    end?: number;
}
export declare class NodeReadable extends SimpleEventEmitter {
    private _readFn;
    private _paused;
    private _destroyed;
    private _ended;
    private _closed;
    private _reading;
    private _readBuffer;
    private _encoding;
    /**
     * Carries partial characters between chunks — see {@link createStringDecoder}.
     *
     * Decoding each chunk on its own turned every multi-byte character that straddled a 64 KB
     * chunk boundary into two U+FFFDs.
     */
    private _decoder;
    /** Whether the stream is still readable (not ended or destroyed). */
    readable: boolean;
    /** The file path this stream reads from (set externally). */
    path: string;
    /** Total bytes read so far. */
    bytesRead: number;
    /** True until the underlying file descriptor has been opened. */
    pending: boolean;
    get readableEnded(): boolean;
    get destroyed(): boolean;
    get closed(): boolean;
    /** Optional cleanup callback invoked on destroy (e.g. close file handle). */
    private _destroyFn;
    constructor(_readFn: () => Promise<{
        done: boolean;
        value?: Uint8Array;
    }>, destroyFn?: () => Promise<void>);
    protected _add(event: string, fn: Listener, once: boolean, prepend: boolean): this;
    pause(): this;
    resume(): this;
    /**
     * Set the character encoding for data read from this stream.
     * When set, 'data' events emit strings instead of Uint8Array.
     */
    setEncoding(encoding: string): this;
    /**
     * Non-flowing read — returns the last buffered chunk or null.
     * Node.js has a complex buffer system; we keep it simple here.
     */
    read(_size?: number): Uint8Array | null;
    /** Destroy the stream, optionally with an error. */
    destroy(err?: Error): this;
    pipe<T extends NodeWritable | WritableStream<Uint8Array>>(dest: T): T;
    /**
     * `for await (const chunk of stream)`.
     *
     * Node's readables are async iterable, and this one was not — so the ordinary way to consume a
     * read stream threw "stream is not async iterable". Implemented over the event interface with
     * `pause()` between chunks so a slow consumer applies backpressure instead of buffering the
     * whole file.
     *
     * Leaving the loop early (`break`, `return`, or a throw in the body) destroys the stream, which
     * closes the underlying handle — node does the same, and here it matters more: in the browser
     * these are OPFS sync access handles holding an *exclusive* lock, so a leaked one blocks every
     * later open of that file for the lifetime of the page.
     */
    [Symbol.asyncIterator](): AsyncIterableIterator<Uint8Array | string>;
    private _drain;
}
export declare class NodeWritable extends SimpleEventEmitter {
    private _writeFn;
    private _closeFn;
    /** Encoding for string chunks written without one — the stream's `encoding` option. */
    private _defaultEncoding;
    /** Total bytes written so far. */
    bytesWritten: number;
    /** The file path this stream was created for. */
    readonly path: string;
    /** Whether this stream is still writable. */
    writable: boolean;
    /** True until the underlying file descriptor has been opened. */
    pending: boolean;
    private _destroyed;
    private _finished;
    private _closed;
    private _writing;
    private _corked;
    get writableEnded(): boolean;
    get writableFinished(): boolean;
    get destroyed(): boolean;
    get closed(): boolean;
    /**
     * Set synchronously by `end()`, where `_finished` is only set once the queue has drained.
     *
     * Node rejects a write the moment `end()` has been called. Testing `_finished` instead let a
     * late write be accepted and queued, and whether it landed in the file, hit `EBADF`, or wrote
     * past a closed handle depended purely on whether close won the race.
     */
    private _ending;
    /**
     * Serialises queued writes.
     *
     * `_writeFn` reads the stream's current file offset when it runs and advances it by however
     * much it wrote. Firing writes concurrently therefore loses data: two synchronous `write()`
     * calls both started at the same offset, and the second overwrote the first — a plain
     * `ws.write('abc'); ws.write('def')` produced `'def'`. Chaining keeps each write starting
     * where the previous one finished, and lets `end()` wait for the queue to drain before
     * closing the handle, which was the same race one step later.
     */
    private _chain;
    constructor(path: string, _writeFn: (chunk: Uint8Array) => Promise<void>, _closeFn: () => Promise<void>, 
    /** Encoding for string chunks written without one — the stream's `encoding` option. */
    _defaultEncoding?: string);
    /**
     * Buffer all writes until `uncork()` is called.
     * In this minimal implementation we only track the flag for compatibility.
     */
    cork(): void;
    /**
     * Flush buffered writes (clears the cork flag).
     * In this minimal implementation we only track the flag for compatibility.
     */
    uncork(): void;
    /**
     * Emit `'error'` from inside the internal write chain.
     *
     * `emit('error')` throws when nothing is listening, which is node's rule — but thrown from a
     * `.then` handler it becomes an unhandled *rejection* of this stream's own chain: quieter than
     * node, and it strands the chain. Node raises an uncaught exception instead (verified against a
     * real `Writable`: a failing write with a callback but no `'error'` listener calls the callback
     * and *then* crashes). Rethrowing out of band reproduces that and leaves the chain intact.
     */
    private _emitError;
    write(chunk: string | Uint8Array, encodingOrCb?: string | ((...args: unknown[]) => void), cb?: (...args: unknown[]) => void): boolean;
    end(chunk?: string | Uint8Array | ((...args: unknown[]) => void), encodingOrCb?: string | ((...args: unknown[]) => void), cb?: (...args: unknown[]) => void): this;
    destroy(err?: Error): this;
}
export {};
