/**
 * Binary protocol operation codes and header encoding/decoding.
 * All inter-worker messages use this minimal binary protocol — no JSON, no strings.
 */

// Operation codes
export const OP = {
  READ: 1,
  WRITE: 2,
  UNLINK: 3,
  STAT: 4,
  LSTAT: 5,
  MKDIR: 6,
  RMDIR: 7,
  READDIR: 8,
  RENAME: 9,
  EXISTS: 10,
  TRUNCATE: 11,
  APPEND: 12,
  COPY: 13,
  ACCESS: 14,
  REALPATH: 15,
  CHMOD: 16,
  CHOWN: 17,
  UTIMES: 18,
  SYMLINK: 19,
  READLINK: 20,
  LINK: 21,
  OPEN: 22,
  CLOSE: 23,
  FREAD: 24,
  FWRITE: 25,
  FSTAT: 26,
  FTRUNCATE: 27,
  FSYNC: 28,
  OPENDIR: 29,
  MKDTEMP: 30,
  FCHMOD: 31,
  FCHOWN: 32,
  FUTIMES: 33,
  STATFS: 34,
} as const;

export type OpCode = (typeof OP)[keyof typeof OP];

// Response status codes
export const STATUS = {
  OK: 0,
  ENOENT: 1,
  EEXIST: 2,
  EISDIR: 3,
  ENOTDIR: 4,
  ENOTEMPTY: 5,
  EACCES: 6,
  EINVAL: 7,
  EBADF: 8,
  ELOOP: 9,
  ENOSPC: 10,
  // Transport-level failure: a follower→leader round trip was aborted
  // (deadline expired, leader handoff, dead port). Distinct from any
  // filesystem semantic error so callers can recognize "the operation may
  // or may not have been applied" and retry at their own level.
  EIO: 11,
  ENOTSUP: 12,
  EPERM: 13,
} as const;

// SAB layout offsets
//
// NOTE on idx1 (byte 4) and idx2 (byte 8): the operation code and response
// status travel inside the *payload* (see encodeRequest / decodeResponse), NOT
// in these control-header slots — neither `syncRequest` nor the sync-relay
// worker ever reads or writes byte 4 / byte 8 of the header. They are therefore
// free, and are now used by the fairness ticket lock (see protocol/fs-lock.ts)
// that serializes multiple sync clients sharing ONE control SAB (e.g. several
// exec workers + the main thread all driving a single relay). The `OPCODE` /
// `STATUS` names are kept as aliases for backwards compatibility.
export const SAB_OFFSETS = {
  CONTROL: 0,       // Int32 - signal (0=idle, 1=request, 2=response, 3=chunk, 4=ack)
  TICKET_NEXT: 4,   // Int32 - fairness lock: next ticket to hand out (fetch-add)
  TICKET_SERVING: 8,// Int32 - fairness lock: ticket currently allowed to use the SAB
  OPCODE: 4,        // (alias of TICKET_NEXT) — op code is carried in the payload
  STATUS: 8,        // (alias of TICKET_SERVING) — status is carried in the payload
  CHUNK_LEN: 12,    // Int32 - bytes in this chunk
  TOTAL_LEN: 16,    // BigUint64 - full data size across all chunks
  CHUNK_IDX: 24,    // Int32 - 0-based chunk index
  HEARTBEAT: 28,    // Int32 - liveness counter; the relay worker bumps this ~1×/s
                    //         while its event loop is alive (incl. mid-await of a
                    //         long op) so a spin-waiting main thread can tell
                    //         "slow" from "dead". Never written by the main thread.
  WORK: 32,         // Int32 - work counter; the relay bumps this as it makes forward progress on
                    //         the request in hand (see the OPFS engine's chunked read/write).
                    //         HEARTBEAT proves the relay's event loop is alive, which is not the
                    //         same thing: in `opfs` mode a spinning page can starve the worker's
                    //         storage continuations while its heartbeat timer keeps firing. This
                    //         slot is what separates "working" from "alive but getting nowhere",
                    //         and it is why a long operation needs no time limit to be safe.
  HEADER_SIZE: 36,  // Data payload starts here
} as const;

/**
 * Length, in Int32s, of a view over the control header — every slot above, WORK included.
 *
 * Every `ctrl` view is built with this. They used to be built with a literal 8, which stopped at
 * byte 32 when WORK was added there: `Atomics` on WORK then threw `RangeError: Invalid atomic
 * access index` on both sides, so in `opfs` mode the relay's progress bump failed every write
 * (EIO) and the page's wait threw before it could see an answer.
 */
export const CTRL_INT32S = SAB_OFFSETS.HEADER_SIZE >> 2;

/**
 * The readiness SAB: one Int32 slot, written by the relay and read by anything asking whether the
 * volume is mounted.
 *
 * 0 = not mounted, 1 = mounted, -1 = permanently failed. Synchronous callers require 1 and never
 * wait for it — see `ensureReady` for why waiting is not something a synchronous call can do here.
 */
export const READY_SAB_SIZE = 4;

