/**
 * Node.js compatible filesystem error classes
 */
export declare class FSError extends Error {
    code: string;
    errno: number;
    syscall?: string;
    path?: string;
    constructor(code: string, errno: number, message: string, syscall?: string, path?: string);
}
export declare const ErrorCodes: {
    readonly ENOENT: -2;
    readonly EEXIST: -17;
    readonly EISDIR: -21;
    readonly ENOTDIR: -20;
    readonly ENOTEMPTY: -39;
    readonly EACCES: -13;
    readonly EBADF: -9;
    readonly EINVAL: -22;
    readonly EMFILE: -24;
    readonly ENOSPC: -28;
    readonly EPERM: -1;
    readonly ENOSYS: -38;
    readonly ELOOP: -40;
    readonly EIO: -5;
    readonly ENOTSUP: -45;
};
/** Binary protocol status codes → error code mapping */
export declare const STATUS_TO_CODE: Record<number, string>;
/** Error code → binary protocol status mapping */
export declare const CODE_TO_STATUS: Record<string, number>;
export declare function createError(code: string, syscall: string, path: string): FSError;
export declare function statusToError(status: number, syscall: string, path: string): FSError;
/** `ERR_INVALID_ARG_TYPE` — the argument is the wrong type entirely (null, boolean, object). */
export declare function invalidArgType(name: string, expected: string, actual: unknown): TypeError;
/** `ERR_INVALID_ARG_TYPE` with node's own wording for the subject, e.g. `Buffer.from`'s "The first argument". */
export declare function invalidArgTypeMessage(subject: string, actual: unknown): TypeError;
/** `ERR_INVALID_ARG_VALUE` — right type, unusable value (e.g. a non-octal mode string). */
export declare function invalidArgValue(name: string, value: unknown, reason: string): TypeError;
/**
 * `ERR_FS_EISDIR` — `rm` was pointed at a directory without `recursive: true`.
 *
 * Not an errno error: Node raises this in JS before deciding what syscall to make, and unlike
 * ENOENT it is *not* suppressed by `force`. Empty or not, a directory needs `recursive`.
 */
export declare function eisdirNotRecursive(path: string, syscall?: string): Error;
/**
 * `ERR_FS_EISDIR` as `cp` raises it — same code, different wording.
 *
 * Node words this one after the option the caller forgot rather than after the syscall, and
 * code that branches on `err.code` sees `ERR_FS_EISDIR` from both. Reporting a bare `EISDIR`
 * here (as this used to) makes a Node-targeted `catch (e) { if (e.code === 'ERR_FS_EISDIR') }`
 * miss entirely.
 */
export declare function cpEisdirNotRecursive(path: string): Error;
/**
 * `ERR_FS_CP_EINVAL` — `cp` was asked to copy something onto itself.
 *
 * Node rejects both `src === dest` and a `dest` inside `src`. The second is not a nicety: a
 * recursive copy into its own subtree recreates the destination inside itself on every pass and
 * never terminates, filling storage and hanging the tab. The drives layer guarded this in 3.3.0;
 * `VFSFileSystem.cpSync` did not, until 3.3.16.
 */
export declare function cpSameSource(path: string): Error;
/** `ERR_FS_CP_EINVAL` — the destination lives inside the source directory. */
export declare function cpIntoSubdirectory(src: string, dest: string): Error;
/** `ERR_FS_CP_EEXIST` — `cp` with `errorOnExist` found the destination already present. */
export declare function cpTargetExists(path: string): Error;
/**
 * `ERR_STREAM_WRITE_AFTER_END` — `write()` on a stream whose `end()` has already been called.
 *
 * A stream error rather than a filesystem one, so it carries no `path`/`syscall`. Node raises it
 * the moment `end()` has been seen, not when the close completes; deferring it makes the outcome
 * depend on whether the queued writes happened to drain first, which is a race the caller has no
 * way to observe or control.
 */
export declare function streamWriteAfterEnd(): Error;
/** `ERR_OUT_OF_RANGE` — a number outside the accepted domain (negative, fractional, > u32). */
export declare function outOfRange(name: string, range: string, value: unknown): RangeError;
/** `ERR_INVALID_URL_SCHEME` — URL passed to a filesystem call is not `file:`. */
export declare function invalidUrlScheme(): TypeError;
/** `ERR_INVALID_FILE_URL_PATH` — `file:` URL contains an encoded `/` or `\`. */
export declare function invalidFileUrlPath(): TypeError;
/** `ERR_INCOMPATIBLE_OPTION_PAIR` — two mutually exclusive options were both enabled. */
export declare function incompatibleOptionPair(opt1: string, opt2: string): TypeError;
/** `ERR_INVALID_RETURN_VALUE` — a callback/filter returned the wrong type (e.g. Promise in sync API). */
export declare function invalidReturnValue(expected: string, name: string, actual: unknown): TypeError;
/** `ERR_INVALID_STATE` — handle is locked or in an invalid state for the requested operation. */
export declare function invalidState(message: string): Error;
/** `ERR_FS_CP_DIR_TO_NON_DIR` — `cp` cannot overwrite a non-directory with a directory. */
export declare function cpDirToNonDir(src: string, dest: string): Error;
/** `ERR_FS_CP_NON_DIR_TO_DIR` — `cp` cannot overwrite a directory with a non-directory. */
export declare function cpNonDirToDir(src: string, dest: string): Error;
/** Node-style `AbortError`: `DOMException` carrying `code = 'ABORT_ERR'`. */
export declare function abortError(): DOMException & {
    code: string;
};
