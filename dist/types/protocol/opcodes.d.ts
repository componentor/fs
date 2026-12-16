/**
 * Binary protocol operation codes and header encoding/decoding.
 * All inter-worker messages use this minimal binary protocol — no JSON, no strings.
 */
export declare const OP: {
    readonly READ: 1;
    readonly WRITE: 2;
    readonly UNLINK: 3;
    readonly STAT: 4;
    readonly LSTAT: 5;
    readonly MKDIR: 6;
    readonly RMDIR: 7;
    readonly READDIR: 8;
    readonly RENAME: 9;
    readonly EXISTS: 10;
    readonly TRUNCATE: 11;
    readonly APPEND: 12;
    readonly COPY: 13;
    readonly ACCESS: 14;
    readonly REALPATH: 15;
    readonly CHMOD: 16;
    readonly CHOWN: 17;
    readonly UTIMES: 18;
    readonly SYMLINK: 19;
    readonly READLINK: 20;
    readonly LINK: 21;
    readonly OPEN: 22;
    readonly CLOSE: 23;
    readonly FREAD: 24;
    readonly FWRITE: 25;
    readonly FSTAT: 26;
    readonly FTRUNCATE: 27;
    readonly FSYNC: 28;
    readonly OPENDIR: 29;
    readonly MKDTEMP: 30;
    readonly FCHMOD: 31;
    readonly FCHOWN: 32;
    readonly FUTIMES: 33;
    readonly STATFS: 34;
};
export type OpCode = (typeof OP)[keyof typeof OP];
export declare const STATUS: {
    readonly OK: 0;
    readonly ENOENT: 1;
    readonly EEXIST: 2;
    readonly EISDIR: 3;
    readonly ENOTDIR: 4;
    readonly ENOTEMPTY: 5;
    readonly EACCES: 6;
    readonly EINVAL: 7;
    readonly EBADF: 8;
    readonly ELOOP: 9;
    readonly ENOSPC: 10;
    readonly EIO: 11;
    readonly ENOTSUP: 12;
    readonly EPERM: 13;
};
export declare const SAB_OFFSETS: {
    readonly CONTROL: 0;
    readonly TICKET_NEXT: 4;
    readonly TICKET_SERVING: 8;
    readonly OPCODE: 4;
    readonly STATUS: 8;
    readonly CHUNK_LEN: 12;
    readonly TOTAL_LEN: 16;
    readonly CHUNK_IDX: 24;
    readonly HEARTBEAT: 28;
    readonly WORK: 32;
    readonly HEADER_SIZE: 36;
};
/**
 * Length, in Int32s, of a view over the control header — every slot above, WORK included.
 *
 * Every `ctrl` view is built with this. They used to be built with a literal 8, which stopped at
 * byte 32 when WORK was added there: `Atomics` on WORK then threw `RangeError: Invalid atomic
 * access index` on both sides, so in `opfs` mode the relay's progress bump failed every write
 * (EIO) and the page's wait threw before it could see an answer.
 */
export declare const CTRL_INT32S: number;
/**
 * The readiness SAB: one Int32 slot, written by the relay and read by anything asking whether the
 * volume is mounted.
 *
 * 0 = not mounted, 1 = mounted, -1 = permanently failed. Synchronous callers require 1 and never
 * wait for it — see `ensureReady` for why waiting is not something a synchronous call can do here.
 */
export declare const READY_SAB_SIZE = 4;
export declare const SIGNAL: {
    readonly IDLE: 0;
    readonly REQUEST: 1;
    readonly RESPONSE: 2;
    readonly CHUNK: 3;
    readonly CHUNK_ACK: 4;
};
/**
 * Encode a request into an ArrayBuffer for MessageChannel transfer.
 *
 * Request format (16-byte header + path + data):
 *   bytes 0-3:   operation (uint32)
 *   bytes 4-7:   flags (uint32)
 *   bytes 8-11:  pathLen (uint32)
 *   bytes 12-15: dataLen (uint32)
 *   bytes 16+:   path (UTF-8)
 *   bytes 16+pathLen: data payload
 */
export declare function encodeRequest(op: number, path: string, flags?: number, data?: Uint8Array): ArrayBuffer;
/**
 * Encode a request whose entire payload is a single uint32 — the shape chmod and mkdir use to
 * carry a mode.
 *
 * Byte-for-byte identical to `encodeRequest(op, path, flags, <4-byte LE buffer>)`; it just
 * writes the value directly into the request buffer instead of allocating a throwaway
 * Uint8Array (plus, previously, a DataView) per call. Measured on the mkdir encode path: the
 * allocating form cost ~204 ns/op over a payload-free request, this costs ~5 ns/op.
 */
export declare function encodeRequestU32(op: number, path: string, flags: number, value: number): ArrayBuffer;
/**
 * Decode a request ArrayBuffer.
 */
export declare function decodeRequest(buf: ArrayBuffer): {
    op: number;
    flags: number;
    path: string;
    data: Uint8Array | null;
};
/**
 * Encode a response into an ArrayBuffer.
 *
 * Response format (8-byte header + data):
 *   bytes 0-3: status (uint32)
 *   bytes 4-7: dataLen (uint32)
 *   bytes 8+:  data payload
 */
export declare function encodeResponse(status: number, data?: Uint8Array): ArrayBuffer;
/**
 * Decode a response ArrayBuffer.
 */
export declare function decodeResponse(buf: ArrayBuffer): {
    status: number;
    data: Uint8Array | null;
};
/**
 * Encode a two-path request (rename, copy, symlink, link).
 * Data payload contains: [pathLen2:u32] [path2 bytes]
 */
export declare function encodeTwoPathRequest(op: number, path1: string, path2: string, flags?: number): ArrayBuffer;
/**
 * Decode the second path from a two-path request's data payload.
 */
export declare function decodeSecondPath(data: Uint8Array): string;
