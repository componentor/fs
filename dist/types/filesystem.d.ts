/**
 * VFSFileSystem — main thread API.
 *
 * Provides Node.js-compatible sync and async filesystem methods.
 * Sync methods use SAB + Atomics to block until the server responds.
 * Async methods use postMessage to the async relay worker.
 *
 * On import, workers are spawned immediately. Every method blocks
 * (or waits) until the worker is ready. This is by design — the library
 * primarily runs inside workers where blocking is fine.
 */
import type { Encoding, ReadOptions, WriteOptions, MkdirOptions, RmdirOptions, RmOptions, CpOptions, ReaddirOptions, StatOptions, Stats, BigIntStats, StatFs, BigIntStatFs, StatFsOptions, Dirent, Dir, OpendirOptions, VFSConfig, FSMode, FileHandle, GlobOptions, WatchOptions, WatchFileOptions, WatchEventType, FSWatcher, StatWatcher, WatchListener, WatchFileListener, ReadStreamOptions, WriteStreamOptions, FSReadStream, FSWriteStream, OpenAsBlobOptions, PathLike, Mode } from './types.js';
import { NodeReadable, NodeWritable } from './node-streams.js';
import type { AsyncRequestFn } from './methods/context.js';
import { Dir as VFSDir } from './dir.js';
import { Stats as StatsClass, BigIntStats as BigIntStatsClass, Dirent as DirentClass } from './stats-classes.js';
import { type Utf8StreamConstructor } from './utf8-stream.js';
/**
 * Dispose every live filesystem instance.
 *
 * The reason this is worth an export: each instance owns an OPFS mirror worker holding a
 * recursive `FileSystemObserver`, and an observer still attached when its page is torn down
 * makes Chromium abort the **browser process** (`FATAL: Detected dangling raw_ptr`). `pagehide`
 * is too late to detach reliably — it can post the message but not wait for it — so anything
 * that controls the page lifecycle (a test harness, an app tearing down a route) should call
 * this and await it while the page is still running.
 */
