/**
 * `Stats`, `BigIntStats` and `Dirent` as real classes.
 *
 * These used to be object literals built fresh on every call, which cost eleven allocations per
 * `stat`: seven closures for `isFile()`/`isDirectory()`/… and four `Date` objects for
 * `atime`/`mtime`/`ctime`/`birthtime`, whether or not the caller ever looked at them. A
 * `readdirSync` + `stat` walk over a tree pays that per entry.
 *
 * Node builds these the way this file does, and the shapes were read off a live `node:fs`:
 *
 *   • the type predicates live on the **prototype** and read `mode & S_IFMT`, exactly as node's
 *     `Stats._checkModeProperty` does — so they cost nothing per instance;
 *   • the four `Date`s are **lazy getters**, created on first access and then cached;
 *   • `Object.keys(stats)` returns node's own-property list, in node's order, so `JSON.stringify`
 *     of a `Stats` now matches node's output.
 *
 * The one deliberate addition: node has `atimeNs`/`mtimeNs`/`ctimeNs`/`birthtimeNs` on bigint
 * stats only, but earlier versions of this library exposed them on plain `Stats` too. They stay
 * as prototype getters — still readable, no longer own enumerable properties — so existing code
 * keeps working while `Object.keys`/`JSON.stringify` match node.
 *
 * Making them classes also restores `instanceof`: `stats instanceof fs.Stats` and
 * `entry instanceof fs.Dirent` are how a good deal of node code type-tests these.
 */
export declare const S_IFMT = 61440;
export declare const S_IFREG = 32768;
export declare const S_IFDIR = 16384;
export declare const S_IFLNK = 40960;
export declare const S_IFBLK = 24576;
export declare const S_IFCHR = 8192;
export declare const S_IFIFO = 4096;
export declare const S_IFSOCK = 49152;
/**
 * Field order matters: it is the order `Object.keys` reports, and it matches node's.
 */
export declare class Stats {
    #private;
    dev: number;
    mode: number;
    nlink: number;
    uid: number;
    gid: number;
    rdev: number;
    blksize: number;
    ino: number;
    size: number;
    blocks: number;
    atimeMs: number;
    mtimeMs: number;
    ctimeMs: number;
    birthtimeMs: number;
    constructor(dev: number, mode: number, nlink: number, uid: number, gid: number, rdev: number, blksize: number, ino: number, size: number, blocks: number, atimeMs: number, mtimeMs: number, ctimeMs: number, birthtimeMs: number);
    /** node's own helper name, kept so code that pokes at it behaves the same. */
    _checkModeProperty(type: number): boolean;
    isFile(): boolean;
    isDirectory(): boolean;
    isSymbolicLink(): boolean;
    isBlockDevice(): boolean;
    isCharacterDevice(): boolean;
    isFIFO(): boolean;
    isSocket(): boolean;
    get atime(): Date;
    get mtime(): Date;
    get ctime(): Date;
    get birthtime(): Date;
    get atimeNs(): number;
    get mtimeNs(): number;
    get ctimeNs(): number;
    get birthtimeNs(): number;
}
/**
 * The `{ bigint: true }` form. Node keeps this a separate class, and unlike plain `Stats` it does
 * carry the nanosecond fields as own properties.
 */
export declare class BigIntStats {
    #private;
    dev: bigint;
    mode: bigint;
    nlink: bigint;
    uid: bigint;
    gid: bigint;
    rdev: bigint;
    blksize: bigint;
    ino: bigint;
    size: bigint;
    blocks: bigint;
    atimeMs: bigint;
    mtimeMs: bigint;
    ctimeMs: bigint;
    birthtimeMs: bigint;
    atimeNs: bigint;
    mtimeNs: bigint;
    ctimeNs: bigint;
    birthtimeNs: bigint;
    constructor(dev: bigint, mode: bigint, nlink: bigint, uid: bigint, gid: bigint, rdev: bigint, blksize: bigint, ino: bigint, size: bigint, blocks: bigint, atimeMs: bigint, mtimeMs: bigint, ctimeMs: bigint, birthtimeMs: bigint);
    _checkModeProperty(type: number): boolean;
    isFile(): boolean;
    isDirectory(): boolean;
    isSymbolicLink(): boolean;
    isBlockDevice(): boolean;
    isCharacterDevice(): boolean;
    isFIFO(): boolean;
    isSocket(): boolean;
    get atime(): Date;
    get mtime(): Date;
    get ctime(): Date;
    get birthtime(): Date;
}
/**
 * A directory entry. Node's own properties are `name` and `parentPath` only. Ours carried `path`
 * as a third own property, so serialising an entry emitted a field node does not.
 *
 * `path` survives here as a prototype **getter** aliasing `parentPath`. Node deprecated it
 * (DEP0178) and removed it outright in v24, but dropping it would break callers that still read
 * it; as a getter it costs nothing per instance and stays out of `Object.keys`/`JSON.stringify`,
 * which is the part of the shape that has to match.
 *
 * Unlike `Stats`, this class is not a speed win: constructing one measures a few nanoseconds
 * *slower* than the object literal it replaced, because the private type slot costs more than
 * the seven closures saved. It is here for `instanceof fs.Dirent`, for node's exact own-property
 * shape, and so that `glob` and `readdir` cannot disagree about what a `Dirent` is — `glob` used
 * to omit `path` entirely.
 */
export declare class Dirent<Name extends string | Uint8Array = string> {
    #private;
    name: Name;
    parentPath: string;
    constructor(name: Name, type: number, parentPath: string);
    /** @deprecated Alias of `parentPath`. Node removed this in v24; kept here for compatibility. */
    get path(): string;
    /**
     * The same entry reported under a different parent directory — what recursive `readdir` needs.
     *
     * Copying `isFile`/`isDirectory`/… off the source entry into a new object literal (which is
     * what the recursive walk used to do) only worked while those were per-instance closures. With
     * the predicates on the prototype they read the entry type through `this`, so a bare function
     * reference lands on an object that has no type and reports false for everything.
     */
    withParentPath(parentPath: string): Dirent<Name>;
    /** Return a copy of this entry with a re-encoded or buffer `name` (e.g. `encoding: 'buffer'`). */
    withName<N extends string | Uint8Array>(name: N): Dirent<N>;
    isFile(): boolean;
    isDirectory(): boolean;
    isSymbolicLink(): boolean;
    isBlockDevice(): boolean;
    isCharacterDevice(): boolean;
    isFIFO(): boolean;
    isSocket(): boolean;
}
