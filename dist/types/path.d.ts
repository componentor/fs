/**
 * POSIX path utilities (browser-compatible).
 * No Node.js dependencies.
 */
import type { PathLike } from './types.js';
/**
 * Normalize a PathLike value (string, Uint8Array, or URL) to a plain string.
 * Mirrors Node.js behaviour: Buffer/Uint8Array is decoded as UTF-8,
 * URL must use the file: protocol and the pathname is used.
 */
export declare function toPathString(p: PathLike): string;
/**
 * `realpath`'s path coercion, which is **not** the one every other method uses.
 *
 * Node validates the path argument everywhere except here: `fs.statSync({})` is an
 * `ERR_INVALID_ARG_TYPE`, but `fs.realpathSync({ toString: () => '/tmp' })` resolves, and
 * `fs.realpathSync(123)` is an `ENOENT` on the relative path `'123'`. Rejecting those would
 * make working node code fail against this library, so realpath keeps the loose form.
 */
export declare function toRealpathString(p: PathLike): string;
export declare const sep = "/";
export declare const delimiter = ":";
export declare function normalize(p: string): string;
export declare function join(...paths: string[]): string;
export declare function resolve(...paths: string[]): string;
export declare function dirname(p: string): string;
export declare function basename(p: string, ext?: string): string;
export declare function extname(p: string): string;
export declare function isAbsolute(p: string): boolean;
export declare function relative(from: string, to: string): string;
export declare function parse(p: string): {
    root: string;
    dir: string;
    base: string;
    ext: string;
    name: string;
};
export declare function format(obj: {
    root?: string;
    dir?: string;
    base?: string;
    ext?: string;
    name?: string;
}): string;