// SAB control signals
export const SIGNAL = {
  IDLE: 0,
  REQUEST: 1,
  RESPONSE: 2,
  CHUNK: 3,
  CHUNK_ACK: 4,
} as const;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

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
export function encodeRequest(
  op: number,
  path: string,
  flags: number = 0,
  data?: Uint8Array
): ArrayBuffer {
  const pathBytes = encoder.encode(path);
  const dataLen = data ? data.byteLength : 0;
  const totalLen = 16 + pathBytes.byteLength + dataLen;
  const buf = new ArrayBuffer(totalLen);
  const view = new DataView(buf);

  view.setUint32(0, op, true);
  view.setUint32(4, flags, true);
  view.setUint32(8, pathBytes.byteLength, true);
  view.setUint32(12, dataLen, true);

  const bytes = new Uint8Array(buf);
  bytes.set(pathBytes, 16);
  if (data) {
    bytes.set(data, 16 + pathBytes.byteLength);
  }

  return buf;
}

/**
 * Encode a request whose entire payload is a single uint32 — the shape chmod and mkdir use to
 * carry a mode.
 *
 * Byte-for-byte identical to `encodeRequest(op, path, flags, <4-byte LE buffer>)`; it just
 * writes the value directly into the request buffer instead of allocating a throwaway
 * Uint8Array (plus, previously, a DataView) per call. Measured on the mkdir encode path: the
 * allocating form cost ~204 ns/op over a payload-free request, this costs ~5 ns/op.
 */
export function encodeRequestU32(
  op: number,
  path: string,
  flags: number,
  value: number
): ArrayBuffer {
  const pathBytes = encoder.encode(path);
  const payloadOffset = 16 + pathBytes.byteLength;
  const buf = new ArrayBuffer(payloadOffset + 4);
  const view = new DataView(buf);

  view.setUint32(0, op, true);
  view.setUint32(4, flags, true);
  view.setUint32(8, pathBytes.byteLength, true);
  view.setUint32(12, 4, true);

  new Uint8Array(buf).set(pathBytes, 16);
  view.setUint32(payloadOffset, value >>> 0, true);

  return buf;
}

/**
 * Decode a request ArrayBuffer.
 */
export function decodeRequest(buf: ArrayBuffer): {
  op: number;
  flags: number;
  path: string;
  data: Uint8Array | null;
} {
  // Minimum header: 16 bytes (op + flags + pathLen + dataLen)
  if (buf.byteLength < 16) {
    throw new Error(`Request buffer too small: ${buf.byteLength} < 16 bytes (possible SAB race)`);
  }

  const view = new DataView(buf);
  const op = view.getUint32(0, true);
  const flags = view.getUint32(4, true);
  const pathLen = view.getUint32(8, true);
  const dataLen = view.getUint32(12, true);

  // Validate payload fits in buffer
  const expectedMin = 16 + pathLen + dataLen;
  if (buf.byteLength < expectedMin) {
    throw new Error(`Request buffer truncated: ${buf.byteLength} < ${expectedMin} bytes (op=${op}, pathLen=${pathLen}, dataLen=${dataLen})`);
  }

  const bytes = new Uint8Array(buf);
  const path = decoder.decode(bytes.subarray(16, 16 + pathLen));
  const data = dataLen > 0
    ? bytes.subarray(16 + pathLen, 16 + pathLen + dataLen)
    : null;

  return { op, flags, path, data };
}

/**
 * Encode a response into an ArrayBuffer.
 *
 * Response format (8-byte header + data):
 *   bytes 0-3: status (uint32)
 *   bytes 4-7: dataLen (uint32)
 *   bytes 8+:  data payload
 */
export function encodeResponse(status: number, data?: Uint8Array): ArrayBuffer {
  const dataLen = data ? data.byteLength : 0;
  const buf = new ArrayBuffer(8 + dataLen);
  const view = new DataView(buf);

  view.setUint32(0, status, true);
  view.setUint32(4, dataLen, true);

  if (data) {
    new Uint8Array(buf).set(data, 8);
  }

  return buf;
}

/**
 * Decode a response ArrayBuffer.
 */
export function decodeResponse(buf: ArrayBuffer): {
  status: number;
  data: Uint8Array | null;
} {
  const view = new DataView(buf);
  const status = view.getUint32(0, true);
  const dataLen = view.getUint32(4, true);

  const data = dataLen > 0
    ? new Uint8Array(buf, 8, dataLen)
    : null;

  return { status, data };
}

/**
 * Encode a two-path request (rename, copy, symlink, link).
 * Data payload contains: [pathLen2:u32] [path2 bytes]
 */
export function encodeTwoPathRequest(
  op: number,
  path1: string,
  path2: string,
  flags: number = 0
): ArrayBuffer {
  const path2Bytes = encoder.encode(path2);
  const payload = new Uint8Array(4 + path2Bytes.byteLength);
  const pv = new DataView(payload.buffer);
  pv.setUint32(0, path2Bytes.byteLength, true);
  payload.set(path2Bytes, 4);

  return encodeRequest(op, path1, flags, payload);
}

/**
 * Decode the second path from a two-path request's data payload.
 */
export function decodeSecondPath(data: Uint8Array): string {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const pathLen = view.getUint32(0, true);
  return decoder.decode(data.subarray(4, 4 + pathLen));
}