export declare function disposeAll(): Promise<void>;
export declare class VFSFileSystem {
    /**
     * `fs.constants` — the flag/mode constants (`F_OK`, `O_CREAT`, `COPYFILE_EXCL`, …).
     *
     * This existed on `fs.promises.constants` but not on the instance, so the single most common
     * form — `fs.access(p, fs.constants.F_OK)` — read a property of `undefined`.
     */
    get constants(): {
        readonly F_OK: 0;
        readonly R_OK: 4;
        readonly W_OK: 2;
        readonly X_OK: 1;
        readonly COPYFILE_EXCL: 1;
        readonly COPYFILE_FICLONE: 2;
        readonly COPYFILE_FICLONE_FORCE: 4;
        readonly O_RDONLY: 0;
        readonly O_WRONLY: 1;
        readonly O_RDWR: 2;
        readonly O_CREAT: 64;
        readonly O_EXCL: 128;
        readonly O_TRUNC: 512;
        readonly O_APPEND: 1024;
        readonly O_NOCTTY: 256;
        readonly O_NONBLOCK: 2048;
        readonly O_SYNC: 4096;
        readonly O_DSYNC: 4096;
        readonly O_DIRECTORY: 65536;
        readonly O_NOFOLLOW: 131072;
        readonly O_NOATIME: 262144;
        readonly S_IFMT: 61440;
        readonly S_IFREG: 32768;
        readonly S_IFDIR: 16384;
        readonly S_IFCHR: 8192;
        readonly S_IFBLK: 24576;
        readonly S_IFIFO: 4096;
        readonly S_IFLNK: 40960;
        readonly S_IFSOCK: 49152;
        readonly S_IRWXU: 448;
        readonly S_IRUSR: 256;
        readonly S_IWUSR: 128;
        readonly S_IXUSR: 64;
        readonly S_IRWXG: 56;
        readonly S_IRGRP: 32;
        readonly S_IWGRP: 16;
        readonly S_IXGRP: 8;
        readonly S_IRWXO: 7;
        readonly S_IROTH: 4;
        readonly S_IWOTH: 2;
        readonly S_IXOTH: 1;
        readonly UV_DIRENT_UNKNOWN: 0;
        readonly UV_DIRENT_FILE: 1;
        readonly UV_DIRENT_DIR: 2;
        readonly UV_DIRENT_LINK: 3;
        readonly UV_DIRENT_FIFO: 4;
        readonly UV_DIRENT_SOCKET: 5;
        readonly UV_DIRENT_CHAR: 6;
        readonly UV_DIRENT_BLOCK: 7;
        readonly UV_FS_SYMLINK_DIR: 1;
        readonly UV_FS_SYMLINK_JUNCTION: 2;
        readonly UV_FS_O_FILEMAP: 0;
        readonly O_SYMLINK: 2097152;
        readonly UV_FS_COPYFILE_EXCL: 1;
        readonly UV_FS_COPYFILE_FICLONE: 2;
        readonly UV_FS_COPYFILE_FICLONE_FORCE: 4;
    };
    get Stats(): typeof StatsClass;
    get Dirent(): typeof DirentClass;
    get Dir(): typeof VFSDir;
    /**
     * `fs.Utf8Stream` — node 24's buffered append stream, the engine behind fast logging.
     *
     * Built per instance rather than exported as a module constant, because it writes through
     * *this* filesystem; node's can be a free class because there is only one real one. Cached so
     * `fs.Utf8Stream === fs.Utf8Stream` and `instanceof` behaves.
     */
    get Utf8Stream(): Utf8StreamConstructor;
    /**
     * TypeScript-private rather than a `#` field on purpose: the test harness builds an instance
     * with `Object.create(VFSFileSystem.prototype)` and never runs the constructor, and a real
     * private field would not exist on such an object — reading it throws rather than returning
     * `undefined`.
     */
    private _utf8StreamClass?;
    /**
     * Node's internal time coercion, exposed under the same underscored name node uses.
     *
     * Reduces a `Date`, a number of seconds, or a numeric string to seconds since the epoch. A
     * negative number means *now*, which is the part that surprises people — see
     * {@link toUnixTimestamp}.
     */
    _toUnixTimestamp(time: Date | number | string, name?: string): number;
    /**
     * Not on node's `fs` — node keeps `BigIntStats` internal — but `stat({ bigint: true })` returns
     * one, and there was no way to `instanceof` the result. Exposed for symmetry with `Stats`.
     */
    get BigIntStats(): typeof BigIntStatsClass;
    private sab;
    private ctrl;
    private readySab;
    private readySignal;
    private asyncSab;
    private hasSAB;
    private syncWorker;
    private asyncWorker;
    private asyncCallId;
    private asyncPending;
    private readyPromise;
    private resolveReady;
    private rejectReady;
    private initError;
    private isReady;
    /** Set by {@link dispose}; makes disposal idempotent. */
    private closed;
    /** The `pagehide` handler, kept so {@link dispose} can unregister it. */
    private onPageHide;
    /**
     * Watches real OPFS for changes made outside this library.
     *
     * Lives here, in the scope that owns the instance, rather than inside the mirror worker — the
     * whole point is that `disconnect()` is reachable **synchronously** from the unload path. A
     * recursive observer still attached when its page is torn down makes Chromium abort the entire
     * browser process, and an observer inside a nested worker cannot be detached in time: the page
     * can post a shutdown at `pagehide` but cannot wait for it.
     *
     * Only the detected records cross into the worker; the file I/O stays there.
     */
    private externalObserver;
    /** Coalescing buffer for observer records — see {@link forwardExternalRecords}. */
    private externalRecordBuffer;
    private externalFlushTimer;
    private externalRecordsDropped;
    /** True while a leader transition is in flight (promotion to leader, etc.).
     *  Cleared the moment the new sync-relay signals `ready`. Consumers can
     *  combine this with `isReady` to know when sync FS ops are safe again. */
    private transitioning;
    /** Listeners awaiting the next `ready` signal (used by `whenReady()`). */
    private readyListeners;
    private config;
    private tabId;
    private _mode;
    private corruptionError;
    /** Namespace string derived from root — used for lock names, BroadcastChannel, and SW scope
     *  so multiple VFS instances with different roots don't collide. */
    private ns;
    private swReg;
    private isFollower;
    /** Callbacks for {@link onLeaderChange}. */
    private leaderListeners;
    private holdingLeaderLock;
    /** Resolving this releases the leader lock — see {@link acquireLeaderLock}. */
    private releaseLeaderLock;
    /** Cancels a queued bid for promotion, so a disposed follower cannot later be elected. */
    private leaderLockBid;
    private brokerInitialized;
    private brokerHeartbeatTimer;
    /** Backoff for reopening a volume whose previous holder has not let go yet. */
    private volumeRetryDelayMs;
    /** When the current run of volume-open retries began (0 = not retrying). */
    private volumeRetryStartedAt;
    /** The service worker this instance registered its broker with, so it can deregister. */
    private brokerSw;
    private brokerControlPort;
    private leaderChangeBc;
    /** Bumped on every grant of the leader lock, so a stale grant's rejection is not mistaken for the current one's. */
    private leaderLockGeneration;
    /** A steal of the leader lock from a silent leader is in flight — at most one at a time. */
    private takeoverInFlight;
    /** Set while handing the volume back after our lock was stolen. */
    private steppingDown;
    /** When a new leader last announced itself (`leader-changed`), 0 = never. */
    private lastLeaderChangeAt;
    /**
     * Set while promoting after a takeover, until the volume opens. Changes what happens when the
     * volume-acquire deadline passes: report the failure but keep the lock and keep retrying, because
     * the handle is almost certainly held by the frozen leader we took over from, which hands it back
     * when it thaws (see {@link retryVolumeOpen}).
     */
    private takeoverPromotion;
    /** The failure reported while a takeover waits for the volume; cleared when it opens. */
    private takeoverError;
    private _sync;
    /**
     * Which counter proves the relay is getting somewhere, for the current mode.
     *
     * `hybrid` and `vfs` answer from the relay's own loop, so a beating heart there means it is
     * still turning and a long wait means a genuinely long operation. `opfs` does every operation
     * through storage continuations that a spinning page can starve on Firefox and WebKit — the
     * heartbeat timer keeps firing throughout, which is precisely the case it cannot see — so that
     * mode watches the work counter the relay bumps as it advances the request itself.
     */
    private _progressIndex;
    private _stalledMessage;
    private _async;
    readonly promises: VFSPromises;
    constructor(config?: VFSConfig);
    /** Spawn workers and establish communication */
    private bootstrap;
    /**
     * Messages from the sync relay of a first-started instance, and of a leader that stepped down
     * and became a follower again (see {@link stepDownFromLeader}).
     */
    private onSyncRelayMessage;
    /** Async-relay responses: settle the matching promise-API call. */
    private onAsyncRelayMessage;
    /**
     * Settle every promise-API call still waiting on a relay that is being terminated.
     *
     * A terminated async relay never answers, so a call it was carrying would stay pending for
     * good. Its outcome is unknown — it may have reached the leader — which is what EIO says.
     */
    private failAsyncPending;
    /** Use Web Locks API for leader election. The tab that acquires the lock is
     *  the leader; all others become followers. When the leader dies, the browser
     *  releases the lock and the next waiting tab is promoted. */
    private acquireLeaderLock;
    /** Mark the leader lock as held by this instance; returns the grant's generation. */
    private beginLeaderLockHold;
    /** The promise a granted lock callback awaits: resolving it ({@link releaseLeaderLock}) gives the lock back. */
    private leaderLockHeld;
    /**
     * A leader-lock request settled with an error.
     *
     * The one that matters: another instance took the lock with `steal` (see
     * {@link takeOverSilentLeader}). The browser then rejects the holder's request with an
     * `AbortError` — while this instance's relay still has the volume open and is still serving.
     * It has to stop and hand the volume back, or two instances would both believe they own it.
     * Anything else — a queued bid aborted on dispose, a request that was never granted, a grant
     * this instance has since replaced — needs nothing.
     */
    private onLeaderLockLost;
    /** Queue for leader takeover when the current leader's lock is released */
    private waitForLeaderLock;
    /**
     * Take the leader lock from a leader that has stopped answering.
     *
     * Asked for by the sync relay (`leader-silent`) once the leader has been silent for
     * `TAKEOVER_SILENCE_MS` across at least `TAKEOVER_MIN_TIMEOUTS` timed-out requests and
     * reconnects — see follower-forward.ts. Without this, a page that started as a follower of a
     * frozen or stale tab waited behind it for good: the lock was held, so it was never promoted,
     * and nothing it asked for was ever answered.
     *
     * `steal` releases the current holder's lock and grants it here, ahead of any queue. The old
     * holder's request rejects with an `AbortError`, on which it steps down and gives the volume
     * back ({@link stepDownFromLeader}). This instance then promotes through the ordinary path, so
     * opening the volume uses the same retry and deadline as any handoff: if the old holder never
     * lets go of its handle, the promotion fails with a clear error after `VOLUME_ACQUIRE_DEADLINE_MS`
     * instead of hanging. The volume's exclusive sync access handle is what keeps two instances from
     * ever writing it at once, whatever the locks say.
     *
     * Only with Web Locks, never once closed, at most one in flight, and not when a new leader has
     * announced itself during the silence (it gets its own window first).
     */
    private takeOverSilentLeader;
    /**
     * Stop serving after another instance stole the leader lock, then carry on as a follower.
     *
     * In order: stop accepting followers (broker heartbeat, control port, the broker's slot — only
     * if it is still ours), give the volume back through the same `shutdown` the unload path uses
     * (the relay closes its exclusive handle before anything else), terminate both relays, and fail
     * any promise-API call they were carrying with EIO — it may or may not have been applied.
     *
     * Then this instance becomes a follower of the new leader, with fresh relays, and queues for the
     * lock again. That is the existing follower start, the one a second tab uses, so nothing here is
     * a new state: callers waiting on `whenReady()`/`init()` see the next `ready`, and a later
     * promise call goes to the new leader. Ending closed instead would turn one tab's recovery into
     * the other tab's outage.
     */
    private stepDownFromLeader;
    /**
     * End a takeover's promotion. If its volume deadline had passed, the failure it reported is
     * withdrawn: `readyPromise` was rejected with it, so callers get a fresh one (the caller resolves
     * it on `ready`, or a later transition settles it), and sync calls stop throwing it.
     */
    private clearTakeoverFailure;
    /** Fresh SABs (when available) and fresh relay workers, for a role change. */
    private spawnRelays;
    /** Send init-leader message to sync-relay worker */
    private sendLeaderInit;
    /** Send init-opfs message to sync-relay for OPFS-direct mode */
    private sendOPFSInit;
    /**
     * (Re)create the promise `whenReady()` and `init()` hand out.
     *
     * The `catch` attached here is not error handling and does not swallow anything: callers still
     * see the rejection through their own continuation on `readyPromise`. It marks the promise as
     * *handled*, which matters because the paths that reject it — a corrupt volume, a volume that
     * never opens — can fire when nothing is awaiting. A promotion happens because a lock came free,
     * not because someone asked for one, so there is often no caller attached at that moment. Left
     * unmarked, that surfaces as an uncaught rejection: console noise in a browser, and a
     * process-level crash under node's default handler.
     */
    private resetReadyPromise;
    /**
     * Decide whether a failed volume open is worth another attempt.
     *
     * Returns true to retry (and advances the backoff), false once the attempt has
     * been abandoned — in which case this has already failed the instance, exactly
     * as a corrupt volume does, so `init()` rejects instead of hanging forever.
     *
     * The distinction that matters: "the previous holder has not let go yet" clears
     * on its own, usually in milliseconds; "this origin has no usable OPFS" never
     * does. Both arrive here as an `init-failed` message, and the second one used
     * to be retried indefinitely — leaving `init()` unsettled, with no rejection
     * and nothing in the console to explain it.
     *
     * Giving up also gives the leader lock back, because this instance cannot tell
     * those two apart and has just spent the deadline failing to. If the origin has
     * no storage the next tab to take the lock fails the same way and says so, which
     * costs one bounded attempt each; if instead this was a handle that took longer
     * than the deadline to come back, holding the lock while permanently failed would
     * leave every other tab queued behind an instance that will never serve them —
     * one tab's slow transient turned into an outage for the whole origin.
     */
    private retryVolumeOpen;
    /** Handle VFS corruption: log error, fall back to OPFS-direct mode.
     *  The readyPromise will resolve once OPFS mode is ready, but init()
     *  will reject with the corruption error to inform the caller. */
    private handleCorruptVFS;
    /** Initialize the async-relay worker. Called after sync-relay signals ready. */
    private initAsyncRelay;
    /** Start as leader — tell sync-relay to init VFS engine + OPFS handle */
    private startAsLeader;
    /** Start as follower — connect to leader via service worker port brokering */
    private startAsFollower;
    /** Send a new port to sync-relay for connecting to the current leader */
    private connectToLeader;
    /** Register the VFS service worker and return something that can post
     *  messages to it. When running inside a worker (`swBridge` provided),
     *  returns a proxy that forwards postMessages — including transferred
     *  ports — to a main-thread bridge that owns the real `navigator.serviceWorker`. */
    private getServiceWorker;
    /** Register as leader with SW broker (receives follower ports via control channel).
     *
     *  Re-registers on a heartbeat so the broker survives SW idle-kill. Without this,
     *  a follower opening a tab after the SW has been killed (≥30s idle on Chrome)
     *  sees its `transfer-port` queued in the new SW's `pending` array forever:
     *  the prior leader's `port2` was held by the dead SW instance, the new SW
     *  starts with `serverPort=null`, and the leader has no way to know to
     *  re-register.
     *
     *  Re-posting `register-server` is idempotent in the SW handler — it replaces
     *  `serverPort` and flushes `pending` — so the heartbeat alone unsticks
     *  followers without needing to disturb anyone else. The follower's queued
     *  `mc.port2` rides through the pending-flush, and because it's a
     *  MessageChannel, any messages the follower's sync-relay had already posted
     *  on `port1` are buffered on `port2` until the leader's syncWorker starts
     *  the received port. Standard MessageChannel semantics — no follower-side
     *  notification required.
     *
     *  We deliberately do NOT broadcast `leader-changed` from the heartbeat:
     *  followers receiving it call `connectToLeader()`, which tears down the
     *  existing `leader-port` and resolves any in-flight sync FS request with
     *  EIO (sync-relay.worker.ts: `pendingResolve(EIO)`). Broadcasting on every
     *  tick would inject random EIOs into long-running ops on every connected
     *  follower. Broadcast only fires once, at initial registration, to wake any
     *  pre-existing followers (e.g. left over from a previous leader). */
    private initLeaderBroker;
    /** Promote from follower to leader (after leader tab dies and lock is acquired) */
    private promoteToLeader;
    /** Spawn an inline worker from bundled code */
    /**
     * Start one of the relay workers from source embedded in this bundle.
     *
     * This used to resolve `new URL('./workers/<name>.worker.js', import.meta.url)`, which meant
     * the package could not be loaded from a CDN at all (a cross-origin `new Worker()` is a
     * `SecurityError`) and needed `optimizeDeps.exclude` under Vite, whose pre-bundling rewrites
     * that URL. See [worker-blob.ts](./workers/worker-blob.ts).
     */
    private spawnWorker;
    /**
     * Require a mounted volume, without ever waiting for one.
     *
     * Waiting is not an option a synchronous call has here, however it is dressed up. Mounting runs
     * on an event loop — `retryVolumeOpen` schedules the next attempt with `setTimeout`, and the
     * first one starts from a `navigator.locks` callback — and a synchronous call blocks that event
     * loop. On a page's main thread it must busy-loop, `Atomics.wait` being illegal there; in a
     * worker `Atomics.wait` blocks the agent just as completely. Either way the thread that would
     * perform the mount is the thread that is waiting for it, so the volume never arrives and the
     * wait ends at whatever watchdog notices first — 30s of frozen tab, and nothing mounted at the
     * end of it.
     *
     * So an unmounted volume refuses synchronous callers outright. The cost is an ordering rule at
     * startup, which `await fs.init()` satisfies and the readme now states; what it buys is that no
     * `*Sync` call can freeze a thread, and that this holds without any judgement about how long is
     * too long. Once mounted, `*Sync` calls block and return exactly as before — nothing here
     * constrains how long an operation may take.
     */
    private ensureReady;
    /** Send a sync request via SAB and wait for response */
    private syncRequest;
    private syncRequestLocked;
    private asyncRequest;
    readFileSync(filePath: PathLike | number, options?: ReadOptions | Encoding | null): string | Uint8Array;
    writeFileSync(filePath: PathLike | number, data: string | Uint8Array, options?: WriteOptions | Encoding): void;
    appendFileSync(filePath: PathLike | number, data: string | Uint8Array, options?: WriteOptions | Encoding): void;
    existsSync(filePath: PathLike): boolean;
    mkdirSync(filePath: PathLike, options?: MkdirOptions | Mode): string | undefined;
    rmdirSync(filePath: PathLike, options?: RmdirOptions): void;
    rmSync(filePath: PathLike, options?: RmOptions): void;
    unlinkSync(filePath: PathLike): void;
    readdirSync(filePath: PathLike, options?: ReaddirOptions | Encoding | null): string[] | Uint8Array[] | Dirent[];
    globSync(pattern: string | string[], options?: GlobOptions): string[] | Dirent[];
    opendirSync(filePath: PathLike, options?: OpendirOptions): Dir;
    statSync(filePath: PathLike, options?: StatOptions & {
        throwIfNoEntry?: true;
    }): Stats | BigIntStats;
    statSync(filePath: PathLike, options: StatOptions & {
        throwIfNoEntry: false;
    }): Stats | BigIntStats | undefined;
    lstatSync(filePath: PathLike, options?: StatOptions & {
        throwIfNoEntry?: true;
    }): Stats | BigIntStats;
    lstatSync(filePath: PathLike, options: StatOptions & {
        throwIfNoEntry: false;
    }): Stats | BigIntStats | undefined;
    renameSync(oldPath: PathLike, newPath: PathLike): void;
    copyFileSync(src: PathLike, dest: PathLike, mode?: number): void;
    /**
     * Reject a copy whose destination is the source, or lives inside it.
     *
     * The subtree case is the dangerous one: a recursive copy into its own subtree recreates the
     * destination inside itself on every pass and never terminates — an unbounded loop that hangs
     * the tab and fills storage. Node rejects both with ERR_FS_CP_EINVAL before copying anything.
     *
     * Called once per public `cp` entry point rather than inside the recursion, so the recursive
     * calls (whose dest is legitimately inside the destination tree) are unaffected.
     */
    private _assertCopyable;
    cpSync(src: PathLike, dest: PathLike, options?: CpOptions): void;
    /** The recursive worker. Its destinations are legitimately inside the destination tree. */
    private _cpSyncInner;
    private _cpAsync;
    truncateSync(filePath: PathLike, len?: number): void;
    accessSync(filePath: PathLike, mode?: number): void;
    realpathSync(filePath: PathLike, options?: {
        encoding?: string | null;
    } | string | null): string | Uint8Array;
    chmodSync(filePath: PathLike, mode: Mode): void;
    /**
     * `chmod` on the symlink itself rather than on what it points at.
     *
     * This used to delegate straight to `chmodSync`, which follows the link — so it changed the
     * **target's** permissions, the one outcome the `l` prefix exists to rule out.
     */
    lchmodSync(filePath: PathLike, mode: Mode): void;
    /** chmod on an open file descriptor. Resolves the fd to its inode on the
     *  server side and mutates the inode's mode bits directly, matching what
     *  native Node's libuv does. */
    fchmodSync(fd: number, mode: Mode): void;
    chownSync(filePath: PathLike, uid: number, gid: number): void;
    /** `chown` on the symlink itself rather than its target — see {@link lchmodSync}. */
    lchownSync(filePath: PathLike, uid: number, gid: number): void;
    /** chown on an open file descriptor. Mutates the underlying inode's uid/gid. */
    fchownSync(fd: number, uid: number, gid: number): void;
    utimesSync(filePath: PathLike, atime: Date | number, mtime: Date | number): void;
    /** utimes on an open file descriptor. Mutates the underlying inode's atime/mtime. */
    futimesSync(fd: number, atime: Date | number, mtime: Date | number): void;
    /** Timestamps on the symlink itself rather than its target — see {@link lchmodSync}. */
    lutimesSync(filePath: PathLike, atime: Date | number, mtime: Date | number): void;
    symlinkSync(target: PathLike, linkPath: PathLike, type?: string | null): void;
    readlinkSync(filePath: PathLike, options?: {
        encoding?: string | null;
    } | string | null): string | Uint8Array;
    linkSync(existingPath: PathLike, newPath: PathLike): void;
    mkdtempSync(prefix: PathLike, options?: {
        encoding?: string | null;
    } | string | null): string | Uint8Array;
    /**
     * The stream constructors, exposed as properties the way `node:fs` exposes them, so
     * `x instanceof fs.ReadStream` and `fs.FileReadStream` resolve for code written against Node.
     * `Stats`, `Dirent` and `Dir` are exposed the same way — see the getters near the top of the
     * class. They became real classes in 3.3.27; before that they were object literals and there
     * was nothing for `instanceof` to test against.
     */
    get ReadStream(): typeof NodeReadable;
    get WriteStream(): typeof NodeWritable;
    /** Node's legacy aliases for the same two constructors. */
    get FileReadStream(): typeof NodeReadable;
    get FileWriteStream(): typeof NodeWritable;
    /**
     * `mkdtempSync` whose result cleans itself up — Node 24's explicit-resource-management form.
     *
     * ```js
     * using dir = fs.mkdtempDisposableSync('/tmp/build-');
     * // dir.path is removed when the block exits, however it exits
     * ```
     * `remove()` is idempotent so an explicit call followed by the implicit `Symbol.dispose`
     * does not throw ENOENT.
     */
    mkdtempDisposableSync(prefix: string): {
        path: string;
        remove(): void;
        [Symbol.dispose](): void;
    };
    openSync(filePath: PathLike, flags?: string | number, mode?: number): number;
    closeSync(fd: number): void;
    readSync(fd: number, bufferOrOptions: Uint8Array | {
        buffer: Uint8Array;
        offset?: number;
        length?: number;
        position?: number | null;
    }, offsetOrOptions?: number | {
        offset?: number;
        length?: number;
        position?: number | null;
    }, length?: number, position?: number | null): number;
    writeSync(fd: number, bufferOrString: Uint8Array | string, offsetOrPositionOrOptions?: number | {
        offset?: number;
        length?: number;
        position?: number | null;
    }, lengthOrEncoding?: number | string, position?: number | null): number;
    fstatSync(fd: number, options?: StatOptions): Stats | BigIntStats;
    ftruncateSync(fd: number, len?: number): void;
    fdatasyncSync(fd: number): void;
    fsyncSync(fd: number): void;
    readvSync(fd: number, buffers: Uint8Array[], position?: number | null): number;
    writevSync(fd: number, buffers: Uint8Array[], position?: number | null): number;
    readv(fd: number, buffers: Uint8Array[], position: number | null | undefined, callback: (err: Error | null, bytesRead?: number, buffers?: Uint8Array[]) => void): void;
    readv(fd: number, buffers: Uint8Array[], callback: (err: Error | null, bytesRead?: number, buffers?: Uint8Array[]) => void): void;
    writev(fd: number, buffers: Uint8Array[], position: number | null | undefined, callback: (err: Error | null, bytesWritten?: number, buffers?: Uint8Array[]) => void): void;
    writev(fd: number, buffers: Uint8Array[], callback: (err: Error | null, bytesWritten?: number, buffers?: Uint8Array[]) => void): void;
    /**
     * Real volume statistics, read from the VFS superblock.
     *
     * This used to return fixed constants — always ~4 GB capacity with ~2 GB free, whatever the
     * volume actually held — so code checking free space before a large write got an answer
     * unrelated to reality, and never saw a full disk coming.
     */
    statfsSync(path: PathLike, options?: StatFsOptions): StatFs | BigIntStatFs;
    statfs(path: PathLike, callback: (err: Error | null, stats?: StatFs) => void): void;
    statfs(path: PathLike, options?: StatFsOptions, callback?: (err: Error | null, stats?: StatFs | BigIntStatFs) => void): Promise<StatFs | BigIntStatFs> | void;
    watch(filePath: PathLike, options?: WatchOptions | Encoding | WatchListener, listener?: WatchListener): FSWatcher;
    watchFile(filePath: PathLike, optionsOrListener?: WatchFileOptions | WatchFileListener, listener?: WatchFileListener): StatWatcher;
    unwatchFile(filePath: PathLike, listener?: WatchFileListener): void;
    openAsBlob(filePath: string, options?: OpenAsBlobOptions): Promise<Blob>;
    createReadStream(filePath: PathLike, options?: ReadStreamOptions | string): FSReadStream;
    createWriteStream(filePath: PathLike, options?: WriteStreamOptions | string): FSWriteStream;
    flushSync(): void;
    purgeSync(): void;
    /** The current filesystem mode. Changes to 'opfs' on corruption fallback. */
    get mode(): FSMode;
    /** Async init helper — avoid blocking main thread.
     *  Rejects with corruption error if VFS was corrupt (but system falls back to OPFS mode).
     *  Callers can catch and continue — the fs API works in OPFS mode after rejection. */
    init(): Promise<void>;
    /** True only while the filesystem is fully ready for synchronous operations
     *  AND no leader transition is in progress. Reflects the moment-in-time state;
     *  use `whenReady()` to await readiness reliably. */
    get ready(): boolean;
    /** Resolves once the filesystem is fully ready for synchronous operations,
     *  including any in-flight leader transition (promotion-to-leader, etc.).
     *  If already ready and no transition is pending, resolves immediately.
     *
     *  Use this when coordinating with other Web-Lock-based systems (e.g. a
     *  parent app that elects its own leader independently of the FS) — the
     *  timing of the two elections isn't synchronized, so the FS may still be
     *  reinitialising when the parent's lock fires. Calling `whenReady()`
     *  after your own leader-acquisition guarantees the FS is back in a state
     *  where sync ops won't stall the 20-second relay-worker heartbeat. */
    whenReady(): Promise<void>;
    /** Internal — called by lifecycle handlers when sync-relay says 'ready'. */
    private fireReadyListeners;
    /**
     * Register the external-change observer, if this mode wants one and the browser has the API.
     *
     * Records are forwarded to the mirror worker, which reads the files and applies them; see
     * `applyExternalRecords` in opfs-sync.worker.ts.
     */
    private watchExternalChanges;
    /**
     * Hand detected records to the mirror worker, which does the file I/O.
     *
     * ★ BATCHED, and deliberately so. These records reach the mirror through the **sync
     * relay** — the one worker that must stay responsive, because every synchronous
     * `fs.*` call in the app parks on it (`spinWait` → `syncRequestLocked`). The observer
     * is recursive over the whole root, so OUR OWN mirror writes come straight back as
     * records: a `composer create-project laravel/laravel` (~10k files) turned into ~10k
     * observer callbacks, each posting to the relay, which starved the sync path — the
     * page then spun forever waiting for an FS reply and the tab froze mid-install.
     *
     * The mirror already discards these as echoes (content-hashed, see
     * `isOwnWriteEcho` in opfs-sync.worker.ts), so the work was pure overhead. Coalescing
     * into one message per interval keeps genuine external-change detection (bounded by
     * `EXTERNAL_FLUSH_MS`) while making relay traffic O(1) per flush instead of O(files).
     */
    private forwardExternalRecords;
    /** Send one coalesced batch to the mirror. */
    private flushExternalRecords;
    /** Detach the observer. Synchronous on purpose — the unload path cannot await. */
    private stopWatchingExternalChanges;
    /**
     * Give back what the page owns when it goes away, without needing the caller to remember.
     *
     * Two things must not survive the page, and they need opposite treatment.
     *
     * The `FileSystemObserver` must be **detached synchronously**: Chromium aborts the whole
     * **browser process** — `FATAL: Detected dangling raw_ptr in unretained` — on a page destroyed
     * with a recursive one still attached. That is why the observer lives on this side rather than
     * in the mirror worker (see {@link watchExternalChanges}); here `disconnect()` is an
     * ordinary synchronous call on the unload path, and it is the first thing this does.
     *
     * The volume's exclusive `createSyncAccessHandle` must be **handed back**, and terminating the
     * relay does not do it — the browser reclaims such a handle whenever it gets round to it, and
     * the next leader cannot open the volume until then. So the relay is asked to shut down instead:
     * `postMessage` still reaches a live worker during `pagehide`, and the relay closes the handle
     * synchronously on its own thread. Neither relay is terminated here — they die with the page
     * anyway, and killing the sync relay is precisely what removed its chance to let go first.
     *
     * `event.persisted` means the page is going into the back/forward cache and may be restored,
     * so the filesystem is left alone in that case.
     */
    private installUnloadTeardown;
    /**
     * Ask the sync relay to release what it owns, and wait briefly for it to confirm.
     *
     * The thing that actually has to happen here is the volume's exclusive sync access handle going
     * back: the browser does not reclaim it promptly on its own, and until it does, nothing — not
     * the next leader, not this instance reopening the same root — can open the volume. The wait is
     * for `shutdown-done`, which also means the mirror worker has stopped and closed its port, and
     * it is bounded because a close must not be able to hang.
     */
    private shutdownRelay;
    /**
     * Release every resource this instance owns: the relay workers, the OPFS mirror worker, and
     * the `FileSystemObserver` registered on the origin's storage.
     *
     * Worth calling explicitly in anything that creates instances repeatedly — a test suite, an
     * app that switches volumes — because the observer is the one thing that does not simply die
     * with the page. The instance is unusable afterwards; construct a new one to reopen the volume.
     *
     * Named `dispose` rather than `close` because `close(fd)` is already node's descriptor API and
     * means something entirely different. `await using fs = new VFSFileSystem()` works too.
     */
    dispose(): Promise<void>;
    /**
     * Tell the service-worker broker this instance is no longer serving.
     *
     * The broker holds one `serverPort` for the volume. If a leader goes away without saying so,
     * that slot keeps a detached port, and posting to a detached port is a silent no-op — so
     * followers' ports were dropped on the floor instead of being queued for the next leader, and
     * every call they made waited out the 10s forward deadline. Clearing it is what lets the
     * broker queue arrivals and flush them the moment a new leader registers.
     */
    private deregisterBroker;
    /** `await using` support, so an instance can be scoped to a block. */
    [Symbol.asyncDispose](): Promise<void>;
    /**
     * Whether this tab owns the volume.
     *
     * One tab per origin holds the lock and does the actual work; the rest relay their calls to it.
     * Which one you are is worth knowing for two reasons. A follower's synchronous calls cost a
     * round trip to the leader, so they measure slower — a benchmark that does not say which role
     * it ran in is not comparable. And on Safari a follower's *main-thread* sync call cannot work
     * at all (see the readme), so code that must be synchronous everywhere runs the instance in a
     * worker.
     *
     * Leadership moves: close the leader and a follower is promoted, without reloading. Use
     * {@link onLeaderChange} rather than reading this once.
     */
    get isLeader(): boolean;
    /**
     * Observe leadership changes. Returns an unsubscribe function.
     *
     * Fires on election and on promotion when the previous leader goes away.
     */
    onLeaderChange(listener: (isLeader: boolean) => void): () => void;
    private announceRole;
    /** Switch the filesystem mode at runtime.
     *
     *  Typical flow for IDE corruption recovery:
     *  1. `await fs.init()` throws with corruption error (auto-falls back to opfs)
     *  2. IDE shows warning, user clicks "Repair" → call `repairVFS(root, fs)`
     *  3. After repair: `await fs.setMode('hybrid')` to resume normal VFS+OPFS mode
     *
     *  Returns a Promise that resolves when the new mode is ready. */
    setMode(newMode: FSMode): Promise<void>;
    private _validateCb;
    /** Adapt a promise to optional Node.js callback style.
     *  If cb is a function: calls cb(err, result) via setTimeout. Returns void.
     *  If cb is missing: returns the promise (allows .then() or await). */
    private _cb;
    /** Like _cb but for void-returning promises (no result value). */
    private _cbVoid;
    readFile(filePath: string | number, callback: (err: Error | null, data?: Uint8Array | string) => void): void;
    readFile(filePath: string | number, options: ReadOptions | Encoding | null, callback: (err: Error | null, data?: Uint8Array | string) => void): void;
    writeFile(filePath: string | number, data: string | Uint8Array, callback: (err: Error | null) => void): void;
    writeFile(filePath: string | number, data: string | Uint8Array, options: WriteOptions | Encoding, callback: (err: Error | null) => void): void;
    appendFile(filePath: string | number, data: string | Uint8Array, callback: (err: Error | null) => void): void;
    appendFile(filePath: string | number, data: string | Uint8Array, options: WriteOptions | Encoding, callback: (err: Error | null) => void): void;
    mkdir(filePath: string, callback: (err: Error | null, path?: string) => void): void;
    mkdir(filePath: string, options: MkdirOptions | Mode, callback: (err: Error | null, path?: string) => void): void;
    rmdir(filePath: string, callback: (err: Error | null) => void): void;
    rmdir(filePath: string, options: RmdirOptions, callback: (err: Error | null) => void): void;
    rm(filePath: string, callback: (err: Error | null) => void): void;
    rm(filePath: string, options: RmOptions, callback: (err: Error | null) => void): void;
    unlink(filePath: string, callback?: (err: Error | null) => void): any;
    readdir(filePath: string, callback: (err: Error | null, files?: string[] | Dirent[]) => void): void;
    readdir(filePath: string, options: ReaddirOptions | Encoding | null, callback: (err: Error | null, files?: string[] | Dirent[]) => void): void;
    stat(filePath: string, callback: (err: Error | null, stats?: Stats | BigIntStats) => void): void;
    stat(filePath: string, options: StatOptions, callback: (err: Error | null, stats?: Stats | BigIntStats) => void): void;
    lstat(filePath: string, callback: (err: Error | null, stats?: Stats | BigIntStats) => void): void;
    lstat(filePath: string, options: StatOptions, callback: (err: Error | null, stats?: Stats | BigIntStats) => void): void;
    access(filePath: string, callback: (err: Error | null) => void): void;
    access(filePath: string, mode: number, callback: (err: Error | null) => void): void;
    rename(oldPath: string, newPath: string, callback?: (err: Error | null) => void): any;
    copyFile(src: string, dest: string, callback: (err: Error | null) => void): void;
    copyFile(src: string, dest: string, mode: number, callback: (err: Error | null) => void): void;
    truncate(filePath: string, callback: (err: Error | null) => void): void;
    truncate(filePath: string, len: number, callback: (err: Error | null) => void): void;
    realpath(filePath: string, callback?: (err: Error | null, resolvedPath?: string | Uint8Array) => void): any;
    realpath(filePath: string, options: {
        encoding?: string | null;
    } | string | null, callback?: (err: Error | null, resolvedPath?: string | Uint8Array) => void): any;
    chmod(filePath: string, mode: Mode, callback?: (err: Error | null) => void): any;
    chown(filePath: string, uid: number, gid: number, callback?: (err: Error | null) => void): any;
    utimes(filePath: string, atime: Date | number, mtime: Date | number, callback?: (err: Error | null) => void): any;
    symlink(target: string, linkPath: string, callback: (err: Error | null) => void): void;
    symlink(target: string, linkPath: string, type: string | null, callback: (err: Error | null) => void): void;
    readlink(filePath: string, callback: (err: Error | null, linkString?: string | Uint8Array) => void): void;
    readlink(filePath: string, options: {
        encoding?: string | null;
    } | string | null, callback: (err: Error | null, linkString?: string | Uint8Array) => void): void;
    link(existingPath: string, newPath: string, callback?: (err: Error | null) => void): any;
    open(filePath: string, callback: (err: Error | null, fd?: number) => void): void;
    open(filePath: string, flags: string | number, callback: (err: Error | null, fd?: number) => void): void;
    open(filePath: string, flags: string | number, mode: Mode, callback: (err: Error | null, fd?: number) => void): void;
    mkdtemp(prefix: string, callback?: (err: Error | null, folder?: string | Uint8Array) => void): any;
    mkdtemp(prefix: string, options: {
        encoding?: string | null;
    } | string | null, callback?: (err: Error | null, folder?: string | Uint8Array) => void): any;
    cp(src: string, dest: string, callback: (err: Error | null) => void): void;
    cp(src: string, dest: string, options: CpOptions, callback: (err: Error | null) => void): void;
    fdatasync(fd: number, callback?: (err: Error | null) => void): void;
    fsync(fd: number, callback?: (err: Error | null) => void): void;
    fstat(fd: number, callback: (err: Error | null, stats?: Stats | BigIntStats) => void): void;
    fstat(fd: number, options: any, callback: (err: Error | null, stats?: Stats | BigIntStats) => void): void;
    ftruncate(fd: number, callback: (err: Error | null) => void): void;
    ftruncate(fd: number, len: number, callback: (err: Error | null) => void): void;
    read(fd: number, buffer: Uint8Array, offset: number, length: number, position: number | null, callback: (err: Error | null, bytesRead?: number, buffer?: Uint8Array) => void): void;
    read(fd: number, options: {
        buffer: Uint8Array;
        offset?: number;
        length?: number;
        position?: number | null;
    }, callback: (err: Error | null, bytesRead?: number, buffer?: Uint8Array) => void): void;
    write(fd: number, buffer: Uint8Array, offset: number, length: number, position: number | null, callback: (err: Error | null, bytesWritten?: number, buffer?: Uint8Array) => void): void;
    write(fd: number, data: string, position: number | null | undefined, encoding: string | undefined, callback: (err: Error | null, bytesWritten?: number, data?: string) => void): void;
    close(fd: number, callback?: (err: Error | null) => void): void;
    exists(filePath: string, callback?: (exists: boolean) => void): any;
    opendir(filePath: string, callback?: (err: Error | null, dir?: Dir) => void): any;
    glob(pattern: string, callback: (err: Error | null, matches?: string[]) => void): void;
    glob(pattern: string, options: GlobOptions, callback: (err: Error | null, matches?: string[]) => void): void;
    futimes(fd: number, atime: Date | number, mtime: Date | number, callback?: (err: Error | null) => void): void;
    fchmod(fd: number, mode: Mode, callback?: (err: Error | null) => void): void;
    fchown(fd: number, uid: number, gid: number, callback?: (err: Error | null) => void): void;
    lchmod(filePath: PathLike, mode: Mode, callback?: (err: Error | null) => void): any;
    lchown(filePath: PathLike, uid: number, gid: number, callback?: (err: Error | null) => void): any;
    lutimes(filePath: PathLike, atime: Date | number, mtime: Date | number, callback?: (err: Error | null) => void): any;
}
declare class VFSPromises {
    private _async;
    private _ns;
    constructor(asyncRequest: AsyncRequestFn, ns: string);
    /** Node.js compat: fs.promises.constants (same as fs.constants) */
    get constants(): {
        readonly F_OK: 0;
        readonly R_OK: 4;
        readonly W_OK: 2;
        readonly X_OK: 1;
        readonly COPYFILE_EXCL: 1;
        readonly COPYFILE_FICLONE: 2;
        readonly COPYFILE_FICLONE_FORCE: 4;
        readonly O_RDONLY: 0;
        readonly O_WRONLY: 1;
        readonly O_RDWR: 2;
        readonly O_CREAT: 64;
        readonly O_EXCL: 128;
        readonly O_TRUNC: 512;
        readonly O_APPEND: 1024;
        readonly O_NOCTTY: 256;
        readonly O_NONBLOCK: 2048;
        readonly O_SYNC: 4096;
        readonly O_DSYNC: 4096;
        readonly O_DIRECTORY: 65536;
        readonly O_NOFOLLOW: 131072;
        readonly O_NOATIME: 262144;
        readonly S_IFMT: 61440;
        readonly S_IFREG: 32768;
        readonly S_IFDIR: 16384;
        readonly S_IFCHR: 8192;
        readonly S_IFBLK: 24576;
        readonly S_IFIFO: 4096;
        readonly S_IFLNK: 40960;
        readonly S_IFSOCK: 49152;
        readonly S_IRWXU: 448;
        readonly S_IRUSR: 256;
        readonly S_IWUSR: 128;
        readonly S_IXUSR: 64;
        readonly S_IRWXG: 56;
        readonly S_IRGRP: 32;
        readonly S_IWGRP: 16;
        readonly S_IXGRP: 8;
        readonly S_IRWXO: 7;
        readonly S_IROTH: 4;
        readonly S_IWOTH: 2;
        readonly S_IXOTH: 1;
        readonly UV_DIRENT_UNKNOWN: 0;
        readonly UV_DIRENT_FILE: 1;
        readonly UV_DIRENT_DIR: 2;
        readonly UV_DIRENT_LINK: 3;
        readonly UV_DIRENT_FIFO: 4;
        readonly UV_DIRENT_SOCKET: 5;
        readonly UV_DIRENT_CHAR: 6;
        readonly UV_DIRENT_BLOCK: 7;
        readonly UV_FS_SYMLINK_DIR: 1;
        readonly UV_FS_SYMLINK_JUNCTION: 2;
        readonly UV_FS_O_FILEMAP: 0;
        readonly O_SYMLINK: 2097152;
        readonly UV_FS_COPYFILE_EXCL: 1;
        readonly UV_FS_COPYFILE_FICLONE: 2;
        readonly UV_FS_COPYFILE_FICLONE_FORCE: 4;
    };
    readFile(filePath: PathLike | FileHandle, options?: ReadOptions | Encoding | null): Promise<string | Uint8Array<ArrayBufferLike>>;
    writeFile(filePath: PathLike | FileHandle, data: string | Uint8Array, options?: WriteOptions | Encoding): Promise<void>;
    appendFile(filePath: PathLike | FileHandle, data: string | Uint8Array, options?: WriteOptions | Encoding): Promise<void>;
    mkdir(filePath: PathLike, options?: MkdirOptions | Mode): Promise<string | undefined>;
    rmdir(filePath: PathLike, options?: RmdirOptions): Promise<void>;
    rm(filePath: PathLike, options?: RmOptions): Promise<void>;
    unlink(filePath: PathLike): Promise<void>;
    readdir(filePath: PathLike, options?: ReaddirOptions | Encoding | null): Promise<string[] | Dirent[] | Uint8Array<ArrayBufferLike>[]>;
    /**
     * `fsPromises.glob` — an **async iterator** of matches, which is what node returns.
     *
     * This used to be `async glob(): Promise<string[]>`, so the documented way to consume it —
     * `for await (const p of fsp.glob(pattern))` — got a promise, which is not async-iterable, and
     * silently produced nothing. `await`ing it worked, which is why it looked fine: the shape was
     * only wrong for the usage node's own docs show.
     *
     * Matches are gathered before the first yield rather than streamed. Observably identical for a
     * consumer, and the engine answers a glob in one round trip, so there is nothing to stream.
     */
    glob(pattern: string | string[], options?: GlobOptions): AsyncGenerator<string | Dirent>;
    stat(filePath: PathLike, options?: StatOptions & {
        throwIfNoEntry?: true;
    }): Promise<Stats | BigIntStats>;
    stat(filePath: PathLike, options: StatOptions & {
        throwIfNoEntry: false;
    }): Promise<Stats | BigIntStats | undefined>;
    lstat(filePath: PathLike, options?: StatOptions & {
        throwIfNoEntry?: true;
    }): Promise<Stats | BigIntStats>;
    lstat(filePath: PathLike, options: StatOptions & {
        throwIfNoEntry: false;
    }): Promise<Stats | BigIntStats | undefined>;
    access(filePath: PathLike, mode?: number): Promise<void>;
    rename(oldPath: PathLike, newPath: PathLike): Promise<void>;
    copyFile(src: PathLike, dest: PathLike, mode?: number): Promise<void>;
    cp(src: PathLike, dest: PathLike, options?: CpOptions): Promise<void>;
    /** The recursive worker; its destinations are legitimately inside the destination tree. */
    private _cpInner;
    truncate(filePath: PathLike, len?: number): Promise<void>;
    realpath(filePath: PathLike, options?: {
        encoding?: string | null;
    } | string | null): Promise<string | Uint8Array<ArrayBufferLike>>;
    exists(filePath: PathLike): Promise<boolean>;
    chmod(filePath: PathLike, mode: Mode): Promise<void>;
    /** `chmod` on the symlink itself — see {@link lchmodSync}. */
    lchmod(filePath: PathLike, mode: Mode): Promise<void>;
    /** chmod on an open file descriptor. Engine resolves fd → inode and
     *  mutates the mode bits directly. */
    fchmod(fd: number, mode: Mode): Promise<void>;
    chown(filePath: PathLike, uid: number, gid: number): Promise<void>;
    /** `chown` on the symlink itself rather than its target — see {@link lchmodSync}. */
    lchown(filePath: PathLike, uid: number, gid: number): Promise<void>;
    /** chown on an open file descriptor. Engine resolves fd → inode and
     *  mutates uid/gid directly. */
    fchown(fd: number, uid: number, gid: number): Promise<void>;
    utimes(filePath: PathLike, atime: Date | number, mtime: Date | number): Promise<void>;
    /** utimes on an open file descriptor. Engine resolves fd → inode and
     *  mutates atime/mtime directly. */
    futimes(fd: number, atime: Date | number, mtime: Date | number): Promise<void>;
    /** Timestamps on the symlink itself rather than its target — see {@link lchmodSync}. */
    lutimes(filePath: PathLike, atime: Date | number, mtime: Date | number): Promise<void>;
    symlink(target: PathLike, linkPath: PathLike, type?: string | null): Promise<void>;
    readlink(filePath: PathLike, options?: {
        encoding?: string | null;
    } | string | null): Promise<string | Uint8Array<ArrayBufferLike>>;
    link(existingPath: PathLike, newPath: PathLike): Promise<void>;
    open(filePath: PathLike, flags?: string | number, mode?: Mode): Promise<FileHandle>;
    opendir(filePath: PathLike, options?: OpendirOptions): Promise<Dir>;
    /**
     * `mkdtemp` whose result cleans itself up — see `mkdtempDisposableSync`. Disposal is async
     * here (`await using`), so the symbol is `Symbol.asyncDispose` and `remove()` returns a promise.
     */
    mkdtempDisposable(prefix: string): Promise<{
        path: string;
        remove(): Promise<void>;
        [Symbol.asyncDispose](): Promise<void>;
    }>;
    mkdtemp(prefix: PathLike, options?: {
        encoding?: string | null;
    } | string | null): Promise<string | Uint8Array<ArrayBufferLike>>;
    openAsBlob(filePath: string, options?: OpenAsBlobOptions): Promise<Blob>;
    /** Real volume statistics — see the note on `VFSFileSystem.statfsSync`. */
    statfs(path: PathLike, options?: StatFsOptions): Promise<StatFs | BigIntStatFs>;
    watch(filePath: string, options?: WatchOptions): AsyncIterable<WatchEventType>;
    fstat(fd: number, options?: StatOptions): Promise<Stats | BigIntStats>;
    ftruncate(fd: number, len?: number): Promise<void>;
    fsync(fd: number): Promise<void>;
    fdatasync(fd: number): Promise<void>;
    /** The volume-wide flush: no descriptor, so nothing to validate. */
    flush(): Promise<void>;
    purge(): Promise<void>;
}
export {};
