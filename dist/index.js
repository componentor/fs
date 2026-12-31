var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/errors.ts
var FSError = class extends Error {
  code;
  errno;
  syscall;
  path;
  constructor(code, errno, message, syscall, path) {
    super(message);
    this.name = "FSError";
    this.code = code;
    this.errno = errno;
    this.syscall = syscall;
    this.path = path;
  }
};
var ErrorCodes = {
  ENOENT: -2,
  EEXIST: -17,
  EISDIR: -21,
  ENOTDIR: -20,
  ENOTEMPTY: -39,
  EACCES: -13,
  EBADF: -9,
  EINVAL: -22,
  EMFILE: -24,
  ENOSPC: -28,
  EPERM: -1,
  ENOSYS: -38,
  ELOOP: -40,
  EIO: -5,
  ENOTSUP: -45
};
var STATUS_TO_CODE = {
  0: "OK",
  1: "ENOENT",
  2: "EEXIST",
  3: "EISDIR",
  4: "ENOTDIR",
  5: "ENOTEMPTY",
  6: "EACCES",
  7: "EINVAL",
  8: "EBADF",
  9: "ELOOP",
  10: "ENOSPC",
  11: "EIO",
  12: "ENOTSUP",
  13: "EPERM"
};
var CODE_TO_STATUS = {
  ENOENT: 1,
  EEXIST: 2,
  EISDIR: 3,
  ENOTDIR: 4,
  ENOTEMPTY: 5,
  EACCES: 6,
  EINVAL: 7,
  EBADF: 8,
  ELOOP: 9,
  ENOTSUP: 12,
  EPERM: 13
};
function createError(code, syscall, path) {
  const errno = ErrorCodes[code] ?? -1;
  const messages = {
    ENOENT: "no such file or directory",
    EEXIST: "file already exists",
    EISDIR: "illegal operation on a directory",
    ENOTDIR: "not a directory",
    ENOTEMPTY: "directory not empty",
    EACCES: "permission denied",
    EINVAL: "invalid argument",
    EBADF: "bad file descriptor",
    ELOOP: "too many symbolic links encountered",
    ENOSPC: "no space left on device",
    EIO: "i/o error",
    ENOTSUP: "operation not supported",
    EPERM: "operation not permitted"
  };
  const msg = messages[code] ?? "unknown error";
  return new FSError(code, errno, `${code}: ${msg}, ${syscall} '${path}'`, syscall, path);
}
function statusToError(status, syscall, path) {
  const code = STATUS_TO_CODE[status] ?? "EINVAL";
  return createError(code, syscall, path);
}
var kind = (name) => name.includes(".") ? "property" : "argument";
function inspectArg(value) {
  if (typeof value === "string") return `'${value}'`;
  if (typeof value === "bigint") return `${value}n`;
  return String(value);
}
function receivedArg(actual) {
  if (actual === null || actual === void 0) return String(actual);
  if (typeof actual === "object" || typeof actual === "function") {
    return `an instance of ${actual.constructor?.name ?? "Object"}`;
  }
  return `type ${typeof actual} (${inspectArg(actual)})`;
}
function invalidArgType(name, expected, actual) {
  return invalidArgTypeMessage(`The "${name}" ${kind(name)} must be of type ${expected}`, actual);
}
function invalidArgTypeMessage(subject, actual) {
  const err = new TypeError(`${subject}. Received ${receivedArg(actual)}`);
  err.code = "ERR_INVALID_ARG_TYPE";
  return err;
}
function invalidArgValue(name, value, reason) {
  const err = new TypeError(`The ${kind(name)} '${name}' ${reason}. Received ${inspectArg(value)}`);
  err.code = "ERR_INVALID_ARG_VALUE";
  return err;
}
function fsError(code, message, path, syscall) {
  const err = new Error(message);
  err.code = code;
  err.path = path;
  err.syscall = syscall;
  return err;
}
function eisdirNotRecursive(path, syscall = "rm") {
  return fsError("ERR_FS_EISDIR", `Path is a directory: ${syscall} returned EISDIR (is a directory) ${path}`, path, syscall);
}
function cpEisdirNotRecursive(path) {
  return fsError("ERR_FS_EISDIR", `Recursive option not enabled, cannot copy a directory: ${path}`, path, "cp");
}
function cpSameSource(path) {
  return fsError("ERR_FS_CP_EINVAL", `src and dest cannot be the same ${path}`, path, "cp");
}
function cpIntoSubdirectory(src, dest) {
  return fsError("ERR_FS_CP_EINVAL", `Cannot copy ${src}/ to a subdirectory of self ${dest}`, dest, "cp");
}
function cpTargetExists(path) {
  return fsError("ERR_FS_CP_EEXIST", `Target already exists: cp returned EEXIST (${path})`, path, "cp");
}
function streamWriteAfterEnd() {
  const err = new Error("write after end");
  err.code = "ERR_STREAM_WRITE_AFTER_END";
  return err;
}
function outOfRange(name, range, value) {
  const err = new RangeError(
    `The value of "${name}" is out of range. It must be ${range}. Received ${inspectArg(value)}`
  );
  err.code = "ERR_OUT_OF_RANGE";
  return err;
}
function invalidUrlScheme() {
  const err = new TypeError("The URL must be of scheme file");
  err.code = "ERR_INVALID_URL_SCHEME";
  return err;
}
function invalidFileUrlPath() {
  const err = new TypeError("File URL path must not include encoded / characters");
  err.code = "ERR_INVALID_FILE_URL_PATH";
  return err;
}
function incompatibleOptionPair(opt1, opt2) {
  const err = new TypeError(`Option "${opt1}" cannot be used in combination with option "${opt2}"`);
  err.code = "ERR_INCOMPATIBLE_OPTION_PAIR";
  return err;
}
function invalidReturnValue(expected, name, actual) {
  const err = new TypeError(`Expected ${expected} to be returned from the "${name}" function but got ${receivedArg(actual)}`);
  err.code = "ERR_INVALID_RETURN_VALUE";
  return err;
}
function invalidState(message) {
  const err = new Error(`Invalid state: ${message}`);
  err.code = "ERR_INVALID_STATE";
  return err;
}
function cpDirToNonDir(src, dest) {
  return fsError("ERR_FS_CP_DIR_TO_NON_DIR", `Cannot overwrite non-directory ${dest} with directory ${src}`, dest, "cp");
}
function cpNonDirToDir(src, dest) {
  return fsError("ERR_FS_CP_NON_DIR_TO_DIR", `Cannot overwrite directory ${dest} with non-directory ${src}`, dest, "cp");
}
function abortError() {
  const err = new DOMException("The operation was aborted", "AbortError");
  Object.defineProperty(err, "code", { value: "ABORT_ERR", configurable: true, writable: true });
  return err;
}

// src/encoding.ts
var ALIASES = {
  "utf8": "utf8",
  "utf-8": "utf8",
  "utf16le": "utf16le",
  "utf-16le": "utf16le",
  "ucs2": "utf16le",
  "ucs-2": "utf16le",
  "latin1": "latin1",
  "binary": "latin1",
  "base64": "base64",
  "base64url": "base64url",
  "ascii": "ascii",
  "hex": "hex"
};
var utf8Decoder = new TextDecoder("utf-8");
var utf16Decoder = new TextDecoder("utf-16le");
var utf8Encoder = new TextEncoder();
function normalizeEncoding(encoding) {
  if (encoding === "utf8" || encoding === "utf-8") return "utf8";
  if (typeof encoding !== "string") return void 0;
  return ALIASES[encoding.toLowerCase()];
}
function assertEncoding(encoding, name = "encoding") {
  const normalized = normalizeEncoding(encoding);
  if (normalized === void 0) throw invalidArgValue(name, encoding, "is invalid encoding");
  return normalized;
}
var B64_VALUES = /* @__PURE__ */ (() => {
  const table = new Int8Array(256).fill(-1);
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  for (let i = 0; i < alphabet.length; i++) table[alphabet.charCodeAt(i)] = i;
  table["-".charCodeAt(0)] = 62;
  table["_".charCodeAt(0)] = 63;
  return table;
})();
var B64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
var B64URL_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
function base64ToBytes(str) {
  const sextets = new Uint8Array(str.length);
  let n = 0;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code === 61) break;
    const value = code < 256 ? B64_VALUES[code] : -1;
    if (value >= 0) sextets[n++] = value;
  }
  const groups = n >> 2;
  const rem = n & 3;
  const out = new Uint8Array(groups * 3 + (rem === 0 ? 0 : rem - 1));
  let o = 0;
  for (let g = 0; g < groups; g++) {
    const i = g * 4;
    out[o++] = sextets[i] << 2 | sextets[i + 1] >> 4;
    out[o++] = (sextets[i + 1] & 15) << 4 | sextets[i + 2] >> 2;
    out[o++] = (sextets[i + 2] & 3) << 6 | sextets[i + 3];
  }
  const tail = groups * 4;
  if (rem === 2) {
    out[o] = sextets[tail] << 2 | sextets[tail + 1] >> 4;
  } else if (rem === 3) {
    out[o++] = sextets[tail] << 2 | sextets[tail + 1] >> 4;
    out[o] = (sextets[tail + 1] & 15) << 4 | sextets[tail + 2] >> 2;
  }
  return out;
}
function bytesToBase64(data, urlSafe) {
  const chars = urlSafe ? B64URL_CHARS : B64_CHARS;
  const full = Math.floor(data.length / 3);
  let out = "";
  let i = 0;
  for (let g = 0; g < full; g++, i += 3) {
    const n = data[i] << 16 | data[i + 1] << 8 | data[i + 2];
    out += chars[n >> 18 & 63] + chars[n >> 12 & 63] + chars[n >> 6 & 63] + chars[n & 63];
  }
  const rem = data.length - i;
  if (rem === 1) {
    const n = data[i] << 16;
    out += chars[n >> 18 & 63] + chars[n >> 12 & 63];
    if (!urlSafe) out += "==";
  } else if (rem === 2) {
    const n = data[i] << 16 | data[i + 1] << 8;
    out += chars[n >> 18 & 63] + chars[n >> 12 & 63] + chars[n >> 6 & 63];
    if (!urlSafe) out += "=";
  }
  return out;
}
function hexValue(code) {
  if (code >= 48 && code <= 57) return code - 48;
  if (code >= 97 && code <= 102) return code - 87;
  if (code >= 65 && code <= 70) return code - 55;
  return -1;
}
function hexToBytes(str) {
  const max = str.length >>> 1;
  const out = new Uint8Array(max);
  let n = 0;
  for (; n < max; n++) {
    const hi = hexValue(str.charCodeAt(n * 2));
    const lo = hexValue(str.charCodeAt(n * 2 + 1));
    if (hi < 0 || lo < 0) break;
    out[n] = hi << 4 | lo;
  }
  return n === max ? out : out.subarray(0, n);
}
function bytesToBinaryString(data, mask) {
  const CHUNK = 8192;
  let out = "";
  for (let i = 0; i < data.length; i += CHUNK) {
    const slice = data.subarray(i, i + CHUNK);
    if (mask === 255) {
      out += String.fromCharCode.apply(null, slice);
    } else {
      const masked = new Uint8Array(slice.length);
      for (let j = 0; j < slice.length; j++) masked[j] = slice[j] & mask;
      out += String.fromCharCode.apply(null, masked);
    }
  }
  return out;
}
function decodeBuffer(data, encoding) {
  switch (assertEncoding(encoding)) {
    case "utf8":
      return utf8Decoder.decode(data);
    case "latin1":
      return bytesToBinaryString(data, 255);
    case "ascii":
      return bytesToBinaryString(data, 127);
    case "base64":
      return bytesToBase64(data, false);
    case "base64url":
      return bytesToBase64(data, true);
    case "hex": {
      let hex = "";
      for (let i = 0; i < data.length; i++) hex += data[i].toString(16).padStart(2, "0");
      return hex;
    }
    case "utf16le": {
      const even = data.length & 1 ? data.subarray(0, data.length - 1) : data;
      const decoded = utf16Decoder.decode(even);
      return decoded.includes("\uFFFD") ? utf16leRaw(even) : decoded;
    }
  }
}
function utf16leRaw(data) {
  const units = new Uint16Array(data.length >> 1);
  for (let i = 0; i < units.length; i++) units[i] = data[i * 2] | data[i * 2 + 1] << 8;
  const CHUNK = 8192;
  if (units.length <= CHUNK) return String.fromCharCode(...units);
  let out = "";
  for (let i = 0; i < units.length; i += CHUNK) {
    out += String.fromCharCode(...units.subarray(i, i + CHUNK));
  }
  return out;
}
function createStringDecoder(encoding) {
  const canonical = assertEncoding(encoding);
  if (canonical === "utf8") {
    const decoder9 = new TextDecoder("utf-8");
    return {
      write: (bytes) => decoder9.decode(bytes, { stream: true }),
      end: () => decoder9.decode()
    };
  }
  if (canonical === "utf16le" || canonical === "base64" || canonical === "base64url") {
    const unit = canonical === "utf16le" ? 2 : 3;
    const isUtf16 = canonical === "utf16le";
    let carry = new Uint8Array(0);
    return {
      write(bytes) {
        const joined = carry.length === 0 ? bytes : concatBytes(carry, bytes);
        let whole = joined.length - joined.length % unit;
        if (isUtf16 && whole >= 2) {
          const lastUnit = joined[whole - 2] | joined[whole - 1] << 8;
          if (lastUnit >= 55296 && lastUnit <= 56319) whole -= 2;
        }
        carry = new Uint8Array(joined.subarray(whole));
        return whole === 0 ? "" : decodeBuffer(joined.subarray(0, whole), canonical);
      },
      end() {
        if (carry.length === 0) return "";
        const rest = decodeBuffer(carry, canonical);
        carry = new Uint8Array(0);
        return rest;
      }
    };
  }
  return {
    write: (bytes) => bytes.length === 0 ? "" : decodeBuffer(bytes, canonical),
    end: () => ""
  };
}
function concatBytes(a, b) {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}
function encodeString(str, encoding) {
  switch (assertEncoding(encoding)) {
    case "utf8":
      return utf8Encoder.encode(str);
    case "latin1":
    case "ascii": {
      const buf = new Uint8Array(str.length);
      for (let i = 0; i < str.length; i++) buf[i] = str.charCodeAt(i);
      return buf;
    }
    case "base64":
    case "base64url":
      return base64ToBytes(str);
    case "hex":
      return hexToBytes(str);
    case "utf16le": {
      const buf = new Uint8Array(str.length * 2);
      for (let i = 0; i < str.length; i++) {
        const code = str.charCodeAt(i);
        buf[i * 2] = code & 255;
        buf[i * 2 + 1] = code >>> 8 & 255;
      }
      return buf;
    }
  }
}

// src/node-streams.ts
var SimpleEventEmitter = class {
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
  _listeners = /* @__PURE__ */ new Map();
  on(event, fn) {
    return this._add(event, fn, false, false);
  }
  addListener(event, fn) {
    return this.on(event, fn);
  }
  once(event, fn) {
    return this._add(event, fn, true, false);
  }
  prependListener(event, fn) {
    return this._add(event, fn, false, true);
  }
  prependOnceListener(event, fn) {
    return this._add(event, fn, true, true);
  }
  /**
   * The single registration path. `protected` because `NodeReadable` hooks it to start flowing
   * when a `'data'` listener appears — it used to override `on()`, which `once()` reached by
   * delegating to it. Now that `once`/`prepend*` build their records directly, overriding `on()`
   * would miss them, and `stream.once('data', …)` would never start the stream.
   */
  _add(event, fn, once, prepend) {
    let arr = this._listeners.get(event);
    if (!arr) {
      arr = [];
      this._listeners.set(event, arr);
    }
    const entry = { fn, once };
    if (prepend) arr.unshift(entry);
    else arr.push(entry);
    return this;
  }
  off(event, fn) {
    const arr = this._listeners.get(event);
    if (arr) {
      for (let i = arr.length - 1; i >= 0; i--) {
        if (arr[i].fn === fn) {
          arr.splice(i, 1);
          break;
        }
      }
    }
    return this;
  }
  removeListener(event, fn) {
    return this.off(event, fn);
  }
  removeAllListeners(event) {
    if (event !== void 0) this._listeners.delete(event);
    else this._listeners.clear();
    return this;
  }
  emit(event, ...args) {
    const arr = this._listeners.get(event);
    if (!arr || arr.length === 0) {
      if (event === "error") {
        const err = args[0];
        if (err instanceof Error) throw err;
        throw Object.assign(new Error(`Unhandled error. (${String(err)})`), { code: "ERR_UNHANDLED_ERROR" });
      }
      return false;
    }
    const copy = arr.slice();
    for (const entry of copy) {
      if (entry.once) {
        const idx = arr.indexOf(entry);
        if (idx !== -1) arr.splice(idx, 1);
      }
      entry.fn(...args);
    }
    return true;
  }
  listenerCount(event) {
    return this._listeners.get(event)?.length ?? 0;
  }
  listeners(event) {
    return (this._listeners.get(event) ?? []).map((e) => e.fn);
  }
  rawListeners(event) {
    return this.listeners(event);
  }
  /** Node caps listeners per emitter and warns past it; there is no cap here. Shape only. */
  setMaxListeners(_n) {
    return this;
  }
  getMaxListeners() {
    return 0;
  }
  eventNames() {
    return [...this._listeners.keys()].filter((k) => (this._listeners.get(k)?.length ?? 0) > 0);
  }
};
var NodeReadable = class extends SimpleEventEmitter {
  constructor(_readFn, destroyFn) {
    super();
    this._readFn = _readFn;
    if (destroyFn) this._destroyFn = destroyFn;
  }
  _readFn;
  _paused = true;
  _destroyed = false;
  _ended = false;
  _closed = false;
  _reading = false;
  _readBuffer = null;
  _encoding = null;
  /**
   * Carries partial characters between chunks — see {@link createStringDecoder}.
   *
   * Decoding each chunk on its own turned every multi-byte character that straddled a 64 KB
   * chunk boundary into two U+FFFDs.
   */
  _decoder = null;
  /** Whether the stream is still readable (not ended or destroyed). */
  readable = true;
  /** The file path this stream reads from (set externally). */
  path = "";
  /** Total bytes read so far. */
  bytesRead = 0;
  /** True until the underlying file descriptor has been opened. */
  pending = true;
  get readableEnded() {
    return this._ended;
  }
  get destroyed() {
    return this._destroyed;
  }
  get closed() {
    return this._closed;
  }
  /** Optional cleanup callback invoked on destroy (e.g. close file handle). */
  _destroyFn = null;
  // ---- Flow control (override on to auto-resume) ----
  _add(event, fn, once, prepend) {
    super._add(event, fn, once, prepend);
    if (event === "data" && this._paused) {
      this.resume();
    }
    return this;
  }
  pause() {
    this._paused = true;
    return this;
  }
  resume() {
    if (this._destroyed || this._ended) return this;
    this._paused = false;
    this._drain();
    return this;
  }
  /**
   * Set the character encoding for data read from this stream.
   * When set, 'data' events emit strings instead of Uint8Array.
   */
  setEncoding(encoding) {
    this._encoding = encoding;
    this._decoder = createStringDecoder(encoding);
    return this;
  }
  /**
   * Non-flowing read — returns the last buffered chunk or null.
   * Node.js has a complex buffer system; we keep it simple here.
   */
  read(_size) {
    const buf = this._readBuffer;
    this._readBuffer = null;
    return buf;
  }
  /** Destroy the stream, optionally with an error. */
  destroy(err) {
    if (this._destroyed) return this;
    this._destroyed = true;
    this.readable = false;
    if (err) {
      this.emit("error", err);
    }
    if (this._destroyFn) {
      this._destroyFn().then(
        () => {
          this._closed = true;
          this.emit("close");
        },
        () => {
          this._closed = true;
          this.emit("close");
        }
      );
    } else {
      this._closed = true;
      this.emit("close");
    }
    return this;
  }
  // ---- pipe ----
  pipe(dest) {
    if (isNodeWritableInstance(dest)) {
      this.on("data", (chunk) => {
        dest.write(chunk);
      });
      this.on("end", () => {
        if (typeof dest.end === "function") {
          dest.end();
        }
      });
      this.on("error", (err) => {
        if (typeof dest.destroy === "function") {
          dest.destroy(err);
        }
      });
    } else {
      const writer = dest.getWriter();
      this.on("data", (chunk) => {
        writer.write(chunk);
      });
      this.on("end", () => {
        writer.close();
      });
      this.on("error", (err) => {
        writer.abort(err);
      });
    }
    if (this._paused) {
      this.resume();
    }
    return dest;
  }
  // ---- Internal ----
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
  async *[Symbol.asyncIterator]() {
    const queue = [];
    let ended = false;
    let failure = null;
    let wake = null;
    const notify = () => {
      const w = wake;
      wake = null;
      w?.();
    };
    const onData = ((chunk) => {
      queue.push(chunk);
      this.pause();
      notify();
    });
    const onEnd = (() => {
      ended = true;
      notify();
    });
    const onError = ((err) => {
      failure = err;
      notify();
    });
    this.on("data", onData);
    this.on("end", onEnd);
    this.on("error", onError);
    this.resume();
    try {
      for (; ; ) {
        if (queue.length > 0) {
          const chunk = queue.shift();
          yield chunk;
          this.resume();
          continue;
        }
        if (failure) throw failure;
        if (ended || this._ended) return;
        await new Promise((resolve2) => {
          wake = resolve2;
        });
      }
    } finally {
      this.off("data", onData);
      this.off("end", onEnd);
      this.off("error", onError);
      if (!this._ended && !this._destroyed) this.destroy();
    }
  }
  async _drain() {
    if (this._reading || this._destroyed || this._ended) return;
    this._reading = true;
    try {
      while (!this._paused && !this._destroyed && !this._ended) {
        const result = await this._readFn();
        if (this._destroyed) break;
        if (result.done || !result.value || result.value.byteLength === 0) {
          this._ended = true;
          this.readable = false;
          if (this._decoder) {
            const tail = this._decoder.end();
            if (tail !== "") this.emit("data", tail);
          }
          this.emit("end");
          this._closed = true;
          this.emit("close");
          break;
        }
        this.bytesRead += result.value.byteLength;
        this._readBuffer = result.value;
        if (this._decoder) {
          const text = this._decoder.write(result.value);
          if (text !== "") this.emit("data", text);
        } else {
          this.emit("data", result.value);
        }
      }
    } catch (err) {
      if (!this._destroyed) {
        this.destroy(err);
      }
    } finally {
      this._reading = false;
    }
  }
};
var NodeWritable = class extends SimpleEventEmitter {
  constructor(path, _writeFn, _closeFn, _defaultEncoding = "utf8") {
    super();
    this._writeFn = _writeFn;
    this._closeFn = _closeFn;
    this._defaultEncoding = _defaultEncoding;
    this.path = path;
  }
  _writeFn;
  _closeFn;
  _defaultEncoding;
  /** Total bytes written so far. */
  bytesWritten = 0;
  /** The file path this stream was created for. */
  path;
  /** Whether this stream is still writable. */
  writable = true;
  /** True until the underlying file descriptor has been opened. */
  pending = true;
  _destroyed = false;
  _finished = false;
  _closed = false;
  _writing = false;
  _corked = false;
  get writableEnded() {
    return this._ending;
  }
  get writableFinished() {
    return this._finished;
  }
  get destroyed() {
    return this._destroyed;
  }
  get closed() {
    return this._closed;
  }
  /**
   * Set synchronously by `end()`, where `_finished` is only set once the queue has drained.
   *
   * Node rejects a write the moment `end()` has been called. Testing `_finished` instead let a
   * late write be accepted and queued, and whether it landed in the file, hit `EBADF`, or wrote
   * past a closed handle depended purely on whether close won the race.
   */
  _ending = false;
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
  _chain = Promise.resolve();
  // -- public API -----------------------------------------------------------
  /**
   * Buffer all writes until `uncork()` is called.
   * In this minimal implementation we only track the flag for compatibility.
   */
  cork() {
    this._corked = true;
  }
  /**
   * Flush buffered writes (clears the cork flag).
   * In this minimal implementation we only track the flag for compatibility.
   */
  uncork() {
    this._corked = false;
  }
  /**
   * Emit `'error'` from inside the internal write chain.
   *
   * `emit('error')` throws when nothing is listening, which is node's rule — but thrown from a
   * `.then` handler it becomes an unhandled *rejection* of this stream's own chain: quieter than
   * node, and it strands the chain. Node raises an uncaught exception instead (verified against a
   * real `Writable`: a failing write with a callback but no `'error'` listener calls the callback
   * and *then* crashes). Rethrowing out of band reproduces that and leaves the chain intact.
   */
  _emitError(err) {
    if (this.listenerCount("error") > 0) {
      this.emit("error", err);
      return;
    }
    setTimeout(() => {
      throw err;
    }, 0);
  }
  write(chunk, encodingOrCb, cb) {
    const callback = typeof encodingOrCb === "function" ? encodingOrCb : cb;
    const encoding = typeof encodingOrCb === "string" ? encodingOrCb : this._defaultEncoding;
    if (this._destroyed || this._finished || this._ending) {
      const err = streamWriteAfterEnd();
      if (callback) callback(err);
      queueMicrotask(() => this._emitError(err));
      return false;
    }
    const data = typeof chunk === "string" ? encodeString(chunk, encoding) : chunk;
    this._writing = true;
    this._chain = this._chain.then(() => this._writeFn(data)).then(
      () => {
        this.bytesWritten += data.byteLength;
        this._writing = false;
        if (callback) callback();
        this.emit("drain");
      },
      (err) => {
        this._writing = false;
        if (callback) callback(err);
        this._emitError(err);
      }
    );
    return true;
  }
  end(chunk, encodingOrCb, cb) {
    let callback;
    let finalChunk;
    let finalEncoding;
    if (typeof chunk === "function") {
      callback = chunk;
      finalChunk = void 0;
    } else {
      finalChunk = chunk;
      if (typeof encodingOrCb === "function") {
        callback = encodingOrCb;
      } else {
        finalEncoding = encodingOrCb;
        callback = cb;
      }
    }
    if (this._finished || this._ending) {
      if (callback) callback();
      return this;
    }
    this.writable = false;
    const finish = () => {
      this._chain.then(() => this._closeFn()).then(() => {
        this._finished = true;
        this.emit("finish");
        this._closed = true;
        this.emit("close");
        if (callback) callback();
      }).catch((err) => {
        if (callback) callback(err);
        this._emitError(err);
      });
    };
    if (finalChunk !== void 0 && finalChunk !== null) {
      this.write(finalChunk, finalEncoding);
    }
    this._ending = true;
    finish();
    return this;
  }
  destroy(err) {
    if (this._destroyed) return this;
    this._destroyed = true;
    this.writable = false;
    this._closeFn().catch(() => {
    }).finally(() => {
      if (err) this.emit("error", err);
      this._closed = true;
      this.emit("close");
    });
    return this;
  }
};
function isNodeWritableInstance(obj) {
  return obj !== null && typeof obj === "object" && typeof obj.write === "function" && !("getWriter" in obj);
}

// src/protocol/opcodes.ts
var OP = {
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
  STATFS: 34
};
var STATUS = {
  // Transport-level failure: a follower→leader round trip was aborted
  // (deadline expired, leader handoff, dead port). Distinct from any
  // filesystem semantic error so callers can recognize "the operation may
  // or may not have been applied" and retry at their own level.
  EIO: 11};
var SAB_OFFSETS = {
  CONTROL: 0,
  // Int32 - signal (0=idle, 1=request, 2=response, 3=chunk, 4=ack)
  TICKET_NEXT: 4,
  // Int32 - fairness lock: next ticket to hand out (fetch-add)
  TICKET_SERVING: 8,
  // Int32 - fairness lock: ticket currently allowed to use the SAB
  OPCODE: 4,
  // (alias of TICKET_NEXT) — op code is carried in the payload
  STATUS: 8,
  // (alias of TICKET_SERVING) — status is carried in the payload
  CHUNK_LEN: 12,
  // Int32 - bytes in this chunk
  TOTAL_LEN: 16,
  // BigUint64 - full data size across all chunks
  CHUNK_IDX: 24,
  // Int32 - 0-based chunk index
  HEARTBEAT: 28,
  // Int32 - liveness counter; the relay worker bumps this ~1×/s
  //         while its event loop is alive (incl. mid-await of a
  //         long op) so a spin-waiting main thread can tell
  //         "slow" from "dead". Never written by the main thread.
  WORK: 32,
  // Int32 - work counter; the relay bumps this as it makes forward progress on
  //         the request in hand (see the OPFS engine's chunked read/write).
  //         HEARTBEAT proves the relay's event loop is alive, which is not the
  //         same thing: in `opfs` mode a spinning page can starve the worker's
  //         storage continuations while its heartbeat timer keeps firing. This
  //         slot is what separates "working" from "alive but getting nowhere",
  //         and it is why a long operation needs no time limit to be safe.
  HEADER_SIZE: 36
  // Data payload starts here
};
var CTRL_INT32S = SAB_OFFSETS.HEADER_SIZE >> 2;
var READY_SAB_SIZE = 4;
var SIGNAL = {
  IDLE: 0,
  REQUEST: 1,
  RESPONSE: 2,
  CHUNK: 3,
  CHUNK_ACK: 4
};
var encoder = new TextEncoder();
new TextDecoder();
function encodeRequest(op, path, flags = 0, data) {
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
function encodeRequestU32(op, path, flags, value) {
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
function decodeResponse(buf) {
  const view = new DataView(buf);
  const status = view.getUint32(0, true);
  const dataLen = view.getUint32(4, true);
  const data = dataLen > 0 ? new Uint8Array(buf, 8, dataLen) : null;
  return { status, data };
}
function encodeTwoPathRequest(op, path1, path2, flags = 0) {
  const path2Bytes = encoder.encode(path2);
  const payload = new Uint8Array(4 + path2Bytes.byteLength);
  const pv = new DataView(payload.buffer);
  pv.setUint32(0, path2Bytes.byteLength, true);
  payload.set(path2Bytes, 4);
  return encodeRequest(op, path1, flags, payload);
}

// src/protocol/fs-lock.ts
var NEXT_INDEX = SAB_OFFSETS.TICKET_NEXT >> 2;
var SERVING_INDEX = SAB_OFFSETS.TICKET_SERVING >> 2;
var SIGNAL_INDEX = SAB_OFFSETS.CONTROL >> 2;
var CAN_WAIT = typeof globalThis.WorkerGlobalScope !== "undefined";
var WAIT_SLICE_MS = 50;
var HOLDER_STUCK_MS = 3e4;
function now() {
  return performance.now();
}
function acquireFsLock(ctrl) {
  const ticket = Atomics.add(ctrl, NEXT_INDEX, 1);
  if (Atomics.load(ctrl, SERVING_INDEX) === ticket) return ticket;
  waitForTurn(ctrl, ticket);
  return ticket;
}
function releaseFsLock(ctrl) {
  Atomics.add(ctrl, SERVING_INDEX, 1);
  Atomics.notify(ctrl, SERVING_INDEX);
}
function waitForTurn(ctrl, ticket) {
  let serving = Atomics.load(ctrl, SERVING_INDEX);
  let sig = Atomics.load(ctrl, SIGNAL_INDEX);
  let progressAt = now();
  while (serving !== ticket) {
    if (CAN_WAIT) {
      Atomics.wait(ctrl, SERVING_INDEX, serving, WAIT_SLICE_MS);
    } else {
      const spinStart = now();
      while (now() - spinStart < WAIT_SLICE_MS && Atomics.load(ctrl, SERVING_INDEX) === serving) {
      }
    }
    const curServing = Atomics.load(ctrl, SERVING_INDEX);
    const curSig = Atomics.load(ctrl, SIGNAL_INDEX);
    if (curServing !== serving || curSig !== sig) {
      serving = curServing;
      sig = curSig;
      progressAt = now();
      continue;
    }
    if (now() - progressAt > HOLDER_STUCK_MS) {
      if (Atomics.compareExchange(ctrl, SERVING_INDEX, serving, serving + 1) === serving) {
        Atomics.store(ctrl, SIGNAL_INDEX, SIGNAL.IDLE);
        Atomics.notify(ctrl, SERVING_INDEX);
      }
      serving = Atomics.load(ctrl, SERVING_INDEX);
      sig = Atomics.load(ctrl, SIGNAL_INDEX);
      progressAt = now();
    }
  }
}

// src/protocol/payloads.ts
function encodeTruncatePayload(len) {
  const buf = new Uint8Array(8);
  new DataView(buf.buffer).setFloat64(0, len, true);
  return buf;
}
function encodeFdPayload(fd) {
  const buf = new Uint8Array(4);
  writeU32(buf, 0, fd);
  return buf;
}
function encodeFreadPayload(fd, length, position) {
  const buf = new Uint8Array(16);
  const dv = new DataView(buf.buffer);
  dv.setUint32(0, fd, true);
  dv.setUint32(4, length, true);
  dv.setFloat64(8, position ?? -1, true);
  return buf;
}
function encodeFwritePayload(fd, position, data) {
  const buf = new Uint8Array(12 + data.byteLength);
  const dv = new DataView(buf.buffer);
  dv.setUint32(0, fd, true);
  dv.setFloat64(4, position ?? -1, true);
  buf.set(data, 12);
  return buf;
}
function encodeFtruncatePayload(fd, len) {
  const buf = new Uint8Array(12);
  const dv = new DataView(buf.buffer);
  dv.setUint32(0, fd, true);
  dv.setFloat64(4, len, true);
  return buf;
}
function writeU32(buf, at, value) {
  buf[at] = value;
  buf[at + 1] = value >>> 8;
  buf[at + 2] = value >>> 16;
  buf[at + 3] = value >>> 24;
}
function toEpochMs(time, name = "time") {
  return toUnixTimestamp(time, name) * 1e3;
}
function toUnixTimestamp(time, name = "time") {
  if (typeof time === "string" && String(Number(time)) === time.trim() && time.trim() !== "") {
    return Number(time);
  }
  if (typeof time === "number" && Number.isFinite(time)) {
    return time < 0 ? Date.now() / 1e3 : time;
  }
  if (time instanceof Date) return time.getTime() / 1e3;
  throw invalidArgType(name, "number | string | Date", time);
}
function writePosition(position) {
  return Number.isSafeInteger(position) && position >= 0 ? position : null;
}

// src/methods/truncate.ts
function toLength(len) {
  if (len === void 0) return 0;
  if (typeof len !== "number") throw invalidArgType("len", "number", len);
  if (!Number.isInteger(len)) throw outOfRange("len", "an integer", len);
  if (!Number.isSafeInteger(len)) throw outOfRange("len", `>= ${Number.MIN_SAFE_INTEGER} && <= ${Number.MAX_SAFE_INTEGER}`, len);
  return Math.max(0, len);
}
function truncateSync(syncRequest, filePath, len = 0) {
  const buf = encodeRequest(OP.TRUNCATE, filePath, 0, encodeTruncatePayload(toLength(len)));
  const { status } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, "truncate", filePath);
}
async function truncate(asyncRequest, filePath, len) {
  const { status } = await asyncRequest(OP.TRUNCATE, filePath, 0, encodeTruncatePayload(toLength(len)));
  if (status !== 0) throw statusToError(status, "truncate", filePath);
}

// src/methods/data-arg.ts
function toWriteData(data, name) {
  if (typeof data === "string" || data instanceof Uint8Array) return data;
  if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  throw invalidArgType(name, "string or an instance of Buffer, TypedArray, or DataView", data);
}
async function toWriteDataAsync(data, options) {
  if (typeof data === "string" || data instanceof Uint8Array || ArrayBuffer.isView(data)) return toWriteData(data, "data");
  if (data === null || typeof data !== "object" || !(Symbol.iterator in data || Symbol.asyncIterator in data)) {
    return toWriteData(data, "data");
  }
  const encoding = (typeof options === "string" ? options : options?.encoding) || "utf8";
  const chunks = [];
  let total = 0;
  for await (const chunk of data) {
    const bytes = chunkBytes(chunk, encoding);
    chunks.push(bytes);
    total += bytes.byteLength;
  }
  if (chunks.length === 1) return chunks[0];
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.byteLength;
  }
  return out;
}
function chunkBytes(chunk, encoding) {
  if (typeof chunk === "string") return encodeString(chunk, encoding);
  if (chunk instanceof Uint8Array) return chunk;
  if (ArrayBuffer.isView(chunk)) return new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength);
  if (chunk instanceof ArrayBuffer || typeof SharedArrayBuffer !== "undefined" && chunk instanceof SharedArrayBuffer) {
    return new Uint8Array(chunk);
  }
  if (chunk instanceof String) return encodeString(chunk.valueOf(), encoding);
  if (chunk !== null && typeof chunk === "object" && typeof chunk.length === "number") {
    return Uint8Array.from(chunk);
  }
  throw invalidArgTypeMessage(
    "The first argument must be of type string or an instance of Buffer, ArrayBuffer, or Array or an Array-like Object",
    chunk
  );
}

// src/methods/mode.ts
var OCTAL_STRING = /^[0-7]+$/;
function parseFileMode(mode, name, def) {
  mode ??= def;
  if (typeof mode === "string") {
    if (!OCTAL_STRING.test(mode)) {
      throw invalidArgValue(name, mode, "must be a 32-bit unsigned integer or an octal string");
    }
    return parseInt(mode, 8);
  }
  if (typeof mode !== "number") throw invalidArgType(name, "number", mode);
  if (!Number.isInteger(mode)) throw outOfRange(name, "an integer", mode);
  if (mode < 0 || mode > 4294967295) throw outOfRange(name, ">= 0 && <= 4294967295", mode);
  return mode;
}
function encodeMode(mode) {
  const buf = new Uint8Array(4);
  buf[0] = mode;
  buf[1] = mode >>> 8;
  buf[2] = mode >>> 16;
  buf[3] = mode >>> 24;
  return buf;
}

// src/vfs/layout.ts
var VFS_MAGIC = 1447449377;
var VFS_VERSION = 1;
var VFS_VERSION_GROWING_INODES = 257;
var VFS_VERSION_GROWING_PATHS = 258;
var DEFAULT_BLOCK_SIZE = 4096;
var DEFAULT_INODE_COUNT = 1e5;
var INODE_SIZE = 64;
var SUPERBLOCK = {
  SIZE: 64,
  MAGIC: 0,
  // uint32 - 0x56465321
  VERSION: 4,
  // uint32
  INODE_COUNT: 8,
  // uint32 - total inodes allocated
  BLOCK_SIZE: 12,
  // uint32 - data block size (default 4096)
  TOTAL_BLOCKS: 16,
  // uint32 - total data blocks
  FREE_BLOCKS: 20,
  // uint32 - available data blocks
  INODE_OFFSET: 24,
  // float64 - byte offset to inode table
  PATH_OFFSET: 32,
  // float64 - byte offset to path table
  DATA_OFFSET: 40,
  // float64 - byte offset to data region
  BITMAP_OFFSET: 48,
  // float64 - byte offset to free block bitmap
  PATH_USED: 56,
  // uint32 - bytes used in path table
  CRC32: 60
  // uint32 - CRC-32 of superblock bytes 0..59.
  //   0 = legacy file written before checksumming existed
  //   (validation skipped; upgraded on next superblock write).
};
var INODE = {
  TYPE: 0,
  // uint8 - 0=free, 1=file, 2=directory, 3=symlink, 4=hard link
  FLAGS: 1,
  // uint8 - 0, or INODE_FLAG_LEFT_OUT
  /**
   * Directories only, and only while a rename is being carried through its contents: the length of
   * the path the directory had. The path itself is still in the path table, at FIRST_BLOCK (a
   * directory owns no blocks; BLOCK_COUNT stays 0, so nothing can take the field for a block run).
   * 0 = no rename pending. See VFSEngine.completeDirectoryMove.
   */
  MOVED_FROM_LENGTH: 2,
  // uint16
  PATH_OFFSET: 4,
  // uint32 - byte offset into path table
  PATH_LENGTH: 8,
  // uint16 - length of path string
  NLINK: 10,
  // uint16 - hard link count
  MODE: 12,
  // uint32 - permissions (e.g. 0o100644)
  SIZE: 16,
  // float64 - file content size in bytes (using f64 for >4GB)
  FIRST_BLOCK: 24,
  // uint32 - index of first data block
  /**
   * Alias of FIRST_BLOCK, used only by INODE_TYPE.HARDLINK entries: the index of
   * the inode this name is a second name for. A hard-link entry owns no data
   * blocks (BLOCK_COUNT is 0 and SIZE is 0), so the field is free to carry the
   * pointer — which is what lets a second name survive a remount without adding
   * a field to the 64-byte record or changing anything an older volume wrote.
   */
  LINK_TARGET: 24,
  // uint32 - HARDLINK only: index of the target inode
  MOVED_FROM: 24,
  // uint32 - DIRECTORY with MOVED_FROM_LENGTH only: offset of its old path
  BLOCK_COUNT: 28,
  // uint32 - number of contiguous data blocks
  MTIME: 32,
  // float64 - last modification time (ms since epoch)
  CTIME: 40,
  // float64 - creation/change time (ms since epoch)
  ATIME: 48,
  // float64 - last access time (ms since epoch)
  UID: 56,
  // uint32 - owner
  GID: 60
  // uint32 - group
};
var INODE_FLAG_LEFT_OUT = 1;
var INODE_TYPE = {
  FREE: 0,
  FILE: 1,
  DIRECTORY: 2,
  SYMLINK: 3,
  HARDLINK: 4
};
var DEFAULT_FILE_MODE = 33188;
var DEFAULT_DIR_MODE = 16877;
var DEFAULT_SYMLINK_MODE = 41471;
var DEFAULT_UMASK = 18;
var S_IFMT = 61440;
var S_IFREG = 32768;
var S_IFDIR = 16384;
var MAX_SYMLINK_DEPTH = 40;
var INITIAL_PATH_TABLE_SIZE = 256 * 1024;
var INITIAL_DATA_BLOCKS = 1024;
var MAX_DATA_BLOCKS = 4e6;
function calculateLayout(inodeCount = DEFAULT_INODE_COUNT, blockSize = DEFAULT_BLOCK_SIZE, totalBlocks = INITIAL_DATA_BLOCKS, maxBlocks = MAX_DATA_BLOCKS) {
  const inodeTableOffset = SUPERBLOCK.SIZE;
  const inodeTableSize = inodeCount * INODE_SIZE;
  const pathTableOffset = inodeTableOffset + inodeTableSize;
  const pathTableSize = INITIAL_PATH_TABLE_SIZE;
  const bitmapOffset = pathTableOffset + pathTableSize;
  const bitmapRegionSize = Math.ceil(maxBlocks / 8);
  const bitmapSize = Math.ceil(totalBlocks / 8);
  const dataOffset = Math.ceil((bitmapOffset + bitmapRegionSize) / blockSize) * blockSize;
  const totalSize = dataOffset + totalBlocks * blockSize;
  return {
    inodeTableOffset,
    inodeTableSize,
    pathTableOffset,
    pathTableSize,
    bitmapOffset,
    bitmapSize,
    bitmapRegionSize,
    dataOffset,
    totalSize,
    totalBlocks
  };
}

// src/stats-classes.ts
var S_IFMT2 = 61440;
var S_IFREG2 = 32768;
var S_IFDIR2 = 16384;
var S_IFLNK = 40960;
var S_IFBLK = 24576;
var S_IFCHR = 8192;
var S_IFIFO = 4096;
var S_IFSOCK = 49152;
var Stats = class {
  dev;
  mode;
  nlink;
  uid;
  gid;
  rdev;
  blksize;
  ino;
  size;
  blocks;
  atimeMs;
  mtimeMs;
  ctimeMs;
  birthtimeMs;
  constructor(dev, mode, nlink, uid, gid, rdev, blksize, ino, size, blocks, atimeMs, mtimeMs, ctimeMs, birthtimeMs) {
    this.dev = dev;
    this.mode = mode;
    this.nlink = nlink;
    this.uid = uid;
    this.gid = gid;
    this.rdev = rdev;
    this.blksize = blksize;
    this.ino = ino;
    this.size = size;
    this.blocks = blocks;
    this.atimeMs = atimeMs;
    this.mtimeMs = mtimeMs;
    this.ctimeMs = ctimeMs;
    this.birthtimeMs = birthtimeMs;
  }
  /** node's own helper name, kept so code that pokes at it behaves the same. */
  _checkModeProperty(type) {
    return (this.mode & S_IFMT2) === type;
  }
  isFile() {
    return this._checkModeProperty(S_IFREG2);
  }
  isDirectory() {
    return this._checkModeProperty(S_IFDIR2);
  }
  isSymbolicLink() {
    return this._checkModeProperty(S_IFLNK);
  }
  isBlockDevice() {
    return this._checkModeProperty(S_IFBLK);
  }
  isCharacterDevice() {
    return this._checkModeProperty(S_IFCHR);
  }
  isFIFO() {
    return this._checkModeProperty(S_IFIFO);
  }
  isSocket() {
    return this._checkModeProperty(S_IFSOCK);
  }
  // Built on first read, then cached — most callers never touch them. Native private fields
  // rather than symbol-keyed properties: a symbol write pushes the object into dictionary mode,
  // which measured slower than the closures it was meant to replace.
  #atime;
  #mtime;
  #ctime;
  #birthtime;
  get atime() {
    return this.#atime ??= new Date(this.atimeMs);
  }
  get mtime() {
    return this.#mtime ??= new Date(this.mtimeMs);
  }
  get ctime() {
    return this.#ctime ??= new Date(this.ctimeMs);
  }
  get birthtime() {
    return this.#birthtime ??= new Date(this.birthtimeMs);
  }
  // Not node's — see the file comment. Kept readable for backward compatibility.
  get atimeNs() {
    return this.atimeMs * 1e6;
  }
  get mtimeNs() {
    return this.mtimeMs * 1e6;
  }
  get ctimeNs() {
    return this.ctimeMs * 1e6;
  }
  get birthtimeNs() {
    return this.birthtimeMs * 1e6;
  }
};
var BigIntStats = class {
  dev;
  mode;
  nlink;
  uid;
  gid;
  rdev;
  blksize;
  ino;
  size;
  blocks;
  atimeMs;
  mtimeMs;
  ctimeMs;
  birthtimeMs;
  atimeNs;
  mtimeNs;
  ctimeNs;
  birthtimeNs;
  constructor(dev, mode, nlink, uid, gid, rdev, blksize, ino, size, blocks, atimeMs, mtimeMs, ctimeMs, birthtimeMs) {
    this.dev = dev;
    this.mode = mode;
    this.nlink = nlink;
    this.uid = uid;
    this.gid = gid;
    this.rdev = rdev;
    this.blksize = blksize;
    this.ino = ino;
    this.size = size;
    this.blocks = blocks;
    this.atimeMs = atimeMs;
    this.mtimeMs = mtimeMs;
    this.ctimeMs = ctimeMs;
    this.birthtimeMs = birthtimeMs;
    this.atimeNs = atimeMs * 1000000n;
    this.mtimeNs = mtimeMs * 1000000n;
    this.ctimeNs = ctimeMs * 1000000n;
    this.birthtimeNs = birthtimeMs * 1000000n;
  }
  _checkModeProperty(type) {
    return (this.mode & BigInt(S_IFMT2)) === BigInt(type);
  }
  isFile() {
    return this._checkModeProperty(S_IFREG2);
  }
  isDirectory() {
    return this._checkModeProperty(S_IFDIR2);
  }
  isSymbolicLink() {
    return this._checkModeProperty(S_IFLNK);
  }
  isBlockDevice() {
    return this._checkModeProperty(S_IFBLK);
  }
  isCharacterDevice() {
    return this._checkModeProperty(S_IFCHR);
  }
  isFIFO() {
    return this._checkModeProperty(S_IFIFO);
  }
  isSocket() {
    return this._checkModeProperty(S_IFSOCK);
  }
  #atime;
  #mtime;
  #ctime;
  #birthtime;
  get atime() {
    return this.#atime ??= new Date(Number(this.atimeMs));
  }
  get mtime() {
    return this.#mtime ??= new Date(Number(this.mtimeMs));
  }
  get ctime() {
    return this.#ctime ??= new Date(Number(this.ctimeMs));
  }
  get birthtime() {
    return this.#birthtime ??= new Date(Number(this.birthtimeMs));
  }
};
var Dirent = class _Dirent {
  name;
  parentPath;
  /**
   * A native private field, not a symbol-keyed property: it stays out of `Object.keys`,
   * `JSON.stringify` and spreads exactly like node's internal type slot, and unlike a symbol it
   * does not push the object into dictionary mode — measured, a symbol here made `Dirent`
   * construction *slower* than the object literal it replaced.
   */
  #type;
  constructor(name, type, parentPath) {
    this.name = name;
    this.parentPath = parentPath;
    this.#type = type;
  }
  /** @deprecated Alias of `parentPath`. Node removed this in v24; kept here for compatibility. */
  get path() {
    return this.parentPath;
  }
  /**
   * The same entry reported under a different parent directory — what recursive `readdir` needs.
   *
   * Copying `isFile`/`isDirectory`/… off the source entry into a new object literal (which is
   * what the recursive walk used to do) only worked while those were per-instance closures. With
   * the predicates on the prototype they read the entry type through `this`, so a bare function
   * reference lands on an object that has no type and reports false for everything.
   */
  withParentPath(parentPath) {
    return new _Dirent(this.name, this.#type, parentPath);
  }
  /** Return a copy of this entry with a re-encoded or buffer `name` (e.g. `encoding: 'buffer'`). */
  withName(name) {
    return new _Dirent(name, this.#type, this.parentPath);
  }
  isFile() {
    return this.#type === INODE_TYPE.FILE;
  }
  isDirectory() {
    return this.#type === INODE_TYPE.DIRECTORY;
  }
  isSymbolicLink() {
    return this.#type === INODE_TYPE.SYMLINK;
  }
  isBlockDevice() {
    return false;
  }
  isCharacterDevice() {
    return false;
  }
  isFIFO() {
    return false;
  }
  isSocket() {
    return false;
  }
};

// src/stats.ts
function decodeStats(data) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  view.getUint8(0);
  const mode = view.getUint32(1, true);
  const size = view.getFloat64(5, true);
  const mtimeMs = view.getFloat64(13, true);
  const ctimeMs = view.getFloat64(21, true);
  const atimeMs = view.getFloat64(29, true);
  const uid = view.getUint32(37, true);
  const gid = view.getUint32(41, true);
  const ino = view.getUint32(45, true);
  const nlink = data.byteLength >= 53 ? view.getUint32(49, true) : 1;
  return new Stats(
    1,
    mode,
    nlink,
    uid,
    gid,
    0,
    4096,
    ino,
    size,
    Math.ceil(size / 512),
    atimeMs,
    mtimeMs,
    ctimeMs,
    ctimeMs
  );
}
function decodeStatsBigInt(data) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  view.getUint8(0);
  const mode = view.getUint32(1, true);
  const size = view.getFloat64(5, true);
  const mtimeMs = view.getFloat64(13, true);
  const ctimeMs = view.getFloat64(21, true);
  const atimeMs = view.getFloat64(29, true);
  const uid = view.getUint32(37, true);
  const gid = view.getUint32(41, true);
  const ino = view.getUint32(45, true);
  const nlink = data.byteLength >= 53 ? view.getUint32(49, true) : 1;
  return new BigIntStats(
    1n,
    BigInt(mode),
    BigInt(nlink),
    BigInt(uid),
    BigInt(gid),
    0n,
    4096n,
    BigInt(ino),
    BigInt(Math.trunc(size)),
    BigInt(Math.ceil(size / 512)),
    BigInt(Math.trunc(atimeMs)),
    BigInt(Math.trunc(mtimeMs)),
    BigInt(Math.trunc(ctimeMs)),
    BigInt(Math.trunc(ctimeMs))
  );
}
function decodeDirents(data, parentPath = "") {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const count = view.getUint32(0, true);
  const decoder9 = new TextDecoder();
  const entries = [];
  let offset = 4;
  for (let i = 0; i < count; i++) {
    const nameLen = view.getUint16(offset, true);
    offset += 2;
    const name = decoder9.decode(data.subarray(offset, offset + nameLen));
    offset += nameLen;
    const type = data[offset++];
    entries.push(new Dirent(name, type, parentPath));
  }
  return entries;
}
function decodeNames(data) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const count = view.getUint32(0, true);
  const decoder9 = new TextDecoder();
  const names = [];
  let offset = 4;
  for (let i = 0; i < count; i++) {
    const nameLen = view.getUint16(offset, true);
    offset += 2;
    names.push(decoder9.decode(data.subarray(offset, offset + nameLen)));
    offset += nameLen;
  }
  return names;
}

// src/handle-streams.ts
function byteBudget(start, end) {
  return end === void 0 ? Infinity : end - (start ?? 0) + 1;
}
function readStreamFromHandle(source, options) {
  const opts = typeof options === "string" ? { encoding: options } : options;
  const start = opts?.start;
  if (start !== void 0 && opts?.end !== void 0 && start > opts.end) {
    throw outOfRange("start", `<= "end" (here: ${opts.end})`, start);
  }
  const highWaterMark = opts?.highWaterMark ?? 64 * 1024;
  let position = start ?? (source.followCursor ? void 0 : 0);
  let remaining = byteBudget(start, opts?.end);
  let handle = null;
  let finished = false;
  const cleanup = async () => {
    if (handle && source.autoClose) {
      try {
        await handle.close();
      } catch {
      }
    }
    handle = null;
  };
  const readFn = async () => {
    if (finished) return { done: true };
    if (!handle) {
      handle = await source.acquire();
      stream.pending = false;
    }
    const readLen = Math.min(highWaterMark, remaining);
    if (readLen <= 0) {
      finished = true;
      await cleanup();
      return { done: true };
    }
    const buffer = new Uint8Array(readLen);
    const { bytesRead } = await handle.read(buffer, 0, readLen, position ?? null);
    if (bytesRead === 0) {
      finished = true;
      await cleanup();
      return { done: true };
    }
    if (position !== void 0) position += bytesRead;
    remaining -= bytesRead;
    if (remaining <= 0) {
      finished = true;
      await cleanup();
    }
    return { done: false, value: buffer.subarray(0, bytesRead) };
  };
  const stream = new NodeReadable(readFn, cleanup);
  stream.path = source.path;
  if (opts?.encoding) stream.setEncoding(opts.encoding);
  return stream;
}
function writeStreamFromHandle(source, options) {
  const opts = typeof options === "string" ? { encoding: options } : options;
  let position = opts?.start ?? (source.followCursor ? void 0 : 0);
  let handle = null;
  let stream;
  const writeFn = async (chunk) => {
    if (!handle) {
      handle = await source.acquire();
      stream.pending = false;
    }
    const { bytesWritten } = await handle.write(chunk, 0, chunk.byteLength, position ?? null);
    if (position !== void 0) position += bytesWritten;
  };
  const closeFn = async () => {
    if (!handle) return;
    if (opts?.flush) await handle.sync();
    if (source.autoClose) await handle.close();
    handle = null;
  };
  stream = new NodeWritable(source.path, writeFn, closeFn, opts?.encoding ?? "utf8");
  return stream;
}
async function* linesFromStream(stream) {
  const decoder9 = new TextDecoder();
  let carry = "";
  for await (const chunk of stream) {
    carry += typeof chunk === "string" ? chunk : decoder9.decode(chunk, { stream: true });
    let nl = carry.indexOf("\n");
    while (nl !== -1) {
      const line = carry.slice(0, nl);
      yield line.endsWith("\r") ? line.slice(0, -1) : line;
      carry = carry.slice(nl + 1);
      nl = carry.indexOf("\n");
    }
  }
  carry += decoder9.decode();
  if (carry.length > 0) yield carry.endsWith("\r") ? carry.slice(0, -1) : carry;
}
function webStreamFromHandle(source, highWaterMark = 64 * 1024) {
  let handle = null;
  let position = source.followCursor ? void 0 : 0;
  return new ReadableStream({
    async pull(controller) {
      if (!handle) handle = await source.acquire();
      const buffer = new Uint8Array(highWaterMark);
      const { bytesRead } = await handle.read(buffer, 0, highWaterMark, position ?? null);
      if (bytesRead === 0) {
        controller.close();
        if (source.autoClose) {
          try {
            await handle.close();
          } catch {
          }
        }
        handle = null;
        return;
      }
      if (position !== void 0) position += bytesRead;
      controller.enqueue(buffer.subarray(0, bytesRead));
    },
    async cancel() {
      if (handle && source.autoClose) {
        try {
          await handle.close();
        } catch {
        }
      }
      handle = null;
    }
  });
}

// src/constants.ts
var constants = {
  // File access constants
  F_OK: 0,
  R_OK: 4,
  W_OK: 2,
  X_OK: 1,
  // File copy constants
  COPYFILE_EXCL: 1,
  COPYFILE_FICLONE: 2,
  COPYFILE_FICLONE_FORCE: 4,
  // File open constants
  O_RDONLY: 0,
  O_WRONLY: 1,
  O_RDWR: 2,
  O_CREAT: 64,
  O_EXCL: 128,
  O_TRUNC: 512,
  O_APPEND: 1024,
  O_NOCTTY: 256,
  O_NONBLOCK: 2048,
  O_SYNC: 4096,
  O_DSYNC: 4096,
  O_DIRECTORY: 65536,
  O_NOFOLLOW: 131072,
  O_NOATIME: 262144,
  // File type constants
  S_IFMT: 61440,
  S_IFREG: 32768,
  S_IFDIR: 16384,
  S_IFCHR: 8192,
  S_IFBLK: 24576,
  S_IFIFO: 4096,
  S_IFLNK: 40960,
  S_IFSOCK: 49152,
  // File mode constants
  S_IRWXU: 448,
  S_IRUSR: 256,
  S_IWUSR: 128,
  S_IXUSR: 64,
  S_IRWXG: 56,
  S_IRGRP: 32,
  S_IWGRP: 16,
  S_IXGRP: 8,
  S_IRWXO: 7,
  S_IROTH: 4,
  S_IWOTH: 2,
  S_IXOTH: 1,
  // ---- libuv-level constants Node re-exports ----
  //
  // Node exposes libuv's own numbering on `fs.constants`, and the `UV_DIRENT_*` set is the part
  // real code reads: a `Dirent`'s type is one of these numbers, so anything comparing types
  // numerically rather than calling `isFile()`/`isDirectory()` needs them to exist. The rest are
  // included for completeness, with the values taken from a live `node:fs`.
  UV_DIRENT_UNKNOWN: 0,
  UV_DIRENT_FILE: 1,
  UV_DIRENT_DIR: 2,
  UV_DIRENT_LINK: 3,
  UV_DIRENT_FIFO: 4,
  UV_DIRENT_SOCKET: 5,
  UV_DIRENT_CHAR: 6,
  UV_DIRENT_BLOCK: 7,
  // Windows-only in Node; defined so a cross-platform `constants.X` read does not come back
  // `undefined` and silently change a bitmask.
  UV_FS_SYMLINK_DIR: 1,
  UV_FS_SYMLINK_JUNCTION: 2,
  UV_FS_O_FILEMAP: 0,
  // macOS-only in Node. We have no O_SYMLINK behaviour to offer, but the value is here so the
  // flag can be tested for rather than crashing on a missing property.
  O_SYMLINK: 2097152,
  // The `UV_`-prefixed spellings of the copyfile flags; identical values to `COPYFILE_*` above.
  UV_FS_COPYFILE_EXCL: 1,
  UV_FS_COPYFILE_FICLONE: 2,
  UV_FS_COPYFILE_FICLONE_FORCE: 4
};

// src/methods/open.ts
var encoder2 = new TextEncoder();
new TextDecoder();
function parseFlags(flags) {
  const { O_RDONLY, O_RDWR, O_WRONLY, O_CREAT, O_TRUNC, O_APPEND, O_EXCL } = constants;
  switch (flags) {
    case "r":
      return O_RDONLY;
    case "rs":
      return O_RDONLY;
    // O_SYNC — see above
    case "r+":
      return O_RDWR;
    case "rs+":
      return O_RDWR;
    case "w":
      return O_WRONLY | O_CREAT | O_TRUNC;
    case "wx":
      return O_WRONLY | O_CREAT | O_TRUNC | O_EXCL;
    case "w+":
      return O_RDWR | O_CREAT | O_TRUNC;
    case "wx+":
      return O_RDWR | O_CREAT | O_TRUNC | O_EXCL;
    case "a":
      return O_WRONLY | O_CREAT | O_APPEND;
    case "ax":
      return O_WRONLY | O_CREAT | O_APPEND | O_EXCL;
    case "as":
      return O_WRONLY | O_CREAT | O_APPEND;
    case "a+":
      return O_RDWR | O_CREAT | O_APPEND;
    case "ax+":
      return O_RDWR | O_CREAT | O_APPEND | O_EXCL;
    case "as+":
      return O_RDWR | O_CREAT | O_APPEND;
    default:
      throw invalidArgValue("flags", flags, "is invalid");
  }
}
var DEFAULT_OPEN_MODE = 438;
function resolveOpenMode(mode) {
  return mode === void 0 ? DEFAULT_OPEN_MODE : parseFileMode(mode, "mode");
}
function openSync(syncRequest, filePath, flags = "r", mode) {
  const numFlags = typeof flags === "string" ? parseFlags(flags) : flags;
  const buf = encodeRequestU32(OP.OPEN, filePath, numFlags, resolveOpenMode(mode));
  const { status, data } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, "open", filePath);
  return new DataView(data.buffer, data.byteOffset, data.byteLength).getUint32(0, true);
}
function closeSync(syncRequest, fd) {
  const buf = encodeRequest(OP.CLOSE, "", 0, encodeFdPayload(fd));
  const { status } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, "close", String(fd));
}
function validateBufferRange(bufferLen, rawOffset, rawLength) {
  const offset = rawOffset === void 0 || rawOffset === null ? 0 : rawOffset;
  if (typeof offset !== "number") throw invalidArgType("offset", "number", offset);
  if (!Number.isInteger(offset) || offset < 0 || offset > bufferLen) {
    throw outOfRange("offset", `>= 0 && <= ${bufferLen}`, offset);
  }
  const maxLen = bufferLen - offset;
  const length = rawLength === void 0 || rawLength === null ? maxLen : rawLength;
  if (typeof length !== "number") throw invalidArgType("length", "number", length);
  if (!Number.isInteger(length) || length < 0 || length > maxLen) {
    throw outOfRange("length", `>= 0 && <= ${maxLen}`, length);
  }
  return { offset, length };
}
function validateReadWritePosition(rawPos) {
  if (rawPos === void 0 || rawPos === null) return null;
  if (typeof rawPos === "bigint") {
    if (rawPos < -1n || rawPos > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw outOfRange("position", `>= -1 && <= ${Number.MAX_SAFE_INTEGER}`, rawPos);
    }
    return rawPos === -1n ? null : Number(rawPos);
  }
  if (typeof rawPos !== "number") throw invalidArgType("position", "number or bigint", rawPos);
  if (!Number.isInteger(rawPos) || rawPos < -1 || !Number.isSafeInteger(rawPos)) {
    throw outOfRange("position", `>= -1 && <= ${Number.MAX_SAFE_INTEGER}`, rawPos);
  }
  return rawPos === -1 ? null : rawPos;
}
function readSync(syncRequest, fd, bufferOrOptions, offsetOrOptions, length, position) {
  let buffer;
  let rawOff, rawLen, rawPos;
  if (bufferOrOptions instanceof Uint8Array) {
    buffer = bufferOrOptions;
    if (offsetOrOptions != null && typeof offsetOrOptions === "object") {
      rawOff = offsetOrOptions.offset;
      rawLen = offsetOrOptions.length;
      rawPos = offsetOrOptions.position;
    } else {
      rawOff = offsetOrOptions;
      rawLen = length;
      rawPos = position;
    }
  } else {
    buffer = bufferOrOptions.buffer;
    rawOff = bufferOrOptions.offset;
    rawLen = bufferOrOptions.length;
    rawPos = bufferOrOptions.position;
  }
  const { offset: off, length: len } = validateBufferRange(buffer.byteLength, rawOff, rawLen);
  const pos = validateReadWritePosition(rawPos);
  if (len === 0) return 0;
  const buf = encodeRequest(OP.FREAD, "", 0, encodeFreadPayload(fd, len, pos));
  const { status, data } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, "read", String(fd));
  if (data) {
    buffer.set(data.subarray(0, Math.min(data.byteLength, len)), off);
    return data.byteLength;
  }
  return 0;
}
function writeSyncFd(syncRequest, fd, bufferOrString, offsetOrPositionOrOptions, lengthOrEncoding, position) {
  let writeData;
  let pos;
  if (typeof bufferOrString === "string") {
    writeData = encoder2.encode(bufferOrString);
    pos = writePosition(offsetOrPositionOrOptions);
  } else if (offsetOrPositionOrOptions != null && typeof offsetOrPositionOrOptions === "object") {
    const { offset, length } = validateBufferRange(
      bufferOrString.byteLength,
      offsetOrPositionOrOptions.offset,
      offsetOrPositionOrOptions.length
    );
    pos = writePosition(offsetOrPositionOrOptions.position);
    writeData = bufferOrString.subarray(offset, offset + length);
  } else {
    const { offset, length } = validateBufferRange(
      bufferOrString.byteLength,
      offsetOrPositionOrOptions,
      lengthOrEncoding
    );
    pos = writePosition(position);
    writeData = bufferOrString.subarray(offset, offset + length);
  }
  const buf = encodeRequest(OP.FWRITE, "", 0, encodeFwritePayload(fd, pos, writeData));
  const { status, data } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, "write", String(fd));
  return data ? new DataView(data.buffer, data.byteOffset, data.byteLength).getUint32(0, true) : 0;
}
function fstatSync(syncRequest, fd, options) {
  const buf = encodeRequest(OP.FSTAT, "", 0, encodeFdPayload(fd));
  const { status, data } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, "fstat", String(fd));
  return options?.bigint ? decodeStatsBigInt(data) : decodeStats(data);
}
function ftruncateSync(syncRequest, fd, len = 0) {
  const buf = encodeRequest(OP.FTRUNCATE, "", 0, encodeFtruncatePayload(fd, toLength(len)));
  const { status } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, "ftruncate", String(fd));
}
function fdatasyncSync(syncRequest, fd, syscall = "fdatasync") {
  const buf = encodeRequest(OP.FSYNC, "", 0, encodeFdPayload(fd));
  const { status } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, syscall, String(fd));
}
async function open(asyncRequest, filePath, flags, mode) {
  const numFlags = typeof flags === "string" ? parseFlags(flags ?? "r") : flags ?? 0;
  const { status, data } = await asyncRequest(OP.OPEN, filePath, numFlags, encodeMode(resolveOpenMode(mode)));
  if (status !== 0) throw statusToError(status, "open", filePath);
  const fd = new DataView(data.buffer, data.byteOffset, data.byteLength).getUint32(0, true);
  return createFileHandle(fd, asyncRequest);
}
function createFileHandle(fd, asyncRequest) {
  const events = new SimpleEventEmitter();
  let closed = false;
  let webStreamLocked = false;
  const handle = {
    fd,
    async read(bufferOrOptions, offsetOrOptions, length, position) {
      let buffer;
      let off, len, pos;
      if (bufferOrOptions === void 0) {
        buffer = new Uint8Array(16384);
        off = 0;
        len = buffer.byteLength;
        pos = null;
      } else if (bufferOrOptions instanceof Uint8Array) {
        buffer = bufferOrOptions;
        if (offsetOrOptions != null && typeof offsetOrOptions === "object") {
          off = offsetOrOptions.offset ?? 0;
          len = offsetOrOptions.length ?? Math.max(0, buffer.byteLength - off);
          pos = offsetOrOptions.position ?? null;
        } else {
          off = offsetOrOptions ?? 0;
          len = length ?? Math.max(0, buffer.byteLength - off);
          pos = position ?? null;
        }
      } else {
        buffer = bufferOrOptions.buffer ?? new Uint8Array(16384);
        off = bufferOrOptions.offset ?? 0;
        len = bufferOrOptions.length ?? Math.max(0, buffer.byteLength - off);
        pos = bufferOrOptions.position ?? null;
      }
      const curFd = handle.fd;
      const { status, data } = await asyncRequest(OP.FREAD, "", 0, null, void 0, { fd: curFd, length: len, position: pos ?? -1 });
      if (status !== 0) throw statusToError(status, "read", String(curFd));
      const bytesRead = data ? data.byteLength : 0;
      if (data) buffer.set(data.subarray(0, Math.min(bytesRead, len)), off);
      return { bytesRead, buffer };
    },
    async write(bufferOrString, offsetOrPositionOrOptions, lengthOrEncoding, position) {
      bufferOrString = toWriteData(bufferOrString, "buffer");
      let writeData;
      let pos;
      let resultBuffer;
      if (typeof bufferOrString === "string") {
        resultBuffer = encoder2.encode(bufferOrString);
        writeData = resultBuffer;
        pos = offsetOrPositionOrOptions != null && typeof offsetOrPositionOrOptions === "number" ? offsetOrPositionOrOptions : -1;
      } else if (offsetOrPositionOrOptions != null && typeof offsetOrPositionOrOptions === "object") {
        resultBuffer = bufferOrString;
        const offset = offsetOrPositionOrOptions.offset ?? 0;
        const length = offsetOrPositionOrOptions.length ?? bufferOrString.byteLength;
        pos = offsetOrPositionOrOptions.position != null ? offsetOrPositionOrOptions.position : -1;
        writeData = bufferOrString.subarray(offset, offset + length);
      } else {
        resultBuffer = bufferOrString;
        const offset = offsetOrPositionOrOptions ?? 0;
        const length = lengthOrEncoding != null ? lengthOrEncoding : bufferOrString.byteLength;
        pos = position != null ? position : -1;
        writeData = bufferOrString.subarray(offset, offset + length);
      }
      const { status, data } = await asyncRequest(OP.FWRITE, "", 0, null, void 0, { fd, data: writeData, position: pos });
      if (status !== 0) throw statusToError(status, "write", String(fd));
      const bytesWritten = data ? new DataView(data.buffer, data.byteOffset, data.byteLength).getUint32(0, true) : 0;
      return { bytesWritten, buffer: resultBuffer };
    },
    async readv(buffers, position) {
      let totalRead = 0;
      let pos = position ?? null;
      for (const buf of buffers) {
        const { bytesRead } = await this.read(buf, 0, buf.byteLength, pos);
        totalRead += bytesRead;
        if (pos !== null) pos += bytesRead;
        if (bytesRead < buf.byteLength) break;
      }
      return { bytesRead: totalRead, buffers };
    },
    async writev(buffers, position) {
      let totalWritten = 0;
      let pos = writePosition(position);
      for (const buf of buffers) {
        const { bytesWritten } = await this.write(buf, 0, buf.byteLength, pos);
        totalWritten += bytesWritten;
        if (pos !== null) pos += bytesWritten;
      }
      return { bytesWritten: totalWritten, buffers };
    },
    async readFile(options) {
      const encoding = typeof options === "string" ? options : options?.encoding;
      const { status, data } = await asyncRequest(OP.FREAD, "", 0, null, void 0, { fd, length: Number.MAX_SAFE_INTEGER, position: -1 });
      if (status !== 0) throw statusToError(status, "read", String(fd));
      const result = data ?? new Uint8Array(0);
      if (encoding) return decodeBuffer(result, encoding);
      return result;
    },
    async writeFile(data, options) {
      if (typeof data !== "string" && !(data instanceof Uint8Array)) data = await toWriteDataAsync(data, options);
      const encoding = typeof options === "string" ? options : options?.encoding;
      const encoded = typeof data === "string" ? encoding ? encodeString(data, encoding) : encoder2.encode(data) : data;
      const { status } = await asyncRequest(OP.FWRITE, "", 0, null, void 0, { fd, data: encoded, position: -1 });
      if (status !== 0) throw statusToError(status, "write", String(fd));
    },
    async truncate(len = 0) {
      const { status } = await asyncRequest(OP.FTRUNCATE, "", 0, null, void 0, { fd, length: toLength(len) });
      if (status !== 0) throw statusToError(status, "ftruncate", String(fd));
    },
    async stat(options) {
      const curFd = handle.fd;
      const { status, data } = await asyncRequest(OP.FSTAT, "", 0, null, void 0, { fd: curFd });
      if (status !== 0) throw statusToError(status, "fstat", String(curFd));
      return options?.bigint ? decodeStatsBigInt(data) : decodeStats(data);
    },
    /**
     * In Node this is a documented **alias of `writeFile`** — the appending comes from opening
     * with `'a'` (O_APPEND), not from the method. Seeking to end-of-file here made
     * `handle.appendFile()` on an `'r+'` handle write past the cursor, where Node overwrites at
     * it, and cost an extra `fstat` round-trip per call.
     */
    async appendFile(data, options) {
      if (typeof data !== "string" && !(data instanceof Uint8Array)) data = await toWriteDataAsync(data, options);
      return this.writeFile(data, options);
    },
    async chmod(mode) {
      const payload = new Uint8Array(8);
      const dv = new DataView(payload.buffer);
      dv.setUint32(0, fd, true);
      dv.setUint32(4, mode, true);
      const { status } = await asyncRequest(OP.FCHMOD, "", 0, payload);
      if (status !== 0) throw statusToError(status, "fchmod", String(fd));
    },
    async chown(uid, gid) {
      const payload = new Uint8Array(12);
      const dv = new DataView(payload.buffer);
      dv.setUint32(0, fd, true);
      dv.setUint32(4, uid, true);
      dv.setUint32(8, gid, true);
      const { status } = await asyncRequest(OP.FCHOWN, "", 0, payload);
      if (status !== 0) throw statusToError(status, "fchown", String(fd));
    },
    async utimes(atime, mtime) {
      const payload = new Uint8Array(24);
      const dv = new DataView(payload.buffer);
      dv.setUint32(0, fd, true);
      dv.setFloat64(8, toEpochMs(atime, "atime"), true);
      dv.setFloat64(16, toEpochMs(mtime, "mtime"), true);
      const { status } = await asyncRequest(OP.FUTIMES, "", 0, payload);
      if (status !== 0) throw statusToError(status, "futimes", String(fd));
    },
    async sync() {
      const { status } = await asyncRequest(OP.FSYNC, "", 0, null, void 0, { fd });
      if (status !== 0) throw statusToError(status, "fsync", String(fd));
    },
    async datasync() {
      const { status } = await asyncRequest(OP.FSYNC, "", 0, null, void 0, { fd });
      if (status !== 0) throw statusToError(status, "fdatasync", String(fd));
    },
    async close() {
      if (closed) return;
      closed = true;
      const prevFd = handle.fd;
      handle.fd = -1;
      const { status } = await asyncRequest(OP.CLOSE, "", 0, null, void 0, { fd: prevFd });
      if (status !== 0) throw statusToError(status, "close", String(prevFd));
      events.emit("close");
    },
    [Symbol.asyncDispose]() {
      return this.close();
    },
    // ---- Streams over this handle ----
    //
    // All four were missing. A stream built from a handle **owns** it: node closes the handle
    // when the stream ends, so `handle.stat()` afterwards is EBADF. `autoClose: false` opts out.
    // The machinery is shared with `fs.createReadStream`/`createWriteStream` so the two cannot
    // drift — see [handle-streams.ts](../handle-streams.ts).
    createReadStream(options) {
      return readStreamFromHandle(handleSource(options), options);
    },
    createWriteStream(options) {
      return writeStreamFromHandle(handleSource(options), options);
    },
    readLines(options) {
      return linesFromStream(readStreamFromHandle(handleSource(options), options));
    },
    readableWebStream(_options) {
      if (webStreamLocked) throw invalidState("The FileHandle is locked");
      webStreamLocked = true;
      return webStreamFromHandle(handleSource(void 0));
    },
    // ---- EventEmitter surface ----
    //
    // All of it, not the five methods this used to forward. Node's `FileHandle` is a real
    // `EventEmitter`, so code that keeps a handle around and calls `removeAllListeners()` on
    // teardown, or `listenerCount('close')` to decide whether to wire something up, hits an
    // "is not a function" on a partial implementation — and the missing ones were the
    // housekeeping methods, which is exactly what long-lived objects use.
    on(event, listener) {
      events.on(event, listener);
      return this;
    },
    addListener(event, listener) {
      events.on(event, listener);
      return this;
    },
    once(event, listener) {
      events.once(event, listener);
      return this;
    },
    off(event, listener) {
      events.off(event, listener);
      return this;
    },
    removeListener(event, listener) {
      events.off(event, listener);
      return this;
    },
    removeAllListeners(event) {
      events.removeAllListeners(event);
      return this;
    },
    prependListener(event, listener) {
      events.prependListener(event, listener);
      return this;
    },
    prependOnceListener(event, listener) {
      events.prependOnceListener(event, listener);
      return this;
    },
    listeners(event) {
      return events.rawListeners(event);
    },
    rawListeners(event) {
      return events.rawListeners(event);
    },
    listenerCount(event) {
      return events.listenerCount(event);
    },
    eventNames() {
      return events.eventNames();
    },
    // Node caps listeners per emitter and warns past the limit. There is no limit here — a
    // handle emits one event, `'close'` — so these keep the shape without inventing a cap.
    setMaxListeners(_n) {
      return this;
    },
    getMaxListeners() {
      return 0;
    },
    emit(event, ...args) {
      return events.emit(event, ...args);
    }
  };
  function handleSource(options) {
    const opts = typeof options === "string" ? void 0 : options;
    return {
      acquire: async () => handle,
      autoClose: opts?.autoClose !== false,
      path: "",
      // node reports no path for a handle-backed stream
      followCursor: true
    };
  }
  return handle;
}

// src/methods/fd-arg.ts
var INT32_MIN = -2147483648;
var INT32_MAX = 2147483647;
function isFdArg(p) {
  return typeof p === "number" && Number.isInteger(p) && p >= INT32_MIN && p <= INT32_MAX;
}
function validateFdArg(fd) {
  if (fd < 0) throw outOfRange("fd", `>= 0 && <= ${INT32_MAX}`, fd);
  return fd;
}
function isFileHandle(p) {
  return typeof p === "object" && p !== null && typeof p.fd === "number" && typeof p.readFile === "function" && typeof p.writeFile === "function";
}

// src/methods/readFile.ts
new TextDecoder();
var TO_EOF = 4294967295;
function readFileFdSync(syncRequest, fd, options) {
  validateFdArg(fd);
  const encoding = typeof options === "string" ? options : options?.encoding;
  const signal = typeof options === "string" ? void 0 : options?.signal;
  if (signal?.aborted) throw abortError();
  const buf = encodeRequest(OP.FREAD, "", 0, encodeFreadPayload(fd, TO_EOF, null));
  const { status, data } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, "read", String(fd));
  const result = data ?? new Uint8Array(0);
  return encoding ? decodeBuffer(result, encoding) : result;
}
async function readFileFd(asyncRequest, fd, options) {
  validateFdArg(fd);
  const signal = typeof options === "string" ? void 0 : options?.signal;
  if (signal?.aborted) throw abortError();
  const result = await createFileHandle(fd, asyncRequest).readFile(options);
  if (signal?.aborted) throw abortError();
  return result;
}
function readFileSync(syncRequest, filePath, options) {
  const encoding = typeof options === "string" ? options : options?.encoding;
  const flag = typeof options === "string" ? void 0 : options?.flag;
  const signal = typeof options === "string" ? void 0 : options?.signal;
  if (signal?.aborted) {
    throw abortError();
  }
  if (!flag || flag === "r") {
    const buf = encodeRequest(OP.READ, filePath);
    const { status, data } = syncRequest(buf);
    if (status !== 0) throw statusToError(status, "read", filePath);
    const result = data ?? new Uint8Array(0);
    if (encoding) return decodeBuffer(result, encoding);
    return result;
  }
  const fd = openSync(syncRequest, filePath, flag);
  try {
    const chunks = [];
    let totalRead = 0;
    const chunkSize = 64 * 1024;
    while (true) {
      const chunk = new Uint8Array(chunkSize);
      const bytesRead = readSync(syncRequest, fd, chunk, 0, chunkSize, totalRead);
      if (bytesRead === 0) break;
      chunks.push(chunk.subarray(0, bytesRead));
      totalRead += bytesRead;
      if (bytesRead < chunkSize) break;
    }
    let result;
    if (chunks.length === 0) {
      result = new Uint8Array(0);
    } else if (chunks.length === 1) {
      result = chunks[0];
    } else {
      result = new Uint8Array(totalRead);
      let offset = 0;
      for (const chunk of chunks) {
        result.set(chunk, offset);
        offset += chunk.byteLength;
      }
    }
    if (encoding) return decodeBuffer(result, encoding);
    return result;
  } finally {
    closeSync(syncRequest, fd);
  }
}
async function readFile(asyncRequest, filePath, options) {
  const encoding = typeof options === "string" ? options : options?.encoding;
  const flag = typeof options === "string" ? void 0 : options?.flag;
  const signal = typeof options === "string" ? void 0 : options?.signal;
  if (signal?.aborted) {
    throw abortError();
  }
  if (!flag || flag === "r") {
    const { status, data } = await asyncRequest(OP.READ, filePath);
    if (signal?.aborted) throw abortError();
    if (status !== 0) throw statusToError(status, "read", filePath);
    const result = data ?? new Uint8Array(0);
    if (encoding) return decodeBuffer(result, encoding);
    return result;
  }
  const handle = await open(asyncRequest, filePath, flag);
  try {
    const result = await handle.readFile(encoding ? encoding : void 0);
    if (signal?.aborted) throw abortError();
    return result;
  } finally {
    await handle.close();
  }
}

// src/methods/writeFile.ts
var encoder3 = new TextEncoder();
function encodeData(data, encoding) {
  if (typeof data !== "string") return data;
  return encoding ? encodeString(data, encoding) : encoder3.encode(data);
}
function writeFileFdSync(syncRequest, fd, data, options) {
  validateFdArg(fd);
  const opts = typeof options === "string" ? { encoding: options } : options;
  if (opts?.signal?.aborted) throw abortError();
  const encoded = encodeData(data, opts?.encoding);
  writeSyncFd(syncRequest, fd, encoded, 0, encoded.byteLength, null);
  if (opts?.flush === true) fdatasyncSync(syncRequest, fd);
}
async function writeFileFd(asyncRequest, fd, data, options) {
  validateFdArg(fd);
  const opts = typeof options === "string" ? { encoding: options } : options;
  const signal = opts?.signal;
  if (signal?.aborted) throw abortError();
  const handle = createFileHandle(fd, asyncRequest);
  await handle.writeFile(encodeData(data, opts?.encoding));
  if (opts?.flush === true) await handle.datasync();
  if (signal?.aborted) throw abortError();
}
function writeFileSync(syncRequest, filePath, data, options) {
  const opts = typeof options === "string" ? { encoding: options } : options;
  const encoded = typeof data === "string" ? opts?.encoding ? encodeString(data, opts.encoding) : encoder3.encode(data) : data;
  const flag = opts?.flag;
  const signal = opts?.signal;
  if (signal?.aborted) {
    throw abortError();
  }
  if ((!flag || flag === "w") && opts?.mode === void 0) {
    const flags = opts?.flush === true ? 1 : 0;
    const buf = encodeRequest(OP.WRITE, filePath, flags, encoded);
    const { status } = syncRequest(buf);
    if (status !== 0) throw statusToError(status, "write", filePath);
    return;
  }
  const fd = openSync(syncRequest, filePath, flag ?? "w", opts?.mode);
  try {
    writeSyncFd(syncRequest, fd, encoded, 0, encoded.byteLength, 0);
    if (opts?.flush === true) fdatasyncSync(syncRequest, fd);
  } finally {
    closeSync(syncRequest, fd);
  }
}
async function writeFile(asyncRequest, filePath, data, options) {
  const opts = typeof options === "string" ? { encoding: options } : options;
  const encoded = typeof data === "string" ? opts?.encoding ? encodeString(data, opts.encoding) : encoder3.encode(data) : data;
  const flag = opts?.flag;
  const signal = opts?.signal;
  if (signal?.aborted) {
    throw abortError();
  }
  if ((!flag || flag === "w") && opts?.mode === void 0) {
    const flags = opts?.flush === true ? 1 : 0;
    const { status } = await asyncRequest(OP.WRITE, filePath, flags, encoded);
    if (signal?.aborted) throw abortError();
    if (status !== 0) throw statusToError(status, "write", filePath);
    return;
  }
  const handle = await open(asyncRequest, filePath, flag ?? "w", opts?.mode);
  try {
    await handle.writeFile(encoded);
    if (opts?.flush === true) await handle.datasync();
    if (signal?.aborted) throw abortError();
  } finally {
    await handle.close();
  }
}

// src/methods/appendFile.ts
var encoder4 = new TextEncoder();
function resolveOptions(options) {
  const opts = typeof options === "string" ? { encoding: options } : options;
  const flag = opts?.flag;
  return {
    opts,
    flag,
    /** True when APPEND alone can express the request. */
    fastPath: (!flag || flag === "a") && opts?.mode === void 0 && opts?.flush !== true
  };
}
function encodeData2(data, encoding) {
  if (typeof data !== "string") return data;
  return encoding ? encodeString(data, encoding) : encoder4.encode(data);
}
var appendFileFdSync = writeFileFdSync;
var appendFileFd = writeFileFd;
function appendFileSync(syncRequest, filePath, data, options) {
  const { opts, flag, fastPath } = resolveOptions(options);
  const encoded = encodeData2(data, opts?.encoding);
  if (opts?.signal?.aborted) {
    throw abortError();
  }
  if (fastPath) {
    const buf = encodeRequest(OP.APPEND, filePath, 0, encoded);
    const { status } = syncRequest(buf);
    if (status !== 0) throw statusToError(status, "appendFile", filePath);
    return;
  }
  const fd = openSync(syncRequest, filePath, flag ?? "a", opts?.mode);
  try {
    writeSyncFd(syncRequest, fd, encoded, 0, encoded.byteLength, 0);
    if (opts?.flush === true) fdatasyncSync(syncRequest, fd);
  } finally {
    closeSync(syncRequest, fd);
  }
}
async function appendFile(asyncRequest, filePath, data, options) {
  const { opts, flag, fastPath } = resolveOptions(options);
  const encoded = encodeData2(data, opts?.encoding);
  const signal = opts?.signal;
  if (signal?.aborted) {
    throw abortError();
  }
  if (fastPath) {
    const { status } = await asyncRequest(OP.APPEND, filePath, 0, encoded);
    if (signal?.aborted) throw abortError();
    if (status !== 0) throw statusToError(status, "appendFile", filePath);
    return;
  }
  const handle = await open(asyncRequest, filePath, flag ?? "a", opts?.mode);
  try {
    await handle.writeFile(encoded);
    if (opts?.flush === true) await handle.datasync();
    if (signal?.aborted) throw abortError();
  } finally {
    await handle.close();
  }
}

// src/methods/exists.ts
function existsSync(syncRequest, filePath) {
  const buf = encodeRequest(OP.EXISTS, filePath);
  const { data } = syncRequest(buf);
  return data ? data[0] === 1 : false;
}
async function exists(asyncRequest, filePath) {
  const { data } = await asyncRequest(OP.EXISTS, filePath);
  return data ? data[0] === 1 : false;
}

// src/methods/mkdir.ts
var decoder4 = new TextDecoder();
var DEFAULT_MKDIR_MODE = 511;
function resolveOptions2(options) {
  if (typeof options === "number" || typeof options === "string") {
    return { flags: 0, mode: parseFileMode(options, "mode") };
  }
  const mode = options?.mode;
  return {
    flags: options?.recursive ? 1 : 0,
    // Only an *absent* mode takes the default; `{ mode: null }` is a type error, as in Node.
    mode: mode === void 0 ? DEFAULT_MKDIR_MODE : parseFileMode(mode, "options.mode")
  };
}
function mkdirSync(syncRequest, filePath, options) {
  const { flags, mode } = resolveOptions2(options);
  const buf = encodeRequestU32(OP.MKDIR, filePath, flags, mode);
  const { status, data } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, "mkdir", filePath);
  return data ? decoder4.decode(data) : void 0;
}
async function mkdir(asyncRequest, filePath, options) {
  const { flags, mode } = resolveOptions2(options);
  const { status, data } = await asyncRequest(OP.MKDIR, filePath, flags, encodeMode(mode));
  if (status !== 0) throw statusToError(status, "mkdir", filePath);
  return data ? decoder4.decode(data) : void 0;
}

// src/methods/rmdir.ts
function validateRmdirOptions(options) {
  if (options === void 0 || options === null) return;
  if (typeof options !== "object") throw invalidArgType("options", "Object", options);
  const o = options;
  if (o.recursive !== void 0 && typeof o.recursive !== "boolean") {
    throw invalidArgType("options.recursive", "boolean", o.recursive);
  }
  if (o.maxRetries !== void 0) {
    if (typeof o.maxRetries !== "number") throw invalidArgType("options.maxRetries", "number", o.maxRetries);
    if (!Number.isInteger(o.maxRetries) || o.maxRetries < 0 || o.maxRetries > 2147483647) {
      throw outOfRange("options.maxRetries", ">= 0 && <= 2147483647", o.maxRetries);
    }
  }
  if (o.retryDelay !== void 0) {
    if (typeof o.retryDelay !== "number") throw invalidArgType("options.retryDelay", "number", o.retryDelay);
    if (!Number.isInteger(o.retryDelay) || o.retryDelay < 0 || o.retryDelay > 2147483647) {
      throw outOfRange("options.retryDelay", ">= 0 && <= 2147483647", o.retryDelay);
    }
  }
}
function rmdirSync(syncRequest, filePath, options) {
  validateRmdirOptions(options);
  const flags = options?.recursive ? 1 : 0;
  const buf = encodeRequest(OP.RMDIR, filePath, flags);
  const { status } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, "rmdir", filePath);
}
async function rmdir(asyncRequest, filePath, options) {
  validateRmdirOptions(options);
  const flags = options?.recursive ? 1 : 0;
  const { status } = await asyncRequest(OP.RMDIR, filePath, flags);
  if (status !== 0) throw statusToError(status, "rmdir", filePath);
}

// src/methods/rm.ts
var RETRYABLE_CODES = /* @__PURE__ */ new Set(["EBUSY", "ENOTEMPTY", "EPERM"]);
function isRetryable(e) {
  return e instanceof FSError && RETRYABLE_CODES.has(e.code);
}
function rmSyncCore(syncRequest, filePath, options) {
  const flags = (options?.recursive ? 1 : 0) | (options?.force ? 2 : 0);
  const buf = encodeRequest(OP.UNLINK, filePath, flags);
  const { status } = syncRequest(buf);
  if (status === 3) {
    if (!options?.recursive) throw eisdirNotRecursive(filePath);
    const rmdirBuf = encodeRequest(OP.RMDIR, filePath, flags);
    const rmdirResult = syncRequest(rmdirBuf);
    if (rmdirResult.status !== 0) {
      if (options?.force && rmdirResult.status === 1) return;
      throw statusToError(rmdirResult.status, "rm", filePath);
    }
    return;
  }
  if (status !== 0) {
    if (options?.force && status === 1) return;
    throw statusToError(status, "rm", filePath);
  }
}
function validateRmOptions(options) {
  if (options === void 0 || options === null) return;
  if (typeof options !== "object") throw invalidArgType("options", "Object", options);
  const o = options;
  if (o.recursive !== void 0 && typeof o.recursive !== "boolean") {
    throw invalidArgType("options.recursive", "boolean", o.recursive);
  }
  if (o.force !== void 0 && typeof o.force !== "boolean") {
    throw invalidArgType("options.force", "boolean", o.force);
  }
  if (o.maxRetries !== void 0) {
    if (typeof o.maxRetries !== "number") throw invalidArgType("options.maxRetries", "number", o.maxRetries);
    if (!Number.isInteger(o.maxRetries) || o.maxRetries < 0 || o.maxRetries > 2147483647) {
      throw outOfRange("options.maxRetries", ">= 0 && <= 2147483647", o.maxRetries);
    }
  }
  if (o.retryDelay !== void 0) {
    if (typeof o.retryDelay !== "number") throw invalidArgType("options.retryDelay", "number", o.retryDelay);
    if (!Number.isInteger(o.retryDelay) || o.retryDelay < 0 || o.retryDelay > 2147483647) {
      throw outOfRange("options.retryDelay", ">= 0 && <= 2147483647", o.retryDelay);
    }
  }
}
function rmSync(syncRequest, filePath, options) {
  validateRmOptions(options);
  const maxRetries = options?.maxRetries ?? 0;
  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      rmSyncCore(syncRequest, filePath, options);
      return;
    } catch (e) {
      lastError = e;
      if (attempt < maxRetries && isRetryable(e)) {
        continue;
      }
      throw e;
    }
  }
  throw lastError;
}
async function rmAsyncCore(asyncRequest, filePath, options) {
  const flags = (options?.recursive ? 1 : 0) | (options?.force ? 2 : 0);
  const { status } = await asyncRequest(OP.UNLINK, filePath, flags);
  if (status === 3) {
    if (!options?.recursive) throw eisdirNotRecursive(filePath);
    const { status: s2 } = await asyncRequest(OP.RMDIR, filePath, flags);
    if (s2 !== 0) {
      if (options?.force && s2 === 1) return;
      throw statusToError(s2, "rm", filePath);
    }
    return;
  }
  if (status !== 0) {
    if (options?.force && status === 1) return;
    throw statusToError(status, "rm", filePath);
  }
}
function delay(ms) {
  return new Promise((resolve2) => setTimeout(resolve2, ms));
}
async function rm(asyncRequest, filePath, options) {
  validateRmOptions(options);
  const maxRetries = options?.maxRetries ?? 0;
  const retryDelay = options?.retryDelay ?? 100;
  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      await rmAsyncCore(asyncRequest, filePath, options);
      return;
    } catch (e) {
      lastError = e;
      if (attempt < maxRetries && isRetryable(e)) {
        await delay(retryDelay);
        continue;
      }
      throw e;
    }
  }
  throw lastError;
}

// src/methods/unlink.ts
function unlinkSync(syncRequest, filePath) {
  const buf = encodeRequest(OP.UNLINK, filePath);
  const { status } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, "unlink", filePath);
}
async function unlink(asyncRequest, filePath) {
  const { status } = await asyncRequest(OP.UNLINK, filePath);
  if (status !== 0) throw statusToError(status, "unlink", filePath);
}

// src/methods/readdir.ts
var textEncoder = new TextEncoder();
function namesToBuffers(names) {
  return names.map((n) => textEncoder.encode(n));
}
function readdirBaseSync(syncRequest, filePath, withFileTypes) {
  const flags = withFileTypes ? 1 : 0;
  const buf = encodeRequest(OP.READDIR, filePath, flags);
  const { status, data } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, "readdir", filePath);
  if (!data) return [];
  return withFileTypes ? decodeDirents(data, filePath) : decodeNames(data);
}
async function readdirBaseAsync(asyncRequest, filePath, withFileTypes) {
  const flags = withFileTypes ? 1 : 0;
  const { status, data } = await asyncRequest(OP.READDIR, filePath, flags);
  if (status !== 0) throw statusToError(status, "readdir", filePath);
  if (!data) return [];
  return withFileTypes ? decodeDirents(data, filePath) : decodeNames(data);
}
function readdirRecursiveSync(syncRequest, basePath, prefix, withFileTypes, rootPath) {
  const entries = readdirBaseSync(syncRequest, basePath, true);
  const results = [];
  const effectiveRoot = rootPath ?? basePath;
  for (const entry of entries) {
    const relativePath = prefix ? prefix + "/" + entry.name : entry.name;
    if (withFileTypes) {
      const parentPath = prefix ? effectiveRoot + "/" + prefix : effectiveRoot;
      results.push(entry.withParentPath(parentPath));
    } else {
      results.push(relativePath);
    }
    if (entry.isDirectory()) {
      const childPath2 = basePath + "/" + entry.name;
      results.push(
        ...readdirRecursiveSync(syncRequest, childPath2, relativePath, withFileTypes, effectiveRoot)
      );
    }
  }
  return results;
}
async function readdirRecursiveAsync(asyncRequest, basePath, prefix, withFileTypes, rootPath) {
  const entries = await readdirBaseAsync(asyncRequest, basePath, true);
  const results = [];
  const effectiveRoot = rootPath ?? basePath;
  for (const entry of entries) {
    const relativePath = prefix ? prefix + "/" + entry.name : entry.name;
    if (withFileTypes) {
      const parentPath = prefix ? effectiveRoot + "/" + prefix : effectiveRoot;
      results.push(entry.withParentPath(parentPath));
    } else {
      results.push(relativePath);
    }
    if (entry.isDirectory()) {
      const childPath2 = basePath + "/" + entry.name;
      const children = await readdirRecursiveAsync(
        asyncRequest,
        childPath2,
        relativePath,
        withFileTypes,
        effectiveRoot
      );
      results.push(...children);
    }
  }
  return results;
}
function resolveNameEncoding(encoding) {
  if (encoding === void 0 || encoding === null || encoding === "buffer") {
    return encoding === "buffer" ? "buffer" : null;
  }
  const canonical = assertEncoding(encoding);
  return canonical === "utf8" ? null : canonical;
}
function recodeNames(names, encoding) {
  return names.map((n) => decodeBuffer(encodeString(n, "utf8"), encoding));
}
function readdirSync(syncRequest, filePath, options) {
  const opts = typeof options === "string" ? { encoding: options } : options;
  const nameEncoding = resolveNameEncoding(opts?.encoding);
  const recode = (names) => {
    if (nameEncoding === null) return names;
    if (opts?.withFileTypes) {
      return names.map(
        (d) => nameEncoding === "buffer" ? d.withName(textEncoder.encode(d.name)) : d.withName(decodeBuffer(encodeString(d.name, "utf8"), nameEncoding))
      );
    }
    if (nameEncoding === "buffer") return namesToBuffers(names);
    return recodeNames(names, nameEncoding);
  };
  if (opts?.recursive) {
    return recode(readdirRecursiveSync(syncRequest, filePath, "", !!opts?.withFileTypes));
  }
  return recode(readdirBaseSync(syncRequest, filePath, !!opts?.withFileTypes));
}
async function readdir(asyncRequest, filePath, options) {
  const opts = typeof options === "string" ? { encoding: options } : options;
  const nameEncoding = resolveNameEncoding(opts?.encoding);
  const recode = (names) => {
    if (nameEncoding === null) return names;
    if (opts?.withFileTypes) {
      return names.map(
        (d) => nameEncoding === "buffer" ? d.withName(textEncoder.encode(d.name)) : d.withName(decodeBuffer(encodeString(d.name, "utf8"), nameEncoding))
      );
    }
    if (nameEncoding === "buffer") return namesToBuffers(names);
    return recodeNames(names, nameEncoding);
  };
  if (opts?.recursive) {
    return recode(await readdirRecursiveAsync(asyncRequest, filePath, "", !!opts?.withFileTypes));
  }
  return recode(await readdirBaseAsync(asyncRequest, filePath, !!opts?.withFileTypes));
}

// src/methods/stat.ts
function suppressesMissing(options, status) {
  return options?.throwIfNoEntry === false && status === CODE_TO_STATUS.ENOENT;
}
function statSync(syncRequest, filePath, options) {
  const buf = encodeRequest(OP.STAT, filePath);
  const { status, data } = syncRequest(buf);
  if (status !== 0) {
    if (suppressesMissing(options, status)) return void 0;
    throw statusToError(status, "stat", filePath);
  }
  return options?.bigint ? decodeStatsBigInt(data) : decodeStats(data);
}
function lstatSync(syncRequest, filePath, options) {
  const buf = encodeRequest(OP.LSTAT, filePath);
  const { status, data } = syncRequest(buf);
  if (status !== 0) {
    if (suppressesMissing(options, status)) return void 0;
    throw statusToError(status, "lstat", filePath);
  }
  return options?.bigint ? decodeStatsBigInt(data) : decodeStats(data);
}
async function stat(asyncRequest, filePath, options) {
  const { status, data } = await asyncRequest(OP.STAT, filePath);
  if (status !== 0) {
    if (suppressesMissing(options, status)) return void 0;
    throw statusToError(status, "stat", filePath);
  }
  return options?.bigint ? decodeStatsBigInt(data) : decodeStats(data);
}
async function lstat(asyncRequest, filePath, options) {
  const { status, data } = await asyncRequest(OP.LSTAT, filePath);
  if (status !== 0) {
    if (suppressesMissing(options, status)) return void 0;
    throw statusToError(status, "lstat", filePath);
  }
  return options?.bigint ? decodeStatsBigInt(data) : decodeStats(data);
}

// src/methods/rename.ts
var encoder5 = new TextEncoder();
function renameSync(syncRequest, oldPath, newPath) {
  const buf = encodeTwoPathRequest(OP.RENAME, oldPath, newPath);
  const { status } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, "rename", oldPath);
}
async function rename(asyncRequest, oldPath, newPath) {
  const path2Bytes = encoder5.encode(newPath);
  const payload = new Uint8Array(4 + path2Bytes.byteLength);
  new DataView(payload.buffer).setUint32(0, path2Bytes.byteLength, true);
  payload.set(path2Bytes, 4);
  const { status } = await asyncRequest(OP.RENAME, oldPath, 0, payload);
  if (status !== 0) throw statusToError(status, "rename", oldPath);
}

// src/methods/copyFile.ts
var encoder6 = new TextEncoder();
function copyFileSync(syncRequest, src, dest, mode) {
  const buf = encodeTwoPathRequest(OP.COPY, src, dest, mode ?? 0);
  const { status } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, "copyFile", src);
}
async function copyFile(asyncRequest, src, dest, mode) {
  const path2Bytes = encoder6.encode(dest);
  const payload = new Uint8Array(4 + path2Bytes.byteLength);
  new DataView(payload.buffer).setUint32(0, path2Bytes.byteLength, true);
  payload.set(path2Bytes, 4);
  const { status } = await asyncRequest(OP.COPY, src, mode ?? 0, payload);
  if (status !== 0) throw statusToError(status, "copyFile", src);
}

// src/methods/access.ts
function validateAccessMode(mode) {
  if (mode === void 0) return constants.F_OK;
  if (typeof mode !== "number") throw invalidArgType("mode", "number", mode);
  if (!Number.isInteger(mode) || mode < 0 || mode > 4294967295) {
    throw outOfRange("mode", ">= 0 && <= 4294967295", mode);
  }
  return mode;
}
function accessSync(syncRequest, filePath, mode = constants.F_OK) {
  const validMode = validateAccessMode(mode);
  const buf = encodeRequest(OP.ACCESS, filePath, validMode);
  const { status } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, "access", filePath);
}
async function access(asyncRequest, filePath, mode = constants.F_OK) {
  const validMode = validateAccessMode(mode);
  const { status } = await asyncRequest(OP.ACCESS, filePath, validMode);
  if (status !== 0) throw statusToError(status, "access", filePath);
}

// src/methods/realpath.ts
function decodePath(data, options) {
  const encoding = typeof options === "string" ? options : options?.encoding;
  if (encoding === "buffer") return new Uint8Array(data);
  if (encoding === void 0 || encoding === null) return decoder5.decode(data);
  return decodeBuffer(data, assertEncoding(encoding));
}
var decoder5 = new TextDecoder();
function realpathSync(syncRequest, filePath, options) {
  const buf = encodeRequest(OP.REALPATH, filePath);
  const { status, data } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, "realpath", filePath);
  return decodePath(data, options);
}
async function realpath(asyncRequest, filePath, options) {
  const { status, data } = await asyncRequest(OP.REALPATH, filePath);
  if (status !== 0) throw statusToError(status, "realpath", filePath);
  return decodePath(data, options);
}
var NOFOLLOW = 1;

// src/methods/chmod.ts
var followFlag = (follow) => follow ? 0 : NOFOLLOW;
function requireMode(mode) {
  return parseFileMode(mode, "mode");
}
function chmodSync(syncRequest, filePath, mode, follow = true) {
  const buf = encodeRequestU32(OP.CHMOD, filePath, followFlag(follow), requireMode(mode));
  const { status } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, "chmod", filePath);
}
async function chmod(asyncRequest, filePath, mode, follow = true) {
  const { status } = await asyncRequest(OP.CHMOD, filePath, followFlag(follow), encodeMode(requireMode(mode)));
  if (status !== 0) throw statusToError(status, "chmod", filePath);
}
function fchmodSync(syncRequest, fd, mode) {
  const buf = encodeRequest(OP.FCHMOD, "", 0, encodeFdMode(fd, requireMode(mode)));
  const { status } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, "fchmod", String(fd));
}
async function fchmod(asyncRequest, fd, mode) {
  const { status } = await asyncRequest(OP.FCHMOD, "", 0, encodeFdMode(fd, requireMode(mode)));
  if (status !== 0) throw statusToError(status, "fchmod", String(fd));
}
function encodeFdMode(fd, mode) {
  const payload = new Uint8Array(8);
  payload[0] = fd;
  payload[1] = fd >>> 8;
  payload[2] = fd >>> 16;
  payload[3] = fd >>> 24;
  payload[4] = mode;
  payload[5] = mode >>> 8;
  payload[6] = mode >>> 16;
  payload[7] = mode >>> 24;
  return payload;
}

// src/methods/chown.ts
function chownSync(syncRequest, filePath, uid, gid, follow = true) {
  const ownerBuf = new Uint8Array(8);
  const dv = new DataView(ownerBuf.buffer);
  dv.setUint32(0, uid, true);
  dv.setUint32(4, gid, true);
  const buf = encodeRequest(OP.CHOWN, filePath, follow ? 0 : NOFOLLOW, ownerBuf);
  const { status } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, "chown", filePath);
}
async function chown(asyncRequest, filePath, uid, gid, follow = true) {
  const buf = new Uint8Array(8);
  const dv = new DataView(buf.buffer);
  dv.setUint32(0, uid, true);
  dv.setUint32(4, gid, true);
  const { status } = await asyncRequest(OP.CHOWN, filePath, follow ? 0 : NOFOLLOW, buf);
  if (status !== 0) throw statusToError(status, "chown", filePath);
}
function fchownSync(syncRequest, fd, uid, gid) {
  const payload = new Uint8Array(12);
  const dv = new DataView(payload.buffer);
  dv.setUint32(0, fd, true);
  dv.setUint32(4, uid, true);
  dv.setUint32(8, gid, true);
  const buf = encodeRequest(OP.FCHOWN, "", 0, payload);
  const { status } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, "fchown", String(fd));
}
async function fchown(asyncRequest, fd, uid, gid) {
  const payload = new Uint8Array(12);
  const dv = new DataView(payload.buffer);
  dv.setUint32(0, fd, true);
  dv.setUint32(4, uid, true);
  dv.setUint32(8, gid, true);
  const { status } = await asyncRequest(OP.FCHOWN, "", 0, payload);
  if (status !== 0) throw statusToError(status, "fchown", String(fd));
}

// src/methods/utimes.ts
function utimesSync(syncRequest, filePath, atime, mtime, follow = true) {
  const timesBuf = new Uint8Array(16);
  const dv = new DataView(timesBuf.buffer);
  dv.setFloat64(0, toEpochMs(atime, "atime"), true);
  dv.setFloat64(8, toEpochMs(mtime, "mtime"), true);
  const buf = encodeRequest(OP.UTIMES, filePath, follow ? 0 : NOFOLLOW, timesBuf);
  const { status } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, "utimes", filePath);
}
async function utimes(asyncRequest, filePath, atime, mtime, follow = true) {
  const buf = new Uint8Array(16);
  const dv = new DataView(buf.buffer);
  dv.setFloat64(0, toEpochMs(atime, "atime"), true);
  dv.setFloat64(8, toEpochMs(mtime, "mtime"), true);
  const { status } = await asyncRequest(OP.UTIMES, filePath, follow ? 0 : NOFOLLOW, buf);
  if (status !== 0) throw statusToError(status, "utimes", filePath);
}
function futimesSync(syncRequest, fd, atime, mtime) {
  const payload = new Uint8Array(24);
  const dv = new DataView(payload.buffer);
  dv.setUint32(0, fd, true);
  dv.setFloat64(8, toEpochMs(atime, "atime"), true);
  dv.setFloat64(16, toEpochMs(mtime, "mtime"), true);
  const buf = encodeRequest(OP.FUTIMES, "", 0, payload);
  const { status } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, "futimes", String(fd));
}
async function futimes(asyncRequest, fd, atime, mtime) {
  const payload = new Uint8Array(24);
  const dv = new DataView(payload.buffer);
  dv.setUint32(0, fd, true);
  dv.setFloat64(8, toEpochMs(atime, "atime"), true);
  dv.setFloat64(16, toEpochMs(mtime, "mtime"), true);
  const { status } = await asyncRequest(OP.FUTIMES, "", 0, payload);
  if (status !== 0) throw statusToError(status, "futimes", String(fd));
}

// src/methods/symlink.ts
var encoder7 = new TextEncoder();
var decoder6 = new TextDecoder();
var VALID_SYMLINK_TYPES = /* @__PURE__ */ new Set(["dir", "file", "junction"]);
function assertSymlinkType(type) {
  if (type !== void 0 && type !== null && !VALID_SYMLINK_TYPES.has(type)) {
    throw invalidArgValue("type", type, "must be one of: 'dir', 'file', 'junction', null, undefined");
  }
}
function symlinkSync(syncRequest, target, linkPath, type) {
  assertSymlinkType(type);
  const targetBytes = encoder7.encode(target);
  const buf = encodeRequest(OP.SYMLINK, linkPath, 0, targetBytes);
  const { status } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, "symlink", linkPath);
}
function decodeLink(data, options) {
  const encoding = typeof options === "string" ? options : options?.encoding;
  if (encoding === "buffer") return new Uint8Array(data);
  if (encoding === void 0 || encoding === null) return decoder6.decode(data);
  return decodeBuffer(data, assertEncoding(encoding));
}
function readlinkSync(syncRequest, filePath, options) {
  const buf = encodeRequest(OP.READLINK, filePath);
  const { status, data } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, "readlink", filePath);
  return decodeLink(data, options);
}
async function symlink(asyncRequest, target, linkPath, type) {
  assertSymlinkType(type);
  const targetBytes = encoder7.encode(target);
  const { status } = await asyncRequest(OP.SYMLINK, linkPath, 0, targetBytes);
  if (status !== 0) throw statusToError(status, "symlink", linkPath);
}
async function readlink(asyncRequest, filePath, options) {
  const { status, data } = await asyncRequest(OP.READLINK, filePath);
  if (status !== 0) throw statusToError(status, "readlink", filePath);
  return decodeLink(data, options);
}

// src/methods/link.ts
var encoder8 = new TextEncoder();
function linkSync(syncRequest, existingPath, newPath) {
  const buf = encodeTwoPathRequest(OP.LINK, existingPath, newPath);
  const { status } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, "link", existingPath);
}
async function link(asyncRequest, existingPath, newPath) {
  const path2Bytes = encoder8.encode(newPath);
  const payload = new Uint8Array(4 + path2Bytes.byteLength);
  new DataView(payload.buffer).setUint32(0, path2Bytes.byteLength, true);
  payload.set(path2Bytes, 4);
  const { status } = await asyncRequest(OP.LINK, existingPath, 0, payload);
  if (status !== 0) throw statusToError(status, "link", existingPath);
}

// src/methods/mkdtemp.ts
function decodePath2(data, options) {
  const encoding = typeof options === "string" ? options : options?.encoding;
  if (encoding === "buffer") return new Uint8Array(data);
  if (encoding === void 0 || encoding === null) return decoder7.decode(data);
  return decodeBuffer(data, assertEncoding(encoding));
}
function validateMkdtempOptions(options) {
  if (options === void 0 || options === null) return;
  if (typeof options !== "string" && typeof options !== "object") {
    throw invalidArgType("options", "string or Object", options);
  }
  const encoding = typeof options === "string" ? options : options.encoding;
  if (encoding !== void 0 && encoding !== null && encoding !== "buffer") {
    assertEncoding(encoding);
  }
}
var decoder7 = new TextDecoder();
function mkdtempSync(syncRequest, prefix, options) {
  validateMkdtempOptions(options);
  const buf = encodeRequest(OP.MKDTEMP, prefix);
  const { status, data } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, "mkdtemp", prefix);
  return decodePath2(data, options);
}
async function mkdtemp(asyncRequest, prefix, options) {
  validateMkdtempOptions(options);
  const { status, data } = await asyncRequest(OP.MKDTEMP, prefix);
  if (status !== 0) throw statusToError(status, "mkdtemp", prefix);
  return decodePath2(data, options);
}

// src/methods/statfs.ts
function decodeStatFs(data) {
  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const bfree = dv.getUint32(12, true);
  const bsize = dv.getUint32(4, true);
  return {
    type: dv.getUint32(0, true),
    bsize,
    frsize: bsize,
    blocks: dv.getUint32(8, true),
    bfree,
    bavail: bfree,
    files: dv.getUint32(16, true),
    ffree: dv.getUint32(20, true)
  };
}
function asBigInt(s) {
  const out = {};
  for (const [k, v] of Object.entries(s)) out[k] = BigInt(Math.trunc(v));
  return out;
}
function statfsSync(syncRequest, path = "/", options) {
  const { status, data } = syncRequest(encodeRequest(OP.STATFS, path));
  if (status !== 0) throw statusToError(status, "statfs", path);
  const stats = decodeStatFs(data);
  return options?.bigint ? asBigInt(stats) : stats;
}
async function statfs(asyncRequest, path = "/", options) {
  const { status, data } = await asyncRequest(OP.STATFS, path);
  if (status !== 0) throw statusToError(status, "statfs", path);
  const stats = decodeStatFs(data);
  return options?.bigint ? asBigInt(stats) : stats;
}

// src/dir.ts
var Dir = class {
  path;
  _entries;
  _index = 0;
  _closed = false;
  _onClose;
  constructor(path, entries, onClose = null) {
    this.path = path;
    this._entries = entries;
    this._onClose = onClose;
  }
  _assertOpen() {
    if (this._closed) {
      const err = new Error("Directory handle was closed");
      err.code = "ERR_DIR_CLOSED";
      throw err;
    }
  }
  /** The next entry, or `null` once the directory is exhausted. */
  async read() {
    this._assertOpen();
    return this._index >= this._entries.length ? null : this._entries[this._index++];
  }
  /** The synchronous form. Was missing entirely. */
  readSync() {
    this._assertOpen();
    return this._index >= this._entries.length ? null : this._entries[this._index++];
  }
  /**
   * Closing an already-closed handle is `ERR_DIR_CLOSED`, not a no-op.
   *
   * Verified against `node:fs` in every form that reaches it: a second `close()`, a `close()`
   * after `for await` (which closes the handle itself), after an early `break`, and after
   * `Symbol.asyncDispose`. Returning silently here hid the misuse — and hid it *differently*
   * from node, so a `finally { await dir.close() }` that throws in node passed quietly here.
   */
  async close() {
    this._assertOpen();
    this._closed = true;
    if (this._onClose) await this._onClose();
  }
  /** The synchronous form. Was missing entirely. */
  closeSync() {
    this._assertOpen();
    this._closed = true;
    if (this._onClose) void this._onClose().catch(() => {
    });
  }
  [Symbol.dispose]() {
    if (!this._closed) this.closeSync();
  }
  async [Symbol.asyncDispose]() {
    if (!this._closed) await this.close();
  }
  async *[Symbol.asyncIterator]() {
    try {
      for (let entry = await this.read(); entry !== null; entry = await this.read()) {
        yield entry;
      }
    } finally {
      if (!this._closed) await this.close();
    }
  }
};

// src/methods/opendir.ts
function validateOpendirOptions(options) {
  if (options?.bufferSize !== void 0) {
    const n = options.bufferSize;
    if (typeof n !== "number") throw invalidArgType("options.bufferSize", "number", n);
    if (!Number.isInteger(n) || n < 1 || n > 4294967295) {
      throw outOfRange("options.bufferSize", ">= 1 && <= 4294967295", n);
    }
  }
}
async function opendir(asyncRequest, filePath, options) {
  validateOpendirOptions(options);
  const { status, data } = await asyncRequest(OP.OPENDIR, filePath);
  if (status !== 0) throw statusToError(status, "opendir", filePath);
  const fd = new DataView(data.buffer, data.byteOffset, data.byteLength).getUint32(0, true);
  const entries = await readdir(asyncRequest, filePath, {
    withFileTypes: true,
    recursive: options?.recursive
  });
  return new Dir(filePath, entries, async () => {
    const { status: closeStatus } = await asyncRequest(OP.CLOSE, "", 0, null, void 0, { fd });
    if (closeStatus !== 0) throw statusToError(closeStatus, "close", String(fd));
  });
}

// src/workers/worker-blob.ts
var objectUrls = /* @__PURE__ */ new WeakMap();
function workerFromSource(source, name) {
  const url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
  try {
    const worker = new Worker(url, { type: "module", name });
    objectUrls.set(worker, url);
    return worker;
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}
function terminateWorker(worker) {
  if (!worker) return;
  try {
    worker.terminate();
  } catch {
  }
  const url = objectUrls.get(worker);
  if (url) {
    URL.revokeObjectURL(url);
    objectUrls.delete(worker);
  }
}

// src/workers/inlined/sync-relay.workertext
var sync_relay_default = 'var lt=1447449377,Nt=1,Mt=".vfs.bin",ne=".vfs.bin.tmp",ie=257,Fe=258,xt=4096,Bt=1e5,F=64,E={SIZE:64,MAGIC:0,VERSION:4,INODE_COUNT:8,BLOCK_SIZE:12,TOTAL_BLOCKS:16,FREE_BLOCKS:20,INODE_OFFSET:24,PATH_OFFSET:32,DATA_OFFSET:40,BITMAP_OFFSET:48,PATH_USED:56,CRC32:60},b={TYPE:0,FLAGS:1,MOVED_FROM_LENGTH:2,PATH_OFFSET:4,PATH_LENGTH:8,NLINK:10,MODE:12,SIZE:16,FIRST_BLOCK:24,LINK_TARGET:24,MOVED_FROM:24,BLOCK_COUNT:28,MTIME:32,CTIME:40,ATIME:48,UID:56,GID:60},Ce=1,I={FREE:0,FILE:1,DIRECTORY:2,SYMLINK:3,HARDLINK:4},Rs=33188,re=16877,vs=41471,Pe=18,ae=61440,Le=32768,Fs=16384,oe=40,Ue=256*1024,ce=1024,Ne=4e6;function Me(n=Bt,t=xt,e=ce,s=Ne){const i=E.SIZE,r=n*F,a=i+r,o=Ue,c=a+o,u=Math.ceil(s/8),f=Math.ceil(e/8),m=Math.ceil((c+u)/t)*t,w=m+e*t;return{inodeTableOffset:i,inodeTableSize:r,pathTableOffset:a,pathTableSize:o,bitmapOffset:c,bitmapSize:f,bitmapRegionSize:u,dataOffset:m,totalSize:w,totalBlocks:e}}var Cs=(()=>{const n=new Uint32Array(256);for(let t=0;t<256;t++){let e=t;for(let s=0;s<8;s++)e=e&1?3988292384^e>>>1:e>>>1;n[t]=e>>>0}return n})();function _t(n,t=0,e=n.byteLength){let s=4294967295;for(let i=t;i<e;i++)s=Cs[(s^n[i])&255]^s>>>8;return(s^4294967295)>>>0}var Ps={truncateUpTo:960*1024*1024};function nt(n,t){if(t<=Ps.truncateUpTo)return n.truncate(t);const e=n.getSize();if(t<e)n.truncate(t);else if(t>e&&n.write(new Uint8Array(1),{at:t-1})!==1)throw new Error(`ENOSPC: the file did not grow from ${e} to ${t} bytes`)}function Ht(n,t,e){let s=0;for(let i=t;i<t+e;i++){const r=1<<(i&7);n[i>>>3]&r||(n[i>>>3]|=r,s++)}return s}function xe(n,t,e){let s=0;for(let i=t;i<t+e;i++){const r=1<<(i&7);n[i>>>3]&r&&(n[i>>>3]&=~r,s++)}return s}function Ls(n,t,e){let s=0;for(let i=0;i<t*F;i+=F){if(n.getUint8(i+b.TYPE)===I.FREE)continue;const r=n.getUint32(i+b.PATH_OFFSET,!0)+n.getUint16(i+b.PATH_LENGTH,!0);r>s&&r<=e&&(s=r)}return s}function Us(n,t,e){const s=new DataView(n.buffer,n.byteOffset,n.byteLength),i=new TextDecoder("utf-8",{fatal:!0,ignoreBOM:!0}),r=new Map,a=[],o=[],c=[],u=[],f=new Set,m=[],w=new Set;let{totalBlocks:p}=e;const T=d=>d*F,h=d=>s.getUint8(T(d)+b.TYPE),v=d=>s.getUint32(T(d)+b.PATH_OFFSET,!0),N=d=>s.getUint32(T(d)+b.LINK_TARGET,!0),C=d=>s.getUint32(T(d)+b.FIRST_BLOCK,!0),_=d=>s.getUint32(T(d)+b.BLOCK_COUNT,!0),st=d=>h(d)===I.FILE||h(d)===I.SYMLINK,ot=(d,D)=>{if(D===0||d+D>t.length)return null;try{const P=i.decode(t.subarray(d,d+D));return P.charCodeAt(0)===47&&!P.includes("\\0")?P:null}catch{return null}},ke=d=>{s.setUint8(T(d)+b.TYPE,I.FREE),a.push(d)},ct=(d,D)=>{w.add(d),s.setUint8(T(d)+b.FLAGS,Ce),a.push(d),c.push(`inode ${d} left out (${D}); the rest of the volume is unaffected`)};for(let d=0;d<n.length/F;d++){const D=h(d);if(D===I.FREE)continue;if(s.getUint8(T(d)+b.FLAGS)===Ce){w.add(d);continue}if(D>I.HARDLINK){ct(d,`unknown type ${D}`);continue}if(st(d)){const Tt=_(d);if(Tt>0&&C(d)+Tt>e.blocksInFile){ct(d,`its blocks ${C(d)}+${Tt} are past the end of the file`);continue}const se=s.getFloat64(T(d)+b.SIZE,!0);if(!(se>=0&&se<=Tt*e.blockSize)){ct(d,`size ${se} in ${Tt} block(s)`);continue}}const P=s.getUint16(T(d)+b.PATH_LENGTH,!0),B=ot(v(d),P);if(B===null){st(d)?f.add(d):ct(d,"its name cannot be read");continue}v(d)+P>e.pathTableUsed&&c.push(`"${B}" was complete but not counted yet`),D===I.HARDLINK&&m.push(d);const j=r.get(B);if(j===void 0){r.set(B,d);continue}const ve=v(d)>v(j)||v(d)===v(j)&&h(j)===I.HARDLINK?d:j;r.set(B,ve),u.push(ve===d?j:d),c.push(`"${B}": the entry it replaced was still there`)}const Os=new Set(u),Ut=new Map;for(const d of m){if(Os.has(d))continue;const D=N(d),P=Ut.get(D);P?P.push(d):Ut.set(D,[d])}const Ae=d=>{const D=Ut.get(d)?.shift();if(D===void 0)return!1;const P=ot(v(D),s.getUint16(T(D)+b.PATH_LENGTH,!0));return s.setUint32(T(d)+b.PATH_OFFSET,v(D),!0),s.setUint16(T(d)+b.PATH_LENGTH,s.getUint16(T(D)+b.PATH_LENGTH,!0),!0),a.push(d),ke(D),r.set(P,d),!0};for(const d of u)(h(d)===I.HARDLINK||!Ae(d))&&ke(d);for(const d of f)Ae(d)?c.push(`inode ${d} had lost its name and goes by that of its hard link`):ct(d,"its name cannot be read");for(const[d,D]of Ut)if(D.length!==0&&!(T(d)<n.length&&st(d)&&!w.has(d)))for(const P of D){for(const[B,j]of r)if(j===P){r.delete(B);break}ct(P,`a hard link to inode ${d}, which is not there`)}for(const[d,D]of r){const P=s.getUint16(T(D)+b.MOVED_FROM_LENGTH,!0);if(h(D)!==I.DIRECTORY||P===0)continue;const B=ot(s.getUint32(T(D)+b.MOVED_FROM,!0),P);B!==null&&(o.push({slot:D,from:B,to:d}),c.push(`the rename of "${B}" to "${d}" was carried through`))}p>e.blocksInFile&&(c.push(`the superblock counts ${p} blocks and the file has ${e.blocksInFile}`),p=e.blocksInFile);const De=[...new Set(r.values())].filter(st),Oe=[...w].filter(d=>h(d)!==I.DIRECTORY&&h(d)!==I.HARDLINK&&C(d)+_(d)<=e.blocksInFile);for(const d of[...De,...Oe])p=Math.max(p,C(d)+_(d));const te=new Uint8Array(Math.ceil(p/8)),Re=[];let ee=0;for(const d of De){const D=Ht(te,C(d),_(d));D<_(d)&&Re.push(d),ee+=D}for(const d of Oe)ee+=Ht(te,C(d),_(d));return{names:r,changed:a,moves:o,sharing:Re,totalBlocks:p,bitmap:te,usedBlocks:ee,repairs:c}}var Be=4*1024*1024,Ns=32;function _e(n,t){return Math.max(n,Math.ceil(t/Ns))}function le(n,t){t.setUint32(E.CRC32,_t(n,0,E.CRC32),!0)}function zt(n,t,e,s){const i=new Uint8Array(Math.min(Be,s));for(let r=0;r<s;){const a=Math.min(i.length,s-r),o=a<i.length?i.subarray(0,a):i;n.read(o,{at:t+r}),n.write(o,{at:e+r}),r+=a}}function He(n,t,e){const s=new Uint8Array(E.SIZE);n.read(s,{at:0});const i=new DataView(s.buffer),{from:r,end:a}=ue(i,t);n.getSize()<a+e&&(nt(n,a+e),n.flush()),i.setUint32(E.VERSION,t==="inodes"?ie:Fe,!0),i.setFloat64(E.INODE_OFFSET,e,!0),i.setFloat64(E.PATH_OFFSET,a-r,!0),le(s,i),n.write(s,{at:0}),ze(n,s,i,t)}function Ms(n){const t=new Uint8Array(E.SIZE);if(n.read(t,{at:0})<E.SIZE)return!1;const e=new DataView(t.buffer),s=e.getUint32(E.VERSION,!0);if(s!==ie&&s!==Fe||_t(t,0,E.CRC32)!==e.getUint32(E.CRC32,!0))return!1;const i=s===ie?"inodes":"paths",{from:r,end:a}=ue(e,i),o=e.getFloat64(E.INODE_OFFSET,!0),c=e.getFloat64(E.PATH_OFFSET,!0);if(!(o>0)||!(c>=0&&c<=a-r)||n.getSize()<a+o)throw new Error(`Corrupt VFS: unusable record of a growing ${i} table (growth=${o}, remaining=${c})`);return ze(n,t,e,i),!0}function ue(n,t){const e=t==="inodes"?E.SIZE+n.getUint32(E.INODE_COUNT,!0)*F:n.getFloat64(E.BITMAP_OFFSET,!0),s=n.getFloat64(E.DATA_OFFSET,!0)+n.getUint32(E.TOTAL_BLOCKS,!0)*n.getUint32(E.BLOCK_SIZE,!0);return{from:e,end:s}}function ze(n,t,e,s){const{from:i}=ue(e,s),r=e.getFloat64(E.INODE_OFFSET,!0);let a=e.getFloat64(E.PATH_OFFSET,!0);for(;a>0;){const c=Math.min(r,a);a-=c,zt(n,i+a,i+a+r,c),n.flush(),e.setFloat64(E.PATH_OFFSET,a,!0),le(t,e),n.write(t,{at:0}),n.flush()}let o=e.getUint32(E.INODE_COUNT,!0);if(s==="inodes"){const c=new Uint8Array(Math.min(Be,r));for(let u=0;u<r;u+=c.length)n.write(c.subarray(0,Math.min(c.length,r-u)),{at:i+u});n.flush(),o+=r/F}e.setUint32(E.VERSION,Nt,!0),e.setUint32(E.INODE_COUNT,o,!0),e.setFloat64(E.INODE_OFFSET,E.SIZE,!0),e.setFloat64(E.PATH_OFFSET,E.SIZE+o*F,!0),e.setFloat64(E.BITMAP_OFFSET,e.getFloat64(E.BITMAP_OFFSET,!0)+r,!0),e.setFloat64(E.DATA_OFFSET,e.getFloat64(E.DATA_OFFSET,!0)+r,!0),le(t,e),n.write(t,{at:0}),n.flush()}var y={OK:0,ENOENT:1,EEXIST:2,EISDIR:3,ENOTDIR:4,ENOTEMPTY:5,EACCES:6,EINVAL:7,EBADF:8,ELOOP:9,ENOSPC:10,EIO:11,ENOTSUP:12,EPERM:13},J=new TextEncoder,he=16384,xs=3e4,$t=new TextDecoder,Bs=1e3;function _s(n,t,e){for(let s=0;s<e;s++)if(n.charCodeAt(s)!==t.charCodeAt(s))return!1;return!0}function $e(n,t){return t==="/"?n!=="/":n.startsWith(t+"/")}function Ke(n,t){return{type:n.getUint8(t+b.TYPE),pathOffset:n.getUint32(t+b.PATH_OFFSET,!0),pathLength:n.getUint16(t+b.PATH_LENGTH,!0),nlink:n.getUint16(t+b.NLINK,!0)||1,mode:n.getUint32(t+b.MODE,!0),size:n.getFloat64(t+b.SIZE,!0),firstBlock:n.getUint32(t+b.FIRST_BLOCK,!0),blockCount:n.getUint32(t+b.BLOCK_COUNT,!0),mtime:n.getFloat64(t+b.MTIME,!0),ctime:n.getFloat64(t+b.CTIME,!0),atime:n.getFloat64(t+b.ATIME,!0),uid:n.getUint32(t+b.UID,!0),gid:n.getUint32(t+b.GID,!0)}}var Hs=4096,zs=64,$s=4096,de=20,Ks=class Lt{handle;pathIndex=new Map;inodeCount=0;blockSize=xt;totalBlocks=0;freeBlocks=0;inodeTableOffset=0;pathTableOffset=0;pathTableUsed=0;pathTableSize=0;bitmapOffset=0;dataOffset=0;umask=Pe;processUid=0;processGid=0;strictPermissions=!1;debug=!1;fdTable=new Map;nextFd=3;orphans=new Set;static isReadable(t){const e=t&3;return e===0||e===2}static isWritable(t){const e=t&3;return e===1||e===2}inodeBuf=new Uint8Array(F);inodeView=new DataView(this.inodeBuf.buffer);dirTimesDirty=new Set;dirTimesPersistedAt=0;dirTimesLatest=0;parentHintPath=null;parentHintIdx=-1;parentHintGen=-1;dirTimesBuf=new Uint8Array(16);dirTimesView=new DataView(this.dirTimesBuf.buffer);nameParent=new Int32Array(0);inodeCache=new Map;superblockBuf=new Uint8Array(E.SIZE);superblockView=new DataView(this.superblockBuf.buffer);bitmap=null;bitmapDirtyLo=1/0;bitmapDirtyHi=-1;superblockDirty=!1;freeBlocksOnDisk=0;pathUsedOnDisk=0;reservedLo=0;reservedHi=0;allocatedLo=1/0;allocatedHi=-1;freeInodeHint=0;implicitDirs=new Map;implicitDirsGen=-1;pathIndexGen=0;descCount=new Map;descCountGen=0;childIndex=new Map;childIndexGen=0;linkInodes=new Map;linkPathsByTarget=new Map;allocCursor=0;symlinkLoopDetected=!1;resolveFailureStatus(){return this.symlinkLoopDetected?y.ELOOP:y.ENOENT}maxInodes=4e6;maxBlocks=Ne;maxPathTable=256*1024*1024;maxVFSSize=100*1024*1024*1024;init(t,e){if(this.handle=t,this.formatted=!1,this.processUid=e?.uid??0,this.processGid=e?.gid??0,this.umask=e?.umask??Pe,this.strictPermissions=e?.strictPermissions??!1,this.debug=e?.debug??!1,e?.limits&&(e.limits.maxInodes!=null&&(this.maxInodes=e.limits.maxInodes),e.limits.maxBlocks!=null&&(this.maxBlocks=e.limits.maxBlocks),e.limits.maxPathTable!=null&&(this.maxPathTable=e.limits.maxPathTable),e.limits.maxVFSSize!=null&&(this.maxVFSSize=e.limits.maxVFSSize)),t.getSize()===0)this.format();else try{this.mount()}catch(i){const r=i.message??String(i);throw r.startsWith("Corrupt VFS:")?i:new Error(`Corrupt VFS: ${r}`)}}closeHandle(){try{this.writeBack()}catch{}try{this.handle?.close()}catch{}}formatted=!1;format(){this.formatted=!0,this.bitmapDirtyLo=this.allocatedLo=1/0,this.bitmapDirtyHi=this.allocatedHi=-1,this.reservedLo=this.reservedHi=0;const t=Me(Bt,xt,ce,this.maxBlocks);this.linkInodes.clear(),this.linkPathsByTarget.clear(),this.inodeCount=Bt,this.nameParent=new Int32Array(this.inodeCount),this.blockSize=xt,this.totalBlocks=t.totalBlocks,this.freeBlocks=t.totalBlocks,this.inodeTableOffset=t.inodeTableOffset,this.pathTableOffset=t.pathTableOffset,this.pathTableSize=t.pathTableSize,this.pathTableUsed=0,this.bitmapOffset=t.bitmapOffset,this.dataOffset=t.dataOffset,nt(this.handle,t.totalSize),this.handle.write(new Uint8Array(t.inodeTableSize),{at:this.inodeTableOffset}),this.bitmap=new Uint8Array(t.bitmapSize),this.handle.write(this.bitmap,{at:this.bitmapOffset}),this.publishInode(this.prepareInode("/",I.DIRECTORY,re,0)),this.writeSuperblock(),this.handle.flush()}isUnfinishedFormat(t){const e=this.superblockView,{inodeTableOffset:s,inodeTableSize:i,pathTableSize:r}=Me();if(!(e.getUint32(E.MAGIC,!0)===lt&&e.getUint32(E.INODE_COUNT,!0)===Bt&&e.getUint32(E.PATH_USED,!0)===0)&&this.superblockBuf.some(u=>u!==0))return!1;const o=new Uint8Array(Math.max(0,Math.min(i+r,t-s)));this.handle.read(o,{at:s});const c=(u,f)=>!o.subarray(u,f).some(m=>m!==0);return c(F,i)&&c(i+1,o.length)}mount(){let t=this.handle.getSize();if(t<E.SIZE)throw new Error(`Corrupt VFS: file too small (${t} bytes, need at least ${E.SIZE})`);Ms(this.handle)&&(t=this.handle.getSize()),this.handle.read(this.superblockBuf,{at:0});const e=this.superblockView;if(this.isUnfinishedFormat(t)){this.format();return}const s=e.getUint32(E.MAGIC,!0);if(s!==lt)throw new Error(`Corrupt VFS: bad magic 0x${s.toString(16)} (expected 0x${lt.toString(16)})`);const i=e.getUint32(E.VERSION,!0);if(i!==Nt)throw new Error(`Corrupt VFS: unsupported version ${i} (expected ${Nt})`);const r=e.getUint32(E.CRC32,!0);if(r!==0){const C=_t(this.superblockBuf,0,E.CRC32);if(C!==r)throw new Error(`Corrupt VFS: superblock checksum mismatch (stored 0x${r.toString(16)}, computed 0x${C.toString(16)})`)}const a=e.getUint32(E.INODE_COUNT,!0),o=e.getUint32(E.BLOCK_SIZE,!0),c=e.getUint32(E.TOTAL_BLOCKS,!0),u=e.getUint32(E.FREE_BLOCKS,!0),f=e.getFloat64(E.INODE_OFFSET,!0),m=e.getFloat64(E.PATH_OFFSET,!0),w=e.getFloat64(E.DATA_OFFSET,!0),p=e.getFloat64(E.BITMAP_OFFSET,!0),T=e.getUint32(E.PATH_USED,!0);if(o===0||(o&o-1)!==0)throw new Error(`Corrupt VFS: invalid block size ${o} (must be power of 2)`);if(a===0)throw new Error("Corrupt VFS: inode count is 0");if(u>c)throw new Error(`Corrupt VFS: free blocks (${u}) exceeds total blocks (${c})`);if(a>this.maxInodes)throw new Error(`Corrupt VFS: inode count ${a} exceeds maximum ${this.maxInodes}`);if(c>this.maxBlocks)throw new Error(`Corrupt VFS: total blocks ${c} exceeds maximum ${this.maxBlocks}`);if(t>this.maxVFSSize)throw new Error(`Corrupt VFS: file size ${t} exceeds maximum ${this.maxVFSSize}`);if(!Number.isFinite(f)||f<0||!Number.isFinite(m)||m<0||!Number.isFinite(p)||p<0||!Number.isFinite(w)||w<0)throw new Error("Corrupt VFS: non-finite or negative section offset");if(f!==E.SIZE)throw new Error(`Corrupt VFS: inode table offset ${f} (expected ${E.SIZE})`);const h=f+a*F;if(m!==h)throw new Error(`Corrupt VFS: path table offset ${m} (expected ${h})`);if(p<=m)throw new Error(`Corrupt VFS: bitmap offset ${p} must be after path table ${m}`);if(w<=p)throw new Error(`Corrupt VFS: data offset ${w} must be after bitmap ${p}`);if(c>(w-p)*8)throw new Error(`Corrupt VFS: total blocks (${c}) exceed bitmap region capacity (${(w-p)*8})`);const v=p-m;if(T>v)throw new Error(`Corrupt VFS: path used (${T}) exceeds path table size (${v})`);if(v>this.maxPathTable)throw new Error(`Corrupt VFS: path table size ${v} exceeds maximum ${this.maxPathTable}`);const N=w+c*o;if(N>this.maxVFSSize)throw new Error(`Corrupt VFS: computed layout size ${N} exceeds maximum ${this.maxVFSSize}`);if(t<w)throw new Error(`Corrupt VFS: file size ${t} too small for layout (the tables alone need ${w})`);this.inodeCount=a,this.blockSize=o,this.totalBlocks=c,this.freeBlocks=this.freeBlocksOnDisk=u,this.inodeTableOffset=f,this.pathTableOffset=m,this.dataOffset=w,this.bitmapOffset=p,this.pathTableUsed=this.pathUsedOnDisk=T,this.pathTableSize=v,this.load(t)}writeSuperblock(t=!1){const e=t?this.freeBlocks-this.freeInReserve():this.freeBlocks,s=t?Math.min(this.pathTableUsed+$s,this.pathTableSize):this.pathTableUsed,i=this.superblockView;i.setUint32(E.MAGIC,lt,!0),i.setUint32(E.VERSION,Nt,!0),i.setUint32(E.INODE_COUNT,this.inodeCount,!0),i.setUint32(E.BLOCK_SIZE,this.blockSize,!0),i.setUint32(E.TOTAL_BLOCKS,this.totalBlocks,!0),i.setUint32(E.FREE_BLOCKS,e,!0),i.setFloat64(E.INODE_OFFSET,this.inodeTableOffset,!0),i.setFloat64(E.PATH_OFFSET,this.pathTableOffset,!0),i.setFloat64(E.DATA_OFFSET,this.dataOffset,!0),i.setFloat64(E.BITMAP_OFFSET,this.bitmapOffset,!0),i.setUint32(E.PATH_USED,s,!0),i.setUint32(E.CRC32,_t(this.superblockBuf,0,E.CRC32),!0),this.handle.write(this.superblockBuf,{at:0}),this.superblockDirty=!1,this.freeBlocksOnDisk=e,this.pathUsedOnDisk=s}markBitmapDirty(t,e){const s=Math.max(e,this.bitmapDirtyHi)-Math.min(t,this.bitmapDirtyLo);this.bitmapDirtyHi>=0&&s>=Hs&&this.writeBitmap(),t<this.bitmapDirtyLo&&(this.bitmapDirtyLo=t),e>this.bitmapDirtyHi&&(this.bitmapDirtyHi=e)}freeInReserve(){let t=0;for(let e=this.reservedLo;e<this.reservedHi;e++)for(let s=~this.bitmap[e]&255;s;s&=s-1)t++;return t}writeBitmap(){if(this.bitmapDirtyHi<0)return;const t=this.bitmapDirtyLo;this.handle.write(this.bitmap.subarray(t,this.bitmapDirtyHi+1),{at:this.bitmapOffset+t}),this.bitmapDirtyLo=1/0,this.bitmapDirtyHi=-1,this.reservedLo=this.reservedHi=0}writeBitmapAhead(){if(this.allocatedHi>=0){const r=Math.min(this.allocatedHi+zs,this.totalBlocks>>>3);this.reservedLo=this.allocatedHi,this.reservedHi=Math.max(r,this.reservedLo)}if(this.bitmapDirtyHi<0)return;const{reservedLo:t,reservedHi:e}=this,s=this.bitmapDirtyLo,i=this.bitmap.slice(s,Math.max(this.bitmapDirtyHi+1,e));e>t&&i.fill(255,t-s,e-s),this.handle.write(i,{at:this.bitmapOffset+s}),this.bitmapDirtyLo=e>t?t:1/0,this.bitmapDirtyHi=e>t?e-1:-1}commitAllocations(){(!(this.allocatedHi<0||this.allocatedLo>=this.reservedLo&&this.allocatedHi<this.reservedHi)||this.superblockDirty||this.pathTableUsed>this.pathUsedOnDisk)&&(this.writeBitmapAhead(),this.writeSuperblock(!0)),this.allocatedLo=1/0,this.allocatedHi=-1}commitPending(){this.blocksFreedsinceTrim&&(this.trimTrailingBlocks(),this.blocksFreedsinceTrim=!1),this.superblockDirty&&this.commitAllocations(),this.dirTimesDirty.size&&this.dirTimesLatest-this.dirTimesPersistedAt>=Bs&&this.persistDirTimes()}writeBack(){this.bitmap&&(this.writeBitmap(),(this.superblockDirty||this.freeBlocks!==this.freeBlocksOnDisk||this.pathTableUsed!==this.pathUsedOnDisk)&&this.writeSuperblock(),this.dirTimesDirty.size&&this.persistDirTimes())}findLastUsedBlock(){const t=this.bitmap;for(let e=Math.ceil(this.totalBlocks/8)-1;e>=0;e--)if(t[e]!==0)for(let s=7;s>=0;s--){const i=e*8+s;if(i<this.totalBlocks&&t[e]&1<<s)return i}return-1}trimTrailingBlocks(){const t=this.findLastUsedBlock(),e=Math.max(t+1+he,ce);e>=this.totalBlocks||(this.writeBitmap(),this.bitmap=this.bitmap.slice(0,Math.ceil(e/8)),this.freeBlocks-=this.totalBlocks-e,this.totalBlocks=e,this.writeSuperblock(),this.handle.truncate(this.dataOffset+e*this.blockSize))}lastPreGrowCheck=0;preGrowNotBefore=0;maybePreGrow(t=!1){if(!this.bitmap)return!1;const e=Date.now();if(e<this.preGrowNotBefore||!t&&e-this.lastPreGrowCheck<250)return!1;this.lastPreGrowCheck=e;const s=this.totalBlocks-(this.findLastUsedBlock()+1);if(s>=he)return!1;const i=Math.min(this.maxBlocks,this.bitmapCapacityBlocks()),r=Math.ceil((he-s)/8)*8,a=Math.min(r,i-this.totalBlocks);if(a<=0)return!1;const o=this.totalBlocks+a;try{nt(this.handle,this.dataOffset+o*this.blockSize)}catch(u){throw this.preGrowNotBefore=e+xs,u}const c=Math.ceil(o/8);if(c>this.bitmap.byteLength){const u=new Uint8Array(c);u.set(this.bitmap),this.bitmap=u}return this.totalBlocks=o,this.freeBlocks+=a,this.superblockDirty=!0,this.commitPending(),!0}readTable(t,e,s){const i=new Uint8Array(e),r=this.handle.read(i,{at:t});if(r<e)throw new Error(`Corrupt VFS: ${s} cut short (${r} of ${e} bytes)`);return i}load(t){this.pathIndex.clear(),this.inodeCache.clear(),this.nameParent=new Int32Array(this.inodeCount),this.linkInodes.clear(),this.linkPathsByTarget.clear(),this.dirTimesDirty.clear(),this.orphans.clear(),this.allocCursor=0,this.freeInodeHint=0,this.bitmapDirtyLo=this.allocatedLo=1/0,this.bitmapDirtyHi=this.allocatedHi=-1,this.reservedLo=this.reservedHi=0;const e=this.readTable(this.inodeTableOffset,this.inodeCount*F,"inode table"),s=new DataView(e.buffer),i=this.pathTableUsed;this.pathTableUsed=Ls(s,this.inodeCount,this.pathTableSize);const r=this.readTable(this.pathTableOffset,this.pathTableUsed,"path table"),a=Us(e,r,{blockSize:this.blockSize,totalBlocks:this.totalBlocks,blocksInFile:Math.min(Math.floor((t-this.dataOffset)/this.blockSize),this.bitmapCapacityBlocks(),this.maxBlocks),pathTableUsed:i}),{names:o,repairs:c}=a,u=!o.has("/");if(u&&o.size===0)throw new Error(\'Corrupt VFS: root directory "/" not found in inode table\');const f=p=>{const T=this.inodeCache.get(p);if(T)return T;const h=Ke(s,p*F);return this.inodeCache.set(p,h),h};for(const[p,T]of o){const h=f(T);if(h.type!==I.HARDLINK){this.setPathIndex(p,T);continue}f(h.firstBlock),this.setPathIndex(p,h.firstBlock),this.linkInodes.set(p,T),this.trackLinkPath(h.firstBlock,p)}this.pathIndexGen++;for(const p of a.changed)this.handle.write(e.subarray(p*F,(p+1)*F),{at:this.inodeTableOffset+p*F});const m=this.readTable(this.bitmapOffset,a.bitmap.length,"block bitmap");let w=0;this.bitmap=a.bitmap;for(let p=0;p<m.length;p++)m[p]!==this.bitmap[p]&&(this.markBitmapDirty(p,p),this.bitmap[p]&~m[p]&&w++);w&&c.push("blocks that files hold were marked free"),this.superblockDirty||=a.totalBlocks!==this.totalBlocks,this.totalBlocks=a.totalBlocks,this.freeBlocks=a.totalBlocks-a.usedBlocks,this.writeBack(),u&&(this.createInode("/",I.DIRECTORY,re,0),c.push("the root directory was missing"));for(const p of a.sharing)c.push(this.separate(p));for(const p of a.moves)this.completeDirectoryMove(p.slot,p.from,p.to);if(this.commitPending(),this.writeBack(),c.length){const p=c.length>de?`; and ${c.length-de} more`:"";console.warn(`[VFS] volume repaired after an interrupted write: ${c.slice(0,de).join("; ")}${p}`)}}separate(t){const e=this.readInode(t),{firstBlock:s,blockCount:i}=e,r=c=>`"${this.readPath(c.pathOffset,c.pathLength)}"`,a=[];for(const c of new Set(this.pathIndex.values())){const u=this.readInode(c);c!==t&&u.type!==I.DIRECTORY&&u.firstBlock<s+i&&s<u.firstBlock+u.blockCount&&a.push(u)}if(a.length===0)return`${r(e)} shared blocks with a file that has its own copy now`;const o=`${r(e)} and ${a.map(r).join(", ")} held the same blocks, so the contents of one of them are lost`;try{const c=this.allocateBlocks(i);zt(this.handle,this.dataOffset+s*this.blockSize,this.dataOffset+c*this.blockSize,i*this.blockSize),this.commitAllocations(),e.firstBlock=c,this.writeInode(t,e),this.freeBlockRange(s,i);for(const u of a)this.reserveBlocks(u.firstBlock,u.blockCount);return o}catch(c){return`${o}, and they still do (${c.message})`}}takeParentHint(t){const e=this.parentHintPath===t?this.parentHintIdx:-1;return this.parentHintPath=null,e}nameSlot(t,e){return this.linkInodes.size===0?e:this.linkInodes.get(t)??e}touchRenameDirs(t,e,s,i,r){const a=this.touchParentDir(e,s,i);if(r>=0)return r!==a&&this.touchParentDir(t,s,r),a;const o=t.lastIndexOf("/");return(o!==e.lastIndexOf("/")||!_s(t,e,o))&&this.touchParentDir(t,s,-1),a}touchParentDir(t,e,s){let i=s;if(i<0){const a=t.lastIndexOf("/"),o=this.pathIndex.get(a>0?t.substring(0,a):"/");if(o===void 0)return-1;i=o}const r=this.readInode(i);return r.type!==I.DIRECTORY?-1:(r.mtime===e&&r.ctime===e||(r.mtime=r.ctime=e,this.dirTimesDirty.add(i),this.dirTimesLatest=e),i)}persistDirTimes(){for(const t of this.dirTimesDirty){const e=this.inodeCache.get(t);!e||e.type!==I.DIRECTORY||(this.dirTimesView.setFloat64(0,e.mtime,!0),this.dirTimesView.setFloat64(8,e.ctime,!0),this.handle.write(this.dirTimesBuf,{at:this.inodeTableOffset+t*F+b.MTIME}))}this.dirTimesDirty.clear(),this.dirTimesPersistedAt=this.dirTimesLatest}readInode(t){const e=this.inodeCache.get(t);if(e)return e;this.handle.read(this.inodeBuf,{at:this.inodeTableOffset+t*F});const s=Ke(this.inodeView,0);return this.inodeCache.set(t,s),s}writeInode(t,e,s){if(this.orphans.has(t))return;e.type===I.FREE?this.inodeCache.delete(t):this.inodeCache.set(t,e);const i=this.inodeView;i.setUint8(b.TYPE,e.type),i.setUint8(b.FLAGS,0),i.setUint16(b.MOVED_FROM_LENGTH,s?.length??0,!0),i.setUint32(b.PATH_OFFSET,e.pathOffset,!0),i.setUint16(b.PATH_LENGTH,e.pathLength,!0),i.setUint16(b.NLINK,e.nlink,!0),i.setUint32(b.MODE,e.mode,!0),i.setFloat64(b.SIZE,e.size,!0),i.setUint32(b.FIRST_BLOCK,s?.offset??e.firstBlock,!0),i.setUint32(b.BLOCK_COUNT,e.blockCount,!0),i.setFloat64(b.MTIME,e.mtime,!0),i.setFloat64(b.CTIME,e.ctime,!0),i.setFloat64(b.ATIME,e.atime,!0),i.setUint32(b.UID,e.uid,!0),i.setUint32(b.GID,e.gid,!0);const r=this.inodeTableOffset+t*F;this.handle.write(this.inodeBuf,{at:r})}readPath(t,e){const s=new Uint8Array(e);return this.handle.read(s,{at:this.pathTableOffset+t}),$t.decode(s)}appendPath(t){const e=J.encode(t),s=this.pathTableUsed;return s+e.byteLength>this.pathTableSize&&this.growPathTable(s+e.byteLength),this.handle.write(e,{at:this.pathTableOffset+s}),this.pathTableUsed+=e.byteLength,{offset:s,length:e.byteLength}}growPathTable(t){const e=this.dataOffset+this.totalBlocks*this.blockSize-this.bitmapOffset,s=_e(Math.max(this.pathTableSize,t+Ue-this.pathTableSize),e),i=Math.min(s,this.maxPathTable-this.pathTableSize);if(this.pathTableSize+i<t)throw new Error(`ENOSPC: path table cannot hold ${t} bytes (limit ${this.maxPathTable})`);this.writeBack(),He(this.handle,"paths",i),this.pathTableSize+=i,this.bitmapOffset+=i,this.dataOffset+=i}zeroFileRange(t,e,s=1/0){if(e<=0)return;const i=Math.min(t+e,s);if(i<=t)return;const r=4*1024*1024,a=i-t,o=new Uint8Array(Math.min(a,r));let c=0;for(;c<a;){const u=Math.min(r,a-c),f=u<o.length?o.subarray(0,u):o;this.handle.write(f,{at:t+c}),c+=u}}allocateBlocks(t){if(t===0)return 0;const e=this.findRun(t);return e<0?this.growAndAllocate(t):this.takeRun(e,t)}takeRun(t,e){return this.reserveBlocks(t,e),this.allocCursor=t+e>=this.totalBlocks?0:t+e,t}reserveBlocks(t,e){if(e===0)return;this.freeBlocks-=Ht(this.bitmap,t,e);const s=t>>>3,i=t+e-1>>>3;this.markBitmapDirty(s,i),s<this.allocatedLo&&(this.allocatedLo=s),i>this.allocatedHi&&(this.allocatedHi=i)}allocateForReplacement(t,e){if(e===0)return 0;let s=this.findRun(e);if(s<0&&t.blockCount>0){const{firstBlock:i,blockCount:r}=t;if(e<=r)return i;xe(this.bitmap,i,r),s=this.findRun(e),Ht(this.bitmap,i,r)}return s<0?this.growAndAllocate(e):this.takeRun(s,e)}findRun(t){const e=this.scanForRun(this.allocCursor,this.totalBlocks,t);return e>=0||this.allocCursor===0?e:this.scanForRun(0,Math.min(this.allocCursor+t-1,this.totalBlocks),t)}scanForRun(t,e,s){const i=this.bitmap;let r=0,a=t;for(let o=t;o<e;o++){if(r===0&&(o&7)===0&&i[o>>>3]===255){o+=7,a=o+1;continue}if(i[o>>>3]>>>(o&7)&1)r=0,a=o+1;else if(++r===s)return a}return-1}bitmapCapacityBlocks(){return(this.dataOffset-this.bitmapOffset)*8}growAndAllocate(t){const e=this.totalBlocks,s=Math.min(this.maxBlocks,this.bitmapCapacityBlocks());let i=Math.max(e*2,e+t);if(i>s&&(i=s),i<e+t)throw new Error(`ENOSPC: cannot allocate ${t} blocks (total ${e}, ceiling ${s})`);try{nt(this.handle,this.dataOffset+i*this.blockSize)}catch(c){if(i===e+t)throw c;i=e+t,nt(this.handle,this.dataOffset+i*this.blockSize)}const r=i-e,a=Math.ceil(i/8),o=new Uint8Array(a);return o.set(this.bitmap),this.bitmap=o,this.totalBlocks=i,this.freeBlocks+=r,this.superblockDirty=!0,this.reserveBlocks(e,t),e}blocksFreedsinceTrim=!1;freeBlockRange(t,e){e!==0&&(this.freeBlocks+=xe(this.bitmap,t,e),this.markBitmapDirty(t>>>3,t+e-1>>>3),this.blocksFreedsinceTrim=!0)}setContents(t,e,s,i,r){const{firstBlock:a,blockCount:o}=e;(s!==a||i>o)&&this.commitAllocations(),e.firstBlock=i===0?0:s,e.blockCount=i,e.size=r,e.mtime=e.ctime=Date.now(),this.writeInode(t,e);const c=a+o;i===0||s>=c||s+i<=a?this.freeBlockRange(a,o):(this.freeBlockRange(a,Math.max(0,s-a)),this.freeBlockRange(s+i,Math.max(0,c-(s+i))))}copyToLargerRun(t,e){const s=this.allocateBlocks(e);return zt(this.handle,this.blockAt(t.firstBlock),this.blockAt(s),t.size),s}blockAt(t){return this.dataOffset+t*this.blockSize}findFreeInode(){for(let e=this.freeInodeHint;e<this.inodeCount;e++){if(this.inodeCache.has(e))continue;const s=this.inodeTableOffset+e*F,i=new Uint8Array(1);if(this.handle.read(i,{at:s}),i[0]===I.FREE)return this.freeInodeHint=e+1,e}const t=this.growInodeTable();return this.freeInodeHint=t+1,t}growInodeTable(){const t=this.inodeCount,e=this.dataOffset+this.totalBlocks*this.blockSize-this.pathTableOffset,s=Math.ceil(_e(t*F,e)/F),i=Math.min(t+s,this.maxInodes);if(i<=t)throw new Error(`ENOSPC: no free inode (limit ${this.maxInodes})`);const r=(i-t)*F;this.writeBack(),He(this.handle,"inodes",r),this.pathTableOffset+=r,this.bitmapOffset+=r,this.dataOffset+=r,this.inodeCount=i;const a=new Int32Array(i);return a.set(this.nameParent.subarray(0,Math.min(this.nameParent.length,i))),this.nameParent=a,t}readData(t,e,s){const i=new Uint8Array(s),r=this.dataOffset+t*this.blockSize;return this.handle.read(i,{at:r}),i}writeData(t,e){const s=this.dataOffset+t*this.blockSize;this.handle.write(e,{at:s})}resolvePath(t,e=0){if(e===0&&(this.symlinkLoopDetected=!1),e>oe){this.symlinkLoopDetected=!0;return}const s=this.pathIndex.get(t);if(s===void 0)return this.resolvePathComponents(t,!0,e);const i=this.readInode(s);if(i.type===I.SYMLINK){const r=$t.decode(this.readData(i.firstBlock,i.blockCount,i.size)),a=r.startsWith("/")?r:this.resolveRelative(t,r);return this.resolvePath(a,e+1)}return s}resolvePathComponents(t,e=!0,s=0){return this.resolvePathFull(t,e,s)?.idx}resolvePathFull(t,e=!0,s=0){if(s===0&&(this.symlinkLoopDetected=!1),s>oe){this.symlinkLoopDetected=!0;return}const i=t.split("/").filter(Boolean);let r="/";for(let o=0;o<i.length;o++){const c=o===i.length-1;r=r==="/"?"/"+i[o]:r+"/"+i[o];const u=this.pathIndex.get(r);if(u===void 0)return;const f=this.readInode(u);if(f.type===I.SYMLINK&&(!c||e)){const m=$t.decode(this.readData(f.firstBlock,f.blockCount,f.size)),w=m.startsWith("/")?m:this.resolveRelative(r,m);if(c)return this.resolvePathFull(w,!0,s+1);const p=i.slice(o+1).join("/"),T=w+(p?"/"+p:"");return this.resolvePathFull(T,e,s+1)}}const a=this.pathIndex.get(r);if(a!==void 0)return{idx:a,resolvedPath:r}}resolveDanglingLink(t,e=0){if(e>oe)return null;const s=this.pathIndex.get(t);if(s===void 0)return t;const i=this.readInode(s);if(i.type!==I.SYMLINK)return t;const r=$t.decode(this.readData(i.firstBlock,i.blockCount,i.size)),a=r.startsWith("/")?r:this.resolveRelative(t,r);return this.resolveDanglingLink(a,e+1)}resolveRelative(t,e){const i=((t.substring(0,t.lastIndexOf("/"))||"/")+"/"+e).split("/").filter(Boolean),r=[];for(const a of i)if(a!=="."){if(a===".."){r.pop();continue}r.push(a)}return"/"+r.join("/")}createInode(t,e,s,i,r){const a=this.prepareInode(t,e,s,i,r);return this.commitAllocations(),this.publishInode(a)}prepareInode(t,e,s,i,r){const a=this.findFreeInode(),{offset:o,length:c}=this.appendPath(t),u=Date.now();let f=0,m=0;r&&r.byteLength>0&&(m=Math.ceil(r.byteLength/this.blockSize),f=this.allocateBlocks(m),this.writeData(f,r));const w={type:e,pathOffset:o,pathLength:c,nlink:e===I.DIRECTORY?2:1,mode:s,size:i,firstBlock:f,blockCount:m,mtime:u,ctime:u,atime:u,uid:this.processUid,gid:this.processGid};return{idx:a,path:t,inode:w}}publishInode({idx:t,path:e,inode:s}){const i=e===this.parentHintPath&&this.pathIndexGen===this.parentHintGen?this.parentHintIdx:-1;return this.parentHintPath=null,this.writeInode(t,s),this.setPathIndex(e,t),this.pathIndexGen++,this.nameParent[t]=this.touchParentDir(e,s.mtime,i)+1,t}createLinkInode(t,e){const s=this.findFreeInode(),{offset:i,length:r}=this.appendPath(t),a=Date.now(),o={type:I.HARDLINK,pathOffset:i,pathLength:r,nlink:1,mode:0,size:0,firstBlock:e,blockCount:0,mtime:a,ctime:a,atime:a,uid:this.processUid,gid:this.processGid};return this.commitAllocations(),this.writeInode(s,o),s}trackLinkPath(t,e){let s=this.linkPathsByTarget.get(t);s||(s=new Set,this.linkPathsByTarget.set(t,s)),s.add(e)}untrackLinkPath(t,e){const s=this.linkPathsByTarget.get(t);s&&(s.delete(e),s.size===0&&this.linkPathsByTarget.delete(t))}nameCount(t){return this.orphans.has(t)?0:1+(this.linkPathsByTarget.get(t)?.size??0)}releaseInode(t,e){e.type=I.FREE,this.writeInode(t,e),this.nameParent[t]=0,t<this.freeInodeHint&&(this.freeInodeHint=t)}removeName(t,e){const s=this.linkInodes.size===0?void 0:this.linkInodes.get(t);if(s!==void 0){this.linkInodes.delete(t),this.untrackLinkPath(e,t),this.releaseInode(s,this.readInode(s));const a=this.readInode(e);a.nlink=this.nameCount(e),a.ctime=Date.now(),this.writeInode(e,a),this.deletePathIndex(t);return}const i=this.readInode(e),r=this.linkPathsByTarget.size===0?void 0:this.linkPathsByTarget.get(e);if(r&&r.size>0){const a=r.values().next().value,o=this.linkInodes.get(a);this.nameParent[e]=this.nameParent[o],this.linkInodes.delete(a),this.untrackLinkPath(e,a);const c=this.readInode(o);i.pathOffset=c.pathOffset,i.pathLength=c.pathLength,i.nlink=this.nameCount(e),i.ctime=Date.now(),this.writeInode(e,i),this.releaseInode(o,c),this.deletePathIndex(t);return}if(i.nlink=0,this.isOpen(e)){const a={...i};this.writeInode(e,{...i,type:I.FREE}),this.inodeCache.set(e,a),this.orphans.add(e)}else this.releaseInode(e,i),this.freeBlockRange(i.firstBlock,i.blockCount);this.deletePathIndex(t)}writeNewPath(t,e,s,i,r){const a=this.nameSlot(t,e),o=this.readInode(a);o.pathOffset=s.offset,o.pathLength=s.length,i&&(o.ctime=i),this.writeInode(a,o,r)}moveName(t,e,s){const i=this.linkInodes.size===0?void 0:this.linkInodes.get(t);i!==void 0&&(this.linkInodes.delete(t),this.linkInodes.set(e,i),this.untrackLinkPath(s,t),this.trackLinkPath(s,e)),this.deletePathIndex(t),this.setPathIndex(e,s)}completeDirectoryMove(t,e,s){const i=this.readInode(t),r=e+"/",a=s+"/";if(this.hasDescendants(s)){const c=[];for(const[u,f]of this.pathIndex)u.startsWith(a)&&this.readInode(this.nameSlot(u,f)).pathOffset<i.pathOffset&&c.push(u);for(const u of c)this.removeName(u,this.pathIndex.get(u))}const o=[];for(const[c,u]of this.pathIndex)c.startsWith(r)&&o.push({path:c,idx:u,to:this.appendPath(s+c.substring(e.length))});this.commitAllocations();for(const{path:c,idx:u,to:f}of o){const m=s+c.substring(e.length),w=this.pathIndex.get(m);w!==void 0&&this.removeName(m,w),this.writeNewPath(c,u,f,0),this.moveName(c,m,u)}this.pathIndexGen++,this.writeInode(t,i)}linkNamesFor(t){if(this.linkPathsByTarget.size===0)return[];t=this.normalizePath(t);const e=this.pathIndex.get(t);if(e===void 0)return[];const s=this.linkPathsByTarget.get(e);if(!s||s.size===0)return[];const i=[],r=this.readInode(e),a=this.readPath(r.pathOffset,r.pathLength);a!==t&&i.push(a);for(const o of s)o!==t&&i.push(o);return i}normalizePath(t){if(t.charCodeAt(0)!==47&&(t="/"+t),t.length===1||t.indexOf("/.")===-1&&t.indexOf("//")===-1&&t.charCodeAt(t.length-1)!==47)return t;const e=t.split("/").filter(Boolean),s=[];for(const i of e)if(i!=="."){if(i===".."){s.pop();continue}s.push(i)}return"/"+s.join("/")}read(t){const e=this.debug?performance.now():0;t=this.normalizePath(t);let s=this.pathIndex.get(t);if(s!==void 0){const a=this.inodeCache.get(s);if(a)if(a.type===I.SYMLINK)s=this.resolvePathComponents(t,!0);else{if(a.type===I.DIRECTORY)return{status:y.EISDIR,data:null};{const o=a.size>0?this.readData(a.firstBlock,a.blockCount,a.size):new Uint8Array(0);if(this.debug){const c=performance.now();console.log(`[VFS read] path=${t} size=${a.size} TOTAL=${(c-e).toFixed(3)}ms (fast)`)}return{status:0,data:o}}}}if(s===void 0&&(s=this.resolvePathComponents(t,!0)),s===void 0)return{status:this.resolveFailureStatus(),data:null};const i=this.readInode(s);if(i.type===I.DIRECTORY)return{status:y.EISDIR,data:null};const r=i.size>0?this.readData(i.firstBlock,i.blockCount,i.size):new Uint8Array(0);if(this.debug){const a=performance.now();console.log(`[VFS read] path=${t} size=${i.size} TOTAL=${(a-e).toFixed(3)}ms (slow path)`)}return{status:0,data:r}}resolveWriteTarget(t){const e=this.ensureParent(t);if(e!==0)return{status:e,path:t};let s=this.resolvePathComponents(t,!0);if(s===void 0){const r=this.resolveDanglingLink(t);if(r===null)return{status:y.ELOOP,path:t};if(r!==t){t=r;const a=this.ensureParent(t);if(a!==0)return{status:a,path:t};s=this.resolvePathComponents(t,!0)}}return{status:(s===void 0?this.isImplicitDirectory(t):this.readInode(s).type===I.DIRECTORY)?y.EISDIR:0,path:t,idx:s}}write(t,e,s=0){const i=this.debug?performance.now():0;t=this.normalizePath(t);const r=this.debug?performance.now():0,a=this.resolveWriteTarget(t);if(a.status!==0)return{status:a.status};t=a.path;const o=a.idx,c=this.debug?performance.now():0;let u=c,f=c,m=c;if(o!==void 0){const p=this.readInode(o),T=Math.ceil(e.byteLength/this.blockSize),h=this.allocateForReplacement(p,T);u=this.debug?performance.now():0,T>0&&this.writeData(h,e),f=this.debug?performance.now():0,this.setContents(o,p,h,T,e.byteLength),m=this.debug?performance.now():0}else{const p=Rs&~(this.umask&511);this.createInode(t,I.FILE,p,e.byteLength,e),u=this.debug?performance.now():0,f=u,m=u}this.commitPending(),s&1&&this.flush();const w=this.debug?performance.now():0;if(this.debug){const p=o!==void 0;console.log(`[VFS write] path=${t} size=${e.byteLength} ${p?"UPDATE":"CREATE"} normalize=${(r-i).toFixed(3)}ms resolve=${(c-r).toFixed(3)}ms alloc=${(u-c).toFixed(3)}ms data=${(f-u).toFixed(3)}ms inode=${(m-f).toFixed(3)}ms flush=${(w-m).toFixed(3)}ms TOTAL=${(w-i).toFixed(3)}ms`)}return{status:0}}append(t,e){t=this.normalizePath(t);const s=this.resolvePathComponents(t,!0);if(s===void 0)return this.write(t,e);const i=this.readInode(s);if(i.type===I.DIRECTORY)return{status:y.EISDIR};const r=i.size+e.byteLength,a=Math.ceil(r/this.blockSize);if(a<=i.blockCount)return this.handle.write(e,{at:this.dataOffset+i.firstBlock*this.blockSize+i.size}),this.setContents(s,i,i.firstBlock,i.blockCount,r),this.commitPending(),{status:0};const o=this.copyToLargerRun(i,a);return this.handle.write(e,{at:this.blockAt(o)+i.size}),this.setContents(s,i,o,a,r),this.commitPending(),{status:0}}unlink(t){if(!t)return{status:y.ENOENT};const e=t.length>1&&(t.endsWith("/")||t.endsWith("/."));t=this.normalizePath(t);const s=this.pathIndex.get(t);if(s===void 0)return e&&this.isImplicitDirectory(t)?{status:y.EISDIR}:{status:y.ENOENT};if(this.readInode(s).type===I.DIRECTORY)return{status:y.EISDIR};if(e)return{status:y.ENOTDIR};const r=this.nameParent[this.nameSlot(t,s)]-1;return this.removeName(t,s),this.pathIndexGen++,this.touchParentDir(t,Date.now(),r),this.commitPending(),{status:0}}stat(t){t=this.normalizePath(t);const e=this.resolvePathComponents(t,!0);if(e===void 0){const s=this.resolveFailureStatus();return this.isImplicitDirectory(t)?this.encodeImplicitDirStatResponse(t):{status:s,data:null}}return this.encodeStatResponse(e)}lstat(t){t=this.normalizePath(t);let e=this.resolvePathComponents(t,!1);return e===void 0&&(e=this.resolvePathComponents(t,!0),e===void 0)?this.isImplicitDirectory(t)?this.encodeImplicitDirStatResponse(t):{status:y.ENOENT,data:null}:this.encodeStatResponse(e)}encodeStatResponse(t){const e=this.readInode(t),s=e.type===I.DIRECTORY?2+this.countSubdirectories(this.readPath(e.pathOffset,e.pathLength)):this.nameCount(t),i=new Uint8Array(53),r=new DataView(i.buffer);return r.setUint8(0,e.type),r.setUint32(1,e.mode,!0),r.setFloat64(5,e.size,!0),r.setFloat64(13,e.mtime,!0),r.setFloat64(21,e.ctime,!0),r.setFloat64(29,e.atime,!0),r.setUint32(37,e.uid,!0),r.setUint32(41,e.gid,!0),r.setUint32(45,t,!0),r.setUint32(49,s,!0),{status:0,data:i}}mkdir(t,e=0,s=511){if(t=this.normalizePath(t),(e&1)!==0)return this.mkdirRecursive(t,s);if(this.pathIndex.has(t)||this.isImplicitDirectory(t))return{status:y.EEXIST,data:null};const r=this.ensureParent(t);return r!==0?{status:r,data:null}:(this.createInode(t,I.DIRECTORY,this.dirModeFor(s),0),this.commitPending(),{status:0,data:null})}dirModeFor(t){return Fs|t&4095&~(this.umask&511)}fileModeFor(t){return Le|t&4095&~(this.umask&511)}mkdirRecursive(t,e=511){const s=t.split("/").filter(Boolean);let i="";const r=[];let a=-1;for(const o of s){if(i+="/"+o,this.pathIndex.has(i)){const c=this.pathIndex.get(i);if(this.readInode(c).type!==I.DIRECTORY)return{status:y.ENOTDIR,data:null};a=c;continue}r.push(this.prepareInode(i,I.DIRECTORY,this.dirModeFor(e),0))}r.length&&this.commitAllocations();for(const o of r)a>=0&&(this.parentHintPath=o.path,this.parentHintIdx=a,this.parentHintGen=this.pathIndexGen),a=this.publishInode(o);return this.commitPending(),{status:0,data:r.length?J.encode(r[0].path):null}}rmdir(t,e=0){if(!t)return{status:y.ENOENT};if(t==="."||t.endsWith("/."))return{status:y.EINVAL};t=this.normalizePath(t);const s=(e&1)!==0,i=this.pathIndex.get(t);if(i===void 0){if(this.isImplicitDirectory(t)){if(this.getDirectChildrenWithImplicit(t).length>0){if(!s)return{status:y.ENOTEMPTY};for(const u of this.getAllDescendants(t))this.removeName(u,this.pathIndex.get(u));this.pathIndexGen++,this.commitPending()}return{status:0}}return{status:y.ENOENT}}if(this.readInode(i).type!==I.DIRECTORY)return{status:y.ENOTDIR};if(this.getDirectChildren(t).length>0){if(!s)return{status:y.ENOTEMPTY};for(const c of this.getAllDescendants(t))this.removeName(c,this.pathIndex.get(c))}if(t==="/")return this.pathIndexGen++,this.commitPending(),{status:0};const o=this.nameParent[i]-1;return this.removeName(t,i),this.pathIndexGen++,this.touchParentDir(t,Date.now(),o),this.commitPending(),{status:0}}readdir(t,e=0){t=this.normalizePath(t);const s=this.resolvePathFull(t,!0);let i;if(s){if(this.readInode(s.idx).type!==I.DIRECTORY)return{status:y.ENOTDIR,data:null};i=s.resolvedPath}else if(this.isImplicitDirectory(t))i=t;else return{status:y.ENOENT,data:null};if((e&1)!==0){this.ensureChildIndex();const w=this.childIndex.get(i);if(!w)return{status:0,data:new Uint8Array([0,0,0,0])};const p=[...w.keys()].sort(),T=i==="/"?"/":i+"/";let h=4;for(const _ of p)h+=3+_.length*3;const v=new Uint8Array(h),N=new DataView(v.buffer);N.setUint32(0,p.length,!0);let C=4;for(const _ of p){const{written:st}=J.encodeInto(_,v.subarray(C+2));N.setUint16(C,st,!0),C+=2+st;const ot=this.pathIndex.get(T+_);v[C++]=ot===void 0?I.DIRECTORY:this.readInode(ot).type}return{status:0,data:v.subarray(0,C)}}this.ensureChildIndex();const a=this.childIndex.get(i);if(!a)return{status:0,data:new Uint8Array([0,0,0,0])};const o=[...a.keys()].sort();let c=4;for(const w of o)c+=2+w.length*3;const u=new Uint8Array(c),f=new DataView(u.buffer);f.setUint32(0,o.length,!0);let m=4;for(const w of o){const{written:p}=J.encodeInto(w,u.subarray(m+2));f.setUint16(m,p,!0),m+=2+p}return{status:0,data:u.subarray(0,m)}}rename(t,e,s=!1){if(!t||!e)return{status:y.ENOENT};const i=e.length>1&&(e.endsWith("/")||e.endsWith("/."));t=this.normalizePath(t),e=this.normalizePath(e);const r=this.pathIndex.get(t);if(r===void 0)return{status:y.ENOENT};if(i&&this.readInode(r).type!==I.DIRECTORY){const N=this.pathIndex.get(e);return N===void 0&&!this.isImplicitDirectory(e)?{status:y.ENOENT}:N!==void 0&&this.readInode(N).type!==I.DIRECTORY?{status:y.ENOTDIR}:{status:y.EISDIR}}if(t===e)return{status:0};if(this.pathIndex.get(e)===r)return{status:0};if(this.readInode(r).type===I.DIRECTORY){if($e(e,t))return{status:y.EINVAL};if($e(t,e))return{status:y.ENOTEMPTY}}const a=this.ensureParent(e);if(a!==0)return{status:a};const o=this.takeParentHint(e),c=this.pathIndex.get(e),u=c===void 0&&this.isImplicitDirectory(e);if(c!==void 0||u){const N=this.readInode(r).type===I.DIRECTORY,C=u||c!==void 0&&this.readInode(c).type===I.DIRECTORY;if(N&&!C)return{status:y.ENOTDIR};if(!N&&C)return{status:y.EISDIR};if(C&&!s&&this.hasDescendants(e))return{status:y.ENOTEMPTY}}const f=this.readInode(r),m=this.nameSlot(t,r),w=this.nameParent[m]-1,p=Date.now(),T=f.type===I.DIRECTORY&&(this.hasDescendants(t)||this.hasDescendants(e)),h={offset:f.pathOffset,length:f.pathLength},v=this.appendPath(e);return this.commitAllocations(),this.writeNewPath(t,r,v,p,T?h:void 0),c!==void 0&&this.removeName(e,c),this.moveName(t,e,r),this.pathIndexGen++,T&&this.completeDirectoryMove(r,t,e),this.nameParent[m]=this.touchRenameDirs(t,e,p,o,w)+1,this.commitPending(),{status:0}}exists(t){t=this.normalizePath(t);const e=this.resolvePathComponents(t,!0),s=new Uint8Array(1);return s[0]=e!==void 0||this.isImplicitDirectory(t)?1:0,{status:0,data:s}}truncate(t,e=0){t=this.normalizePath(t);const s=this.resolvePathComponents(t,!0);return s===void 0?{status:this.resolveFailureStatus()}:this.truncateInode(s,e)}truncateInode(t,e){const s=this.readInode(t);if(s.type===I.DIRECTORY)return{status:y.EISDIR};const i=Math.ceil(e/this.blockSize);let r=s.firstBlock;if(e>s.size){const a=this.handle.getSize();i>s.blockCount&&(r=this.copyToLargerRun(s,i)),this.zeroFileRange(this.blockAt(r)+s.size,e-s.size,a)}return this.setContents(t,s,r,i,e),this.commitPending(),{status:0}}copy(t,e,s=0){t=this.normalizePath(t),e=this.normalizePath(e);const i=this.resolvePathComponents(t,!0);if(i===void 0)return{status:this.resolveFailureStatus()};const r=this.readInode(i);if(r.type===I.DIRECTORY)return{status:y.ENOTSUP};if(s&1&&(this.pathIndex.has(e)||this.isImplicitDirectory(e)))return{status:y.EEXIST};if(t===e)return{status:0};const a=this.resolveWriteTarget(e);if(a.status!==0)return{status:a.status};const o=Le|r.mode&4095,{size:c}=r,u=Math.ceil(c/this.blockSize),f=a.idx===void 0?this.prepareInode(a.path,I.FILE,o,c):{idx:a.idx,path:a.path,inode:this.readInode(a.idx)},{inode:m}=f,w=a.idx===void 0||a.idx===i?this.allocateBlocks(u):this.allocateForReplacement(m,u);return zt(this.handle,this.blockAt(r.firstBlock),this.blockAt(w),c),a.idx===void 0?(m.firstBlock=w,m.blockCount=u,this.commitAllocations(),this.publishInode(f)):(m.mode=m.mode&ae|r.mode&4095,this.setContents(a.idx,m,w,u,c)),this.commitPending(),{status:0}}access(t,e=0){if(!t)return{status:y.ENOENT};t=this.normalizePath(t);const s=this.resolvePathComponents(t,!0);if(s===void 0){const a=this.resolveFailureStatus();return this.isImplicitDirectory(t)?{status:0}:{status:a}}if(e===0)return{status:0};if(!this.strictPermissions)return{status:0};const i=this.readInode(s),r=this.getEffectivePermission(i);return e&4&&!(r&4)?{status:y.EACCES}:e&2&&!(r&2)?{status:y.EACCES}:e&1&&!(r&1)?{status:y.EACCES}:{status:0}}getEffectivePermission(t){const e=t.mode&511;return this.processUid===t.uid?e>>>6&7:this.processGid===t.gid?e>>>3&7:e&7}realpath(t){t=this.normalizePath(t);const e=this.resolvePathComponents(t,!0);if(e===void 0){const r=this.resolveFailureStatus();return this.isImplicitDirectory(t)?{status:0,data:J.encode(t)}:{status:r,data:null}}const s=this.readInode(e),i=this.readPath(s.pathOffset,s.pathLength);return{status:0,data:J.encode(i)}}chmod(t,e,s=!0){if(!t)return{status:y.ENOENT};t=this.normalizePath(t);const i=this.resolvePathComponents(t,s);if(i===void 0)return{status:this.resolveFailureStatus()};const r=this.readInode(i);return r.mode=r.mode&ae|e&4095,r.ctime=Date.now(),this.writeInode(i,r),{status:0}}chown(t,e,s,i=!0){if(!t)return{status:y.ENOENT};t=this.normalizePath(t);const r=this.resolvePathComponents(t,i);if(r===void 0)return{status:this.resolveFailureStatus()};const a=this.readInode(r);return a.uid=e,a.gid=s,a.ctime=Date.now(),this.writeInode(r,a),{status:0}}utimes(t,e,s,i=!0){if(!t)return{status:y.ENOENT};t=this.normalizePath(t);const r=this.resolvePathComponents(t,i);if(r===void 0)return{status:this.resolveFailureStatus()};const a=this.readInode(r);return a.atime=e,a.mtime=s,a.ctime=Date.now(),this.writeInode(r,a),{status:0}}symlink(t,e){if(e=this.normalizePath(e),this.pathIndex.has(e)||this.isImplicitDirectory(e))return{status:y.EEXIST};const s=this.ensureParent(e);if(s!==0)return{status:s};const i=J.encode(t);return this.createInode(e,I.SYMLINK,vs,i.byteLength,i),this.commitPending(),{status:0}}readlink(t){if(!t)return{status:y.ENOENT,data:null};const e=t.length>1&&(t.endsWith("/")||t.endsWith("/."));if(t=this.normalizePath(t),e)return this.resolvePathComponents(t,!0)===void 0?{status:this.resolveFailureStatus(),data:null}:{status:y.EINVAL,data:null};const s=this.pathIndex.get(t);if(s===void 0)return{status:y.ENOENT,data:null};const i=this.readInode(s);return i.type!==I.SYMLINK?{status:y.EINVAL,data:null}:{status:0,data:this.readData(i.firstBlock,i.blockCount,i.size)}}link(t,e){t=this.normalizePath(t),e=this.normalizePath(e);const s=this.resolvePathComponents(t,!0);if(s===void 0)return{status:this.resolveFailureStatus()};const i=this.readInode(s);if(i.type===I.DIRECTORY)return{status:y.EPERM};if(this.pathIndex.has(e)||this.isImplicitDirectory(e))return{status:y.EEXIST};const r=this.ensureParent(e);if(r!==0)return{status:r};const a=this.takeParentHint(e),o=this.createLinkInode(e,s);return this.linkInodes.set(e,o),this.trackLinkPath(s,e),this.setPathIndex(e,s),this.pathIndexGen++,i.nlink=this.nameCount(s),i.ctime=Date.now(),this.writeInode(s,i),this.nameParent[o]=this.touchParentDir(e,i.ctime,a)+1,this.commitPending(),{status:0}}open(t,e,s,i=438){if(!t)return{status:y.ENOENT,data:null};const r=t.length>1&&(t.endsWith("/")||t.endsWith("/."));t=this.normalizePath(t);const a=(e&64)!==0,o=(e&512)!==0,c=(e&128)!==0;let u=this.resolvePathComponents(t,!0);if(r&&u!==void 0&&this.readInode(u).type!==I.DIRECTORY)return{status:y.ENOTDIR,data:null};if(u===void 0){const w=this.resolveDanglingLink(t);if(w===null)return{status:y.ELOOP,data:null};w!==t&&(t=w,u=this.resolvePathComponents(t,!0))}if(Lt.isWritable(e)&&(u!==void 0?this.readInode(u).type===I.DIRECTORY:this.isImplicitDirectory(t)))return{status:y.EISDIR,data:null};if(u===void 0){if(!a)return{status:this.resolveFailureStatus(),data:null};const w=this.ensureParent(t);if(w!==0)return{status:w,data:null};u=this.createInode(t,I.FILE,this.fileModeFor(i),0),this.commitPending()}else{if(c&&a)return{status:y.EEXIST,data:null};o&&this.truncate(t,0)}const f=this.nextFd++;this.fdTable.set(f,{tabId:s,inodeIdx:u,position:0,flags:e});const m=new Uint8Array(4);return new DataView(m.buffer).setUint32(0,f,!0),{status:0,data:m}}close(t){const e=this.fdTable.get(t);return e?(this.fdTable.delete(t),this.dropOrphan(e.inodeIdx),{status:0}):{status:y.EBADF}}isOpen(t){for(const e of this.fdTable.values())if(e.inodeIdx===t)return!0;return!1}dropOrphan(t){if(!this.orphans.has(t)||this.isOpen(t))return;const{firstBlock:e,blockCount:s}=this.readInode(t);this.orphans.delete(t),this.inodeCache.delete(t),this.nameParent[t]=0,t<this.freeInodeHint&&(this.freeInodeHint=t),this.freeBlockRange(e,s)}fread(t,e,s){const i=this.fdTable.get(t);if(!i)return{status:y.EBADF,data:null};if(!Lt.isReadable(i.flags))return{status:y.EBADF,data:null};const r=this.readInode(i.inodeIdx);if(r.type===I.DIRECTORY)return{status:y.EISDIR,data:null};const a=s??i.position,o=Math.min(e,r.size-a);if(o<=0)return{status:0,data:new Uint8Array(0)};const c=this.dataOffset+r.firstBlock*this.blockSize+a,u=new Uint8Array(o);return this.handle.read(u,{at:c}),s===null&&(i.position+=o),{status:0,data:u}}fwrite(t,e,s){const i=this.fdTable.get(t);if(!i)return{status:y.EBADF,data:null};if(!Lt.isWritable(i.flags))return{status:y.EBADF,data:null};const r=this.readInode(i.inodeIdx),o=(i.flags&1024)!==0?r.size:s??i.position,c=o+e.byteLength,u=Math.ceil(c/this.blockSize);let{firstBlock:f,blockCount:m}=r;const w=u>m?this.handle.getSize():1/0;u>m&&(f=this.copyToLargerRun(r,u),m=u),this.zeroFileRange(this.blockAt(f)+r.size,o-r.size,w),this.handle.write(e,{at:this.blockAt(f)+o}),this.setContents(i.inodeIdx,r,f,m,Math.max(r.size,c)),s===null&&(i.position=c),this.commitPending();const p=new Uint8Array(4);return new DataView(p.buffer).setUint32(0,e.byteLength,!0),{status:0,data:p}}fstat(t){const e=this.fdTable.get(t);return e?e.implicitPath?this.encodeImplicitDirStatResponse(e.implicitPath):this.encodeStatResponse(e.inodeIdx):{status:y.EBADF,data:null}}ftruncate(t,e=0){const s=this.fdTable.get(t);return s?Lt.isWritable(s.flags)?this.truncateInode(s.inodeIdx,e):{status:y.EINVAL}:{status:y.EBADF}}statfs(t="/"){if(!t)return{status:y.ENOENT,data:null};if(t=this.normalizePath(t),this.resolvePathComponents(t,!0)===void 0&&!this.isImplicitDirectory(t))return{status:this.resolveFailureStatus(),data:null};const e=new Set(this.pathIndex.values()).size+this.linkInodes.size,s=new Uint8Array(24),i=new DataView(s.buffer);return i.setUint32(0,lt,!0),i.setUint32(4,this.blockSize,!0),i.setUint32(8,this.totalBlocks,!0),i.setUint32(12,this.freeBlocks,!0),i.setUint32(16,this.inodeCount,!0),i.setUint32(20,Math.max(0,this.inodeCount-e),!0),{status:0,data:s}}fsync(t){return t!==void 0&&!this.fdTable.has(t)?{status:y.EBADF}:(this.flush(),{status:0})}fchmod(t,e){const s=this.fdTable.get(t);if(!s)return{status:y.EBADF};if(s.implicitPath)return{status:0};const i=this.readInode(s.inodeIdx);return i.mode=i.mode&ae|e&4095,i.ctime=Date.now(),this.writeInode(s.inodeIdx,i),{status:0}}fchown(t,e,s){const i=this.fdTable.get(t);if(!i)return{status:y.EBADF};if(i.implicitPath)return{status:0};const r=this.readInode(i.inodeIdx);return r.uid=e,r.gid=s,r.ctime=Date.now(),this.writeInode(i.inodeIdx,r),{status:0}}futimes(t,e,s){const i=this.fdTable.get(t);if(!i)return{status:y.EBADF};if(i.implicitPath)return{status:0};const r=this.readInode(i.inodeIdx);return r.atime=e,r.mtime=s,r.ctime=Date.now(),this.writeInode(i.inodeIdx,r),{status:0}}opendir(t,e){t=this.normalizePath(t);const s=this.resolvePathComponents(t,!0);if(s===void 0){if(this.isImplicitDirectory(t)){const o=this.nextFd++;this.fdTable.set(o,{tabId:e,inodeIdx:-1,position:0,flags:0,implicitPath:t});const c=new Uint8Array(4);return new DataView(c.buffer).setUint32(0,o,!0),{status:0,data:c}}return{status:y.ENOENT,data:null}}if(this.readInode(s).type!==I.DIRECTORY)return{status:y.ENOTDIR,data:null};const r=this.nextFd++;this.fdTable.set(r,{tabId:e,inodeIdx:s,position:0,flags:0});const a=new Uint8Array(4);return new DataView(a.buffer).setUint32(0,r,!0),{status:0,data:a}}mkdtemp(t){const e=Math.random().toString(36).substring(2,8),s=this.normalizePath(t+e),i=s.substring(0,s.lastIndexOf("/"))||"/";return i!=="/"&&this.resolvePathComponents(i,!0)===void 0&&!this.isImplicitDirectory(i)?{status:y.ENOENT,data:null}:(this.createInode(s,I.DIRECTORY,this.dirModeFor(448),0),this.commitPending(),{status:0,data:J.encode(s)})}getDirectChildren(t){this.ensureChildIndex();const e=this.childIndex.get(t);if(!e)return[];const s=t==="/"?"/":t+"/",i=[];for(const r of e.keys()){const a=s+r;this.pathIndex.has(a)&&i.push(a)}return i.sort()}rebuildImplicitDirs(){if(this.implicitDirsGen===this.pathIndexGen)return;const t=Date.now(),e=this.implicitDirs;this.implicitDirs=new Map;for(const s of this.pathIndex.keys()){let i=s.length;for(;i=s.lastIndexOf("/",i-1),!(i<=0);){const r=s.substring(0,i);if(this.implicitDirs.has(r))break;this.pathIndex.has(r)||this.implicitDirs.set(r,e.get(r)??t)}}this.implicitDirsGen=this.pathIndexGen}isImplicitDirectory(t){return t==="/"?!1:!this.pathIndex.has(t)&&this.hasDescendants(t)}hasDescendants(t){return this.descCountGen<this.pathIndexGen&&this.rebuildDescCount(),(this.descCount.get(t)??0)>0}rebuildDescCount(){this.descCount.clear();for(const t of this.pathIndex.keys())this.bumpDescCount(t);this.descCountGen=this.pathIndexGen}setPathIndex(t,e){const s=this.pathIndex.has(t);this.pathIndex.set(t,e),s||(this.bumpDescCount(t),this.bumpChildIndex(t)),this.descCountGen=this.pathIndexGen+1,this.childIndexGen=this.pathIndexGen+1}deletePathIndex(t){const e=this.pathIndex.delete(t);return e&&(this.decDescCount(t),this.decChildIndex(t)),this.descCountGen=this.pathIndexGen+1,this.childIndexGen=this.pathIndexGen+1,e}bumpDescCount(t){let e=t.length;for(;e=t.lastIndexOf("/",e-1),!(e<=0);){const s=t.substring(0,e);this.descCount.set(s,(this.descCount.get(s)??0)+1)}}decDescCount(t){let e=t.length;for(;e=t.lastIndexOf("/",e-1),!(e<=0);){const s=t.substring(0,e),i=this.descCount.get(s);if(i===void 0)break;i<=1?this.descCount.delete(s):this.descCount.set(s,i-1)}}bumpChildIndex(t){if(t==="/"||t.length===0)return;let e="/",s=1,i=t.charCodeAt(0)===47;for(;s<=t.length;){let r=t.indexOf("/",s);r===-1&&(r=t.length);const a=t.substring(s,r);if(a.length>0){let o=this.childIndex.get(e);o||(o=new Map,this.childIndex.set(e,o)),o.set(a,(o.get(a)??0)+1),e=i?t.substring(0,r):e==="/"?"/"+a:e+"/"+a}else i=!1;s=r+1}}decChildIndex(t){if(t==="/"||t.length===0)return;let e="/",s=1,i=t.charCodeAt(0)===47;for(;s<=t.length;){let r=t.indexOf("/",s);r===-1&&(r=t.length);const a=t.substring(s,r);if(a.length>0){const o=this.childIndex.get(e);if(!o)break;const c=o.get(a);if(c===void 0)break;c<=1?(o.delete(a),o.size===0&&this.childIndex.delete(e)):o.set(a,c-1),e=i?t.substring(0,r):e==="/"?"/"+a:e+"/"+a}else i=!1;s=r+1}}ensureChildIndex(){if(!(this.childIndexGen>=this.pathIndexGen)){this.childIndex.clear();for(const t of this.pathIndex.keys())this.bumpChildIndex(t);this.childIndexGen=this.pathIndexGen}}countSubdirectories(t){this.ensureChildIndex();const e=this.childIndex.get(t);if(!e)return 0;const s=t==="/"?"/":t+"/";let i=0;for(const r of e.keys()){const a=this.pathIndex.get(s+r);(a===void 0||this.readInode(a).type===I.DIRECTORY)&&i++}return i}getDirectChildrenWithImplicit(t){this.ensureChildIndex();const e=this.childIndex.get(t);if(!e)return[];const s=t==="/"?"/":t+"/",i=[];for(const r of e.keys()){const a=s+r;i.push({path:a,type:this.pathIndex.has(a)?"real":"implicit"})}return i.sort((r,a)=>r.path<a.path?-1:r.path>a.path?1:0),i}encodeImplicitDirStatResponse(t){this.rebuildImplicitDirs();const e=this.implicitDirs.get(t)??Date.now(),s=re&~(this.umask&511),i=2+this.countSubdirectories(t),r=new Uint8Array(53),a=new DataView(r.buffer);return a.setUint8(0,I.DIRECTORY),a.setUint32(1,s,!0),a.setFloat64(5,0,!0),a.setFloat64(13,e,!0),a.setFloat64(21,e,!0),a.setFloat64(29,e,!0),a.setUint32(37,this.processUid,!0),a.setUint32(41,this.processGid,!0),a.setUint32(45,0,!0),a.setUint32(49,i,!0),{status:0,data:r}}getAllDescendants(t){const e=t==="/"?"/":t+"/",s=[];for(const i of this.pathIndex.keys())i!==t&&i.startsWith(e)&&s.push(i);return s.sort((i,r)=>{const a=i.split("/").length;return r.split("/").length-a})}ensureParent(t){const e=t.lastIndexOf("/");if(e<=0)return 0;const s=t.substring(0,e),i=this.pathIndex.get(s);return i===void 0?this.isImplicitDirectory(s)?0:y.ENOENT:this.readInode(i).type!==I.DIRECTORY?y.ENOTDIR:(this.parentHintPath=t,this.parentHintIdx=i,this.parentHintGen=this.pathIndexGen,0)}cleanupTab(t){for(const[e,s]of this.fdTable)s.tabId===t&&this.close(e)}getAllFiles(){const t=[];for(const[e,s]of this.pathIndex)t.push({path:e,idx:s});return t}getPathForFd(t){const e=this.fdTable.get(t);if(!e||this.orphans.has(e.inodeIdx))return null;const s=this.readInode(e.inodeIdx);return this.readPath(s.pathOffset,s.pathLength)}getInodeData(t){const e=this.readInode(t),s=e.size>0?this.readData(e.firstBlock,e.blockCount,e.size):new Uint8Array(0);return{type:e.type,data:s,mtime:e.mtime}}exportAll(){const t=[];for(const[e,s]of this.pathIndex){const i=this.readInode(s);let r=null;(i.type===I.FILE||i.type===I.SYMLINK)&&(r=i.size>0?this.readData(i.firstBlock,i.blockCount,i.size):new Uint8Array(0)),t.push({path:e,type:i.type,data:r,mode:i.mode,mtime:i.mtime})}return t.sort((e,s)=>e.type===I.DIRECTORY&&s.type!==I.DIRECTORY?-1:e.type!==I.DIRECTORY&&s.type===I.DIRECTORY?1:e.path.localeCompare(s.path)),t}flush(){this.writeBack(),this.handle.flush()}},Kt=new TextEncoder;function Vs(n){const t=e=>{if(e===Mt||e===ne)throw new DOMException(`${e} is the volume itself`,"NotFoundError")};return{kind:"directory",name:n.name,async getFileHandle(e,s){return t(e),n.getFileHandle(e,s)},async getDirectoryHandle(e,s){return t(e),n.getDirectoryHandle(e,s)},async removeEntry(e,s){return t(e),n.removeEntry(e,s)},async*entries(){for await(const e of n.entries())e[0]!==Mt&&e[0]!==ne&&(yield e)}}}var Ve=1,We=2,g=0,R=1,fe=2,Ws=3,Ys=4,Ye=5,Vt=7,Z=8,tt=4*1024*1024,Gs=class{onProgress=null;rootDir;fdTable=new Map;nextFd=3;nextIno=1;processUid=0;processGid=0;async init(n,t){this.rootDir=Vs(n),this.processUid=t?.uid??0,this.processGid=t?.gid??0}cleanupTab(n){for(const[t,e]of this.fdTable){try{e.handle.close()}catch{}this.fdTable.delete(t)}}getPathForFd(n){return this.fdTable.get(n)?.path??null}normalizePath(n){for(n.startsWith("/")||(n="/"+n);n.length>1&&n.endsWith("/");)n=n.slice(0,-1);const t=n.split("/"),e=[];for(const s of t)if(!(s===""||s===".")){if(s===".."){e.pop();continue}e.push(s)}return"/"+e.join("/")}async navigateToParent(n){const t=n.split("/").filter(Boolean);if(t.length===0)return null;const e=t.pop();let s=this.rootDir;for(const i of t)try{s=await s.getDirectoryHandle(i)}catch{return null}return{dir:s,name:e}}async navigateToDir(n){if(n==="/")return this.rootDir;const t=n.split("/").filter(Boolean);let e=this.rootDir;for(const s of t)try{e=await e.getDirectoryHandle(s)}catch{return null}return e}async getEntry(n){if(n==="/")return{handle:this.rootDir,kind:"directory"};const t=await this.navigateToParent(n);if(!t)return null;try{return{handle:await t.dir.getFileHandle(t.name),kind:"file"}}catch{try{return{handle:await t.dir.getDirectoryHandle(t.name),kind:"directory"}}catch{return null}}}async ensureParent(n){const t=n.split("/").filter(Boolean);t.pop();let e=this.rootDir;for(const s of t)try{e=await e.getDirectoryHandle(s,{create:!0})}catch{return null}return e}encodeStat(n,t,e,s){const i=new Uint8Array(53),r=new DataView(i.buffer);return r.setUint8(0,n==="file"?Ve:We),r.setUint32(1,n==="file"?33188:16877,!0),r.setFloat64(5,t,!0),r.setFloat64(13,e,!0),r.setFloat64(21,e,!0),r.setFloat64(29,e,!0),r.setUint32(37,this.processUid,!0),r.setUint32(41,this.processGid,!0),r.setUint32(45,s,!0),r.setUint32(49,n==="directory"?2:1,!0),i}async read(n){n=this.normalizePath(n);const t=await this.navigateToParent(n);if(!t)return{status:R,data:null};try{const s=await(await t.dir.getFileHandle(t.name)).createSyncAccessHandle();try{const i=s.getSize(),r=new Uint8Array(i);for(let a=0;a<i;a+=tt)s.read(r.subarray(a,Math.min(a+tt,i)),{at:a}),this.onProgress?.();return{status:g,data:r}}finally{s.close()}}catch{return{status:R,data:null}}}async write(n,t,e){n=this.normalizePath(n);const s=await this.ensureParent(n);if(!s)return{status:R,data:null};const i=n.split("/").filter(Boolean).pop();try{const a=await(await s.getFileHandle(i,{create:!0})).createSyncAccessHandle();try{a.truncate(0);for(let o=0;o<t.byteLength;o+=tt)a.write(t.subarray(o,Math.min(o+tt,t.byteLength)),{at:o}),this.onProgress?.();a.flush()}finally{a.close()}return{status:g,data:null}}catch{return{status:R,data:null}}}async append(n,t){n=this.normalizePath(n);const e=await this.ensureParent(n);if(!e)return{status:R,data:null};const s=n.split("/").filter(Boolean).pop();try{const r=await(await e.getFileHandle(s,{create:!0})).createSyncAccessHandle();try{const a=r.getSize();r.write(t,{at:a}),r.flush()}finally{r.close()}return{status:g,data:null}}catch{return{status:R,data:null}}}async unlink(n){n=this.normalizePath(n);const t=await this.navigateToParent(n);if(!t)return{status:R,data:null};try{return await t.dir.getFileHandle(t.name),await t.dir.removeEntry(t.name),{status:g,data:null}}catch{return{status:R,data:null}}}async stat(n){n=this.normalizePath(n);const t=await this.getEntry(n);if(!t)return{status:R,data:null};if(t.kind==="file"){const e=await t.handle.getFile();return{status:g,data:this.encodeStat("file",e.size,e.lastModified,this.nextIno++)}}return{status:g,data:this.encodeStat("directory",0,Date.now(),this.nextIno++)}}async lstat(n){return this.stat(n)}async mkdir(n,t=0,e=511){if(n=this.normalizePath(n),(t&1)!==0){const r=n.split("/").filter(Boolean);let a=this.rootDir,o=null,c="";for(const u of r){c+="/"+u;let f=!0;try{a=await a.getDirectoryHandle(u)}catch{f=!1,a=await a.getDirectoryHandle(u,{create:!0})}!f&&!o&&(o=c)}return{status:g,data:o?Kt.encode(o):null}}const i=await this.navigateToParent(n);if(!i)return{status:R,data:null};try{try{return await i.dir.getDirectoryHandle(i.name),{status:fe,data:null}}catch{}return await i.dir.getDirectoryHandle(i.name,{create:!0}),{status:g,data:null}}catch{return{status:R,data:null}}}async rmdir(n,t=0){if(n=this.normalizePath(n),n==="/")return{status:Vt,data:null};const e=(t&1)!==0,s=await this.navigateToParent(n);if(!s)return{status:R,data:null};try{return await s.dir.getDirectoryHandle(s.name),await s.dir.removeEntry(s.name,{recursive:e}),{status:g,data:null}}catch(i){return i.name==="InvalidModificationError"?{status:Ye,data:null}:{status:R,data:null}}}async readdir(n,t=0){n=this.normalizePath(n);const e=await this.navigateToDir(n);if(!e)return{status:R,data:null};const s=(t&1)!==0,i=[];for await(const[f,m]of e.entries())i.push({name:f,kind:m.kind}),this.onProgress?.();if(s){let f=4;const m=[];for(const h of i){const v=Kt.encode(h.name);m.push({nameBytes:v,type:h.kind==="file"?Ve:We}),f+=2+v.byteLength+1}const w=new Uint8Array(f),p=new DataView(w.buffer);p.setUint32(0,m.length,!0);let T=4;for(const h of m)p.setUint16(T,h.nameBytes.byteLength,!0),T+=2,w.set(h.nameBytes,T),T+=h.nameBytes.byteLength,w[T++]=h.type;return{status:g,data:w}}let r=4;const a=[];for(const f of i){const m=Kt.encode(f.name);a.push(m),r+=2+m.byteLength}const o=new Uint8Array(r),c=new DataView(o.buffer);c.setUint32(0,a.length,!0);let u=4;for(const f of a)c.setUint16(u,f.byteLength,!0),u+=2,o.set(f,u),u+=f.byteLength;return{status:g,data:o}}async rename(n,t){if(n=this.normalizePath(n),t=this.normalizePath(t),n===t)return{status:g,data:null};const e=await this.getEntry(n);if(!e)return{status:R,data:null};const s=await this.getEntry(t);if(e.kind==="directory"){if(t.startsWith(n==="/"?"/":n+"/"))return{status:Vt,data:null};if(s&&s.kind!=="directory")return{status:Ys,data:null};if(s)for await(const i of s.handle.entries())return{status:Ye,data:null}}else if(s?.kind==="directory")return{status:Ws,data:null};if(e.kind==="file"){const r=await e.handle.getFile(),a=new Uint8Array(await r.arrayBuffer()),o=await this.write(t,a);if(o.status!==g)return o;const c=await this.removeSourceWithRetry(()=>this.unlink(n));if(c.status!==g)return c}else{const i=await this.mkdir(t,1);if(i.status!==g&&i.status!==fe)return i;await this.copyDirectoryContents(n,t);const r=await this.removeSourceWithRetry(()=>this.rmdir(n,1));if(r.status!==g)return r}return{status:g,data:null}}async removeSourceWithRetry(n){let t=await n();for(let e=0;e<3&&t.status!==g;e++)await new Promise(s=>setTimeout(s,10*(e+1))),t=await n();return t}async copyDirectoryContents(n,t){const e=await this.navigateToDir(n);if(e)for await(const[s,i]of e.entries()){this.onProgress?.();const r=n==="/"?`/${s}`:`${n}/${s}`,a=t==="/"?`/${s}`:`${t}/${s}`;if(i.kind==="directory")await this.mkdir(a,1),await this.copyDirectoryContents(r,a);else{const o=await i.getFile(),c=new Uint8Array(await o.arrayBuffer());await this.write(a,c)}}}async exists(n){n=this.normalizePath(n);const t=await this.getEntry(n);return{status:g,data:new Uint8Array([t?1:0])}}async truncate(n,t){n=this.normalizePath(n);const e=await this.navigateToParent(n);if(!e)return{status:R,data:null};try{const i=await(await e.dir.getFileHandle(e.name)).createSyncAccessHandle();try{nt(i,t),i.flush()}finally{i.close()}return{status:g,data:null}}catch{return{status:R,data:null}}}async copy(n,t,e){n=this.normalizePath(n),t=this.normalizePath(t);const s=await this.read(n);return s.status!==g?s:this.write(t,s.data??new Uint8Array(0))}async access(n,t){return n=this.normalizePath(n),await this.getEntry(n)?{status:g,data:null}:{status:R,data:null}}async realpath(n){return n=this.normalizePath(n),await this.getEntry(n)?{status:g,data:Kt.encode(n)}:{status:R,data:null}}async chmod(n,t){return n=this.normalizePath(n),await this.getEntry(n)?{status:g,data:null}:{status:R,data:null}}async chown(n,t,e){return n=this.normalizePath(n),await this.getEntry(n)?{status:g,data:null}:{status:R,data:null}}async utimes(n,t,e){return n=this.normalizePath(n),await this.getEntry(n)?{status:g,data:null}:{status:R,data:null}}async fchmod(n,t){return this.fdTable.has(n)?{status:g,data:null}:{status:Z,data:null}}async fchown(n,t,e){return this.fdTable.has(n)?{status:g,data:null}:{status:Z,data:null}}async futimes(n,t,e){return this.fdTable.has(n)?{status:g,data:null}:{status:Z,data:null}}async symlink(n,t){return{status:Vt,data:null}}async readlink(n){return{status:Vt,data:null}}async link(n,t){return this.copy(n,t)}async open(n,t,e,s=438){n=this.normalizePath(n);const i=(t&64)!==0,r=(t&512)!==0,a=(t&128)!==0,o=await this.ensureParent(n);if(!o)return{status:R,data:null};const c=n.split("/").filter(Boolean).pop();try{let u=!0;try{await o.getFileHandle(c)}catch{u=!1}if(!u&&!i)return{status:R,data:null};if(u&&a&&i)return{status:fe,data:null};const m=await(await o.getFileHandle(c,{create:i})).createSyncAccessHandle();r&&(m.truncate(0),m.flush());const w=this.nextFd++;this.fdTable.set(w,{handle:m,path:n,position:0,flags:t});const p=new Uint8Array(4);return new DataView(p.buffer).setUint32(0,w,!0),{status:g,data:p}}catch{return{status:R,data:null}}}async close(n){const t=this.fdTable.get(n);if(!t)return{status:Z,data:null};try{t.handle.close()}catch{}return this.fdTable.delete(n),{status:g,data:null}}async fread(n,t,e){const s=this.fdTable.get(n);if(!s)return{status:Z,data:null};const i=e??s.position,r=s.handle.getSize(),a=Math.min(t,r-i);if(a<=0)return{status:g,data:new Uint8Array(0)};const o=new Uint8Array(a);for(let c=0;c<a;c+=tt)s.handle.read(o.subarray(c,Math.min(c+tt,a)),{at:i+c}),this.onProgress?.();return e===null&&(s.position+=a),{status:g,data:o}}async fwrite(n,t,e){const s=this.fdTable.get(n);if(!s)return{status:Z,data:null};const r=(s.flags&1024)!==0?s.handle.getSize():e??s.position;for(let o=0;o<t.byteLength;o+=tt)s.handle.write(t.subarray(o,Math.min(o+tt,t.byteLength)),{at:r+o}),this.onProgress?.();e===null&&(s.position=r+t.byteLength);const a=new Uint8Array(4);return new DataView(a.buffer).setUint32(0,t.byteLength,!0),{status:g,data:a}}async fstat(n){const t=this.fdTable.get(n);if(!t)return{status:Z,data:null};const e=t.handle.getSize();return{status:g,data:this.encodeStat("file",e,Date.now(),n)}}async ftruncate(n,t=0){const e=this.fdTable.get(n);return e?(nt(e.handle,t),e.handle.flush(),{status:g,data:null}):{status:Z,data:null}}async statfs(){let t=0,e=0;try{const o=await navigator.storage.estimate();t=o.quota??0,e=o.usage??0}catch{}const s=Math.floor(t/4096),i=Math.max(0,Math.floor((t-e)/4096)),r=new Uint8Array(24),a=new DataView(r.buffer);return a.setUint32(0,lt,!0),a.setUint32(4,4096,!0),a.setUint32(8,Math.min(s,4294967295),!0),a.setUint32(12,Math.min(i,4294967295),!0),a.setUint32(16,0,!0),a.setUint32(20,0,!0),{status:0,data:r}}async fsync(n){if(n!==void 0&&!this.fdTable.has(n))return{status:Z,data:null};for(const[,t]of this.fdTable)try{t.handle.flush()}catch{}return{status:g,data:null}}async opendir(n,t){return this.readdir(n,1)}async mkdtemp(n){const t=Math.random().toString(36).substring(2,8),e=this.normalizePath(n+t);return this.mkdir(e,1)}},l={READ:1,WRITE:2,UNLINK:3,STAT:4,LSTAT:5,MKDIR:6,RMDIR:7,READDIR:8,RENAME:9,EXISTS:10,TRUNCATE:11,APPEND:12,COPY:13,ACCESS:14,REALPATH:15,CHMOD:16,CHOWN:17,UTIMES:18,SYMLINK:19,READLINK:20,LINK:21,OPEN:22,CLOSE:23,FREAD:24,FWRITE:25,FSTAT:26,FTRUNCATE:27,FSYNC:28,OPENDIR:29,MKDTEMP:30,FCHMOD:31,FCHOWN:32,FUTIMES:33,STATFS:34},H={OK:0,ENOENT:1,EEXIST:2,EISDIR:3,ENOTDIR:4,ENOTEMPTY:5,EACCES:6,EINVAL:7,EBADF:8,ELOOP:9,ENOSPC:10,EIO:11,ENOTSUP:12,EPERM:13},et={CONTROL:0,TICKET_NEXT:4,TICKET_SERVING:8,OPCODE:4,STATUS:8,CHUNK_LEN:12,TOTAL_LEN:16,CHUNK_IDX:24,HEARTBEAT:28,WORK:32,HEADER_SIZE:36},ut=et.HEADER_SIZE>>2,S={IDLE:0,REQUEST:1,RESPONSE:2,CHUNK:3,CHUNK_ACK:4},qs=new TextEncoder,Ge=new TextDecoder;function qe(n,t,e=0,s){const i=qs.encode(t),r=s?s.byteLength:0,a=16+i.byteLength+r,o=new ArrayBuffer(a),c=new DataView(o);c.setUint32(0,n,!0),c.setUint32(4,e,!0),c.setUint32(8,i.byteLength,!0),c.setUint32(12,r,!0);const u=new Uint8Array(o);return u.set(i,16),s&&u.set(s,16+i.byteLength),o}function Ze(n){if(n.byteLength<16)throw new Error(`Request buffer too small: ${n.byteLength} < 16 bytes (possible SAB race)`);const t=new DataView(n),e=t.getUint32(0,!0),s=t.getUint32(4,!0),i=t.getUint32(8,!0),r=t.getUint32(12,!0),a=16+i+r;if(n.byteLength<a)throw new Error(`Request buffer truncated: ${n.byteLength} < ${a} bytes (op=${e}, pathLen=${i}, dataLen=${r})`);const o=new Uint8Array(n),c=Ge.decode(o.subarray(16,16+i)),u=r>0?o.subarray(16+i,16+i+r):null;return{op:e,flags:s,path:c,data:u}}function z(n,t){const e=t?t.byteLength:0,s=new ArrayBuffer(8+e),i=new DataView(s);return i.setUint32(0,n,!0),i.setUint32(4,e,!0),t&&new Uint8Array(s).set(t,8),s}function X(n){const e=new DataView(n.buffer,n.byteOffset,n.byteLength).getUint32(0,!0);return Ge.decode(n.subarray(4,4+e))}var Zs=1e4,me=1e3,Xs=15e3,Qs=3,js=2500,Js=256,tn=class Ds{constructor(t,e=Zs,s){this.getTabId=t,this.deadlineMs=e,this.onUnprovenTimeout=s}getTabId;deadlineMs;onUnprovenTimeout;port=null;pendingResolve=null;pendingSeq=0;pendingAbandoned=!1;seqCounter=0;timer=null;portProven=!1;tracked=new Map;answeredSeq=0;answeredAt=0;greeted=!1;abandonedTracked=new Set;trackedCounter=0;freshLeaderAskedAt=0;observer=null;get hasPort(){return this.port!==null}setPort(t){this.port&&this.port!==t&&(this.port.close(),this.abortPending(),this.abortTracked(),this.abandonedTracked.clear()),this.port=t,this.portProven=!1,this.freshLeaderAskedAt=0,this.answeredSeq=0,this.answeredAt=0,this.greeted=!1}observe(t){this.observer=t}get trackedInFlight(){return this.tracked.size}forwardTracked(t,e){if(!this.port){e(z(H.EIO));return}const s=++this.trackedCounter,i=`t${s}`,r=Date.now();let a=!1;const o=()=>{const u=this.tracked.get(i);if(u){if(this.portProven&&!a){a=this.answeredSeq>s;const f=a?this.deadlineMs:this.trackedDeadline(r)-Date.now();if(f>0){u.timer=setTimeout(o,f);return}}this.tracked.delete(i),this.abandonedTracked.add(i),this.abandonedTracked.size>Js&&this.abandonedTracked.delete(this.abandonedTracked.values().next().value),u.settle(z(H.EIO)),this.observer?.noteTimeout(),this.portProven||this.requestFreshLeader()}},c=setTimeout(o,this.portProven?this.deadlineMs:me);this.tracked.set(i,{settle:e,timer:c}),this.port.postMessage({id:i,tabId:this.getTabId(),buffer:t},[t])}trackedDeadline(t){return Math.max(t,this.answeredAt)+this.deadlineMs}greet(t){if(!this.port||this.greeted||this.portProven)return;this.greeted=!0;const e=t();this.port.postMessage({id:"hello",tabId:this.getTabId(),buffer:e},[e])}abortTracked(){const t=[...this.tracked.values()];this.tracked.clear();for(const e of t)clearTimeout(e.timer),e.settle(z(H.EIO))}requestFreshLeader(){const t=Date.now();this.freshLeaderAskedAt&&t-this.freshLeaderAskedAt<me||(this.freshLeaderAskedAt=t,this.onUnprovenTimeout?.())}portSuspectUntil=0;static SUSPECT_WINDOW_MS=3e4;get portSuspect(){return Date.now()<this.portSuspectUntil}forward(t,e=!1){return e&&this.portSuspect?Promise.resolve(z(H.EIO)):(this.pendingResolve&&this.abortPending(),new Promise(s=>{const i=++this.seqCounter;this.pendingSeq=i,this.pendingAbandoned=!1,this.pendingResolve=s;const r=t.buffer.byteLength===t.byteLength?t.buffer:t.slice().buffer;this.port.postMessage({id:i,tabId:this.getTabId(),buffer:r},[r]);const a=this.portProven?this.deadlineMs:me;this.timer=setTimeout(()=>{if(this.timer=null,this.pendingSeq===i&&this.pendingResolve){const o=this.pendingResolve;this.pendingResolve=null,this.pendingAbandoned=!0;const c=!this.portProven;c||(this.portSuspectUntil=Date.now()+Ds.SUSPECT_WINDOW_MS),o(z(H.EIO)),this.observer?.noteTimeout(),c&&this.requestFreshLeader()}},a)}))}handleResponse(t,e){if(this.portSuspectUntil=0,this.portProven=!0,this.observer?.noteResponse(),typeof t=="string"){this.answeredAt=Date.now(),this.answeredSeq=Math.max(this.answeredSeq,Number(t.slice(1))||0);const s=this.tracked.get(t);return s?(clearTimeout(s.timer),this.tracked.delete(t),s.settle(e),!0):this.abandonedTracked.delete(t)}if(t===this.pendingSeq){if(this.pendingResolve){this.clearTimer();const s=this.pendingResolve;return this.pendingResolve=null,s(e),!0}if(this.pendingAbandoned)return this.pendingAbandoned=!1,!0}return!1}abortPending(){if(this.clearTimer(),this.pendingResolve){const t=this.pendingResolve;this.pendingResolve=null,this.pendingAbandoned=!1,t(z(H.EIO))}}clearTimer(){this.timer!==null&&(clearTimeout(this.timer),this.timer=null)}},en=class{constructor(n,t,e={}){this.onSilent=n,this.probe=t,this.silenceMs=e.silenceMs??Xs,this.minTimeouts=e.minTimeouts??Qs,this.probeIntervalMs=e.probeIntervalMs??js}onSilent;probe;silentSince=0;timeouts=0;probeTimer=null;stopped=!1;silenceMs;minTimeouts;probeIntervalMs;get silent(){return this.silentSince!==0}noteTimeout(){this.stopped||(this.silentSince||(this.silentSince=Date.now()),this.timeouts++,this.probeTimer||(this.probeTimer=setInterval(()=>{this.check()||this.probe()},this.probeIntervalMs)),this.check())}noteResponse(){this.silentSince=0,this.timeouts=0,this.stopProbing()}stop(){this.stopped=!0,this.silentSince=0,this.timeouts=0,this.stopProbing()}check(){if(this.stopped||!this.silentSince)return!1;const n=Date.now()-this.silentSince;if(this.timeouts<this.minTimeouts||n<this.silenceMs)return!1;const t=this.timeouts;return this.silentSince=Date.now(),this.timeouts=0,this.onSilent({silentForMs:n,timeouts:t}),!0}stopProbing(){this.probeTimer!==null&&(clearInterval(this.probeTimer),this.probeTimer=null)}},Xe=12e4,sn=1e3,nn=class extends Error{constructor(n){super(`SAB protocol wait timed out: ${n}`),this.name="SabWaitTimeoutError"}};function Qe(n,t,e,s,i=sn){for(;Atomics.load(n,0)===t;){const r=e-Date.now();if(r<=0)throw new nn(s);Atomics.wait(n,0,t,Math.min(i,r))}}function rn(n,t,e,s){try{const i=n.read(e);if(i.status===0){const r=[],a=[];if(i.data&&i.data.byteLength>0){const o=i.data.buffer.byteLength===i.data.byteLength?i.data.buffer:i.data.slice().buffer;r.push({op:"write",path:e,data:o,ts:s}),a.push(o)}else r.push({op:"write",path:e,data:new ArrayBuffer(0),ts:s});return r.push({op:"delete",path:t,ts:s}),{messages:r,transfers:a}}}catch{}return{messages:[{op:"rename",path:t,newPath:e,ts:s}],transfers:[]}}function an(n,t,e){const s=t.endsWith("/")?t:t+"/",i=e.endsWith("/")?e:e+"/",r=[];for(const a of n)a.startsWith(s)&&r.push({from:a,to:i+a.slice(s.length)});return r}function je(n){if(n.startsWith("/")||(n="/"+n),n.length===1)return n;const t=[];for(const e of n.split("/"))if(!(e===""||e===".")){if(e===".."){t.pop();continue}t.push(e)}return"/"+t.join("/")}function on(n,t){if(t.startsWith("/"))return je(t);const e=n.lastIndexOf("/"),s=e<=0?"/":n.slice(0,e);return je(s+"/"+t)}function cn(n,t,e,s){Wt(n,t,e),t.set(e,s);let i=n.get(s);i||(i=new Set,n.set(s,i)),i.add(e)}function Wt(n,t,e){const s=t.get(e);if(s===void 0)return;t.delete(e);const i=n.get(s);i&&(i.delete(e),i.size===0&&n.delete(s))}function pe(n,t){const e=t.endsWith("/")?t:t+"/",s=[];for(const i of n)(i===t||i.startsWith(e))&&s.push(i);return s}var $=n=>new DataView(n.buffer,n.byteOffset,n.byteLength),K=(n,t)=>!n||n.byteLength<t;function ye(n){return K(n,4)?null:$(n).getUint32(0,!0)}function Je(n){return K(n,8)?null:ns($(n).getFloat64(0,!0))}function ts(n){if(K(n,8))return null;const t=$(n);return{uid:t.getUint32(0,!0),gid:t.getUint32(4,!0)}}function es(n){if(K(n,16))return null;const t=$(n);return{atime:t.getFloat64(0,!0),mtime:t.getFloat64(8,!0)}}function ht(n){return K(n,4)?null:$(n).getUint32(0,!0)}function ss(n){if(K(n,16))return null;const t=$(n),e=t.getFloat64(8,!0);return{fd:t.getUint32(0,!0),length:t.getUint32(4,!0),position:e===-1?null:e}}function ln(n){return Number.isSafeInteger(n)&&n>=0?n:null}function ns(n){return Number.isSafeInteger(n)?n:null}function is(n){if(K(n,12))return null;const t=$(n),e=t.getFloat64(4,!0);return{fd:t.getUint32(0,!0),position:ln(e),bytes:n.subarray(12)}}function rs(n){if(K(n,12))return null;const t=$(n),e=ns(t.getFloat64(4,!0));return e===null?null:{fd:t.getUint32(0,!0),len:e}}function as(n){if(K(n,8))return null;const t=$(n);return{fd:t.getUint32(0,!0),mode:t.getUint32(4,!0)}}function os(n){if(K(n,12))return null;const t=$(n);return{fd:t.getUint32(0,!0),uid:t.getUint32(4,!0),gid:t.getUint32(8,!0)}}function cs(n){if(K(n,24))return null;const t=$(n);return{fd:t.getUint32(0,!0),atime:t.getFloat64(8,!0),mtime:t.getFloat64(16,!0)}}var un=511,hn=438,L=y.EINVAL,we=1;function ls(n,t){return ye(n??null)??t}var dn=new Set([l.CLOSE,l.FREAD,l.FWRITE,l.FSTAT,l.FTRUNCATE,l.FSYNC,l.FCHMOD,l.FCHOWN,l.FUTIMES]),fn=new Set([l.UNLINK,l.RMDIR,l.RENAME,l.COPY,l.LINK,l.WRITE,l.APPEND,l.TRUNCATE]);function us(n,t,e){if(dn.has(n))return 0;if(t===""&&fn.has(n))return y.ENOENT;if(t.includes("\\0"))return L;if(n===l.RENAME||n===l.COPY||n===l.LINK){const s=e?X(e):"";if(s==="")return y.ENOENT;if(s.includes("\\0"))return L}return 0}function mn(n,t,e,s,i,r){const a=us(e,i,r);if(a!==0)return{status:a};switch(e){case l.READ:return n.read(i);case l.WRITE:return n.write(i,r??new Uint8Array(0),s);case l.APPEND:return n.append(i,r??new Uint8Array(0));case l.UNLINK:return n.unlink(i);case l.STAT:return n.stat(i);case l.LSTAT:return n.lstat(i);case l.MKDIR:return n.mkdir(i,s,ls(r,un));case l.RMDIR:return n.rmdir(i,s);case l.READDIR:return n.readdir(i,s);case l.RENAME:return n.rename(i,r?X(r):"");case l.EXISTS:return n.exists(i);case l.COPY:return n.copy(i,r?X(r):"",s);case l.ACCESS:return n.access(i,s);case l.REALPATH:return n.realpath(i);case l.READLINK:return n.readlink(i);case l.LINK:return n.link(i,r?X(r):"");case l.OPENDIR:return n.opendir(i,t);case l.MKDTEMP:return n.mkdtemp(i);case l.FSYNC:return n.fsync(ht(r)??void 0);case l.STATFS:return n.statfs(i);case l.TRUNCATE:{const o=Je(r);return o===null?{status:L}:n.truncate(i,o)}case l.CHMOD:{const o=ye(r);return o===null?{status:L}:n.chmod(i,o,(s&we)===0)}case l.CHOWN:{const o=ts(r);return o===null?{status:L}:n.chown(i,o.uid,o.gid,(s&we)===0)}case l.UTIMES:{const o=es(r);return o===null?{status:L}:n.utimes(i,o.atime,o.mtime,(s&we)===0)}case l.SYMLINK:return n.symlink(r?new TextDecoder().decode(r):"",i);case l.OPEN:return n.open(i,s,t,ls(r,hn));case l.CLOSE:{const o=ht(r);return o===null?{status:L}:n.close(o)}case l.FREAD:{const o=ss(r);return o===null?{status:L}:n.fread(o.fd,o.length,o.position)}case l.FWRITE:{const o=is(r);return o===null?{status:L}:n.fwrite(o.fd,o.bytes,o.position)}case l.FSTAT:{const o=ht(r);return o===null?{status:L}:n.fstat(o)}case l.FTRUNCATE:{const o=rs(r);return o===null?{status:L}:n.ftruncate(o.fd,o.len)}case l.FCHMOD:{const o=as(r);return o===null?{status:L}:n.fchmod(o.fd,o.mode)}case l.FCHOWN:{const o=os(r);return o===null?{status:L}:n.fchown(o.fd,o.uid,o.gid)}case l.FUTIMES:{const o=cs(r);return o===null?{status:L}:n.futimes(o.fd,o.atime,o.mtime)}default:return{status:L}}}var Xn=new Set([l.READ,l.WRITE,l.APPEND,l.UNLINK,l.STAT,l.LSTAT,l.MKDIR,l.RMDIR,l.READDIR,l.RENAME,l.EXISTS,l.TRUNCATE,l.COPY,l.ACCESS,l.REALPATH,l.CHMOD,l.CHOWN,l.UTIMES,l.SYMLINK,l.READLINK,l.LINK,l.OPEN,l.CLOSE,l.FREAD,l.FWRITE,l.FSTAT,l.FTRUNCATE,l.FSYNC,l.OPENDIR,l.MKDTEMP,l.FCHMOD,l.FCHOWN,l.FUTIMES,l.STATFS]),Ee=new WeakMap;function pn(n,t){const e=URL.createObjectURL(new Blob([n],{type:"text/javascript"}));try{const s=new Worker(e,{type:"module",name:t});return Ee.set(s,e),s}catch(s){throw URL.revokeObjectURL(e),s}}function yn(n){if(!n)return;try{n.terminate()}catch{}const t=Ee.get(n);t&&(URL.revokeObjectURL(t),Ee.delete(n))}var wn=`function H(e){if(e.startsWith("/")||(e="/"+e),e.length===1)return e;const t=[];for(const r of e.split("/"))if(!(r===""||r===".")){if(r===".."){t.pop();continue}t.push(r)}return"/"+t.join("/")}function W(e,t){const r=H(t);for(let n=e.length-1;n>=0;n--){const a=e[n];if(H(a.path)!==r){if(a.op==="rename"&&a.newPath&&H(a.newPath)===r)return-1;continue}return a.op==="write"?n:-1}return-1}var M=3e3;function x(e){let t=2166136261;for(let r=0;r<e.length;r++)t^=e[r],t=Math.imul(t,16777619);return t>>>0^e.length}function R(e){return e.op==="delete"?[e.path]:e.op==="rename"?e.newPath?[e.path,e.newPath]:[e.path]:[]}var U=class{constructor(e=Date.now){this.now=e}now;pending=new Set;pendingRemovals=new Set;completed=new Map;removed=new Map;written=new Map;enqueued(e){this.pending.add(e.path),e.op==="rename"&&e.newPath&&this.pending.add(e.newPath);for(const t of R(e))this.pendingRemovals.add(t)}finished(e){const t=this.now();this.pending.delete(e.path),this.completed.set(e.path,t),e.op==="rename"&&e.newPath&&(this.pending.delete(e.newPath),this.completed.set(e.newPath,t));for(const r of R(e))this.pendingRemovals.delete(r),this.removed.set(r,t)}wrote(e,t){this.written.set(e,x(t))}recentlyCompleted(e){const t=this.completed.get(e);return t!==void 0&&this.now()-t<M}wasCompleted(e){return this.completed.has(e)}isWriteEcho(e,t){return this.pending.has(e)?!0:this.recentlyCompleted(e)?this.written.get(e)===x(t):!1}isDeleteEcho(e){if(this.pending.has(e))return!0;const t=this.now();let r=e;for(;;){if(this.pendingRemovals.has(r))return!0;const n=this.removed.get(r);if(n!==void 0&&t-n<M)return!0;const a=r.lastIndexOf("/");if(a<=0)return!1;r=r.substring(0,a)}}isMoveEcho(e,t){return this.pending.has(t)?!0:this.isDeleteEcho(e)}sweep(){const e=this.now()-M;for(const[t,r]of this.completed)r<e&&(this.completed.delete(t),this.written.delete(t));for(const[t,r]of this.removed)r<e&&this.removed.delete(t)}},p,y;function m(e){if(e.charCodeAt(0)!==47&&(e="/"+e),e.indexOf("//")!==-1&&(e=e.replace(/\\\\/\\\\/+/g,"/")),e.indexOf("/.")!==-1){const t=e.split("/"),r=[];for(const n of t)if(!(n==="."||n==="")){if(n===".."){r.pop();continue}r.push(n)}e="/"+r.join("/")}return e.length>1&&e.charCodeAt(e.length-1)===47&&(e=e.slice(0,-1)),e||"/"}function E(e){return m(e).split("/").filter(Boolean)}var h=new U;setInterval(()=>h.sweep(),5e3);var A=!1,g=[],k=!1;function v(e){return{op:e.op,path:m(e.path),newPath:e.newPath&&m(e.newPath)}}function N(e){if(h.enqueued(v(e)),e.op==="write"){const t=W(g,e.path);if(t!==-1){g[t].data=e.data,g[t].ts=e.ts;return}}g.push(e),k||O()}async function _(e){switch(e.op){case"write":e.data?await P(e.path,e.data):await P(e.path,new ArrayBuffer(0));break;case"delete":await q(e.path);break;case"mkdir":await j(e.path);break;case"rename":await G(e.path,e.newPath);break}}var C=4;async function O(){if(g.length===0){k=!1;return}k=!0;const e=g.shift();for(let t=1;t<=C;t++)try{await _(e);break}catch(r){if(t===C){console.warn("[opfs-sync] mirror failed after retries:",e.op,e.path,r);break}await new Promise(n=>setTimeout(n,10*t))}h.finished(v(e)),O()}async function b(e){const t=E(e);t.pop();let r=y;for(const n of t)r=await r.getDirectoryHandle(n,{create:!0});return r}function w(e){const t=E(e);return t[t.length-1]||""}async function P(e,t){const r=await b(e),n=w(e),a=await r.getFileHandle(n,{create:!0}),o=new Uint8Array(t),i=await a.createSyncAccessHandle();try{i.truncate(0),i.write(o,{at:0}),i.flush()}finally{i.close()}h.wrote(m(e),o)}async function q(e){try{await(await S(e)).removeEntry(w(e),{recursive:!0})}catch{}}async function j(e){let t=y;for(const r of E(e))t=await t.getDirectoryHandle(r,{create:!0})}var T=2*1024*1024;async function G(e,t){let r=null,n=null,a,o,i=!1,f=null;for(let s=0;s<6;s++)try{a=await S(e),o=await a.getFileHandle(w(e)),i=!0;break}catch(u){f=u;const l=u?.message||"";if(u?.name==="TypeMismatchError"||l.includes("TypeMismatch")||l.includes("not a file")||l.includes("not an entry of requested type")){try{await z(e,t)}catch(c){console.warn("[opfs-sync] rename (dir) failed:",e,"\\\\u2192",t,c)}return}if(s<5){await new Promise(c=>setTimeout(c,8*(s+1)));continue}}if(!i){try{await z(e,t);return}catch{}console.warn("[opfs-sync] rename failed (source not found after retries):",e,"\\\\u2192",t,f);return}try{r=await o.createSyncAccessHandle();const s=r.getSize();if(n=await(await(await b(t)).getFileHandle(w(t),{create:!0})).createSyncAccessHandle(),n.truncate(0),s>0){const d=new Uint8Array(Math.min(s,T));let c=0;for(;c<s;){const D=Math.min(d.length,s-c),F=D===d.length?d:d.subarray(0,D);r.read(F,{at:c}),n.write(F,{at:c}),c+=D}}n.flush();try{n.close()}catch{}n=null;try{r.close()}catch{}r=null,await B(a,w(e))}catch(s){console.warn("[opfs-sync] rename failed:",e,"\\\\u2192",t,s)}finally{if(n)try{n.close()}catch{}if(r)try{r.close()}catch{}}}async function z(e,t){const r=await S(e),n=await r.getDirectoryHandle(w(e)),a=await b(t);try{await a.removeEntry(w(t),{recursive:!0})}catch(i){if(i?.name!=="NotFoundError")throw i}const o=await a.getDirectoryHandle(w(t),{create:!0});await I(n,o),await B(r,w(e),{recursive:!0})}async function B(e,t,r){let n=null;for(let a=0;a<4;a++)try{await e.removeEntry(t,r);return}catch(o){if(o?.name==="NotFoundError")return;n=o,await new Promise(i=>setTimeout(i,10*(a+1)))}throw n}async function I(e,t){for await(const[r,n]of e.entries())if(n.kind==="directory"){const a=await t.getDirectoryHandle(r,{create:!0});await I(n,a)}else{const a=n,o=await t.getFileHandle(r,{create:!0});let i=null,f=null;try{i=await a.createSyncAccessHandle(),f=await o.createSyncAccessHandle();const s=i.getSize();if(f.truncate(0),s>0){const u=new Uint8Array(Math.min(s,T));let l=0;for(;l<s;){const d=Math.min(u.length,s-l),c=d===u.length?u:u.subarray(0,d);i.read(c,{at:l}),f.write(c,{at:l}),l+=d}}f.flush()}finally{if(f)try{f.close()}catch{}if(i)try{i.close()}catch{}}}}async function S(e){const t=E(e);t.pop();let r=y;for(const n of t)r=await r.getDirectoryHandle(n);return r}function K(e){for(const t of e){const r=m(t.path);if(!(r==="/.vfs.bin"||r==="/.vfs"||r.startsWith("/.vfs")))switch(t.kind){case"appeared":case"modified":X(r,t.handle??null);break;case"disappeared":if(h.isDeleteEcho(r))continue;J(r);break;case"moved":{const n=m(t.from);if(h.isMoveEcho(n,r))continue;L(n,r);break}}}}async function X(e,t){try{if(!t||t.kind!=="file")return;const r=t;let n=await r.getFile().then(a=>a.arrayBuffer());if(h.isWriteEcho(e,new Uint8Array(n))||h.wasCompleted(e)&&(n=await r.getFile().then(a=>a.arrayBuffer()),h.isWriteEcho(e,new Uint8Array(n))))return;p.postMessage({op:"external-write",path:e,data:n,ts:Date.now()},[n])}catch(r){A&&console.warn("[opfs-sync] external change read failed:",e,r)}}function J(e){p.postMessage({op:"external-delete",path:e,ts:Date.now()})}function L(e,t){p.postMessage({op:"external-rename",path:e,newPath:t,ts:Date.now()})}self.onmessage=async e=>{const t=e.data;if(t.type==="init"){if(A=t.debug===!0,p=e.ports[0],y=await navigator.storage.getDirectory(),t.root&&t.root!=="/"){const r=t.root.split("/").filter(Boolean);for(const n of r)y=await y.getDirectoryHandle(n,{create:!0})}A&&console.log("[opfs-sync] initialized with root:",t.root||"/","mirrorRoot.name:",y.name||"(opfs-root)"),p.onmessage=r=>{if(r.data?.type==="external-records"){K(r.data.records);return}N(r.data)},p.start(),self.postMessage({type:"ready"});return}if(t.type==="shutdown"){try{p?.close()}catch{}self.postMessage({type:"shutdown-done"}),self.close();return}};\n`;function En(n,t,e){const s=(t&64)!==0,i=(t&512)!==0,r=s&&!i?n.exists(e).data?.[0]===1:!1;return{willCreate:s,willTrunc:i,existedBefore:r}}var Yt=(n,t)=>new DataView(n.buffer,n.byteOffset,n.byteLength).getUint32(t,!0);function In(n,t,e,s,i,r){if(i.status!==0)return null;switch(t){case l.WRITE:case l.APPEND:case l.UNLINK:case l.MKDIR:case l.RMDIR:case l.TRUNCATE:case l.CHMOD:case l.CHOWN:case l.UTIMES:case l.SYMLINK:return{op:t,path:e};case l.RENAME:return{op:t,path:e,newPath:s?X(s):""};case l.COPY:case l.LINK:return{op:t,path:s?X(s):""};case l.OPEN:return r&&(r.willTrunc||r.willCreate&&!r.existedBefore)?{op:l.WRITE,path:e}:null;case l.MKDTEMP:return i.data instanceof Uint8Array?{op:t,path:new TextDecoder().decode(i.data)}:null;case l.FWRITE:case l.FTRUNCATE:return s&&s.byteLength>=4?{op:t,path:n.getPathForFd(Yt(s,0))??void 0}:null;case l.FCHMOD:return s&&s.byteLength>=4?{op:l.CHMOD,path:n.getPathForFd(Yt(s,0))??void 0}:null;case l.FCHOWN:return s&&s.byteLength>=4?{op:l.CHOWN,path:n.getPathForFd(Yt(s,0))??void 0}:null;case l.FUTIMES:return s&&s.byteLength>=4?{op:l.UTIMES,path:n.getPathForFd(Yt(s,0))??void 0}:null;default:return null}}self.addEventListener("error",n=>{console.error("[sync-relay] uncaught error:",n.message,n.filename,n.lineno)}),self.addEventListener("unhandledrejection",n=>{const t=n.reason;console.error("[sync-relay] unhandled rejection:",t?.message??String(t),t?.stack??"")});var A=new Ks;function hs(n,t){return!n||n.byteLength<4?t:new DataView(n.buffer,n.byteOffset,n.byteLength).getUint32(0,!0)}var bt=null,dt=!1,Q=!1,it=!1,M=!1,Gt=!1,U=null,Ie=!1,qt=null,Zt=null,Tn=2e3,gt=null,x,k,ft,V,W=null,O=null,Y="",G=et.HEADER_SIZE,bn=et.HEARTBEAT>>2,gn=et.WORK>>2;function ds(){k&&Atomics.add(k,gn,1)}var Sn=1e3,fs=null;function Te(){fs!==null||!k||(fs=setInterval(()=>{Atomics.add(k,bn,1)},Sn))}var St=new Map,rt=[],ms=typeof navigator<"u"&&navigator.userAgent||"",ps=/AppleWebKit/.test(ms)&&!/Chrome|Chromium|Android|Edg|OPR/.test(ms),ys=void 0;function kt(){const n=self.__fs_force_spin??ys;return n===void 0?ps:!!n}var be=new MessageChannel;be.port2.start();var kn=50,ws=0;function At(){return ps&&performance.now()-ws>=kn?new Promise(n=>setTimeout(()=>{ws=performance.now(),n()},0)):new Promise(n=>{let t=!1,e=null;const s=()=>{t||(t=!0,e!==null&&clearTimeout(e),n())};be.port2.onmessage=s,be.port1.postMessage(null),kt()&&(e=setTimeout(s,1))})}function Dt(n,t){try{return Pn(n,t)}catch(e){return console.error("[sync-relay] handleRequest threw:",e?.message,e?.stack),{status:H.EIO}}}async function Ot(n,t){try{return await Ln(n,t)}catch(e){return console.error("[sync-relay] handleRequestOPFS threw:",e?.message,e?.stack),{status:H.EIO}}}function An(n,t){t.onmessage=async e=>{if(e.data.buffer instanceof ArrayBuffer)if(Gt)rt.push({port:t,tabId:n,id:e.data.id,buffer:e.data.buffer});else{const s=dt?await Ot(n,e.data.buffer):Dt(n,e.data.buffer),i=z(s.status,s.data);t.postMessage({id:e.data.id,buffer:i},[i]),!dt&&s._op!==void 0&&Pt(s._op,s._path,s._newPath)}},t.start(),St.set(n,t)}function Dn(n){const t=St.get(n);t&&(t.close(),St.delete(n)),dt?bt?.cleanupTab(n):A.cleanupTab(n)}function On(){for(;rt.length>0;){const n=rt.shift(),t=Dt(n.tabId,n.buffer),e=z(t.status,t.data);n.port.postMessage({id:n.id,buffer:e},[e]),t._op!==void 0&&Pt(t._op,t._path,t._newPath)}}async function Rn(){for(;rt.length>0;){const n=rt.shift(),t=await Ot(n.tabId,n.buffer),e=z(t.status,t.data);n.port.postMessage({id:n.id,buffer:e},[e])}}var q=new tn(()=>Y,void 0,()=>{self.postMessage({type:"need-leader"})}),Xt=new en(({silentForMs:n,timeouts:t})=>{Q||self.postMessage({type:"leader-silent",silentForMs:n,timeouts:t})},()=>{Q||!q.hasPort||q.forwardTracked(qe(l.EXISTS,"/"),()=>{})});q.observe(Xt);function vn(n){return q.forward(n)}function Fn(n){n.data.buffer instanceof ArrayBuffer&&q.handleResponse(n.data.id,n.data.buffer)}var Cn={1:"READ",2:"WRITE",3:"UNLINK",4:"STAT",5:"LSTAT",6:"MKDIR",7:"RMDIR",8:"READDIR",9:"RENAME",10:"EXISTS",11:"TRUNCATE",12:"APPEND",13:"COPY",14:"ACCESS",15:"REALPATH",16:"CHMOD",17:"CHOWN",18:"UTIMES",19:"SYMLINK",20:"READLINK",21:"LINK",22:"OPEN",23:"CLOSE",24:"FREAD",25:"FWRITE",26:"FSTAT",27:"FTRUNCATE",28:"FSYNC",29:"OPENDIR",30:"MKDTEMP"};function Pn(n,t){const e=M?performance.now():0;let s,i,r,a;try{({op:s,flags:i,path:r,data:a}=Ze(t))}catch(h){return console.error(`[sync-relay] decodeRequest failed (bufLen=${t.byteLength}): ${h.message}`),{status:-1}}const o=M?performance.now():0,c=s===l.OPEN?En(A,i,r):void 0,u=mn(A,n,s,i,r,a),f=In(A,s,r,a,u,c),m=f?.op,w=f?.path,p=f?.newPath;if(M){const h=performance.now();console.log(`[sync-relay] op=${Cn[s]??s} path=${r} decode=${(o-e).toFixed(3)}ms engine=${(h-o).toFixed(3)}ms TOTAL=${(h-e).toFixed(3)}ms`)}const T={status:u.status,data:u.data instanceof Uint8Array?u.data:void 0};return m!==void 0&&w&&(T._op=m,T._path=w,T._newPath=p,vt(m,w,p)),T}async function Ln(n,t){const e=bt;ds();let s,i,r,a;try{({op:s,flags:i,path:r,data:a}=Ze(t))}catch(h){return console.error(`[sync-relay] decodeRequest failed in OPFS handler (bufLen=${t.byteLength}): ${h.message}`),{status:-1}}const o=us(s,r,a);if(o!==0)return{status:o};let c,u,f;switch(s){case l.READ:c=await e.read(r);break;case l.WRITE:c=await e.write(r,a??new Uint8Array(0),i),u=r;break;case l.APPEND:c=await e.append(r,a??new Uint8Array(0)),u=r;break;case l.UNLINK:c=await e.unlink(r),u=r;break;case l.STAT:c=await e.stat(r);break;case l.LSTAT:c=await e.lstat(r);break;case l.MKDIR:c=await e.mkdir(r,i,hs(a,511)),u=r;break;case l.RMDIR:c=await e.rmdir(r,i),u=r;break;case l.READDIR:c=await e.readdir(r,i);break;case l.RENAME:{const h=a?X(a):"";c=await e.rename(r,h),u=r,f=h;break}case l.EXISTS:c=await e.exists(r);break;case l.TRUNCATE:{const h=Je(a);if(h===null){c={status:7};break}c=await e.truncate(r,h),u=r;break}case l.COPY:{const h=a?X(a):"";c=await e.copy(r,h,i),u=h;break}case l.ACCESS:c=await e.access(r,i);break;case l.REALPATH:c=await e.realpath(r);break;case l.CHMOD:{const h=ye(a)??0;c=await e.chmod(r,h);break}case l.CHOWN:{const h=ts(a);if(h===null){c={status:7};break}c=await e.chown(r,h.uid,h.gid);break}case l.UTIMES:{const h=es(a);if(h===null){c={status:7};break}c=await e.utimes(r,h.atime,h.mtime);break}case l.SYMLINK:{const h=a?new TextDecoder().decode(a):"";c=await e.symlink(h,r);break}case l.READLINK:c=await e.readlink(r);break;case l.LINK:{const h=a?X(a):"";c=await e.link(r,h),u=h;break}case l.OPEN:c=await e.open(r,i,n,hs(a,438));break;case l.CLOSE:{const h=ht(a);if(h===null){c={status:7};break}c=await e.close(h);break}case l.FREAD:{const h=ss(a);if(h===null){c={status:7};break}c=await e.fread(h.fd,h.length,h.position);break}case l.FWRITE:{const h=is(a);if(h===null){c={status:7};break}c=await e.fwrite(h.fd,h.bytes,h.position),u=e.getPathForFd(h.fd)??void 0;break}case l.FSTAT:{const h=ht(a);if(h===null){c={status:7};break}c=await e.fstat(h);break}case l.FTRUNCATE:{const h=rs(a);if(h===null){c={status:7};break}c=await e.ftruncate(h.fd,h.len),u=e.getPathForFd(h.fd)??void 0;break}case l.FSYNC:c=await e.fsync(ht(a)??void 0);break;case l.STATFS:c=await e.statfs();break;case l.OPENDIR:c=await e.opendir(r,n);break;case l.MKDTEMP:c=await e.mkdtemp(r),c.status===0&&c.data&&(u=new TextDecoder().decode(c.data instanceof Uint8Array?c.data:new Uint8Array(0)));break;case l.FCHMOD:{const h=as(a);if(h===null){c={status:7};break}c=await e.fchmod(h.fd,h.mode);break}case l.FCHOWN:{const h=os(a);if(h===null){c={status:7};break}c=await e.fchown(h.fd,h.uid,h.gid);break}case l.FUTIMES:{const h=cs(a);if(h===null){c={status:7};break}c=await e.futimes(h.fd,h.atime,h.mtime);break}default:c={status:7}}const m=1,w=[l.READ,l.STAT,l.LSTAT,l.READDIR,l.EXISTS,l.ACCESS,l.REALPATH,l.READLINK],p=s===l.EXISTS&&c.status===0&&c.data instanceof Uint8Array&&c.data[0]===0;if((c.status===m||p)&&w.includes(s)){const h=(()=>{switch(s){case l.READ:return A.read(r);case l.STAT:return A.stat(r);case l.LSTAT:return A.lstat(r);case l.READDIR:return A.readdir(r,i);case l.EXISTS:return A.exists(r);case l.ACCESS:return A.access(r,i);case l.REALPATH:return A.realpath(r);case l.READLINK:return A.readlink(r);default:return null}})();h&&h.status!==m&&(c=h)}const T={status:c.status,data:c.data instanceof Uint8Array?c.data:void 0};return c.status===0&&u&&vt(s,u,f),T}function mt(n,t){const e=new BigUint64Array(n,et.TOTAL_LEN,1),s=n.byteLength-G,i=Atomics.load(t,3),r=Number(Atomics.load(e,0));if(i<=0||i>s)return console.error(`[sync-relay] readPayload: invalid chunkLen=${i} (maxChunk=${s}, totalLen=${r})`),new Uint8Array(0);if(r<=s)return new Uint8Array(n,G,i).slice();if(r>jt.maxPayload||r<=0)return console.error(`[sync-relay] readPayload: totalLen=${r} exceeds limit (${jt.maxPayload}) or invalid`),new Uint8Array(0);const a=new Uint8Array(r);let o=0;a.set(new Uint8Array(n,G,i),o),o+=i;const c=Date.now()+Xe;for(;o<r;){Atomics.store(t,0,S.CHUNK_ACK),Atomics.notify(t,0),Qe(t,S.CHUNK_ACK,c,"request chunk from caller",50);const u=Atomics.load(t,3);if(u<=0||u>s)return console.error(`[sync-relay] readPayload: invalid nextLen=${u} at offset=${o}`),a.slice(0,o);a.set(new Uint8Array(n,G,u),o),o+=u}return a}function pt(n,t,e,s){const i=s?s.byteLength:0,r=8+i,a=n.byteLength-G;if(r<=a){const o=new DataView(n,G,8);o.setUint32(0,e,!0),o.setUint32(4,i,!0),s&&i>0&&new Uint8Array(n,G+8,i).set(s),Atomics.store(t,3,r);const c=new BigUint64Array(n,et.TOTAL_LEN,1);Atomics.store(c,0,BigInt(r)),Atomics.store(t,0,S.RESPONSE),Atomics.notify(t,0)}else{const o=z(e,s);ge(n,t,new Uint8Array(o))}}function ge(n,t,e){const s=n.byteLength-G;if(e.byteLength<=s){new Uint8Array(n,G,e.byteLength).set(e),Atomics.store(t,3,e.byteLength);const i=new BigUint64Array(n,et.TOTAL_LEN,1);Atomics.store(i,0,BigInt(e.byteLength)),Atomics.store(t,0,S.RESPONSE),Atomics.notify(t,0)}else{const i=new BigUint64Array(n,et.TOTAL_LEN,1);Atomics.store(i,0,BigInt(e.byteLength));let r=0;for(;r<e.byteLength;){const a=Math.min(s,e.byteLength-r);new Uint8Array(n,G,a).set(e.subarray(r,r+a)),Atomics.store(t,3,a),Atomics.store(t,6,Math.floor(r/s));const o=r+a>=e.byteLength;Atomics.store(t,0,o?S.RESPONSE:S.CHUNK),Atomics.notify(t,0),o||Qe(t,S.CHUNK,Date.now()+Xe,"response chunk ack from caller",50),r+=a}}}var Un=25,Qt=0;function Nn(){if(kt())try{if(Date.now()-Qt<Un||Atomics.load(k,0)===S.REQUEST||O&&Atomics.load(O,0)===S.REQUEST)return;A.maybePreGrow(!0)}catch(n){console.error("[sync-relay] pre-grow failed:",n?.message)}}function yt(n,t){if(!kt()){const s=Date.now()+t;for(let i=t;Atomics.load(n,0)===S.RESPONSE&&i>0;i=s-Date.now())Atomics.wait(n,0,S.RESPONSE,i);return Atomics.load(n,0)!==S.RESPONSE}const e=Date.now()+t;for(;Atomics.load(n,0)===S.RESPONSE;){const s=e-Date.now();if(s<=0)return!1;Atomics.wait(n,0,S.RESPONSE,Math.min(5,s))}return!0}var Mn=0,xn=5;function Se(n,t){n().catch(e=>{Gt=!1,console.error(`[sync-relay] ${t} crashed:`,e?.message,e?.stack);try{k&&Atomics.load(k,0)===S.REQUEST&&pt(x,k,H.EIO),O&&Atomics.load(O,0)===S.REQUEST&&pt(W,O,H.EIO)}catch{}++Mn<=xn?Se(n,t):self.postMessage({type:"leader-loop-fatal",error:e?.message??String(e)})})}async function Bn(){for(Gt=!0;;){let n=!0,t=0;for(;n;){if(n=!1,++t>=100&&(t=0,await At()),Atomics.load(k,0)===S.REQUEST){const e=M?performance.now():0,s=mt(x,k),i=M?performance.now():0,r=Dt(Y,s.buffer),a=M?performance.now():0;pt(x,k,r.status,r.data),r._op!==void 0&&Pt(r._op,r._path,r._newPath);const o=M?performance.now():0;M&&console.log(`[leaderLoop] readPayload=${(i-e).toFixed(3)}ms handleRequest=${(a-i).toFixed(3)}ms writeResponse=${(o-a).toFixed(3)}ms TOTAL=${(o-e).toFixed(3)}ms`),yt(k,100)||Atomics.store(k,0,S.IDLE),Qt=Date.now(),n=!0;continue}if(O&&Atomics.load(O,0)===S.REQUEST){const e=mt(W,O),s=Dt(Y,e.buffer);pt(W,O,s.status,s.data),s._op!==void 0&&Pt(s._op,s._path,s._newPath),yt(O,5e3),Qt=Date.now(),n=!0;continue}if(rt.length>0){On(),n=!0;continue}if(kt()&&Date.now()-Qt<20){const e=performance.now();for(;performance.now()-e<.25;)if(Atomics.load(k,0)===S.REQUEST||O!==null&&Atomics.load(O,0)===S.REQUEST){n=!0;break}}}if(await At(),Nn(),St.size===0){const e=Atomics.load(k,0),s=O!==null&&Atomics.load(O,0)===S.REQUEST;e!==S.REQUEST&&!s&&Atomics.wait(k,0,e,Ie?5:50)}}}async function _n(){for(Gt=!0;;){let n=!0,t=0;for(;n;){if(n=!1,++t>=100&&(t=0,await At()),Atomics.load(k,0)===S.REQUEST){const e=mt(x,k),s=await Ot(Y,e.buffer);pt(x,k,s.status,s.data),yt(k,100)||Atomics.store(k,0,S.IDLE),n=!0;continue}if(O&&Atomics.load(O,0)===S.REQUEST){const e=mt(W,O),s=await Ot(Y,e.buffer);pt(W,O,s.status,s.data),yt(O,100)||Atomics.store(O,0,S.IDLE),n=!0;continue}if(rt.length>0){await Rn(),n=!0;continue}}if(await At(),St.size===0){const e=Atomics.load(k,0),s=O!==null&&Atomics.load(O,0)===S.REQUEST;e!==S.REQUEST&&!s&&Atomics.wait(k,0,e,50)}}}async function Hn(){for(;;){if(Atomics.load(k,0)===S.REQUEST){const t=mt(x,k),e=await q.forward(t,!0);ge(x,k,new Uint8Array(e)),yt(k,100)||Atomics.store(k,0,S.IDLE);continue}if(O&&Atomics.load(O,0)===S.REQUEST){const t=mt(W,O),e=await vn(t);ge(W,O,new Uint8Array(e)),yt(O,100)||Atomics.store(O,0,S.IDLE);continue}Atomics.wait(k,0,S.IDLE,50)==="timed-out"&&await At()}}var zn=new Set([Mt,ne]);async function $n(n){const s=Date.now();for(;;)try{return await n.createSyncAccessHandle()}catch(i){const r=i?.name;if(r!=="NoModificationAllowedError"&&r!=="InvalidStateError"||Date.now()-s>=3e3)throw i;await new Promise(a=>setTimeout(a,50))}}var Rt=null,Es=!1,Kn=2*1024*1024;async function Is(n,t){const e=[],s=[];for await(const[i,r]of n.entries())t===""&&zn.has(i)||(r.kind==="directory"?e.push({name:i,handle:r}):s.push({name:i,handle:r}));for(const{name:i}of e){const r=t?`${t}/${i}`:`/${i}`;A.mkdir(r,1,493)}for(const{name:i,handle:r}of s){const a=t?`${t}/${i}`:`/${i}`;let o=null;try{o=await r.createSyncAccessHandle();const c=o.getSize();if(A.write(a,new Uint8Array(0)),c>0){const u=new Uint8Array(Math.min(c,Kn));let f=0;for(;f<c;){const m=Math.min(u.length,c-f),w=m===u.length?u:u.subarray(0,m);o.read(w,{at:f}),A.append(a,w),f+=m}}}finally{if(o)try{o.close()}catch{}}}for(const{name:i,handle:r}of e){const a=t?`${t}/${i}`:`/${i}`;await Is(r,a)}}var Ts={maxInodes:4e6,maxBlocks:4e6,maxPathTable:256*1024*1024,maxVFSSize:100*1024*1024*1024,maxPayload:2*1024*1024*1024};function Vn(n){return{...Ts,...n}}var jt={...Ts};async function Wn(n){M=n.debug??!1,ys=n.forceSpin,jt=Vn(n.limits);let t=await navigator.storage.getDirectory();if(n.root&&n.root!=="/"){const i=n.root.split("/").filter(Boolean);for(const r of i)t=await t.getDirectoryHandle(r,{create:!0})}const e=await t.getFileHandle(Mt,{create:!0}),s=await $n(e);Rt=s;try{A.init(s,{uid:n.uid,gid:n.gid,umask:n.umask,strictPermissions:n.strictPermissions,debug:n.debug,limits:jt})}catch(i){try{s.close()}catch{}throw Rt=null,i}if(A.formatted&&(await Is(t,""),A.flush()),n.opfsSync){Ie=!0;const i=new MessageChannel;U=i.port1,U.onmessage=a=>Zn(a.data),U.start();const r=pn(wn,"vfs-opfs-sync");qt=r,Zt=new Promise(a=>{const o=setTimeout(a,Tn);r.onmessage=c=>{c.data?.type==="ready"&&(clearTimeout(o),r.onmessage=null,a())}}),r.postMessage({type:"init",root:n.opfsSyncRoot??n.root,debug:M},[i.port2])}if(kt())try{A.maybePreGrow(!0)}catch(i){console.error("[sync-relay] init pre-grow failed:",i?.message)}gt=new BroadcastChannel(`${n.ns}-watch`),Zt&&(await Zt,Zt=null)}async function Yn(n){M=n.debug??!1,dt=!0;let t=await navigator.storage.getDirectory();if(n.root&&n.root!=="/"){const e=n.root.split("/").filter(Boolean);for(const s of e)t=await t.getDirectoryHandle(s,{create:!0})}bt=new Gs,bt.onProgress=ds,await bt.init(t,{uid:n.uid,gid:n.gid}),gt=new BroadcastChannel(`${n.ns}-watch`)}function vt(n,t,e){if(!gt)return;let s;switch(n){case l.WRITE:case l.APPEND:case l.TRUNCATE:case l.FWRITE:case l.FTRUNCATE:case l.CHMOD:case l.CHOWN:case l.UTIMES:case l.COPY:s="change";break;case l.UNLINK:case l.RMDIR:case l.RENAME:case l.MKDIR:case l.MKDTEMP:case l.SYMLINK:case l.LINK:s="rename";break;default:return}gt.postMessage({eventType:s,path:t}),n===l.RENAME&&e&&gt.postMessage({eventType:"rename",path:e})}var wt=new Map,Gn=50,Et=new Map,It=new Map;function bs(n){const t=A.readlink(n);if(t.status!==0||!t.data)return;const e=on(n,new TextDecoder().decode(t.data));cn(Et,It,n,e)}function qn(n){if(wt.delete(n),!!U)try{const t=A.read(n);if(t.status!==0){A.readlink(n).status===0&&U.postMessage({op:"write",path:n,data:new ArrayBuffer(0),ts:Date.now()});return}const e=Date.now();if(t.data&&t.data.byteLength>0){const s=t.data.buffer.byteLength===t.data.byteLength?t.data.buffer:t.data.slice().buffer;U.postMessage({op:"write",path:n,data:s,ts:e},[s])}else U.postMessage({op:"write",path:n,data:new ArrayBuffer(0),ts:e});Ft(n)}catch{}}function Ft(n){const t=Et.get(n);if(t)for(const e of t)Ct(e)}function gs(n){for(const t of A.linkNamesFor(n))Ct(t)}function Jt(n){Ft(n);for(const t of pe(Et.keys(),n))t!==n&&Ft(t)}function at(n){const t=wt.get(n);t&&(clearTimeout(t),wt.delete(n))}function Ss(n,t){for(const{from:e,to:s}of an(wt.keys(),n,t))at(e),Ct(s)}function ks(n,t){for(const e of pe(It.keys(),n))Wt(Et,It,e),bs(e===n?t:t+e.slice(n.length))}function As(n,t){if(t)for(const e of pe(It.keys(),n))Wt(Et,It,e);else Wt(Et,It,n)}function Ct(n){const t=wt.get(n);t&&clearTimeout(t),wt.set(n,setTimeout(()=>qn(n),Gn))}function Pt(n,t,e){if(!U)return;const s=Date.now();switch(n){case l.WRITE:case l.APPEND:case l.TRUNCATE:case l.FWRITE:case l.FTRUNCATE:case l.COPY:case l.LINK:{Ct(t),Ft(t),n!==l.LINK&&gs(t);break}case l.SYMLINK:{bs(t),Ct(t);break}case l.UNLINK:case l.RMDIR:{at(t),As(t,n===l.RMDIR),U.postMessage({op:"delete",path:t,ts:s}),Jt(t);break}case l.MKDIR:case l.MKDTEMP:U.postMessage({op:"mkdir",path:t,ts:s});break;case l.RENAME:if(e){at(t),at(e),Ss(t,e),ks(t,e);const i=rn(A,t,e,s);for(const r of i.messages)r.op==="write"&&i.transfers.includes(r.data)?U.postMessage(r,[r.data]):U.postMessage(r);Jt(t)}break}}function Zn(n){if(!Es)switch(n.op){case"external-write":{let t=A.write(n.path,new Uint8Array(n.data),0);t.status===H.EISDIR&&(A.rmdir(n.path,1),t=A.write(n.path,new Uint8Array(n.data),0)),t.status===0&&(Ft(n.path),gs(n.path),vt(l.WRITE,n.path)),M&&console.log("[sync-relay] external-write:",n.path,`${n.data?.byteLength??0}B`,`status=${t.status}`);break}case"external-delete":{at(n.path);let t=!1,e=A.unlink(n.path).status===0;e||(e=A.rmdir(n.path,1).status===0,t=e),e&&(As(n.path,t),Jt(n.path),vt(t?l.RMDIR:l.UNLINK,n.path)),M&&console.log("[sync-relay] external-delete:",n.path,`dir=${t}`,`ok=${e}`);break}case"external-rename":if(n.newPath){const t=A.rename(n.path,n.newPath);t.status===0&&(at(n.path),at(n.newPath),Ss(n.path,n.newPath),ks(n.path,n.newPath),Jt(n.path),vt(l.RENAME,n.path,n.newPath)),M&&console.log("[sync-relay] external-rename:",n.path,"\\u2192",n.newPath,`status=${t.status}`)}break}}self.onmessage=async n=>{const t=n.data;if(t.type==="async-port"){const e=t.port??n.ports[0];e&&(e.onmessage=async s=>{if(s.data.buffer instanceof ArrayBuffer)if(Q){const i=dt?await Ot(Y||"nosab",s.data.buffer):Dt(Y||"nosab",s.data.buffer),r=z(i.status,i.data);e.postMessage({id:s.data.id,buffer:r},[r]),!dt&&i._op!==void 0&&Pt(i._op,i._path,i._newPath)}else{const i=s.data.id;q.greet(()=>qe(l.EXISTS,"/")),q.forwardTracked(s.data.buffer,r=>{e.postMessage({id:i,buffer:r},[r])})}},e.start());return}if(t.type==="init-leader"){if(Q)return;Q=!0,Xt.stop(),Y=t.tabId;const e=t.sab!=null;e&&(x=t.sab,ft=t.readySab,k=new Int32Array(x,0,ut),V=new Int32Array(ft,0,1),Te()),t.asyncSab&&(W=t.asyncSab,O=new Int32Array(t.asyncSab,0,ut));try{await Wn(t.config)}catch(s){Q=!1,self.postMessage({type:"init-failed",error:s.message});return}it||(it=!0,e&&(Atomics.store(V,0,1),Atomics.notify(V,0)),self.postMessage({type:"ready"})),e&&Se(Bn,"leaderLoop");return}if(t.type==="init-opfs"){Q=!0,it=!1,Xt.stop(),Y=t.tabId;const e=t.sab!=null;e&&(x=t.sab,ft=t.readySab,k=new Int32Array(x,0,ut),V=new Int32Array(ft,0,1),Te()),t.asyncSab&&(W=t.asyncSab,O=new Int32Array(t.asyncSab,0,ut));try{await Yn(t.config)}catch(s){Q=!1,self.postMessage({type:"init-failed",error:s.message});return}it||(it=!0,e&&(Atomics.store(V,0,1),Atomics.notify(V,0)),self.postMessage({type:"ready",mode:"opfs"})),e&&Se(_n,"leaderLoopOPFS");return}if(t.type==="init-follower"){Y=t.tabId,t.sab!=null&&(x=t.sab,ft=t.readySab,k=new Int32Array(x,0,ut),V=new Int32Array(ft,0,1),Te()),t.asyncSab&&(W=t.asyncSab,O=new Int32Array(t.asyncSab,0,ut));return}if(t.type==="leader-port"){if(Q)return;const e=t.port??n.ports[0];if(!e)return;q.setPort(e),e.onmessage=Fn,e.start(),it||(it=!0,V&&(Atomics.store(V,0,1),Atomics.notify(V,0)),self.postMessage({type:"ready"}),k&&Hn());return}if(t.type==="client-port"){An(t.tabId,t.port??n.ports[0]);return}if(t.type==="client-lost"){Dn(t.tabId);return}if(t.type==="external-records"){U?.postMessage({type:"external-records",records:t.records});return}if(t.type==="shutdown"){Xt.stop(),q.abortTracked();try{A.flush()}catch{}try{Rt?.flush?.()}catch{}try{Rt?.close()}catch{}if(Rt=null,Es=!0,qt){const e=qt;qt=null,await new Promise(s=>{const i=()=>{clearTimeout(r),yn(e),s()},r=setTimeout(i,500);e.onmessage=a=>{a.data?.type==="shutdown-done"&&i()},e.postMessage({type:"shutdown"})})}try{U?.close()}catch{}U=null,Ie=!1,self.postMessage({type:"shutdown-done"});return}};\n';

// src/workers/inlined/async-relay.workertext
var async_relay_default = 'var d={READ:1,WRITE:2,UNLINK:3,STAT:4,LSTAT:5,MKDIR:6,RMDIR:7,READDIR:8,RENAME:9,EXISTS:10,TRUNCATE:11,APPEND:12,COPY:13,ACCESS:14,REALPATH:15,CHMOD:16,CHOWN:17,UTIMES:18,SYMLINK:19,READLINK:20,LINK:21,OPEN:22,CLOSE:23,FREAD:24,FWRITE:25,FSTAT:26,FTRUNCATE:27,FSYNC:28,OPENDIR:29,MKDTEMP:30,FCHMOD:31,FCHOWN:32,FUTIMES:33,STATFS:34},b={OK:0,ENOENT:1,EEXIST:2,EISDIR:3,ENOTDIR:4,ENOTEMPTY:5,EACCES:6,EINVAL:7,EBADF:8,ELOOP:9,ENOSPC:10,EIO:11,ENOTSUP:12,EPERM:13},L={CONTROL:0,TICKET_NEXT:4,TICKET_SERVING:8,OPCODE:4,STATUS:8,CHUNK_LEN:12,TOTAL_LEN:16,CHUNK_IDX:24,HEARTBEAT:28,WORK:32,HEADER_SIZE:36},p=L.HEADER_SIZE>>2,u={IDLE:0,REQUEST:1,RESPONSE:2,CHUNK:3,CHUNK_ACK:4},h=new TextEncoder,X=new TextDecoder;function w(e,t,r=0,n){const s=h.encode(t),i=n?n.byteLength:0,E=16+s.byteLength+i,f=new ArrayBuffer(E),c=new DataView(f);c.setUint32(0,e,!0),c.setUint32(4,r,!0),c.setUint32(8,s.byteLength,!0),c.setUint32(12,i,!0);const o=new Uint8Array(f);return o.set(s,16),n&&o.set(n,16+s.byteLength),f}function m(e){const t=new DataView(e),r=t.getUint32(0,!0),n=t.getUint32(4,!0),s=n>0?new Uint8Array(e,8,n):null;return{status:r,data:s}}function g(e,t,r,n=0){const s=h.encode(r),i=new Uint8Array(4+s.byteLength);return new DataView(i.buffer).setUint32(0,s.byteLength,!0),i.set(s,4),w(e,t,n,i)}function O(e){const t=new Uint8Array(4);return K(t,0,e),t}function v(e,t,r){const n=new Uint8Array(16),s=new DataView(n.buffer);return s.setUint32(0,e,!0),s.setUint32(4,t,!0),s.setFloat64(8,r??-1,!0),n}function F(e,t,r){const n=new Uint8Array(12+r.byteLength),s=new DataView(n.buffer);return s.setUint32(0,e,!0),s.setFloat64(4,t??-1,!0),n.set(r,12),n}function P(e,t){const r=new Uint8Array(12),n=new DataView(r.buffer);return n.setUint32(0,e,!0),n.setFloat64(4,t,!0),r}function K(e,t,r){e[t]=r,e[t+1]=r>>>8,e[t+2]=r>>>16,e[t+3]=r>>>24}var M=12e4,C=1e3,N=class extends Error{constructor(e){super(`SAB protocol wait timed out: ${e}`),this.name="SabWaitTimeoutError"}};function R(e,t,r,n,s=C){for(;Atomics.load(e,0)===t;){const i=r-Date.now();if(i<=0)throw new N(n);Atomics.wait(e,0,t,Math.min(s,i))}}function H(e,t,r,n){for(;;){const s=Atomics.load(e,0);if(t.includes(s))return s;const i=r-Date.now();if(i<=0)throw new N(n);Atomics.wait(e,0,s,Math.min(C,i))}}var _=new TextEncoder,T=L.HEADER_SIZE,l=null,a=null,S=null;function B(e){const t=Date.now()+M;try{return q(e,t)}catch(r){if(r instanceof N)return Atomics.store(a,0,u.IDLE),{status:b.EIO,data:null};throw r}}function q(e,t){const r=l.byteLength-T,n=new Uint8Array(e),s=new BigUint64Array(l,L.TOTAL_LEN,1);if(n.byteLength<=r)new Uint8Array(l,T,n.byteLength).set(n),Atomics.store(a,3,n.byteLength),Atomics.store(s,0,BigInt(n.byteLength)),Atomics.store(a,0,u.REQUEST),Atomics.notify(a,0),S&&Atomics.notify(S,0);else{let o=0;for(;o<n.byteLength;){const A=Math.min(r,n.byteLength-o);new Uint8Array(l,T,A).set(n.subarray(o,o+A)),Atomics.store(a,3,A),Atomics.store(s,0,BigInt(n.byteLength)),Atomics.store(a,6,Math.floor(o/r)),o===0?Atomics.store(a,0,u.REQUEST):Atomics.store(a,0,u.CHUNK),Atomics.notify(a,0),o===0&&S&&Atomics.notify(S,0),o+=A,o<n.byteLength&&R(a,o===A?u.REQUEST:u.CHUNK,t,"request chunk ack")}R(a,u.CHUNK,t,"last request chunk ack")}const i=H(a,[u.RESPONSE,u.CHUNK],t,"response"),E=Atomics.load(a,3),f=Number(Atomics.load(s,0));let c;if(i===u.RESPONSE&&f<=r)c=new Uint8Array(l,T,E).slice();else{c=new Uint8Array(f);let o=0;for(c.set(new Uint8Array(l,T,E),0),o+=E;o<f;){Atomics.store(a,0,u.CHUNK_ACK),Atomics.notify(a,0),R(a,u.CHUNK_ACK,t,"response chunk");const A=Atomics.load(a,3);c.set(new Uint8Array(l,T,A),o),o+=A}}return Atomics.store(a,0,u.IDLE),Atomics.notify(a,0),m(c.buffer)}var y=null,U=new Map,k=0;function W(){return"a"+k++}function V(e){return new Promise(t=>{const r=W();U.set(r,n=>{t(m(n))}),y.postMessage({id:r,buffer:e},[e])})}async function x(e){return l?B(e):y?V(e):{status:7,data:null}}self.onmessage=async e=>{const t=e.data;if(t.type==="init-leader"){l=t.asyncSab,a=new Int32Array(t.asyncSab,0,p),t.wakeSab&&(S=new Int32Array(t.wakeSab,0,1));return}if(t.type==="init-port"){const r=t.port??e.ports[0];r&&(y=r,y.onmessage=n=>{const{id:s,buffer:i}=n.data,E=U.get(s);E&&(U.delete(s),E(i))},y.start());return}if(t.type!=="init-follower"){if(t.type==="leader-port"){y=t.port,y.onmessage=r=>{const{id:n,buffer:s}=r.data,i=U.get(n);i&&(U.delete(n),i(s))},y.start();return}if(t.type==="request"){const{callId:r,op:n,path:s,data:i,flags:E,path2:f,fdArgs:c}=t;try{let o;if(f!==void 0)o=g(n,s,f,E??0);else if(c)o=Q(n,c);else{const D=Y(i);o=w(n,s??"",E??0,D??void 0)}const{status:A,data:I}=await x(o);self.postMessage({type:"response",callId:r,status:A,data:I},I?[I.buffer]:[])}catch(o){self.postMessage({type:"response",callId:r,status:7,data:null,error:o.message})}}}};function Y(e){return e==null?null:e instanceof Uint8Array?e:e instanceof ArrayBuffer?new Uint8Array(e):typeof e=="string"?_.encode(e):null}function Q(e,t){switch(e){case d.FREAD:return w(e,"",0,v(t.fd,t.length??0,t.position??-1));case d.FWRITE:return w(e,"",0,F(t.fd,t.position??-1,t.data??new Uint8Array(0)));case d.FSTAT:case d.CLOSE:case d.FSYNC:return w(e,"",0,O(t.fd));case d.FTRUNCATE:return w(e,"",0,P(t.fd,t.length??0));default:return w(e,"",0)}}\n';

// src/path.ts
var path_exports = {};
__export(path_exports, {
  basename: () => basename,
  delimiter: () => delimiter,
  dirname: () => dirname,
  extname: () => extname,
  format: () => format,
  isAbsolute: () => isAbsolute,
  join: () => join,
  normalize: () => normalize,
  parse: () => parse,
  relative: () => relative,
  resolve: () => resolve,
  sep: () => sep,
  toPathString: () => toPathString,
  toRealpathString: () => toRealpathString
});
function toPathString(p) {
  if (typeof p === "string") return withoutNul(p);
  if (p instanceof Uint8Array) return withoutNul(new TextDecoder().decode(p));
  if (typeof URL !== "undefined" && p instanceof URL) {
    if (p.protocol !== "file:") {
      throw invalidUrlScheme();
    }
    if (/%2f|%5c/i.test(p.pathname)) {
      throw invalidFileUrlPath();
    }
    return withoutNul(decodeURIComponent(p.pathname));
  }
  throw invalidArgType("path", "string or an instance of Uint8Array or URL", p);
}
function withoutNul(p) {
  if (p.includes("\0")) throw invalidArgValue("path", p, "must be a string, Uint8Array, or URL without null bytes");
  return p;
}
function toRealpathString(p) {
  if (typeof p === "string" || p instanceof Uint8Array) return toPathString(p);
  if (typeof URL !== "undefined" && p instanceof URL) return toPathString(p);
  return withoutNul(String(p));
}
var sep = "/";
var delimiter = ":";
function normalize(p) {
  if (p.length === 0) return ".";
  const isAbsolute2 = p.charCodeAt(0) === 47;
  const segments = p.split("/");
  const result = [];
  for (const seg of segments) {
    if (seg === "" || seg === ".") continue;
    if (seg === "..") {
      if (result.length > 0 && result[result.length - 1] !== "..") {
        result.pop();
      } else if (!isAbsolute2) {
        result.push("..");
      }
    } else {
      result.push(seg);
    }
  }
  let out = result.join("/");
  if (isAbsolute2) out = "/" + out;
  return out || (isAbsolute2 ? "/" : ".");
}
function join(...paths) {
  return normalize(paths.filter(Boolean).join("/"));
}
function resolve(...paths) {
  let resolved = "";
  for (let i = paths.length - 1; i >= 0; i--) {
    const p = paths[i];
    if (!p) continue;
    resolved = p + (resolved ? "/" + resolved : "");
    if (p.charCodeAt(0) === 47) break;
  }
  return normalize(resolved || "/");
}
function dirname(p) {
  if (p.length === 0) return ".";
  const i = p.lastIndexOf("/");
  if (i < 0) return ".";
  if (i === 0) return "/";
  return p.substring(0, i);
}
function basename(p, ext) {
  let base = p;
  const i = p.lastIndexOf("/");
  if (i >= 0) base = p.substring(i + 1);
  if (ext && base.endsWith(ext)) {
    base = base.substring(0, base.length - ext.length);
  }
  return base;
}
function extname(p) {
  const base = basename(p);
  const i = base.lastIndexOf(".");
  if (i <= 0) return "";
  return base.substring(i);
}
function isAbsolute(p) {
  return p.length > 0 && p.charCodeAt(0) === 47;
}
function relative(from, to) {
  const fromParts = resolve(from).split("/").filter(Boolean);
  const toParts = resolve(to).split("/").filter(Boolean);
  let common = 0;
  while (common < fromParts.length && common < toParts.length && fromParts[common] === toParts[common]) {
    common++;
  }
  const ups = fromParts.length - common;
  const result = [...Array(ups).fill(".."), ...toParts.slice(common)];
  return result.join("/") || ".";
}
function parse(p) {
  const dir = dirname(p);
  const base = basename(p);
  const ext = extname(p);
  const name = ext ? base.substring(0, base.length - ext.length) : base;
  const root = isAbsolute(p) ? "/" : "";
  return { root, dir, base, ext, name };
}
function format(obj) {
  const dir = obj.dir || obj.root || "";
  const base = obj.base || (obj.name || "") + (obj.ext || "");
  return dir ? dir === "/" ? "/" + base : dir + "/" + base : base;
}

// src/methods/watch.ts
var watchers = /* @__PURE__ */ new Set();
var fileWatchers = /* @__PURE__ */ new Map();
var bcMap = /* @__PURE__ */ new Map();
function hasLiveWatchers(ns) {
  for (const entry of watchers) if (entry.ns === ns) return true;
  for (const set of fileWatchers.values()) {
    for (const entry of set) if (entry.ns === ns) return true;
  }
  return false;
}
function ensureBc(ns) {
  let entry = bcMap.get(ns);
  if (!entry) {
    entry = { bc: new BroadcastChannel(`${ns}-watch`), refCount: 0 };
    bcMap.set(ns, entry);
  }
  entry.refCount++;
  entry.bc.onmessage = onBroadcast;
}
function releaseBc(ns) {
  const entry = bcMap.get(ns);
  if (!entry) return;
  if (entry.refCount <= 0) return;
  entry.refCount--;
  if (entry.refCount > 0) return;
  if (hasLiveWatchers(ns)) {
    entry.refCount = 1;
    return;
  }
  entry.bc.close();
  bcMap.delete(ns);
}
function onBroadcast(event) {
  const { eventType, path: mutatedPath } = event.data;
  for (const entry of watchers) {
    const filename = matchWatcher(entry, mutatedPath);
    if (filename === null) continue;
    queueWatchEvent(entry, eventType, filename);
  }
  const fileSet = fileWatchers.get(mutatedPath);
  if (fileSet) {
    for (const entry of fileSet) {
      triggerWatchFile(entry);
    }
  }
}
function queueWatchEvent(entry, eventType, filename) {
  const key = eventType + ":" + filename;
  if (!entry.pendingEvents) {
    entry.pendingEvents = /* @__PURE__ */ new Set();
    queueMicrotask(() => {
      const pending = entry.pendingEvents;
      entry.pendingEvents = null;
      for (const k of pending) {
        const colon = k.indexOf(":");
        const et = k.slice(0, colon);
        const name = k.slice(colon + 1);
        try {
          entry.listener(et, entry.asBuffer ? encodeFilename(name) : name);
        } catch {
        }
      }
    });
  }
  entry.pendingEvents.add(key);
}
function encodeFilename(name) {
  return new TextEncoder().encode(name);
}
function matchWatcher(entry, mutatedPath) {
  const { absPath, recursive } = entry;
  if (mutatedPath === absPath) {
    return basename(mutatedPath);
  }
  const prefix = absPath.endsWith("/") ? absPath : absPath + "/";
  if (!mutatedPath.startsWith(prefix)) {
    return null;
  }
  const relativePath = mutatedPath.substring(prefix.length);
  if (recursive) return relativePath;
  return relativePath.indexOf("/") === -1 ? relativePath : null;
}
var VFSWatcher = class extends SimpleEventEmitter {
  #stop;
  #closed = false;
  constructor(stop) {
    super();
    this.#stop = stop;
  }
  close() {
    if (this.#closed) return;
    this.#closed = true;
    this.#stop();
    this.emit("close");
  }
  /**
   * Node's watchers hold the event loop open and `ref`/`unref` say whether they should. There is
   * no loop to hold open in a browser, so these keep the chainable shape and do nothing.
   */
  ref() {
    return this;
  }
  unref() {
    return this;
  }
};
var VFSStatWatcher = class extends SimpleEventEmitter {
  #stop;
  constructor(stop) {
    super();
    this.#stop = stop;
  }
  /** `stop()` is `unwatchFile` for this listener alone — see node's `StatWatcher#stop`. */
  stop() {
    this.#stop();
  }
  ref() {
    return this;
  }
  unref() {
    return this;
  }
};
function watch(ns, syncRequest, filePath, options, listener) {
  const listenerInOptions = typeof options === "function";
  if (!listenerInOptions && options !== void 0 && options !== null && typeof options !== "string" && typeof options !== "object") {
    throw invalidArgType("options", "string or Object", options);
  }
  const cb = listenerInOptions ? options : listener;
  const opts = typeof options === "string" ? { encoding: options } : listenerInOptions || options == null ? {} : options;
  const rawEnc = opts.encoding;
  if (rawEnc !== void 0 && rawEnc !== null && rawEnc !== "buffer") {
    assertEncoding(rawEnc);
  }
  const signal = opts.signal;
  if (signal !== void 0 && (typeof signal !== "object" || signal === null || typeof signal.addEventListener !== "function")) {
    throw invalidArgType("options.signal", "AbortSignal", signal);
  }
  const absPath = resolve(filePath);
  const asBuffer = rawEnc === "buffer";
  try {
    statSync(syncRequest, absPath);
  } catch (err) {
    const code = err.code;
    if (code !== "EIO") {
      throw code ? createError(code, "watch", filePath) : err;
    }
  }
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    watchers.delete(entry);
    releaseBc(ns);
  };
  const watcher = new VFSWatcher(release);
  if (cb) watcher.on("change", cb);
  const entry = {
    ns,
    absPath,
    recursive: opts.recursive ?? false,
    listener: (eventType, filename) => watcher.emit("change", eventType, filename),
    signal,
    asBuffer,
    pendingEvents: null
  };
  ensureBc(ns);
  watchers.add(entry);
  if (signal) {
    const onAbort = () => {
      release();
      signal.removeEventListener("abort", onAbort);
    };
    if (signal.aborted) {
      onAbort();
    } else {
      signal.addEventListener("abort", onAbort);
    }
  }
  return watcher;
}
function watchFile(ns, syncRequest, filePath, optionsOrListener, listener) {
  let opts;
  let cb;
  if (typeof optionsOrListener === "function") {
    cb = optionsOrListener;
    opts = {};
  } else {
    opts = optionsOrListener ?? {};
    cb = listener;
  }
  const absPath = resolve(filePath);
  if (!cb) return new VFSStatWatcher(() => {
  });
  const interval = opts.interval ?? 5007;
  let prevStats = null;
  try {
    prevStats = statSync(syncRequest, absPath);
  } catch {
  }
  const watcher = new VFSStatWatcher(() => unwatchFile(ns, filePath, cb));
  const entry = {
    ns,
    absPath,
    listener: cb,
    watcher,
    interval,
    prevStats,
    syncRequest,
    timerId: null
  };
  ensureBc(ns);
  let set = fileWatchers.get(absPath);
  if (!set) {
    set = /* @__PURE__ */ new Set();
    fileWatchers.set(absPath, set);
  }
  set.add(entry);
  entry.timerId = setInterval(() => triggerWatchFile(entry), interval);
  return watcher;
}
function unwatchFile(ns, filePath, listener) {
  const absPath = resolve(filePath);
  const set = fileWatchers.get(absPath);
  if (!set) return;
  if (listener) {
    for (const entry of set) {
      if (entry.listener === listener) {
        if (entry.timerId !== null) clearInterval(entry.timerId);
        set.delete(entry);
        releaseBc(ns);
        break;
      }
    }
    if (set.size === 0) fileWatchers.delete(absPath);
  } else {
    for (const entry of set) {
      if (entry.timerId !== null) clearInterval(entry.timerId);
      releaseBc(ns);
    }
    fileWatchers.delete(absPath);
  }
}
function triggerWatchFile(entry) {
  let currStats = null;
  try {
    currStats = statSync(entry.syncRequest, entry.absPath);
  } catch {
  }
  const prev = entry.prevStats ?? emptyStats();
  const curr = currStats ?? emptyStats();
  if (prev.mtimeMs !== curr.mtimeMs || prev.size !== curr.size || prev.ino !== curr.ino) {
    entry.prevStats = currStats;
    try {
      entry.listener(curr, prev);
    } catch {
    }
    try {
      entry.watcher?.emit("change", curr, prev);
    } catch {
    }
  }
}
function emptyStats() {
  return new Stats(0, 0, 0, 0, 0, 0, 4096, 0, 0, 0, 0, 0, 0, 0);
}
async function* watchAsync(ns, _asyncRequest, filePath, options) {
  const absPath = resolve(filePath);
  const recursive = options?.recursive ?? false;
  const signal = options?.signal;
  const queue = [];
  let resolve2 = null;
  const asBuffer = options?.encoding === "buffer";
  const entry = {
    ns,
    absPath,
    recursive,
    listener: (eventType, filename) => {
      queue.push({ eventType, filename });
      if (resolve2) {
        resolve2();
        resolve2 = null;
      }
    },
    signal,
    asBuffer,
    pendingEvents: null
  };
  ensureBc(ns);
  watchers.add(entry);
  try {
    while (!signal?.aborted) {
      if (queue.length === 0) {
        await new Promise((r) => {
          resolve2 = r;
        });
      }
      while (queue.length > 0) {
        yield queue.shift();
      }
    }
  } finally {
    watchers.delete(entry);
    releaseBc(ns);
  }
}

// src/methods/glob.ts
function expandBraces(pattern) {
  const out = [];
  function recurse(prefix, rest) {
    const open2 = findBrace(rest);
    if (open2 === -1) {
      out.push(prefix + rest);
      return;
    }
    const close = matchCloseBrace(rest, open2);
    if (close === -1) {
      out.push(prefix + rest);
      return;
    }
    const head = rest.slice(0, open2);
    const body = rest.slice(open2 + 1, close);
    const tail = rest.slice(close + 1);
    for (const alt of splitAlternations(body)) {
      recurse(prefix + head + alt, tail);
    }
  }
  recurse("", pattern);
  return out;
}
function findBrace(s) {
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "\\") {
      i++;
      continue;
    }
    if (c === "[") {
      const end = s.indexOf("]", i + 1);
      if (end !== -1) {
        i = end;
        continue;
      }
    }
    if (c === "{") return i;
  }
  return -1;
}
function matchCloseBrace(s, open2) {
  let depth = 1;
  for (let i = open2 + 1; i < s.length; i++) {
    const c = s[i];
    if (c === "\\") {
      i++;
      continue;
    }
    if (c === "[") {
      const end = s.indexOf("]", i + 1);
      if (end !== -1) {
        i = end;
        continue;
      }
    }
    if (c === "{") depth++;
    else if (c === "}") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}
function splitAlternations(body) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === "\\") {
      i++;
      continue;
    }
    if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (c === "," && depth === 0) {
      parts.push(body.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(body.slice(start));
  return parts;
}
function segmentToRegex(pattern) {
  let re = "^";
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === "\\" && i + 1 < pattern.length) {
      const next = pattern[++i];
      re += /[.+^${}()|[\]\\*?]/.test(next) ? "\\" + next : next;
    } else if (ch === "*") {
      re += "[^/]*";
    } else if (ch === "?") {
      re += "[^/]";
    } else if (ch === "[") {
      const end = pattern.indexOf("]", i + 1);
      if (end === -1) {
        re += "\\[";
      } else {
        let body = pattern.slice(i + 1, end);
        if (body.startsWith("!")) body = "^" + body.slice(1);
        re += "[" + body + "]";
        i = end;
      }
    } else if (".+^${}()|\\".includes(ch)) {
      re += "\\" + ch;
    } else {
      re += ch;
    }
  }
  re += "$";
  return new RegExp(re);
}
function matchSegment(name, pattern) {
  return segmentToRegex(pattern).test(name);
}
function joinPath(base, name) {
  if (base === "/") return "/" + name;
  return base + "/" + name;
}
function toResultPath(fullPath, cwd, patternIsAbsolute) {
  if (patternIsAbsolute) return fullPath;
  const normCwd = cwd === "/" ? "/" : cwd.replace(/\/+$/, "");
  if (fullPath === normCwd) return ".";
  const base = normCwd === "/" ? "/" : normCwd + "/";
  return fullPath.startsWith(base) ? fullPath.slice(base.length) : fullPath;
}
function patternMatchesDot(seg) {
  return seg.startsWith(".") || seg.startsWith("\\.");
}
function normalizeCwd(cwd) {
  if (!cwd) return "/";
  if (typeof cwd === "string") return cwd || "/";
  return cwd.pathname || "/";
}
function resolveExclude(options, cwd, patternIsAbsolute) {
  const raw = options?.exclude;
  if (raw == null) return void 0;
  if (typeof raw === "function") {
    const fn = raw;
    return (fullPath, dirent) => {
      if (dirent) return fn(dirent);
      const slash = fullPath.lastIndexOf("/");
      return fn(slash < 0 ? fullPath : fullPath.slice(slash + 1));
    };
  }
  const matchers = (Array.isArray(raw) ? raw : [raw]).flatMap((pat) => expandBraces(String(pat))).map((pat) => pat.split("/").filter((seg) => seg.length > 0));
  return (fullPath) => {
    const rel = toResultPath(fullPath, cwd, patternIsAbsolute);
    const parts = rel.split("/").filter((seg) => seg.length > 0);
    return matchers.some((segments) => matchSegments(parts, 0, segments, 0));
  };
}
function matchSegments(parts, pi, segs2, si) {
  if (si >= segs2.length) return pi >= parts.length;
  if (segs2[si] === "**") {
    if (si === segs2.length - 1) return pi < parts.length;
    for (let skip = pi; skip <= parts.length; skip++) {
      if (matchSegments(parts, skip, segs2, si + 1)) return true;
    }
    return false;
  }
  if (pi >= parts.length) return false;
  if (!matchSegment(parts[pi], segs2[si])) return false;
  return matchSegments(parts, pi + 1, segs2, si + 1);
}
function makeDirent(parentPath, name, isDir, isSymlink) {
  const type = isSymlink ? INODE_TYPE.SYMLINK : isDir ? INODE_TYPE.DIRECTORY : INODE_TYPE.FILE;
  return new Dirent(name, type, parentPath);
}
function globSync(syncRequest, pattern, options) {
  const patterns = Array.isArray(pattern) ? pattern : [pattern];
  const cwd = normalizeCwd(options?.cwd);
  const withFileTypes = options?.withFileTypes === true;
  const patternIsAbsolute = patterns.every((p) => p.startsWith("/"));
  const excludeAt = resolveExclude(options, cwd, patternIsAbsolute);
  const blocked = (fullPath, isDir) => {
    if (!excludeAt) return false;
    if (!withFileTypes) return excludeAt(fullPath, null);
    const slash = fullPath.lastIndexOf("/");
    const parent = slash <= 0 ? "/" : fullPath.slice(0, slash);
    return excludeAt(fullPath, makeDirent(parent, fullPath.slice(slash + 1), isDir, false));
  };
  const resultsSet = /* @__PURE__ */ new Set();
  const resultsDirents = [];
  const pushResult = (fullPath) => {
    if (withFileTypes) {
      if (!resultsSet.has(fullPath)) {
        resultsSet.add(fullPath);
        let isDir = false, isSymlink = false;
        try {
          const s = lstatSync(syncRequest, fullPath);
          isDir = s.isDirectory();
          isSymlink = s.isSymbolicLink();
        } catch {
        }
        const slash = fullPath.lastIndexOf("/");
        const parent = slash <= 0 ? "/" : fullPath.slice(0, slash);
        const name = fullPath.slice(slash + 1);
        const dirent = makeDirent(parent, name, isDir, isSymlink);
        if (excludeAt && excludeAt(fullPath, dirent)) {
          resultsSet.delete(fullPath);
          return;
        }
        resultsDirents.push(dirent);
      }
    } else {
      if (excludeAt && excludeAt(fullPath, null)) return;
      resultsSet.add(toResultPath(fullPath, cwd, patternIsAbsolute));
    }
  };
  function walk(dir, segments, segIdx) {
    if (segIdx >= segments.length) return;
    const seg = segments[segIdx];
    const isLast = segIdx === segments.length - 1;
    if (seg === "**") {
      if (segIdx + 1 < segments.length) {
        walk(dir, segments, segIdx + 1);
      } else {
        pushResult(dir);
      }
      let entries2;
      try {
        entries2 = readdirSync(syncRequest, dir);
      } catch {
        return;
      }
      for (const entry of entries2) {
        if (entry.startsWith(".")) continue;
        const full = joinPath(dir, entry);
        let isDir = false;
        try {
          isDir = lstatSync(syncRequest, full).isDirectory();
        } catch {
          continue;
        }
        if (isDir && !blocked(full, true)) {
          walk(full, segments, segIdx);
        }
        if (isLast) pushResult(full);
      }
      return;
    }
    let entries;
    try {
      entries = readdirSync(syncRequest, dir);
    } catch {
      return;
    }
    const re = segmentToRegex(seg);
    const allowDot = patternMatchesDot(seg);
    for (const entry of entries) {
      if (entry.startsWith(".") && !allowDot) continue;
      if (!re.test(entry)) continue;
      const full = joinPath(dir, entry);
      if (isLast) {
        pushResult(full);
      } else {
        let isDir;
        try {
          isDir = statSync(syncRequest, full).isDirectory();
        } catch {
          continue;
        }
        if (isDir && !blocked(full, true)) walk(full, segments, segIdx + 1);
      }
    }
  }
  for (const pat of patterns) {
    for (const expanded of expandBraces(pat)) {
      const segments = expanded.split("/").filter((s) => s !== "");
      walk(cwd, segments, 0);
    }
  }
  return withFileTypes ? resultsDirents : Array.from(resultsSet);
}
async function glob(asyncRequest, pattern, options) {
  const patterns = Array.isArray(pattern) ? pattern : [pattern];
  const cwd = normalizeCwd(options?.cwd);
  const withFileTypes = options?.withFileTypes === true;
  const patternIsAbsolute = patterns.every((p) => p.startsWith("/"));
  const excludeAt = resolveExclude(options, cwd, patternIsAbsolute);
  const blocked = (fullPath, isDir) => {
    if (!excludeAt) return false;
    if (!withFileTypes) return excludeAt(fullPath, null);
    const slash = fullPath.lastIndexOf("/");
    const parent = slash <= 0 ? "/" : fullPath.slice(0, slash);
    return excludeAt(fullPath, makeDirent(parent, fullPath.slice(slash + 1), isDir, false));
  };
  const resultsSet = /* @__PURE__ */ new Set();
  const resultsDirents = [];
  const pushResult = async (fullPath) => {
    if (withFileTypes) {
      if (resultsSet.has(fullPath)) return;
      resultsSet.add(fullPath);
      let isDir = false, isSymlink = false;
      try {
        const s = await lstat(asyncRequest, fullPath);
        isDir = s.isDirectory();
        isSymlink = s.isSymbolicLink();
      } catch {
      }
      const slash = fullPath.lastIndexOf("/");
      const parent = slash <= 0 ? "/" : fullPath.slice(0, slash);
      const name = fullPath.slice(slash + 1);
      const dirent = makeDirent(parent, name, isDir, isSymlink);
      if (excludeAt && excludeAt(fullPath, dirent)) {
        resultsSet.delete(fullPath);
        return;
      }
      resultsDirents.push(dirent);
    } else {
      if (excludeAt && excludeAt(fullPath, null)) return;
      resultsSet.add(toResultPath(fullPath, cwd, patternIsAbsolute));
    }
  };
  async function walk(dir, segments, segIdx) {
    if (segIdx >= segments.length) return;
    const seg = segments[segIdx];
    const isLast = segIdx === segments.length - 1;
    if (seg === "**") {
      if (segIdx + 1 < segments.length) {
        await walk(dir, segments, segIdx + 1);
      } else {
        await pushResult(dir);
      }
      let entries2;
      try {
        entries2 = await readdir(asyncRequest, dir);
      } catch {
        return;
      }
      for (const entry of entries2) {
        if (entry.startsWith(".")) continue;
        const full = joinPath(dir, entry);
        let isDir = false;
        try {
          isDir = (await lstat(asyncRequest, full)).isDirectory();
        } catch {
          continue;
        }
        if (isDir && !blocked(full, true)) await walk(full, segments, segIdx);
        if (isLast) await pushResult(full);
      }
      return;
    }
    let entries;
    try {
      entries = await readdir(asyncRequest, dir);
    } catch {
      return;
    }
    const re = segmentToRegex(seg);
    const allowDot = patternMatchesDot(seg);
    for (const entry of entries) {
      if (entry.startsWith(".") && !allowDot) continue;
      if (!re.test(entry)) continue;
      const full = joinPath(dir, entry);
      if (isLast) {
        await pushResult(full);
      } else {
        let isDir;
        try {
          isDir = (await stat(asyncRequest, full)).isDirectory();
        } catch {
          continue;
        }
        if (isDir && !blocked(full, true)) await walk(full, segments, segIdx + 1);
      }
    }
  }
  for (const pat of patterns) {
    for (const expanded of expandBraces(pat)) {
      const segments = expanded.split("/").filter((s) => s !== "");
      await walk(cwd, segments, 0);
    }
  }
  return withFileTypes ? resultsDirents : Array.from(resultsSet);
}

// src/utf8-stream.ts
function createUtf8StreamClass(host) {
  return class Utf8Stream extends SimpleEventEmitter {
    #fd = -1;
    #file;
    #buffer = [];
    #pending = 0;
    #writing = false;
    #destroyed = false;
    #ended = false;
    #timer = null;
    #minLength;
    #maxLength;
    #append;
    #mode;
    #mkdir;
    #sync;
    #fsync;
    #periodicFlush;
    #contentMode;
    constructor(options = {}) {
      super();
      if (typeof options !== "object" || options === null) {
        throw invalidArgType("options", "object", options);
      }
      const { dest, fd, contentMode = "utf8" } = options;
      if (contentMode !== "utf8" && contentMode !== "buffer") {
        throw invalidArgValue("contentMode", contentMode, "must be 'utf8' or 'buffer'");
      }
      if (dest === void 0 && fd === void 0) {
        throw invalidArgValue("options", options, "must contain either dest or fd");
      }
      this.#minLength = options.minLength ?? 0;
      this.#maxLength = options.maxLength ?? 0;
      this.#append = options.append ?? true;
      this.#mode = options.mode;
      this.#mkdir = options.mkdir ?? false;
      this.#sync = options.sync ?? false;
      this.#fsync = options.fsync ?? false;
      this.#periodicFlush = options.periodicFlush ?? 0;
      this.#contentMode = contentMode;
      if (fd !== void 0) {
        this.#fd = fd;
      } else {
        this.#file = dest;
        this.#open();
      }
      if (this.#periodicFlush > 0) {
        this.#timer = setInterval(() => this.flush(), this.#periodicFlush);
        this.#timer.unref?.();
      }
      queueMicrotask(() => {
        if (!this.#destroyed) this.emit("ready");
      });
    }
    #open() {
      const file = this.#file;
      try {
        if (this.#mkdir) host.mkdirSync(host.dirname(file), { recursive: true });
        this.#fd = host.openSync(file, this.#append ? "a" : "w", this.#mode);
      } catch (err) {
        queueMicrotask(() => this.emit("error", err));
      }
    }
    // ---- getters, all read-only, matching node's ----
    get fd() {
      return this.#fd;
    }
    get file() {
      return this.#file;
    }
    get minLength() {
      return this.#minLength;
    }
    get maxLength() {
      return this.#maxLength;
    }
    get writing() {
      return this.#writing;
    }
    get sync() {
      return this.#sync;
    }
    get fsync() {
      return this.#fsync;
    }
    get append() {
      return this.#append;
    }
    get mode() {
      return this.#mode;
    }
    get mkdir() {
      return this.#mkdir;
    }
    get periodicFlush() {
      return this.#periodicFlush;
    }
    get contentMode() {
      return this.#contentMode;
    }
    /**
     * Queue a chunk. Returns `false` once `maxLength` is exceeded, as a Node writable does when
     * its buffer is full — and, like node's, the over-limit chunk is **dropped** rather than
     * queued, with a `drop` event.
     */
    write(chunk) {
      if (this.#destroyed) throw new Error("Utf8Stream destroyed");
      if (this.#ended) throw new Error("Utf8Stream ended");
      if (this.#contentMode === "utf8" && typeof chunk !== "string") {
        throw invalidArgType("chunk", "string", chunk);
      }
      if (this.#contentMode === "buffer" && typeof chunk === "string") {
        throw invalidArgType("chunk", "Uint8Array", chunk);
      }
      const bytes = typeof chunk === "string" ? new TextEncoder().encode(chunk) : chunk;
      if (this.#maxLength > 0 && this.#pending + bytes.byteLength > this.#maxLength) {
        this.emit("drop", chunk);
        return false;
      }
      this.#buffer.push(bytes);
      this.#pending += bytes.byteLength;
      if (this.#pending >= this.#minLength) this.#drain();
      return true;
    }
    #drain() {
      if (this.#buffer.length === 0 || this.#fd < 0) return;
      const payload = this.#join();
      this.#buffer = [];
      this.#pending = 0;
      this.#writing = true;
      try {
        const written = host.writeSync(this.#fd, payload);
        if (this.#fsync) host.fsyncSync(this.#fd);
        this.#writing = false;
        this.emit("write", written);
        this.emit("drain");
      } catch (err) {
        this.#writing = false;
        this.emit("error", err);
      }
    }
    #join() {
      if (this.#buffer.length === 1) return this.#buffer[0];
      const out = new Uint8Array(this.#pending);
      let at = 0;
      for (const part of this.#buffer) {
        out.set(part, at);
        at += part.byteLength;
      }
      return out;
    }
    /** Flush buffered bytes, calling back when they have reached the file. */
    flush(callback) {
      try {
        this.#drain();
        if (callback) queueMicrotask(() => callback(null));
      } catch (err) {
        if (callback) queueMicrotask(() => callback(err));
        else this.emit("error", err);
      }
    }
    /** Flush synchronously. Everything here is synchronous already; this forces the batch out. */
    flushSync() {
      this.#drain();
    }
    /** Close the current descriptor and open the destination again — log rotation. */
    reopen(dest) {
      if (this.#destroyed) throw new Error("Utf8Stream destroyed");
      this.#drain();
      if (this.#fd >= 0 && this.#file !== void 0) {
        try {
          host.closeSync(this.#fd);
        } catch {
        }
      }
      if (dest !== void 0) this.#file = dest;
      if (this.#file === void 0) throw invalidArgValue("dest", dest, "is required to reopen an fd-backed stream");
      this.#open();
      this.emit("ready");
    }
    /** Flush, close, then emit `finish` and `close`. */
    end() {
      if (this.#ended || this.#destroyed) return;
      this.#ended = true;
      this.#drain();
      this.#close();
      this.emit("finish");
      this.emit("close");
    }
    /** Drop everything without flushing. */
    destroy() {
      if (this.#destroyed) return;
      this.#destroyed = true;
      this.#buffer = [];
      this.#pending = 0;
      this.#close();
      this.emit("close");
    }
    #close() {
      if (this.#timer) {
        clearInterval(this.#timer);
        this.#timer = null;
      }
      if (this.#fd >= 0 && this.#file !== void 0) {
        try {
          host.closeSync(this.#fd);
        } catch {
        }
      }
      this.#fd = -1;
    }
  };
}

// src/filesystem.ts
new TextEncoder();
var DEFAULT_SAB_SIZE = 2 * 1024 * 1024;
var instanceRegistry = /* @__PURE__ */ new Map();
var HEADER_SIZE = SAB_OFFSETS.HEADER_SIZE;
var _canAtomicsWait = typeof globalThis.WorkerGlobalScope !== "undefined";
var SAB_HEARTBEAT_INDEX = SAB_OFFSETS.HEARTBEAT >> 2;
var SAB_WORK_INDEX = SAB_OFFSETS.WORK >> 2;
var SPIN_STALL_TIMEOUT_MS = 3e4;
var VOLUME_ACQUIRE_DEADLINE_MS = 15e3;
var TAKEOVER_RECOVERY_RETRY_MS = 2e3;
var EXTERNAL_FLUSH_MS = 250;
var EXTERNAL_MAX_BUFFER = 2e4;
var OPFS_SYNC_STALL_MESSAGE = "VFS sync operation stalled in opfs mode. Sync calls from a page main thread are only reliable on Chromium here: every operation is async underneath, and the spin-wait this thread must use (Atomics.wait is illegal on the main thread) starves the relay worker on Firefox and WebKit. Use fs.promises.* instead, or host the filesystem inside a Worker, where the sync API works on every engine.";
function spinWait(arr, index, value, progressArr, progressIndex, stalledMessage) {
  if (_canAtomicsWait) {
    while (Atomics.load(arr, index) === value) Atomics.wait(arr, index, value);
    return;
  }
  let last = Atomics.load(progressArr, progressIndex);
  let lastAdvance = performance.now();
  while (Atomics.load(arr, index) === value) {
    const current = Atomics.load(progressArr, progressIndex);
    if (current !== last) {
      last = current;
      lastAdvance = performance.now();
    } else if (performance.now() - lastAdvance > SPIN_STALL_TIMEOUT_MS) {
      throw new Error(
        stalledMessage ?? `VFS sync operation aborted: the relay made no progress for ${SPIN_STALL_TIMEOUT_MS / 1e3}s \u2014 worker is unresponsive`
      );
    }
  }
}
function assertCopyable(srcPath, destPath) {
  if (srcPath === destPath) throw cpSameSource(srcPath);
  const srcPrefix = srcPath.endsWith("/") ? srcPath : srcPath + "/";
  if (destPath.startsWith(srcPrefix)) throw cpIntoSubdirectory(srcPath, destPath);
}
function validateCpOptions(options) {
  if (!options) return;
  if (options.dereference && options.verbatimSymlinks) {
    throw incompatibleOptionPair("dereference", "verbatimSymlinks");
  }
  if (options.filter !== void 0 && typeof options.filter !== "function") {
    throw invalidArgType("options.filter", "function", options.filter);
  }
}
async function _readFileAsBlobBytes(read) {
  let data;
  try {
    data = await read;
  } catch (err) {
    const code = err.code;
    if (code === "ENOENT" || code === "EACCES" || code === "ENOTDIR" || code === "ELOOP") {
      throw Object.assign(new TypeError("Unable to open file as blob"), { code: "ERR_INVALID_ARG_VALUE" });
    }
    throw err;
  }
  return data instanceof Uint8Array ? data : new TextEncoder().encode(data);
}
var LIVE_KEY = "__componentorFsLiveInstances";
var liveInstances = globalThis[LIVE_KEY] ?? (globalThis[LIVE_KEY] = /* @__PURE__ */ new Set());
async function disposeAll() {
  await Promise.all([...liveInstances].map((fs) => fs.dispose().catch(() => {
  })));
}
var VFSFileSystem = class {
  /**
   * `fs.constants` — the flag/mode constants (`F_OK`, `O_CREAT`, `COPYFILE_EXCL`, …).
   *
   * This existed on `fs.promises.constants` but not on the instance, so the single most common
   * form — `fs.access(p, fs.constants.F_OK)` — read a property of `undefined`.
   */
  get constants() {
    return constants;
  }
  // The classes behind `stat`, `readdir({ withFileTypes: true })` and `opendir` results, exposed
  // as node exposes them so `x instanceof fs.Stats` / `fs.Dirent` / `fs.Dir` type-tests work.
  get Stats() {
    return Stats;
  }
  get Dirent() {
    return Dirent;
  }
  get Dir() {
    return Dir;
  }
  /**
   * `fs.Utf8Stream` — node 24's buffered append stream, the engine behind fast logging.
   *
   * Built per instance rather than exported as a module constant, because it writes through
   * *this* filesystem; node's can be a free class because there is only one real one. Cached so
   * `fs.Utf8Stream === fs.Utf8Stream` and `instanceof` behaves.
   */
  get Utf8Stream() {
    return this._utf8StreamClass ??= createUtf8StreamClass({
      openSync: (p, flags, mode) => this.openSync(p, flags, mode),
      writeSync: (fd, data) => this.writeSync(fd, data),
      closeSync: (fd) => this.closeSync(fd),
      fsyncSync: (fd) => this.fsyncSync(fd),
      mkdirSync: (p, o) => {
        this.mkdirSync(p, o);
      },
      dirname
    });
  }
  /**
   * TypeScript-private rather than a `#` field on purpose: the test harness builds an instance
   * with `Object.create(VFSFileSystem.prototype)` and never runs the constructor, and a real
   * private field would not exist on such an object — reading it throws rather than returning
   * `undefined`.
   */
  _utf8StreamClass;
  /**
   * Node's internal time coercion, exposed under the same underscored name node uses.
   *
   * Reduces a `Date`, a number of seconds, or a numeric string to seconds since the epoch. A
   * negative number means *now*, which is the part that surprises people — see
   * {@link toUnixTimestamp}.
   */
  _toUnixTimestamp(time, name = "time") {
    return toUnixTimestamp(time, name);
  }
  /**
   * Not on node's `fs` — node keeps `BigIntStats` internal — but `stat({ bigint: true })` returns
   * one, and there was no way to `instanceof` the result. Exposed for symmetry with `Stats`.
   */
  get BigIntStats() {
    return BigIntStats;
  }
  // SAB for sync communication with sync relay worker (null when SAB unavailable)
  sab;
  ctrl;
  readySab;
  readySignal;
  // SAB for async-relay ↔ sync-relay communication
  asyncSab;
  // Whether SharedArrayBuffer is available (crossOriginIsolated)
  hasSAB = typeof SharedArrayBuffer !== "undefined";
  // Workers
  syncWorker;
  asyncWorker;
  // Async request tracking
  asyncCallId = 0;
  asyncPending = /* @__PURE__ */ new Map();
  // Ready promise for async callers
  readyPromise;
  resolveReady;
  rejectReady;
  initError = null;
  isReady = false;
  /** Set by {@link dispose}; makes disposal idempotent. */
  closed = false;
  /** The `pagehide` handler, kept so {@link dispose} can unregister it. */
  onPageHide = null;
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
  externalObserver = null;
  /** Coalescing buffer for observer records — see {@link forwardExternalRecords}. */
  externalRecordBuffer = [];
  externalFlushTimer = null;
  externalRecordsDropped = 0;
  /** True while a leader transition is in flight (promotion to leader, etc.).
   *  Cleared the moment the new sync-relay signals `ready`. Consumers can
   *  combine this with `isReady` to know when sync FS ops are safe again. */
  transitioning = false;
  /** Listeners awaiting the next `ready` signal (used by `whenReady()`). */
  readyListeners = /* @__PURE__ */ new Set();
  // Config (definite assignment — always set when constructor doesn't return singleton)
  config;
  tabId;
  _mode;
  corruptionError = null;
  /** Namespace string derived from root — used for lock names, BroadcastChannel, and SW scope
   *  so multiple VFS instances with different roots don't collide. */
  ns;
  // Service worker registration for multi-tab port transfer
  swReg = null;
  isFollower = false;
  /** Callbacks for {@link onLeaderChange}. */
  leaderListeners = /* @__PURE__ */ new Set();
  holdingLeaderLock = false;
  /** Resolving this releases the leader lock — see {@link acquireLeaderLock}. */
  releaseLeaderLock = null;
  /** Cancels a queued bid for promotion, so a disposed follower cannot later be elected. */
  leaderLockBid = null;
  brokerInitialized = false;
  brokerHeartbeatTimer = null;
  /** Backoff for reopening a volume whose previous holder has not let go yet. */
  volumeRetryDelayMs = 0;
  /** When the current run of volume-open retries began (0 = not retrying). */
  volumeRetryStartedAt = 0;
  /** The service worker this instance registered its broker with, so it can deregister. */
  brokerSw = null;
  brokerControlPort = null;
  leaderChangeBc = null;
  /** Bumped on every grant of the leader lock, so a stale grant's rejection is not mistaken for the current one's. */
  leaderLockGeneration = 0;
  /** A steal of the leader lock from a silent leader is in flight — at most one at a time. */
  takeoverInFlight = false;
  /** Set while handing the volume back after our lock was stolen. */
  steppingDown = false;
  /** When a new leader last announced itself (`leader-changed`), 0 = never. */
  lastLeaderChangeAt = 0;
  /**
   * Set while promoting after a takeover, until the volume opens. Changes what happens when the
   * volume-acquire deadline passes: report the failure but keep the lock and keep retrying, because
   * the handle is almost certainly held by the frozen leader we took over from, which hands it back
   * when it thaws (see {@link retryVolumeOpen}).
   */
  takeoverPromotion = false;
  /** The failure reported while a takeover waits for the volume; cleared when it opens. */
  takeoverError = null;
  // Bound request functions for method delegation
  _sync = (buf) => this.syncRequest(buf);
  /**
   * Which counter proves the relay is getting somewhere, for the current mode.
   *
   * `hybrid` and `vfs` answer from the relay's own loop, so a beating heart there means it is
   * still turning and a long wait means a genuinely long operation. `opfs` does every operation
   * through storage continuations that a spinning page can starve on Firefox and WebKit — the
   * heartbeat timer keeps firing throughout, which is precisely the case it cannot see — so that
   * mode watches the work counter the relay bumps as it advances the request itself.
   */
  _progressIndex() {
    return this._mode === "opfs" ? SAB_WORK_INDEX : SAB_HEARTBEAT_INDEX;
  }
  _stalledMessage() {
    return this._mode === "opfs" ? OPFS_SYNC_STALL_MESSAGE : void 0;
  }
  _async = (op, p, flags, data, path2, fdArgs) => this.asyncRequest(op, p, flags, data, path2, fdArgs);
  // Promises API namespace
  promises;
  constructor(config = {}) {
    const root = config.root ?? "/";
    const ns = `vfs-${root.replace(/[^a-zA-Z0-9]/g, "_")}`;
    const existing = instanceRegistry.get(ns);
    if (existing) return existing;
    const mode = config.mode ?? "hybrid";
    this._mode = mode;
    const opfsSync = config.opfsSync ?? mode === "hybrid";
    this.config = {
      root,
      opfsSync,
      opfsSyncRoot: config.opfsSyncRoot,
      uid: config.uid ?? 0,
      gid: config.gid ?? 0,
      umask: config.umask ?? 18,
      strictPermissions: config.strictPermissions ?? false,
      sabSize: config.sabSize ?? DEFAULT_SAB_SIZE,
      debug: config.debug ?? false,
      forceSpin: config.forceSpin,
      swUrl: config.swUrl,
      swScope: config.swScope,
      swBridge: config.swBridge,
      limits: config.limits
    };
    this.tabId = crypto.randomUUID();
    this.ns = ns;
    this.resetReadyPromise();
    this.promises = new VFSPromises(this._async, ns);
    const boundRealpath = this.realpath.bind(this);
    boundRealpath.native = boundRealpath;
    this.realpath = boundRealpath;
    const boundRealpathSync = this.realpathSync.bind(this);
    boundRealpathSync.native = boundRealpathSync;
    this.realpathSync = boundRealpathSync;
    instanceRegistry.set(ns, this);
    this.bootstrap();
  }
  /** Spawn workers and establish communication */
  bootstrap() {
    const sabSize = this.config.sabSize;
    if (this.hasSAB) {
      this.sab = new SharedArrayBuffer(sabSize);
      this.readySab = new SharedArrayBuffer(READY_SAB_SIZE);
      this.asyncSab = new SharedArrayBuffer(sabSize);
      this.ctrl = new Int32Array(this.sab, 0, CTRL_INT32S);
      this.readySignal = new Int32Array(this.readySab, 0, 1);
    }
    this.syncWorker = this.spawnWorker("sync-relay");
    this.asyncWorker = this.spawnWorker("async-relay");
    liveInstances.add(this);
    this.installUnloadTeardown();
    void this.watchExternalChanges();
    this.syncWorker.onmessage = (e) => this.onSyncRelayMessage(e);
    this.asyncWorker.onmessage = (e) => this.onAsyncRelayMessage(e);
    this.acquireLeaderLock();
  }
  /**
   * Messages from the sync relay of a first-started instance, and of a leader that stepped down
   * and became a follower again (see {@link stepDownFromLeader}).
   */
  onSyncRelayMessage(e) {
    const msg = e.data;
    if (msg.type === "need-leader") {
      if (this.isFollower && !this.closed) this.connectToLeader();
      return;
    }
    if (msg.type === "leader-silent") {
      this.takeOverSilentLeader(Number(msg.silentForMs) || 0);
      return;
    }
    if (msg.type === "ready") {
      this.isReady = true;
      this.transitioning = false;
      this.volumeRetryDelayMs = 0;
      this.volumeRetryStartedAt = 0;
      this.initAsyncRelay();
      this.resolveReady();
      this.fireReadyListeners();
      if (!this.isFollower) {
        this.initLeaderBroker();
      }
    } else if (msg.type === "init-failed") {
      if (msg.error?.startsWith("Corrupt VFS:")) {
        this.handleCorruptVFS(msg.error);
      } else if (this.holdingLeaderLock) {
        if (this.retryVolumeOpen(msg.error)) {
          setTimeout(() => this.sendLeaderInit(), this.volumeRetryDelayMs);
        }
      } else if (!("locks" in navigator)) {
        this.startAsFollower();
      }
    }
  }
  /** Async-relay responses: settle the matching promise-API call. */
  onAsyncRelayMessage(e) {
    const msg = e.data;
    if (msg.type === "response") {
      const pending = this.asyncPending.get(msg.callId);
      if (pending) {
        this.asyncPending.delete(msg.callId);
        pending.resolve({ status: msg.status, data: msg.data });
      }
    }
  }
  /**
   * Settle every promise-API call still waiting on a relay that is being terminated.
   *
   * A terminated async relay never answers, so a call it was carrying would stay pending for
   * good. Its outcome is unknown — it may have reached the leader — which is what EIO says.
   */
  failAsyncPending() {
    if (this.asyncPending.size === 0) return;
    const pending = [...this.asyncPending.values()];
    this.asyncPending.clear();
    for (const call of pending) call.resolve({ status: STATUS.EIO, data: null });
  }
  /** Use Web Locks API for leader election. The tab that acquires the lock is
   *  the leader; all others become followers. When the leader dies, the browser
   *  releases the lock and the next waiting tab is promoted. */
  acquireLeaderLock() {
    if (!("locks" in navigator)) {
      this.startAsLeader();
      return;
    }
    let decided = false;
    let generation = 0;
    navigator.locks.request(`${this.ns}-leader`, { ifAvailable: true }, async (lock) => {
      if (decided) return;
      decided = true;
      if (lock) {
        generation = this.beginLeaderLockHold();
        this.startAsLeader();
        await this.leaderLockHeld();
      } else {
        this.startAsFollower();
        this.waitForLeaderLock();
      }
    }).catch((err) => this.onLeaderLockLost(err, generation));
  }
  /** Mark the leader lock as held by this instance; returns the grant's generation. */
  beginLeaderLockHold() {
    this.holdingLeaderLock = true;
    return ++this.leaderLockGeneration;
  }
  /** The promise a granted lock callback awaits: resolving it ({@link releaseLeaderLock}) gives the lock back. */
  leaderLockHeld() {
    return new Promise((resolve2) => {
      this.releaseLeaderLock = resolve2;
    });
  }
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
  onLeaderLockLost(err, generation) {
    if (!generation || generation !== this.leaderLockGeneration) return;
    if (err?.name !== "AbortError") return;
    if (this.closed || !this.holdingLeaderLock) return;
    void this.stepDownFromLeader();
  }
  /** Queue for leader takeover when the current leader's lock is released */
  waitForLeaderLock() {
    if (!("locks" in navigator)) return;
    const bid = new AbortController();
    this.leaderLockBid = bid;
    let generation = 0;
    navigator.locks.request(`${this.ns}-leader`, { signal: bid.signal }, async () => {
      if (this.leaderLockBid === bid) this.leaderLockBid = null;
      if (this.closed) return;
      generation = this.beginLeaderLockHold();
      this.promoteToLeader();
      await this.leaderLockHeld();
    }).catch((err) => {
      this.onLeaderLockLost(err, generation);
    });
  }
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
  takeOverSilentLeader(silentForMs) {
    if (this.closed || !this.isFollower || this.takeoverInFlight) return;
    if (typeof navigator === "undefined" || !("locks" in navigator)) return;
    if (this.lastLeaderChangeAt && Date.now() - this.lastLeaderChangeAt < silentForMs) return;
    this.takeoverInFlight = true;
    console.warn(`[VFS] The leader has not answered for ${Math.round(silentForMs / 1e3)}s \u2014 taking over the leader lock`);
    const bid = this.leaderLockBid;
    this.leaderLockBid = null;
    bid?.abort();
    let generation = 0;
    navigator.locks.request(`${this.ns}-leader`, { steal: true }, async () => {
      this.takeoverInFlight = false;
      if (this.closed) return;
      generation = this.beginLeaderLockHold();
      this.takeoverPromotion = true;
      this.promoteToLeader();
      await this.leaderLockHeld();
    }).catch((err) => {
      this.takeoverInFlight = false;
      if (!generation) {
        if (!this.closed && this.isFollower && !this.leaderLockBid) this.waitForLeaderLock();
        return;
      }
      this.onLeaderLockLost(err, generation);
    });
  }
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
  async stepDownFromLeader() {
    if (this.closed || this.isFollower || this.steppingDown) return;
    this.steppingDown = true;
    try {
      console.warn("[VFS] Another tab took over the leader lock \u2014 handing the volume back and continuing as a follower");
      this.holdingLeaderLock = false;
      const release = this.releaseLeaderLock;
      this.releaseLeaderLock = null;
      release?.();
      this.isFollower = true;
      this.isReady = false;
      this.transitioning = true;
      this.clearTakeoverFailure();
      this.resetReadyPromise();
      if (this.brokerHeartbeatTimer) {
        clearInterval(this.brokerHeartbeatTimer);
        this.brokerHeartbeatTimer = null;
      }
      if (this.brokerControlPort) {
        try {
          this.brokerControlPort.close();
        } catch {
        }
        this.brokerControlPort = null;
      }
      this.brokerInitialized = false;
      this.deregisterBroker();
      await this.shutdownRelay();
      terminateWorker(this.syncWorker);
      terminateWorker(this.asyncWorker);
      this.failAsyncPending();
      if (this.closed) return;
      this.volumeRetryDelayMs = 0;
      this.volumeRetryStartedAt = 0;
      this.spawnRelays();
      this.syncWorker.onmessage = (e) => this.onSyncRelayMessage(e);
      this.asyncWorker.onmessage = (e) => this.onAsyncRelayMessage(e);
      this.startAsFollower();
      this.waitForLeaderLock();
    } finally {
      this.steppingDown = false;
    }
  }
  /**
   * End a takeover's promotion. If its volume deadline had passed, the failure it reported is
   * withdrawn: `readyPromise` was rejected with it, so callers get a fresh one (the caller resolves
   * it on `ready`, or a later transition settles it), and sync calls stop throwing it.
   */
  clearTakeoverFailure() {
    this.takeoverPromotion = false;
    if (!this.takeoverError) return;
    if (this.initError === this.takeoverError) {
      this.initError = null;
      this.resetReadyPromise();
    }
    this.takeoverError = null;
  }
  /** Fresh SABs (when available) and fresh relay workers, for a role change. */
  spawnRelays() {
    const sabSize = this.config.sabSize;
    if (this.hasSAB) {
      this.sab = new SharedArrayBuffer(sabSize);
      this.readySab = new SharedArrayBuffer(READY_SAB_SIZE);
      this.asyncSab = new SharedArrayBuffer(sabSize);
      this.ctrl = new Int32Array(this.sab, 0, CTRL_INT32S);
      this.readySignal = new Int32Array(this.readySab, 0, 1);
    }
    this.syncWorker = this.spawnWorker("sync-relay");
    this.asyncWorker = this.spawnWorker("async-relay");
  }
  /** Send init-leader message to sync-relay worker */
  sendLeaderInit() {
    this.syncWorker.postMessage({
      type: "init-leader",
      sab: this.hasSAB ? this.sab : null,
      readySab: this.hasSAB ? this.readySab : null,
      asyncSab: this.hasSAB ? this.asyncSab : null,
      tabId: this.tabId,
      config: {
        root: this.config.root,
        ns: this.ns,
        opfsSync: this.config.opfsSync,
        opfsSyncRoot: this.config.opfsSyncRoot,
        uid: this.config.uid,
        gid: this.config.gid,
        umask: this.config.umask,
        strictPermissions: this.config.strictPermissions,
        debug: this.config.debug,
        forceSpin: this.config.forceSpin,
        limits: this.config.limits
      }
    });
  }
  /** Send init-opfs message to sync-relay for OPFS-direct mode */
  sendOPFSInit() {
    this.syncWorker.postMessage({
      type: "init-opfs",
      sab: this.hasSAB ? this.sab : null,
      readySab: this.hasSAB ? this.readySab : null,
      asyncSab: this.hasSAB ? this.asyncSab : null,
      tabId: this.tabId,
      config: {
        root: this.config.root,
        ns: this.ns,
        uid: this.config.uid,
        gid: this.config.gid,
        debug: this.config.debug
      }
    });
  }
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
  resetReadyPromise() {
    this.readyPromise = new Promise((resolve2, reject) => {
      this.resolveReady = resolve2;
      this.rejectReady = reject;
    });
    this.readyPromise.catch(() => {
    });
  }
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
  retryVolumeOpen(error, label = "Volume") {
    const now2 = Date.now();
    if (!this.volumeRetryStartedAt) this.volumeRetryStartedAt = now2;
    if (now2 - this.volumeRetryStartedAt < VOLUME_ACQUIRE_DEADLINE_MS) {
      this.volumeRetryDelayMs = Math.min((this.volumeRetryDelayMs || 0) * 2 || 25, 500);
      return true;
    }
    if (this.takeoverPromotion) {
      if (!this.initError) {
        const err2 = new Error(
          `Took over from a leader that stopped answering, but could not open the volume after ${Math.round((now2 - this.volumeRetryStartedAt) / 1e3)}s: ${error ?? "unknown error"}. The previous leader still holds it (a frozen tab, most likely); retrying until it lets go.`
        );
        console.error(`[VFS] ${label}: ${err2.message}`);
        this.initError = err2;
        this.takeoverError = err2;
        this.rejectReady(err2);
        if (this.hasSAB) {
          Atomics.store(this.readySignal, 0, -1);
          Atomics.notify(this.readySignal, 0);
        }
      }
      this.volumeRetryDelayMs = TAKEOVER_RECOVERY_RETRY_MS;
      return true;
    }
    const err = new Error(
      `Could not open the volume after ${Math.round((now2 - this.volumeRetryStartedAt) / 1e3)}s: ${error ?? "unknown error"}. The previous holder's exclusive handle is normally released within a few seconds, so this usually means the origin has no usable OPFS storage (private browsing, blocked site data, or an ephemeral automation profile).`
    );
    console.error(`[VFS] ${label}: ${err.message}`);
    this.volumeRetryStartedAt = 0;
    this.volumeRetryDelayMs = 0;
    this.initError = err;
    this.rejectReady(err);
    if (this.hasSAB) {
      Atomics.store(this.readySignal, 0, -1);
      Atomics.notify(this.readySignal, 0);
    }
    this.holdingLeaderLock = false;
    this.releaseLeaderLock?.();
    this.releaseLeaderLock = null;
    return false;
  }
  /** Handle VFS corruption: log error, fall back to OPFS-direct mode.
   *  The readyPromise will resolve once OPFS mode is ready, but init()
   *  will reject with the corruption error to inform the caller. */
  handleCorruptVFS(errorMessage) {
    const err = new Error(`${errorMessage} \u2014 Falling back to OPFS mode`);
    this.corruptionError = err;
    console.error(`[VFS] ${err.message}`);
    if (this._mode === "vfs") {
      this.initError = err;
      this.rejectReady(err);
      if (this.hasSAB) {
        Atomics.store(this.readySignal, 0, -1);
        Atomics.notify(this.readySignal, 0);
      }
      return;
    }
    this._mode = "opfs";
    this.sendOPFSInit();
  }
  /** Initialize the async-relay worker. Called after sync-relay signals ready. */
  initAsyncRelay() {
    if (this.hasSAB) {
      this.asyncWorker.postMessage({
        type: "init-leader",
        asyncSab: this.asyncSab,
        wakeSab: this.sab
      });
    } else {
      const mc = new MessageChannel();
      this.asyncWorker.postMessage(
        { type: "init-port", port: mc.port1 },
        [mc.port1]
      );
      this.syncWorker.postMessage(
        { type: "async-port", port: mc.port2 },
        [mc.port2]
      );
    }
  }
  /** Start as leader — tell sync-relay to init VFS engine + OPFS handle */
  startAsLeader() {
    this.isFollower = false;
    this.announceRole();
    if (this._mode === "opfs") {
      this.sendOPFSInit();
    } else {
      this.sendLeaderInit();
    }
  }
  /** Start as follower — connect to leader via service worker port brokering */
  startAsFollower() {
    this.isFollower = true;
    this.announceRole();
    this.syncWorker.postMessage({
      type: "init-follower",
      sab: this.hasSAB ? this.sab : null,
      readySab: this.hasSAB ? this.readySab : null,
      asyncSab: this.hasSAB ? this.asyncSab : null,
      tabId: this.tabId
    });
    this.connectToLeader();
    this.leaderChangeBc?.close();
    this.leaderChangeBc = new BroadcastChannel(`${this.ns}-leader-change`);
    this.leaderChangeBc.onmessage = () => {
      this.lastLeaderChangeAt = Date.now();
      if (this.isFollower) {
        console.log("[VFS] Leader changed \u2014 reconnecting");
        this.connectToLeader();
      }
    };
  }
  /** Send a new port to sync-relay for connecting to the current leader */
  connectToLeader() {
    const mc = new MessageChannel();
    this.syncWorker.postMessage(
      { type: "leader-port", port: mc.port1 },
      [mc.port1]
    );
    this.getServiceWorker().then((sw) => {
      sw.postMessage({ type: "transfer-port", tabId: this.tabId }, [mc.port2]);
    }).catch((err) => {
      console.error("[VFS] Failed to connect to leader:", err.message);
      mc.port2.close();
    });
  }
  /** Register the VFS service worker and return something that can post
   *  messages to it. When running inside a worker (`swBridge` provided),
   *  returns a proxy that forwards postMessages — including transferred
   *  ports — to a main-thread bridge that owns the real `navigator.serviceWorker`. */
  async getServiceWorker() {
    if (this.config.swBridge) {
      const bridge = this.config.swBridge;
      return {
        postMessage: (message, transfer) => bridge.postMessage(message, transfer ?? [])
      };
    }
    if (!this.swReg) {
      const base = typeof document !== "undefined" ? document.baseURI : location.href;
      const swUrl = this.config.swUrl ? new URL(this.config.swUrl, base) : new URL("./workers/service.worker.js", import.meta.url);
      const scope = this.config.swScope ?? new URL(`./${this.ns}/`, swUrl).href;
      this.swReg = await navigator.serviceWorker.register(swUrl.href, { scope });
    }
    const reg = this.swReg;
    if (reg.active) return reg.active;
    const sw = reg.installing || reg.waiting;
    if (!sw) throw new Error("No service worker found");
    return new Promise((resolve2, reject) => {
      const timer = setTimeout(() => {
        sw.removeEventListener("statechange", onState);
        reject(new Error("Service worker activation timeout"));
      }, 5e3);
      const onState = () => {
        if (sw.state === "activated") {
          clearTimeout(timer);
          sw.removeEventListener("statechange", onState);
          resolve2(sw);
        } else if (sw.state === "redundant") {
          clearTimeout(timer);
          sw.removeEventListener("statechange", onState);
          reject(new Error("SW redundant"));
        }
      };
      sw.addEventListener("statechange", onState);
      onState();
    });
  }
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
  initLeaderBroker() {
    if (this.brokerInitialized) return;
    this.brokerInitialized = true;
    const register = () => {
      this.getServiceWorker().then((sw) => {
        this.brokerSw = sw;
        const mc = new MessageChannel();
        sw.postMessage({ type: "register-server", serverId: this.tabId }, [mc.port2]);
        mc.port1.onmessage = (event) => {
          if (event.data.type === "client-port") {
            const clientPort = event.ports[0];
            if (clientPort) {
              this.syncWorker.postMessage(
                { type: "client-port", tabId: event.data.tabId, port: clientPort },
                [clientPort]
              );
            }
          }
        };
        mc.port1.start();
        this.brokerControlPort = mc.port1;
      }).catch((err) => {
        console.warn("[VFS] SW broker unavailable, single-tab only:", err.message);
      });
    };
    register();
    const bc = new BroadcastChannel(`${this.ns}-leader-change`);
    bc.postMessage({ type: "leader-changed" });
    bc.close();
    if (this.brokerHeartbeatTimer) clearInterval(this.brokerHeartbeatTimer);
    this.brokerHeartbeatTimer = setInterval(register, 5e3);
  }
  /** Promote from follower to leader (after leader tab dies and lock is acquired) */
  promoteToLeader() {
    this.isFollower = false;
    this.announceRole();
    this.isReady = false;
    this.transitioning = true;
    this.brokerInitialized = false;
    if (this.brokerHeartbeatTimer) {
      clearInterval(this.brokerHeartbeatTimer);
      this.brokerHeartbeatTimer = null;
    }
    if (this.brokerControlPort) {
      try {
        this.brokerControlPort.close();
      } catch {
      }
      this.brokerControlPort = null;
    }
    this.deregisterBroker();
    if (this.leaderChangeBc) {
      this.leaderChangeBc.close();
      this.leaderChangeBc = null;
    }
    this.resetReadyPromise();
    terminateWorker(this.syncWorker);
    terminateWorker(this.asyncWorker);
    this.failAsyncPending();
    this.spawnRelays();
    this.syncWorker.onmessage = (e) => {
      const msg = e.data;
      if (msg.type === "ready") {
        this.isReady = true;
        this.transitioning = false;
        this.volumeRetryDelayMs = 0;
        this.volumeRetryStartedAt = 0;
        this.clearTakeoverFailure();
        this.resolveReady();
        this.fireReadyListeners();
        this.initLeaderBroker();
      } else if (msg.type === "init-failed") {
        if (msg.error?.startsWith("Corrupt VFS:")) {
          this.handleCorruptVFS(msg.error);
        } else if (this.retryVolumeOpen(msg.error, "Promotion")) {
          const worker = this.syncWorker;
          setTimeout(() => {
            if (this.closed || this.isFollower || this.syncWorker !== worker) return;
            this.sendLeaderInit();
          }, this.volumeRetryDelayMs);
        }
      }
    };
    this.asyncWorker.onmessage = (e) => this.onAsyncRelayMessage(e);
    if (this.hasSAB) {
      this.asyncWorker.postMessage({
        type: "init-leader",
        asyncSab: this.asyncSab,
        wakeSab: this.sab
      });
    } else {
      const mc = new MessageChannel();
      this.asyncWorker.postMessage(
        { type: "init-port", port: mc.port1 },
        [mc.port1]
      );
      this.syncWorker.postMessage(
        { type: "async-port", port: mc.port2 },
        [mc.port2]
      );
    }
    if (this._mode === "opfs") {
      this.sendOPFSInit();
    } else {
      this.sendLeaderInit();
    }
  }
  /** Spawn an inline worker from bundled code */
  /**
   * Start one of the relay workers from source embedded in this bundle.
   *
   * This used to resolve `new URL('./workers/<name>.worker.js', import.meta.url)`, which meant
   * the package could not be loaded from a CDN at all (a cross-origin `new Worker()` is a
   * `SecurityError`) and needed `optimizeDeps.exclude` under Vite, whose pre-bundling rewrites
   * that URL. See [worker-blob.ts](./workers/worker-blob.ts).
   */
  spawnWorker(name) {
    return workerFromSource(name === "sync-relay" ? sync_relay_default : async_relay_default, `vfs-${name}`);
  }
  // ========== Sync operation primitives ==========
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
  ensureReady() {
    if (this.isReady) return;
    if (this.initError) throw this.initError;
    if (!this.hasSAB) {
      throw new Error("Sync API requires crossOriginIsolated (COOP/COEP headers). Use the promises API instead.");
    }
    const signal = Atomics.load(this.readySignal, 0);
    if (signal === 1) {
      this.isReady = true;
      return;
    }
    if (signal === -1) {
      throw this.initError ?? new Error("VFS initialization failed");
    }
    throw new Error(
      "VFS is not mounted yet, so synchronous calls are refused: mounting needs the event loop that a synchronous call blocks, which makes waiting here futile rather than slow. Await fs.init() or fs.whenReady() before the first synchronous call \u2014 any await between constructing the filesystem and using it will do \u2014 or use the async API (fs.promises.*)."
    );
  }
  /** Send a sync request via SAB and wait for response */
  syncRequest(requestBuf) {
    this.ensureReady();
    const lockCtrl = this.ctrl;
    acquireFsLock(lockCtrl);
    try {
      return this.syncRequestLocked(requestBuf);
    } finally {
      releaseFsLock(lockCtrl);
    }
  }
  syncRequestLocked(requestBuf) {
    const t0 = this.config.debug ? performance.now() : 0;
    const maxChunk = this.sab.byteLength - HEADER_SIZE;
    const requestBytes = new Uint8Array(requestBuf);
    const totalLenView = new BigUint64Array(this.sab, SAB_OFFSETS.TOTAL_LEN, 1);
    const multiChunkRequest = requestBytes.byteLength > maxChunk;
    if (!multiChunkRequest) {
      new Uint8Array(this.sab, HEADER_SIZE, requestBytes.byteLength).set(requestBytes);
      Atomics.store(this.ctrl, 3, requestBytes.byteLength);
      Atomics.store(totalLenView, 0, BigInt(requestBytes.byteLength));
      Atomics.store(this.ctrl, 0, SIGNAL.REQUEST);
      Atomics.notify(this.ctrl, 0);
    } else {
      let sent = 0;
      while (sent < requestBytes.byteLength) {
        const chunkSize = Math.min(maxChunk, requestBytes.byteLength - sent);
        new Uint8Array(this.sab, HEADER_SIZE, chunkSize).set(
          requestBytes.subarray(sent, sent + chunkSize)
        );
        Atomics.store(this.ctrl, 3, chunkSize);
        Atomics.store(totalLenView, 0, BigInt(requestBytes.byteLength));
        Atomics.store(this.ctrl, 6, Math.floor(sent / maxChunk));
        if (sent === 0) {
          Atomics.store(this.ctrl, 0, SIGNAL.REQUEST);
        } else {
          Atomics.store(this.ctrl, 0, SIGNAL.CHUNK);
        }
        Atomics.notify(this.ctrl, 0);
        sent += chunkSize;
        if (sent < requestBytes.byteLength) {
          spinWait(this.ctrl, 0, sent === chunkSize ? SIGNAL.REQUEST : SIGNAL.CHUNK, this.ctrl, this._progressIndex(), this._stalledMessage());
        }
      }
    }
    spinWait(this.ctrl, 0, multiChunkRequest ? SIGNAL.CHUNK : SIGNAL.REQUEST, this.ctrl, this._progressIndex(), this._stalledMessage());
    const signal = Atomics.load(this.ctrl, 0);
    const respChunkLen = Atomics.load(this.ctrl, 3);
    const respTotalLen = Number(Atomics.load(totalLenView, 0));
    let responseBytes;
    if (signal === SIGNAL.RESPONSE && respTotalLen <= maxChunk) {
      responseBytes = new Uint8Array(this.sab, HEADER_SIZE, respChunkLen).slice();
    } else {
      responseBytes = new Uint8Array(respTotalLen);
      let received = 0;
      const firstLen = respChunkLen;
      responseBytes.set(new Uint8Array(this.sab, HEADER_SIZE, firstLen), 0);
      received += firstLen;
      while (received < respTotalLen) {
        Atomics.store(this.ctrl, 0, SIGNAL.CHUNK_ACK);
        Atomics.notify(this.ctrl, 0);
        spinWait(this.ctrl, 0, SIGNAL.CHUNK_ACK, this.ctrl, this._progressIndex(), this._stalledMessage());
        const nextLen = Atomics.load(this.ctrl, 3);
        responseBytes.set(new Uint8Array(this.sab, HEADER_SIZE, nextLen), received);
        received += nextLen;
      }
    }
    Atomics.store(this.ctrl, 0, SIGNAL.IDLE);
    const result = decodeResponse(responseBytes.buffer);
    if (this.config.debug) {
      const t1 = performance.now();
      console.log(`[syncRequest] size=${requestBuf.byteLength} roundTrip=${(t1 - t0).toFixed(3)}ms`);
    }
    return result;
  }
  // ========== Async operation primitive ==========
  asyncRequest(op, filePath, flags, data, path2, fdArgs) {
    return this.readyPromise.then(() => {
      return new Promise((resolve2, reject) => {
        const callId = this.asyncCallId++;
        this.asyncPending.set(callId, { resolve: resolve2, reject });
        this.asyncWorker.postMessage({
          type: "request",
          callId,
          op,
          path: filePath,
          flags: flags ?? 0,
          data: data instanceof Uint8Array ? data : typeof data === "string" ? data : null,
          path2,
          fdArgs
        });
      });
    });
  }
  // ========== Sync API ==========
  readFileSync(filePath, options) {
    if (isFdArg(filePath)) return readFileFdSync(this._sync, filePath, options);
    return readFileSync(this._sync, toPathString(filePath), options);
  }
  writeFileSync(filePath, data, options) {
    if (typeof data !== "string" && !(data instanceof Uint8Array)) data = toWriteData(data, "data");
    if (isFdArg(filePath)) return writeFileFdSync(this._sync, filePath, data, options);
    writeFileSync(this._sync, toPathString(filePath), data, options);
  }
  appendFileSync(filePath, data, options) {
    if (typeof data !== "string" && !(data instanceof Uint8Array)) data = toWriteData(data, "data");
    if (isFdArg(filePath)) return appendFileFdSync(this._sync, filePath, data, options);
    appendFileSync(this._sync, toPathString(filePath), data, options);
  }
  existsSync(filePath) {
    let path;
    try {
      path = toPathString(filePath);
    } catch {
      return false;
    }
    return existsSync(this._sync, path);
  }
  mkdirSync(filePath, options) {
    return mkdirSync(this._sync, toPathString(filePath), options);
  }
  rmdirSync(filePath, options) {
    rmdirSync(this._sync, toPathString(filePath), options);
  }
  rmSync(filePath, options) {
    rmSync(this._sync, toPathString(filePath), options);
  }
  unlinkSync(filePath) {
    unlinkSync(this._sync, toPathString(filePath));
  }
  readdirSync(filePath, options) {
    return readdirSync(this._sync, toPathString(filePath), options);
  }
  globSync(pattern, options) {
    return globSync(this._sync, pattern, options);
  }
  opendirSync(filePath, options) {
    const dirPath = toPathString(filePath);
    validateOpendirOptions(options);
    const entries = this.readdirSync(dirPath, {
      withFileTypes: true,
      recursive: options?.recursive
    });
    return new Dir(dirPath, entries);
  }
  statSync(filePath, options) {
    return statSync(this._sync, toPathString(filePath), options);
  }
  lstatSync(filePath, options) {
    return lstatSync(this._sync, toPathString(filePath), options);
  }
  renameSync(oldPath, newPath) {
    renameSync(this._sync, toPathString(oldPath), toPathString(newPath));
  }
  copyFileSync(src, dest, mode) {
    copyFileSync(this._sync, toPathString(src), toPathString(dest), mode);
  }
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
  _assertCopyable(srcPath, destPath) {
    assertCopyable(srcPath, destPath);
  }
  cpSync(src, dest, options) {
    validateCpOptions(options);
    this._assertCopyable(toPathString(src), toPathString(dest));
    this._cpSyncInner(src, dest, options);
  }
  /** The recursive worker. Its destinations are legitimately inside the destination tree. */
  _cpSyncInner(src, dest, options) {
    const srcPath = toPathString(src);
    const destPath = toPathString(dest);
    if (options?.filter) {
      const keep = options.filter(srcPath, destPath);
      if (keep && typeof keep.then === "function") {
        throw invalidReturnValue("boolean", "filter", keep);
      }
      if (!keep) return;
    }
    const force = options?.force !== false;
    const errorOnExist = options?.errorOnExist ?? false;
    options?.dereference ?? false;
    const preserveTimestamps = options?.preserveTimestamps ?? false;
    const srcStat = this.lstatSync(srcPath);
    let destStat = null;
    try {
      destStat = this.lstatSync(destPath);
    } catch {
    }
    if (srcStat.isDirectory()) {
      if (destStat && !destStat.isDirectory()) {
        throw cpDirToNonDir(srcPath, destPath);
      }
      if (!options?.recursive) {
        throw cpEisdirNotRecursive(srcPath);
      }
      if (destStat && !force && errorOnExist) {
        throw cpTargetExists(destPath);
      }
      try {
        this.mkdirSync(destPath, { recursive: true });
      } catch (e) {
        if (e.code !== "EEXIST") throw e;
      }
      const entries = this.readdirSync(srcPath, { withFileTypes: true });
      for (const entry of entries) {
        const srcChild = join(srcPath, entry.name);
        const destChild = join(destPath, entry.name);
        this._cpSyncInner(srcChild, destChild, options);
      }
    } else if (srcStat.isSymbolicLink()) {
      if (destStat && destStat.isDirectory()) {
        throw cpNonDirToDir(srcPath, destPath);
      }
      if (destStat) {
        if (!force && errorOnExist) throw cpTargetExists(destPath);
        if (!force) return;
        this.unlinkSync(destPath);
      } else {
        const parent = dirname(destPath);
        if (parent && parent !== "/" && parent !== ".") {
          try {
            this.mkdirSync(parent, { recursive: true });
          } catch (e) {
            if (e.code !== "EEXIST") throw e;
          }
        }
      }
      const target = this.readlinkSync(srcPath);
      this.symlinkSync(target, destPath);
    } else {
      if (destStat && destStat.isDirectory()) {
        throw cpNonDirToDir(srcPath, destPath);
      }
      if (destStat) {
        if (!force && errorOnExist) throw cpTargetExists(destPath);
        if (!force) return;
      } else {
        const parent = dirname(destPath);
        if (parent && parent !== "/" && parent !== ".") {
          try {
            this.mkdirSync(parent, { recursive: true });
          } catch (e) {
            if (e.code !== "EEXIST") throw e;
          }
        }
      }
      this.copyFileSync(srcPath, destPath, !force && errorOnExist ? constants.COPYFILE_EXCL : 0);
    }
    if (preserveTimestamps) {
      const st = this.statSync(srcPath);
      this.utimesSync(destPath, st.atime, st.mtime);
    }
  }
  async _cpAsync(src, dest, options) {
    validateCpOptions(options);
    if (options?.filter && !await options.filter(src, dest)) return;
    const force = options?.force !== false;
    const errorOnExist = options?.errorOnExist ?? false;
    options?.dereference ?? false;
    const preserveTimestamps = options?.preserveTimestamps ?? false;
    const srcStat = await this.promises.lstat(src);
    let destStat = null;
    try {
      destStat = await this.promises.lstat(dest);
    } catch {
    }
    if (srcStat.isDirectory()) {
      if (destStat && !destStat.isDirectory()) {
        throw cpDirToNonDir(src, dest);
      }
      if (!options?.recursive) {
        throw cpEisdirNotRecursive(src);
      }
      if (destStat && !force && errorOnExist) {
        throw cpTargetExists(dest);
      }
      try {
        await this.promises.mkdir(dest, { recursive: true });
      } catch (e) {
        if (e.code !== "EEXIST") throw e;
      }
      const entries = await this.promises.readdir(src, { withFileTypes: true });
      for (const entry of entries) {
        const srcChild = join(src, entry.name);
        const destChild = join(dest, entry.name);
        await this._cpAsync(srcChild, destChild, options);
      }
    } else if (srcStat.isSymbolicLink()) {
      if (destStat && destStat.isDirectory()) {
        throw cpNonDirToDir(src, dest);
      }
      if (destStat) {
        if (!force && errorOnExist) throw cpTargetExists(dest);
        if (!force) return;
        await this.promises.unlink(dest);
      } else {
        const parent = dirname(dest);
        if (parent && parent !== "/" && parent !== ".") {
          try {
            await this.promises.mkdir(parent, { recursive: true });
          } catch (e) {
            if (e.code !== "EEXIST") throw e;
          }
        }
      }
      const target = await this.promises.readlink(src);
      await this.promises.symlink(target, dest);
    } else {
      if (destStat && destStat.isDirectory()) {
        throw cpNonDirToDir(src, dest);
      }
      if (destStat) {
        if (!force && errorOnExist) throw cpTargetExists(dest);
        if (!force) return;
      } else {
        const parent = dirname(dest);
        if (parent && parent !== "/" && parent !== ".") {
          try {
            await this.promises.mkdir(parent, { recursive: true });
          } catch (e) {
            if (e.code !== "EEXIST") throw e;
          }
        }
      }
      await this.promises.copyFile(src, dest, !force && errorOnExist ? constants.COPYFILE_EXCL : 0);
    }
    if (preserveTimestamps) {
      const st = await this.promises.stat(src);
      await this.promises.utimes(dest, st.atime, st.mtime);
    }
  }
  truncateSync(filePath, len) {
    truncateSync(this._sync, toPathString(filePath), len);
  }
  accessSync(filePath, mode) {
    accessSync(this._sync, toPathString(filePath), mode);
  }
  realpathSync(filePath, options) {
    return realpathSync(this._sync, toRealpathString(filePath), options);
  }
  chmodSync(filePath, mode) {
    chmodSync(this._sync, toPathString(filePath), mode);
  }
  /**
   * `chmod` on the symlink itself rather than on what it points at.
   *
   * This used to delegate straight to `chmodSync`, which follows the link — so it changed the
   * **target's** permissions, the one outcome the `l` prefix exists to rule out.
   */
  lchmodSync(filePath, mode) {
    chmodSync(this._sync, toPathString(filePath), mode, false);
  }
  /** chmod on an open file descriptor. Resolves the fd to its inode on the
   *  server side and mutates the inode's mode bits directly, matching what
   *  native Node's libuv does. */
  fchmodSync(fd, mode) {
    fchmodSync(this._sync, fd, mode);
  }
  chownSync(filePath, uid, gid) {
    chownSync(this._sync, toPathString(filePath), uid, gid);
  }
  /** `chown` on the symlink itself rather than its target — see {@link lchmodSync}. */
  lchownSync(filePath, uid, gid) {
    chownSync(this._sync, toPathString(filePath), uid, gid, false);
  }
  /** chown on an open file descriptor. Mutates the underlying inode's uid/gid. */
  fchownSync(fd, uid, gid) {
    fchownSync(this._sync, fd, uid, gid);
  }
  utimesSync(filePath, atime, mtime) {
    utimesSync(this._sync, toPathString(filePath), atime, mtime);
  }
  /** utimes on an open file descriptor. Mutates the underlying inode's atime/mtime. */
  futimesSync(fd, atime, mtime) {
    futimesSync(this._sync, fd, atime, mtime);
  }
  /** Timestamps on the symlink itself rather than its target — see {@link lchmodSync}. */
  lutimesSync(filePath, atime, mtime) {
    utimesSync(this._sync, toPathString(filePath), atime, mtime, false);
  }
  symlinkSync(target, linkPath, type) {
    symlinkSync(this._sync, toPathString(target), toPathString(linkPath), type);
  }
  readlinkSync(filePath, options) {
    return readlinkSync(this._sync, toPathString(filePath), options);
  }
  linkSync(existingPath, newPath) {
    linkSync(this._sync, toPathString(existingPath), toPathString(newPath));
  }
  mkdtempSync(prefix, options) {
    return mkdtempSync(this._sync, toPathString(prefix), options);
  }
  /**
   * The stream constructors, exposed as properties the way `node:fs` exposes them, so
   * `x instanceof fs.ReadStream` and `fs.FileReadStream` resolve for code written against Node.
   * `Stats`, `Dirent` and `Dir` are exposed the same way — see the getters near the top of the
   * class. They became real classes in 3.3.27; before that they were object literals and there
   * was nothing for `instanceof` to test against.
   */
  get ReadStream() {
    return NodeReadable;
  }
  get WriteStream() {
    return NodeWritable;
  }
  /** Node's legacy aliases for the same two constructors. */
  get FileReadStream() {
    return NodeReadable;
  }
  get FileWriteStream() {
    return NodeWritable;
  }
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
  mkdtempDisposableSync(prefix) {
    const path = mkdtempSync(this._sync, prefix);
    const remove = () => {
      this.rmSync(path, { recursive: true, force: true });
    };
    return { path, remove, [Symbol.dispose]: remove };
  }
  // ---- File descriptor sync methods ----
  openSync(filePath, flags = "r", mode) {
    return openSync(this._sync, toPathString(filePath), flags, mode);
  }
  closeSync(fd) {
    closeSync(this._sync, fd);
  }
  readSync(fd, bufferOrOptions, offsetOrOptions, length, position) {
    return readSync(this._sync, fd, bufferOrOptions, offsetOrOptions, length, position);
  }
  writeSync(fd, bufferOrString, offsetOrPositionOrOptions, lengthOrEncoding, position) {
    if (typeof bufferOrString !== "string" && !(bufferOrString instanceof Uint8Array)) bufferOrString = toWriteData(bufferOrString, "buffer");
    return writeSyncFd(this._sync, fd, bufferOrString, offsetOrPositionOrOptions, lengthOrEncoding, position);
  }
  fstatSync(fd, options) {
    return fstatSync(this._sync, fd, options);
  }
  ftruncateSync(fd, len) {
    ftruncateSync(this._sync, fd, len);
  }
  fdatasyncSync(fd) {
    fdatasyncSync(this._sync, fd);
  }
  fsyncSync(fd) {
    fdatasyncSync(this._sync, fd, "fsync");
  }
  // ---- Vector I/O methods ----
  readvSync(fd, buffers, position) {
    let totalRead = 0;
    let pos = position ?? null;
    for (const buf of buffers) {
      const bytesRead = this.readSync(fd, buf, 0, buf.byteLength, pos);
      totalRead += bytesRead;
      if (pos !== null) pos += bytesRead;
      if (bytesRead < buf.byteLength) break;
    }
    return totalRead;
  }
  writevSync(fd, buffers, position) {
    let totalWritten = 0;
    let pos = writePosition(position);
    for (const buf of buffers) {
      const bytesWritten = this.writeSync(fd, buf, 0, buf.byteLength, pos);
      totalWritten += bytesWritten;
      if (pos !== null) pos += bytesWritten;
    }
    return totalWritten;
  }
  readv(fd, buffers, positionOrCallback, callback) {
    let pos;
    let cb;
    if (typeof positionOrCallback === "function") {
      pos = void 0;
      cb = positionOrCallback;
    } else {
      pos = positionOrCallback;
      cb = callback;
    }
    this._validateCb(cb);
    try {
      const bytesRead = this.readvSync(fd, buffers, pos);
      if (cb) setTimeout(() => cb(null, bytesRead, buffers), 0);
    } catch (err) {
      if (cb) setTimeout(() => cb(err), 0);
      else throw err;
    }
  }
  writev(fd, buffers, positionOrCallback, callback) {
    let pos;
    let cb;
    if (typeof positionOrCallback === "function") {
      pos = void 0;
      cb = positionOrCallback;
    } else {
      pos = positionOrCallback;
      cb = callback;
    }
    this._validateCb(cb);
    try {
      const bytesWritten = this.writevSync(fd, buffers, pos);
      if (cb) setTimeout(() => cb(null, bytesWritten, buffers), 0);
    } catch (err) {
      if (cb) setTimeout(() => cb(err), 0);
      else throw err;
    }
  }
  // ---- statfs methods ----
  /**
   * Real volume statistics, read from the VFS superblock.
   *
   * This used to return fixed constants — always ~4 GB capacity with ~2 GB free, whatever the
   * volume actually held — so code checking free space before a large write got an answer
   * unrelated to reality, and never saw a full disk coming.
   */
  statfsSync(path, options) {
    return statfsSync(this._sync, toPathString(path), options);
  }
  statfs(path, optionsOrCallback, callback) {
    const cb = typeof optionsOrCallback === "function" ? optionsOrCallback : callback;
    const opts = typeof optionsOrCallback === "function" ? void 0 : optionsOrCallback;
    this._validateCb(cb);
    const p = toPathString(path);
    const promise = statfs(this._async, p, opts);
    if (cb) {
      return this._cb(promise, cb);
    }
    return promise;
  }
  // ---- Watch methods ----
  watch(filePath, options, listener) {
    return watch(this.ns, this._sync, toPathString(filePath), options, listener);
  }
  watchFile(filePath, optionsOrListener, listener) {
    return watchFile(this.ns, this._sync, toPathString(filePath), optionsOrListener, listener);
  }
  unwatchFile(filePath, listener) {
    unwatchFile(this.ns, toPathString(filePath), listener);
  }
  // ---- openAsBlob (Node.js 19+) ----
  async openAsBlob(filePath, options) {
    const data = await _readFileAsBlobBytes(this.promises.readFile(filePath));
    return new Blob([data], { type: options?.type ?? "" });
  }
  // ---- Stream methods ----
  createReadStream(filePath, options) {
    const opts = typeof options === "string" ? void 0 : options;
    const providedFd = opts?.fd;
    const stream = readStreamFromHandle({
      // Opened lazily on first read, as before — creating the stream must not touch the disk.
      acquire: async () => providedFd != null ? createFileHandle(providedFd, this._async) : await this.promises.open(toPathString(filePath), opts?.flags ?? "r"),
      // A caller-supplied fd stays the caller's to close.
      autoClose: providedFd == null && opts?.autoClose !== false,
      path: toPathString(filePath),
      // A descriptor handed in by the caller has its own position, and node reads from it; one we
      // opened ourselves is at zero, where the two are the same.
      followCursor: providedFd != null
    }, options);
    return stream;
  }
  createWriteStream(filePath, options) {
    const opts = typeof options === "string" ? void 0 : options;
    const providedFd = opts?.fd;
    const stream = writeStreamFromHandle({
      acquire: async () => providedFd != null ? createFileHandle(providedFd, this._async) : await this.promises.open(toPathString(filePath), opts?.flags ?? "w"),
      autoClose: providedFd == null && opts?.autoClose !== false,
      path: toPathString(filePath),
      followCursor: providedFd != null
    }, options);
    return stream;
  }
  // ---- Utility methods ----
  flushSync() {
    const buf = encodeRequest(OP.FSYNC, "");
    this.syncRequest(buf);
  }
  purgeSync() {
  }
  /** The current filesystem mode. Changes to 'opfs' on corruption fallback. */
  get mode() {
    return this._mode;
  }
  /** Async init helper — avoid blocking main thread.
   *  Rejects with corruption error if VFS was corrupt (but system falls back to OPFS mode).
   *  Callers can catch and continue — the fs API works in OPFS mode after rejection. */
  init() {
    return this.readyPromise.then(() => {
      if (this.corruptionError) {
        throw this.corruptionError;
      }
    });
  }
  /** True only while the filesystem is fully ready for synchronous operations
   *  AND no leader transition is in progress. Reflects the moment-in-time state;
   *  use `whenReady()` to await readiness reliably. */
  get ready() {
    return this.isReady && !this.transitioning;
  }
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
  whenReady() {
    if (this.isReady && !this.transitioning) return Promise.resolve();
    if (this.transitioning) {
      return new Promise((resolve2) => {
        this.readyListeners.add(resolve2);
      });
    }
    return this.readyPromise.then(() => {
    });
  }
  /** Internal — called by lifecycle handlers when sync-relay says 'ready'. */
  fireReadyListeners() {
    const listeners = Array.from(this.readyListeners);
    this.readyListeners.clear();
    for (const l of listeners) {
      try {
        l();
      } catch (e) {
        console.warn("[VFS] readyListener threw:", e);
      }
    }
  }
  /**
   * Register the external-change observer, if this mode wants one and the browser has the API.
   *
   * Records are forwarded to the mirror worker, which reads the files and applies them; see
   * `applyExternalRecords` in opfs-sync.worker.ts.
   */
  async watchExternalChanges() {
    if (!this.config.opfsSync) return;
    if (typeof FileSystemObserver === "undefined") return;
    if (typeof document === "undefined") return;
    try {
      let dir = await navigator.storage.getDirectory();
      const root = this.config.opfsSyncRoot ?? this.config.root;
      for (const segment of (root ?? "/").split("/").filter(Boolean)) {
        dir = await dir.getDirectoryHandle(segment, { create: true });
      }
      if (this.closed) return;
      const observer = new FileSystemObserver((records) => {
        this.forwardExternalRecords(records.map((record) => ({
          kind: record.type,
          path: "/" + record.relativePathComponents.join("/"),
          from: record.relativePathMovedFrom ? "/" + record.relativePathMovedFrom.join("/") : void 0,
          handle: record.changedHandle
        })));
      });
      await observer.observe(dir, { recursive: true });
      if (this.closed) {
        try {
          observer.disconnect();
        } catch {
        }
        return;
      }
      this.externalObserver = observer;
    } catch (err) {
      console.warn("[VFS] external-change watching unavailable:", err?.message);
    }
  }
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
  forwardExternalRecords(records) {
    if (!records.length) return;
    for (const record of records) {
      if (this.externalRecordBuffer.length < EXTERNAL_MAX_BUFFER) {
        this.externalRecordBuffer.push(record);
      } else {
        this.externalRecordsDropped++;
      }
    }
    if (this.externalFlushTimer !== null) return;
    this.externalFlushTimer = setTimeout(() => {
      this.externalFlushTimer = null;
      this.flushExternalRecords();
    }, EXTERNAL_FLUSH_MS);
  }
  /** Send one coalesced batch to the mirror. */
  flushExternalRecords() {
    const records = this.externalRecordBuffer;
    if (!records.length) return;
    this.externalRecordBuffer = [];
    if (this.externalRecordsDropped) {
      console.warn(`[VFS] external-change records dropped during a bulk write: ${this.externalRecordsDropped}`);
      this.externalRecordsDropped = 0;
    }
    try {
      this.syncWorker?.postMessage({ type: "external-records", records });
    } catch {
    }
  }
  /** Detach the observer. Synchronous on purpose — the unload path cannot await. */
  stopWatchingExternalChanges() {
    if (this.externalFlushTimer !== null) {
      clearTimeout(this.externalFlushTimer);
      this.externalFlushTimer = null;
    }
    this.externalRecordBuffer = [];
    this.externalRecordsDropped = 0;
    if (!this.externalObserver) return;
    try {
      this.externalObserver.disconnect();
    } catch {
    }
    this.externalObserver = null;
  }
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
  installUnloadTeardown() {
    if (typeof addEventListener !== "function" || typeof document === "undefined") return;
    this.onPageHide = (event) => {
      if (event.persisted) return;
      this.stopWatchingExternalChanges();
      try {
        this.syncWorker?.postMessage({ type: "shutdown" });
      } catch {
      }
      terminateWorker(this.asyncWorker);
    };
    addEventListener("pagehide", this.onPageHide);
  }
  /**
   * Ask the sync relay to release what it owns, and wait briefly for it to confirm.
   *
   * The thing that actually has to happen here is the volume's exclusive sync access handle going
   * back: the browser does not reclaim it promptly on its own, and until it does, nothing — not
   * the next leader, not this instance reopening the same root — can open the volume. The wait is
   * for `shutdown-done`, which also means the mirror worker has stopped and closed its port, and
   * it is bounded because a close must not be able to hang.
   */
  async shutdownRelay() {
    if (!this.syncWorker) return;
    const worker = this.syncWorker;
    const previous = worker.onmessage;
    try {
      await new Promise((resolve2) => {
        const done = () => {
          clearTimeout(timer);
          worker.onmessage = previous;
          resolve2();
        };
        const timer = setTimeout(done, 750);
        worker.onmessage = (e) => {
          if (e.data?.type === "shutdown-done") done();
          else if (typeof previous === "function") previous.call(worker, e);
        };
        worker.postMessage({ type: "shutdown" });
      });
    } catch {
    }
  }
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
  async dispose() {
    if (this.closed) return;
    this.closed = true;
    liveInstances.delete(this);
    this.stopWatchingExternalChanges();
    if (this.onPageHide) {
      removeEventListener("pagehide", this.onPageHide);
      this.onPageHide = null;
    }
    if (this.brokerHeartbeatTimer) {
      clearInterval(this.brokerHeartbeatTimer);
      this.brokerHeartbeatTimer = null;
    }
    this.deregisterBroker();
    this.leaderChangeBc?.close();
    this.leaderChangeBc = null;
    await this.shutdownRelay();
    terminateWorker(this.syncWorker);
    terminateWorker(this.asyncWorker);
    this.failAsyncPending();
    this.leaderLockBid?.abort();
    this.leaderLockBid = null;
    this.releaseLeaderLock?.();
    this.releaseLeaderLock = null;
    this.holdingLeaderLock = false;
    this.isReady = false;
  }
  /**
   * Tell the service-worker broker this instance is no longer serving.
   *
   * The broker holds one `serverPort` for the volume. If a leader goes away without saying so,
   * that slot keeps a detached port, and posting to a detached port is a silent no-op — so
   * followers' ports were dropped on the floor instead of being queued for the next leader, and
   * every call they made waited out the 10s forward deadline. Clearing it is what lets the
   * broker queue arrivals and flush them the moment a new leader registers.
   */
  deregisterBroker() {
    if (!this.brokerSw) return;
    try {
      this.brokerSw.postMessage({ type: "deregister-server", serverId: this.tabId });
    } catch {
    }
    this.brokerSw = null;
  }
  /** `await using` support, so an instance can be scoped to a block. */
  [Symbol.asyncDispose]() {
    return this.dispose();
  }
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
  get isLeader() {
    return !this.isFollower;
  }
  /**
   * Observe leadership changes. Returns an unsubscribe function.
   *
   * Fires on election and on promotion when the previous leader goes away.
   */
  onLeaderChange(listener) {
    this.leaderListeners.add(listener);
    return () => {
      this.leaderListeners.delete(listener);
    };
  }
  announceRole() {
    const isLeader = !this.isFollower;
    for (const listener of this.leaderListeners) {
      try {
        listener(isLeader);
      } catch (err) {
        console.warn("[VFS] leader listener threw:", err);
      }
    }
  }
  /** Switch the filesystem mode at runtime.
   *
   *  Typical flow for IDE corruption recovery:
   *  1. `await fs.init()` throws with corruption error (auto-falls back to opfs)
   *  2. IDE shows warning, user clicks "Repair" → call `repairVFS(root, fs)`
   *  3. After repair: `await fs.setMode('hybrid')` to resume normal VFS+OPFS mode
   *
   *  Returns a Promise that resolves when the new mode is ready. */
  async setMode(newMode) {
    if (newMode === this._mode && this.isReady && !this.corruptionError) {
      return;
    }
    this._mode = newMode;
    this.corruptionError = null;
    this.initError = null;
    this.isReady = false;
    this.volumeRetryStartedAt = 0;
    this.volumeRetryDelayMs = 0;
    this.config.opfsSync = newMode === "hybrid";
    this.resetReadyPromise();
    await this.shutdownRelay();
    terminateWorker(this.syncWorker);
    terminateWorker(this.asyncWorker);
    this.failAsyncPending();
    const sabSize = this.config.sabSize;
    if (this.hasSAB) {
      this.sab = new SharedArrayBuffer(sabSize);
      this.readySab = new SharedArrayBuffer(READY_SAB_SIZE);
      this.asyncSab = new SharedArrayBuffer(sabSize);
      this.ctrl = new Int32Array(this.sab, 0, CTRL_INT32S);
      this.readySignal = new Int32Array(this.readySab, 0, 1);
    }
    this.syncWorker = this.spawnWorker("sync-relay");
    this.asyncWorker = this.spawnWorker("async-relay");
    this.syncWorker.onmessage = (e) => {
      const msg = e.data;
      if (msg.type === "ready") {
        this.isReady = true;
        this.transitioning = false;
        this.resolveReady();
        this.fireReadyListeners();
        if (!this.isFollower) {
          this.initLeaderBroker();
        }
      } else if (msg.type === "init-failed") {
        if (msg.error?.startsWith("Corrupt VFS:")) {
          this.handleCorruptVFS(msg.error);
        } else if (this.holdingLeaderLock) {
          setTimeout(() => this.sendLeaderInit(), 500);
        }
      }
    };
    this.asyncWorker.onmessage = (e) => {
      const msg = e.data;
      if (msg.type === "response") {
        const pending = this.asyncPending.get(msg.callId);
        if (pending) {
          this.asyncPending.delete(msg.callId);
          pending.resolve({ status: msg.status, data: msg.data });
        }
      }
    };
    if (this.hasSAB) {
      this.asyncWorker.postMessage({
        type: "init-leader",
        asyncSab: this.asyncSab,
        wakeSab: this.sab
      });
    } else {
      const mc = new MessageChannel();
      this.asyncWorker.postMessage(
        { type: "init-port", port: mc.port1 },
        [mc.port1]
      );
      this.syncWorker.postMessage(
        { type: "async-port", port: mc.port2 },
        [mc.port2]
      );
    }
    if (newMode === "opfs") {
      this.sendOPFSInit();
    } else {
      this.sendLeaderInit();
    }
    return this.readyPromise;
  }
  // ========== Callback API ==========
  // Node.js-style callback overloads for all async operations.
  // These delegate to this.promises.* and adapt the result to (err, result) callbacks.
  _validateCb(cb) {
    if (cb !== void 0 && cb !== null && typeof cb !== "function") {
      throw invalidArgType("cb", "function", cb);
    }
  }
  /** Adapt a promise to optional Node.js callback style.
   *  If cb is a function: calls cb(err, result) via setTimeout. Returns void.
   *  If cb is missing: returns the promise (allows .then() or await). */
  _cb(promise, cb, mapResult) {
    if (typeof cb === "function") {
      promise.then(
        (val) => setTimeout(() => cb(null, ...mapResult ? mapResult(val) : [val]), 0),
        (err) => setTimeout(() => cb(err), 0)
      );
      return;
    }
    return promise;
  }
  /** Like _cb but for void-returning promises (no result value). */
  _cbVoid(promise, cb) {
    if (typeof cb === "function") {
      promise.then(
        () => setTimeout(() => cb(null), 0),
        (err) => setTimeout(() => cb(err), 0)
      );
      return;
    }
    return promise;
  }
  readFile(filePath, optionsOrCallback, callback) {
    const cb = typeof optionsOrCallback === "function" ? optionsOrCallback : callback;
    this._validateCb(cb);
    const opts = typeof optionsOrCallback === "function" ? void 0 : optionsOrCallback;
    if (isFdArg(filePath)) return this._cb(readFileFd(this._async, filePath, opts), cb);
    toPathString(filePath);
    return this._cb(this.promises.readFile(filePath, opts), cb);
  }
  writeFile(filePath, data, optionsOrCallback, callback) {
    const cb = typeof optionsOrCallback === "function" ? optionsOrCallback : callback;
    this._validateCb(cb);
    const opts = typeof optionsOrCallback === "function" ? void 0 : optionsOrCallback;
    data = toWriteData(data, "data");
    if (isFdArg(filePath)) return this._cbVoid(writeFileFd(this._async, filePath, data, opts), cb);
    toPathString(filePath);
    return this._cbVoid(this.promises.writeFile(filePath, data, opts), cb);
  }
  appendFile(filePath, data, optionsOrCallback, callback) {
    const cb = typeof optionsOrCallback === "function" ? optionsOrCallback : callback;
    this._validateCb(cb);
    const opts = typeof optionsOrCallback === "function" ? void 0 : optionsOrCallback;
    data = toWriteData(data, "data");
    if (isFdArg(filePath)) return this._cbVoid(appendFileFd(this._async, filePath, data, opts), cb);
    toPathString(filePath);
    return this._cbVoid(this.promises.appendFile(filePath, data, opts), cb);
  }
  mkdir(filePath, optionsOrCallback, callback) {
    const cb = typeof optionsOrCallback === "function" ? optionsOrCallback : callback;
    this._validateCb(cb);
    const opts = typeof optionsOrCallback === "function" ? void 0 : optionsOrCallback;
    toPathString(filePath);
    return this._cb(this.promises.mkdir(filePath, opts), cb);
  }
  rmdir(filePath, optionsOrCallback, callback) {
    const cb = typeof optionsOrCallback === "function" ? optionsOrCallback : callback;
    this._validateCb(cb);
    const opts = typeof optionsOrCallback === "function" ? void 0 : optionsOrCallback;
    toPathString(filePath);
    return this._cbVoid(this.promises.rmdir(filePath, opts), cb);
  }
  rm(filePath, optionsOrCallback, callback) {
    const cb = typeof optionsOrCallback === "function" ? optionsOrCallback : callback;
    this._validateCb(cb);
    const opts = typeof optionsOrCallback === "function" ? void 0 : optionsOrCallback;
    toPathString(filePath);
    return this._cbVoid(this.promises.rm(filePath, opts), cb);
  }
  unlink(filePath, callback) {
    this._validateCb(callback);
    toPathString(filePath);
    return this._cbVoid(this.promises.unlink(filePath), callback);
  }
  readdir(filePath, optionsOrCallback, callback) {
    const cb = typeof optionsOrCallback === "function" ? optionsOrCallback : callback;
    this._validateCb(cb);
    const opts = typeof optionsOrCallback === "function" ? void 0 : optionsOrCallback;
    toPathString(filePath);
    return this._cb(this.promises.readdir(filePath, opts), cb);
  }
  stat(filePath, optionsOrCallback, callback) {
    const cb = typeof optionsOrCallback === "function" ? optionsOrCallback : callback;
    this._validateCb(cb);
    const opts = typeof optionsOrCallback === "function" ? void 0 : optionsOrCallback;
    toPathString(filePath);
    return this._cb(this.promises.stat(filePath, opts), cb);
  }
  lstat(filePath, optionsOrCallback, callback) {
    const cb = typeof optionsOrCallback === "function" ? optionsOrCallback : callback;
    this._validateCb(cb);
    const opts = typeof optionsOrCallback === "function" ? void 0 : optionsOrCallback;
    toPathString(filePath);
    return this._cb(this.promises.lstat(filePath, opts), cb);
  }
  access(filePath, modeOrCallback, callback) {
    const cb = typeof modeOrCallback === "function" ? modeOrCallback : callback;
    this._validateCb(cb);
    const mode = typeof modeOrCallback === "function" ? void 0 : modeOrCallback;
    toPathString(filePath);
    return this._cbVoid(this.promises.access(filePath, mode), cb);
  }
  rename(oldPath, newPath, callback) {
    this._validateCb(callback);
    toPathString(oldPath);
    toPathString(newPath);
    return this._cbVoid(this.promises.rename(oldPath, newPath), callback);
  }
  copyFile(src, dest, modeOrCallback, callback) {
    const cb = typeof modeOrCallback === "function" ? modeOrCallback : callback;
    this._validateCb(cb);
    const mode = typeof modeOrCallback === "function" ? void 0 : modeOrCallback;
    toPathString(src);
    toPathString(dest);
    return this._cbVoid(this.promises.copyFile(src, dest, mode), cb);
  }
  truncate(filePath, lenOrCallback, callback) {
    const cb = typeof lenOrCallback === "function" ? lenOrCallback : callback;
    this._validateCb(cb);
    const len = typeof lenOrCallback === "function" ? void 0 : lenOrCallback;
    toPathString(filePath);
    return this._cbVoid(this.promises.truncate(filePath, len), cb);
  }
  realpath(filePath, optionsOrCallback, callback) {
    const cb = typeof optionsOrCallback === "function" ? optionsOrCallback : callback;
    const opts = typeof optionsOrCallback === "function" ? void 0 : optionsOrCallback;
    this._validateCb(cb);
    return this._cb(this.promises.realpath(filePath, opts), cb);
  }
  chmod(filePath, mode, callback) {
    this._validateCb(callback);
    toPathString(filePath);
    return this._cbVoid(this.promises.chmod(filePath, mode), callback);
  }
  chown(filePath, uid, gid, callback) {
    this._validateCb(callback);
    toPathString(filePath);
    return this._cbVoid(this.promises.chown(filePath, uid, gid), callback);
  }
  utimes(filePath, atime, mtime, callback) {
    this._validateCb(callback);
    toPathString(filePath);
    return this._cbVoid(this.promises.utimes(filePath, atime, mtime), callback);
  }
  symlink(target, linkPath, typeOrCallback, callback) {
    const cb = typeof typeOrCallback === "function" ? typeOrCallback : callback;
    this._validateCb(cb);
    const type = typeof typeOrCallback === "function" ? void 0 : typeOrCallback;
    toPathString(target);
    toPathString(linkPath);
    return this._cbVoid(this.promises.symlink(target, linkPath, type), cb);
  }
  readlink(filePath, optionsOrCallback, callback) {
    const cb = typeof optionsOrCallback === "function" ? optionsOrCallback : callback;
    this._validateCb(cb);
    const opts = typeof optionsOrCallback === "function" ? void 0 : optionsOrCallback;
    toPathString(filePath);
    return this._cb(this.promises.readlink(filePath, opts), cb);
  }
  link(existingPath, newPath, callback) {
    this._validateCb(callback);
    toPathString(existingPath);
    toPathString(newPath);
    return this._cbVoid(this.promises.link(existingPath, newPath), callback);
  }
  open(filePath, flagsOrCallback, modeOrCallback, callback) {
    let flags = "r";
    let mode;
    let cb;
    if (typeof flagsOrCallback === "function") {
      cb = flagsOrCallback;
    } else {
      flags = flagsOrCallback ?? "r";
      if (typeof modeOrCallback === "function") {
        cb = modeOrCallback;
      } else {
        mode = modeOrCallback;
        cb = callback;
      }
    }
    this._validateCb(cb);
    toPathString(filePath);
    return this._cb(this.promises.open(filePath, flags, mode), cb, (handle) => [handle.fd]);
  }
  mkdtemp(prefix, optionsOrCallback, callback) {
    const cb = typeof optionsOrCallback === "function" ? optionsOrCallback : callback;
    const opts = typeof optionsOrCallback === "function" ? void 0 : optionsOrCallback;
    this._validateCb(cb);
    toPathString(prefix);
    return this._cb(this.promises.mkdtemp(prefix, opts), cb);
  }
  cp(src, dest, optionsOrCallback, callback) {
    const cb = typeof optionsOrCallback === "function" ? optionsOrCallback : callback;
    const opts = typeof optionsOrCallback === "function" ? void 0 : optionsOrCallback;
    this._validateCb(cb);
    const srcPath = toPathString(src);
    const destPath = toPathString(dest);
    validateCpOptions(opts);
    this._assertCopyable(srcPath, destPath);
    if (cb) {
      this._cpAsync(srcPath, destPath, opts).then(
        () => setTimeout(() => cb(null), 0),
        (err) => setTimeout(() => cb(err), 0)
      );
      return;
    }
    return this._cpAsync(srcPath, destPath, opts);
  }
  fdatasync(fd, callback) {
    this._validateCb(callback);
    try {
      this.fdatasyncSync(fd);
      if (callback) setTimeout(() => callback(null), 0);
    } catch (err) {
      if (callback) setTimeout(() => callback(err), 0);
      else throw err;
    }
  }
  fsync(fd, callback) {
    this._validateCb(callback);
    try {
      this.fsyncSync(fd);
      if (callback) setTimeout(() => callback(null), 0);
    } catch (err) {
      if (callback) setTimeout(() => callback(err), 0);
      else throw err;
    }
  }
  fstat(fd, optionsOrCallback, callback) {
    const cb = typeof optionsOrCallback === "function" ? optionsOrCallback : callback;
    this._validateCb(cb);
    const opts = typeof optionsOrCallback === "function" ? void 0 : optionsOrCallback;
    try {
      const result = this.fstatSync(fd, opts);
      if (cb) setTimeout(() => cb(null, result), 0);
    } catch (err) {
      if (cb) setTimeout(() => cb(err), 0);
      else throw err;
    }
  }
  ftruncate(fd, lenOrCallback, callback) {
    const cb = typeof lenOrCallback === "function" ? lenOrCallback : callback;
    this._validateCb(cb);
    const len = typeof lenOrCallback === "function" ? 0 : lenOrCallback;
    try {
      this.ftruncateSync(fd, len);
      if (cb) setTimeout(() => cb(null), 0);
    } catch (err) {
      if (cb) setTimeout(() => cb(err), 0);
      else throw err;
    }
  }
  read(fd, buffer, offset, length, position, callback) {
    let cb;
    let buf;
    let off;
    let len;
    let pos;
    if (typeof buffer === "object" && !(buffer instanceof Uint8Array) && buffer !== null && "buffer" in buffer) {
      cb = offset;
      buf = buffer.buffer;
      off = buffer.offset ?? 0;
      len = buffer.length ?? buf.byteLength;
      pos = buffer.position ?? null;
    } else {
      cb = callback;
      buf = buffer;
      off = offset;
      len = length;
      pos = position;
    }
    this._validateCb(cb);
    try {
      const bytesRead = this.readSync(fd, buf, off, len, pos);
      if (cb) setTimeout(() => cb(null, bytesRead, buf), 0);
    } catch (err) {
      if (cb) setTimeout(() => cb(err), 0);
      else throw err;
    }
  }
  write(fd, bufferOrString, offsetOrPosition, lengthOrEncoding, position, callback) {
    const cb = [offsetOrPosition, lengthOrEncoding, position, callback].find((a) => typeof a === "function");
    this._validateCb(cb);
    toWriteData(bufferOrString, "buffer");
    try {
      let bytesWritten;
      if (typeof bufferOrString === "string") {
        const pos = typeof offsetOrPosition === "function" ? void 0 : offsetOrPosition;
        const enc2 = typeof lengthOrEncoding === "function" ? void 0 : lengthOrEncoding;
        bytesWritten = this.writeSync(fd, bufferOrString, pos, enc2);
      } else {
        const off = typeof offsetOrPosition === "function" ? void 0 : offsetOrPosition;
        const len = typeof lengthOrEncoding === "function" ? void 0 : lengthOrEncoding;
        const pos = typeof position === "function" ? void 0 : position;
        bytesWritten = this.writeSync(fd, bufferOrString, off, len, pos);
      }
      if (cb) setTimeout(() => cb(null, bytesWritten, bufferOrString), 0);
    } catch (err) {
      if (cb) setTimeout(() => cb(err), 0);
      else throw err;
    }
  }
  close(fd, callback) {
    try {
      this.closeSync(fd);
      if (callback) setTimeout(() => callback(null), 0);
    } catch (err) {
      if (callback) setTimeout(() => callback(err), 0);
      else throw err;
    }
  }
  exists(filePath, callback) {
    const p = this.promises.exists(filePath);
    if (typeof callback === "function") {
      p.then(
        (result) => setTimeout(() => callback(result), 0),
        () => setTimeout(() => callback(false), 0)
      );
      return;
    }
    return p;
  }
  opendir(filePath, callback) {
    this._validateCb(callback);
    toPathString(filePath);
    return this._cb(this.promises.opendir(filePath), callback);
  }
  glob(pattern, optionsOrCallback, callback) {
    const cb = typeof optionsOrCallback === "function" ? optionsOrCallback : callback;
    this._validateCb(cb);
    const opts = typeof optionsOrCallback === "function" ? void 0 : optionsOrCallback;
    return this._cb(glob(this._async, pattern, opts), cb);
  }
  futimes(fd, atime, mtime, callback) {
    this._validateCb(callback);
    return this._cbVoid(this.promises.futimes(fd, atime, mtime), callback);
  }
  fchmod(fd, mode, callback) {
    this._validateCb(callback);
    return this._cbVoid(this.promises.fchmod(fd, mode), callback);
  }
  fchown(fd, uid, gid, callback) {
    this._validateCb(callback);
    return this._cbVoid(this.promises.fchown(fd, uid, gid), callback);
  }
  lchmod(filePath, mode, callback) {
    this._validateCb(callback);
    toPathString(filePath);
    return this._cbVoid(this.promises.lchmod(filePath, mode), callback);
  }
  lchown(filePath, uid, gid, callback) {
    this._validateCb(callback);
    toPathString(filePath);
    return this._cbVoid(this.promises.lchown(filePath, uid, gid), callback);
  }
  lutimes(filePath, atime, mtime, callback) {
    this._validateCb(callback);
    toPathString(filePath);
    return this._cbVoid(this.promises.lutimes(filePath, atime, mtime), callback);
  }
};
var VFSPromises = class {
  _async;
  _ns;
  constructor(asyncRequest, ns) {
    this._async = asyncRequest;
    this._ns = ns;
  }
  /** Node.js compat: fs.promises.constants (same as fs.constants) */
  get constants() {
    return constants;
  }
  // Unlike the callback API, the promise API takes a **FileHandle** rather than a raw descriptor
  // in the path position — `fsPromises.readFile(fd)` is an ERR_INVALID_ARG_TYPE in Node, and
  // stays one here because `toPathString` rejects numbers.
  async readFile(filePath, options) {
    if (isFileHandle(filePath)) return filePath.readFile(options);
    return readFile(this._async, toPathString(filePath), options);
  }
  async writeFile(filePath, data, options) {
    if (typeof data !== "string" && !(data instanceof Uint8Array)) data = await toWriteDataAsync(data, options);
    if (isFileHandle(filePath)) return filePath.writeFile(data, options);
    return writeFile(this._async, toPathString(filePath), data, options);
  }
  async appendFile(filePath, data, options) {
    if (typeof data !== "string" && !(data instanceof Uint8Array)) data = await toWriteDataAsync(data, options);
    if (isFileHandle(filePath)) return filePath.appendFile(data, options);
    return appendFile(this._async, toPathString(filePath), data, options);
  }
  async mkdir(filePath, options) {
    return mkdir(this._async, toPathString(filePath), options);
  }
  async rmdir(filePath, options) {
    return rmdir(this._async, toPathString(filePath), options);
  }
  async rm(filePath, options) {
    return rm(this._async, toPathString(filePath), options);
  }
  async unlink(filePath) {
    return unlink(this._async, toPathString(filePath));
  }
  async readdir(filePath, options) {
    return readdir(this._async, toPathString(filePath), options);
  }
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
  async *glob(pattern, options) {
    const matches = await glob(this._async, pattern, options);
    for (const match of matches) yield match;
  }
  async stat(filePath, options) {
    return stat(this._async, toPathString(filePath), options);
  }
  async lstat(filePath, options) {
    return lstat(this._async, toPathString(filePath), options);
  }
  async access(filePath, mode) {
    return access(this._async, toPathString(filePath), mode);
  }
  async rename(oldPath, newPath) {
    return rename(this._async, toPathString(oldPath), toPathString(newPath));
  }
  async copyFile(src, dest, mode) {
    return copyFile(this._async, toPathString(src), toPathString(dest), mode);
  }
  async cp(src, dest, options) {
    validateCpOptions(options);
    assertCopyable(toPathString(src), toPathString(dest));
    return this._cpInner(src, dest, options);
  }
  /** The recursive worker; its destinations are legitimately inside the destination tree. */
  async _cpInner(src, dest, options) {
    const srcPath = toPathString(src);
    const destPath = toPathString(dest);
    if (options?.filter && !await options.filter(srcPath, destPath)) return;
    const force = options?.force !== false;
    const errorOnExist = options?.errorOnExist ?? false;
    options?.dereference ?? false;
    const preserveTimestamps = options?.preserveTimestamps ?? false;
    const srcStat = await this.lstat(srcPath);
    let destStat = null;
    try {
      destStat = await this.lstat(destPath);
    } catch {
    }
    if (srcStat.isDirectory()) {
      if (destStat && !destStat.isDirectory()) {
        throw cpDirToNonDir(srcPath, destPath);
      }
      if (!options?.recursive) {
        throw cpEisdirNotRecursive(srcPath);
      }
      if (destStat && !force && errorOnExist) {
        throw cpTargetExists(destPath);
      }
      try {
        await this.mkdir(destPath, { recursive: true });
      } catch (e) {
        if (e.code !== "EEXIST") throw e;
      }
      const entries = await this.readdir(srcPath, { withFileTypes: true });
      for (const entry of entries) {
        const srcChild = join(srcPath, entry.name);
        const destChild = join(destPath, entry.name);
        await this._cpInner(srcChild, destChild, options);
      }
    } else if (srcStat.isSymbolicLink()) {
      if (destStat && destStat.isDirectory()) {
        throw cpNonDirToDir(srcPath, destPath);
      }
      if (destStat) {
        if (!force && errorOnExist) throw cpTargetExists(destPath);
        if (!force) return;
        await this.unlink(destPath);
      } else {
        const parent = dirname(destPath);
        if (parent && parent !== "/" && parent !== ".") {
          try {
            await this.mkdir(parent, { recursive: true });
          } catch (e) {
            if (e.code !== "EEXIST") throw e;
          }
        }
      }
      const target = await this.readlink(srcPath);
      await this.symlink(target, destPath);
    } else {
      if (destStat && destStat.isDirectory()) {
        throw cpNonDirToDir(srcPath, destPath);
      }
      if (destStat) {
        if (!force && errorOnExist) throw cpTargetExists(destPath);
        if (!force) return;
      } else {
        const parent = dirname(destPath);
        if (parent && parent !== "/" && parent !== ".") {
          try {
            await this.mkdir(parent, { recursive: true });
          } catch (e) {
            if (e.code !== "EEXIST") throw e;
          }
        }
      }
      await this.copyFile(srcPath, destPath, !force && errorOnExist ? constants.COPYFILE_EXCL : 0);
    }
    if (preserveTimestamps) {
      const st = await this.stat(srcPath);
      await this.utimes(destPath, st.atime, st.mtime);
    }
  }
  async truncate(filePath, len) {
    return truncate(this._async, toPathString(filePath), len);
  }
  async realpath(filePath, options) {
    return realpath(this._async, toRealpathString(filePath), options);
  }
  async exists(filePath) {
    let path;
    try {
      path = toPathString(filePath);
    } catch {
      return false;
    }
    return exists(this._async, path);
  }
  async chmod(filePath, mode) {
    return chmod(this._async, toPathString(filePath), mode);
  }
  /** `chmod` on the symlink itself — see {@link lchmodSync}. */
  async lchmod(filePath, mode) {
    return chmod(this._async, toPathString(filePath), mode, false);
  }
  /** chmod on an open file descriptor. Engine resolves fd → inode and
   *  mutates the mode bits directly. */
  async fchmod(fd, mode) {
    return fchmod(this._async, fd, mode);
  }
  async chown(filePath, uid, gid) {
    return chown(this._async, toPathString(filePath), uid, gid);
  }
  /** `chown` on the symlink itself rather than its target — see {@link lchmodSync}. */
  async lchown(filePath, uid, gid) {
    return chown(this._async, toPathString(filePath), uid, gid, false);
  }
  /** chown on an open file descriptor. Engine resolves fd → inode and
   *  mutates uid/gid directly. */
  async fchown(fd, uid, gid) {
    return fchown(this._async, fd, uid, gid);
  }
  async utimes(filePath, atime, mtime) {
    return utimes(this._async, toPathString(filePath), atime, mtime);
  }
  /** utimes on an open file descriptor. Engine resolves fd → inode and
   *  mutates atime/mtime directly. */
  async futimes(fd, atime, mtime) {
    return futimes(this._async, fd, atime, mtime);
  }
  /** Timestamps on the symlink itself rather than its target — see {@link lchmodSync}. */
  async lutimes(filePath, atime, mtime) {
    return utimes(this._async, toPathString(filePath), atime, mtime, false);
  }
  async symlink(target, linkPath, type) {
    return symlink(this._async, toPathString(target), toPathString(linkPath), type);
  }
  async readlink(filePath, options) {
    return readlink(this._async, toPathString(filePath), options);
  }
  async link(existingPath, newPath) {
    return link(this._async, toPathString(existingPath), toPathString(newPath));
  }
  async open(filePath, flags, mode) {
    return open(this._async, toPathString(filePath), flags, mode);
  }
  async opendir(filePath, options) {
    return opendir(this._async, toPathString(filePath), options);
  }
  /**
   * `mkdtemp` whose result cleans itself up — see `mkdtempDisposableSync`. Disposal is async
   * here (`await using`), so the symbol is `Symbol.asyncDispose` and `remove()` returns a promise.
   */
  async mkdtempDisposable(prefix) {
    const path = await mkdtemp(this._async, prefix);
    const remove = () => this.rm(path, { recursive: true, force: true });
    return { path, remove, [Symbol.asyncDispose]: remove };
  }
  async mkdtemp(prefix, options) {
    return mkdtemp(this._async, toPathString(prefix), options);
  }
  async openAsBlob(filePath, options) {
    const data = await _readFileAsBlobBytes(this.readFile(filePath));
    return new Blob([data], { type: options?.type ?? "" });
  }
  /** Real volume statistics — see the note on `VFSFileSystem.statfsSync`. */
  async statfs(path, options) {
    return statfs(this._async, toPathString(path), options);
  }
  async *watch(filePath, options) {
    yield* watchAsync(this._ns, this._async, filePath, options);
  }
  async fstat(fd, options) {
    const { status, data } = await this._async(OP.FSTAT, "", 0, null, void 0, { fd });
    if (status !== 0) throw statusToError(status, "fstat", String(fd));
    return options?.bigint ? decodeStatsBigInt(data) : decodeStats(data);
  }
  async ftruncate(fd, len = 0) {
    const { status } = await this._async(OP.FTRUNCATE, "", 0, null, void 0, { fd, length: toLength(len) });
    if (status !== 0) throw statusToError(status, "ftruncate", String(fd));
  }
  async fsync(fd) {
    const { status } = await this._async(OP.FSYNC, "", 0, null, void 0, { fd });
    if (status !== 0) throw statusToError(status, "fsync", String(fd));
  }
  async fdatasync(fd) {
    const { status } = await this._async(OP.FSYNC, "", 0, null, void 0, { fd });
    if (status !== 0) throw statusToError(status, "fdatasync", String(fd));
  }
  /** The volume-wide flush: no descriptor, so nothing to validate. */
  async flush() {
    await this._async(OP.FSYNC, "");
  }
  async purge() {
  }
};

// src/sw-bridge.ts
function createServiceWorkerBridge(bridgePort, opts) {
  let regPromise = null;
  const resolveSW = () => {
    if (regPromise) return regPromise;
    regPromise = (async () => {
      const swUrl = opts.swUrl ? new URL(opts.swUrl, document.baseURI) : new URL("./workers/service.worker.js", import.meta.url);
      const scope = opts.swScope ?? new URL(`./${opts.ns}/`, swUrl).href;
      const reg = await navigator.serviceWorker.register(swUrl.href, { scope });
      if (reg.active) return reg.active;
      const sw = reg.installing || reg.waiting;
      if (!sw) throw new Error("No service worker found");
      await new Promise((resolve2, reject) => {
        const timer = setTimeout(() => {
          sw.removeEventListener("statechange", onState);
          reject(new Error("Service worker activation timeout"));
        }, 5e3);
        const onState = () => {
          if (sw.state === "activated") {
            clearTimeout(timer);
            sw.removeEventListener("statechange", onState);
            resolve2();
          } else if (sw.state === "redundant") {
            clearTimeout(timer);
            sw.removeEventListener("statechange", onState);
            reject(new Error("SW redundant"));
          }
        };
        sw.addEventListener("statechange", onState);
        onState();
      });
      return reg.active;
    })();
    return regPromise;
  };
  const onMessage = (event) => {
    const transfer = event.ports.length ? Array.from(event.ports) : void 0;
    resolveSW().then((sw) => sw.postMessage(event.data, transfer)).catch((err) => console.error("[VFS sw-bridge] forward failed:", err.message));
  };
  bridgePort.addEventListener("message", onMessage);
  bridgePort.start();
  return () => {
    bridgePort.removeEventListener("message", onMessage);
    bridgePort.close();
  };
}

// src/workers/inlined/repair.workertext
var repair_default = 'var X=1447449377,tt=1,ut=257,yt=258,H=4096,V=1e5,S=64,d={SIZE:64,MAGIC:0,VERSION:4,INODE_COUNT:8,BLOCK_SIZE:12,TOTAL_BLOCKS:16,FREE_BLOCKS:20,INODE_OFFSET:24,PATH_OFFSET:32,DATA_OFFSET:40,BITMAP_OFFSET:48,PATH_USED:56,CRC32:60},T={TYPE:0,FLAGS:1,MOVED_FROM_LENGTH:2,PATH_OFFSET:4,PATH_LENGTH:8,NLINK:10,MODE:12,SIZE:16,FIRST_BLOCK:24,LINK_TARGET:24,MOVED_FROM:24,BLOCK_COUNT:28,MTIME:32,CTIME:40,ATIME:48,UID:56,GID:60},Dt=1,m={FREE:0,FILE:1,DIRECTORY:2,SYMLINK:3,HARDLINK:4},Ht=33188,ft=16877,Vt=41471,Ct=18,mt=61440,Ft=32768,$t=16384,pt=40,xt=256*1024,Y=1024,vt=4e6;function rt(l=V,t=H,e=Y,i=vt){const s=d.SIZE,n=l*S,r=s+n,o=xt,a=r+o,h=Math.ceil(i/8),I=Math.ceil(e/8),u=Math.ceil((a+h)/t)*t,b=u+e*t;return{inodeTableOffset:s,inodeTableSize:n,pathTableOffset:r,pathTableSize:o,bitmapOffset:a,bitmapSize:I,bitmapRegionSize:h,dataOffset:u,totalSize:b,totalBlocks:e}}var Gt=(()=>{const l=new Uint32Array(256);for(let t=0;t<256;t++){let e=t;for(let i=0;i<8;i++)e=e&1?3988292384^e>>>1:e>>>1;l[t]=e>>>0}return l})();function et(l,t=0,e=l.byteLength){let i=4294967295;for(let s=t;s<e;s++)i=Gt[(i^l[s])&255]^i>>>8;return(i^4294967295)>>>0}var Yt={truncateUpTo:960*1024*1024};function j(l,t){if(t<=Yt.truncateUpTo)return l.truncate(t);const e=l.getSize();if(t<e)l.truncate(t);else if(t>e&&l.write(new Uint8Array(1),{at:t-1})!==1)throw new Error(`ENOSPC: the file did not grow from ${e} to ${t} bytes`)}function ot(l,t,e){let i=0;for(let s=t;s<t+e;s++){const n=1<<(s&7);l[s>>>3]&n||(l[s>>>3]|=n,i++)}return i}function Rt(l,t,e){let i=0;for(let s=t;s<t+e;s++){const n=1<<(s&7);l[s>>>3]&n&&(l[s>>>3]&=~n,i++)}return i}function Kt(l,t,e){let i=0;for(let s=0;s<t*S;s+=S){if(l.getUint8(s+T.TYPE)===m.FREE)continue;const n=l.getUint32(s+T.PATH_OFFSET,!0)+l.getUint16(s+T.PATH_LENGTH,!0);n>i&&n<=e&&(i=n)}return i}function Zt(l,t,e){const i=new DataView(l.buffer,l.byteOffset,l.byteLength),s=new TextDecoder("utf-8",{fatal:!0,ignoreBOM:!0}),n=new Map,r=[],o=[],a=[],h=[],I=new Set,u=[],b=new Set;let{totalBlocks:f}=e;const E=c=>c*S,O=c=>i.getUint8(E(c)+T.TYPE),y=c=>i.getUint32(E(c)+T.PATH_OFFSET,!0),R=c=>i.getUint32(E(c)+T.LINK_TARGET,!0),D=c=>i.getUint32(E(c)+T.FIRST_BLOCK,!0),U=c=>i.getUint32(E(c)+T.BLOCK_COUNT,!0),_=c=>O(c)===m.FILE||O(c)===m.SYMLINK,z=(c,w)=>{if(w===0||c+w>t.length)return null;try{const F=s.decode(t.subarray(c,c+w));return F.charCodeAt(0)===47&&!F.includes("\\0")?F:null}catch{return null}},L=c=>{i.setUint8(E(c)+T.TYPE,m.FREE),r.push(c)},P=(c,w)=>{b.add(c),i.setUint8(E(c)+T.FLAGS,Dt),r.push(c),a.push(`inode ${c} left out (${w}); the rest of the volume is unaffected`)};for(let c=0;c<l.length/S;c++){const w=O(c);if(w===m.FREE)continue;if(i.getUint8(E(c)+T.FLAGS)===Dt){b.add(c);continue}if(w>m.HARDLINK){P(c,`unknown type ${w}`);continue}if(_(c)){const B=U(c);if(B>0&&D(c)+B>e.blocksInFile){P(c,`its blocks ${D(c)}+${B} are past the end of the file`);continue}const k=i.getFloat64(E(c)+T.SIZE,!0);if(!(k>=0&&k<=B*e.blockSize)){P(c,`size ${k} in ${B} block(s)`);continue}}const F=i.getUint16(E(c)+T.PATH_LENGTH,!0),g=z(y(c),F);if(g===null){_(c)?I.add(c):P(c,"its name cannot be read");continue}y(c)+F>e.pathTableUsed&&a.push(`"${g}" was complete but not counted yet`),w===m.HARDLINK&&u.push(c);const C=n.get(g);if(C===void 0){n.set(g,c);continue}const v=y(c)>y(C)||y(c)===y(C)&&O(C)===m.HARDLINK?c:C;n.set(g,v),h.push(v===c?C:c),a.push(`"${g}": the entry it replaced was still there`)}const K=new Set(h),G=new Map;for(const c of u){if(K.has(c))continue;const w=R(c),F=G.get(w);F?F.push(c):G.set(w,[c])}const Q=c=>{const w=G.get(c)?.shift();if(w===void 0)return!1;const F=z(y(w),i.getUint16(E(w)+T.PATH_LENGTH,!0));return i.setUint32(E(c)+T.PATH_OFFSET,y(w),!0),i.setUint16(E(c)+T.PATH_LENGTH,i.getUint16(E(w)+T.PATH_LENGTH,!0),!0),r.push(c),L(w),n.set(F,c),!0};for(const c of h)(O(c)===m.HARDLINK||!Q(c))&&L(c);for(const c of I)Q(c)?a.push(`inode ${c} had lost its name and goes by that of its hard link`):P(c,"its name cannot be read");for(const[c,w]of G)if(w.length!==0&&!(E(c)<l.length&&_(c)&&!b.has(c)))for(const F of w){for(const[g,C]of n)if(C===F){n.delete(g);break}P(F,`a hard link to inode ${c}, which is not there`)}for(const[c,w]of n){const F=i.getUint16(E(w)+T.MOVED_FROM_LENGTH,!0);if(O(w)!==m.DIRECTORY||F===0)continue;const g=z(i.getUint32(E(w)+T.MOVED_FROM,!0),F);g!==null&&(o.push({slot:w,from:g,to:c}),a.push(`the rename of "${g}" to "${c}" was carried through`))}f>e.blocksInFile&&(a.push(`the superblock counts ${f} blocks and the file has ${e.blocksInFile}`),f=e.blocksInFile);const x=[...new Set(n.values())].filter(_),it=[...b].filter(c=>O(c)!==m.DIRECTORY&&O(c)!==m.HARDLINK&&D(c)+U(c)<=e.blocksInFile);for(const c of[...x,...it])f=Math.max(f,D(c)+U(c));const Z=new Uint8Array(Math.ceil(f/8)),q=[];let W=0;for(const c of x){const w=ot(Z,D(c),U(c));w<U(c)&&q.push(c),W+=w}for(const c of it)W+=ot(Z,D(c),U(c));return{names:n,changed:r,moves:o,sharing:q,totalBlocks:f,bitmap:Z,usedBlocks:W,repairs:a}}var Bt=4*1024*1024,Wt=32;function At(l,t){return Math.max(l,Math.ceil(t/Wt))}function It(l,t){t.setUint32(d.CRC32,et(l,0,d.CRC32),!0)}function at(l,t,e,i){const s=new Uint8Array(Math.min(Bt,i));for(let n=0;n<i;){const r=Math.min(s.length,i-n),o=r<s.length?s.subarray(0,r):s;l.read(o,{at:t+n}),l.write(o,{at:e+n}),n+=r}}function Ut(l,t,e){const i=new Uint8Array(d.SIZE);l.read(i,{at:0});const s=new DataView(i.buffer),{from:n,end:r}=bt(s,t);l.getSize()<r+e&&(j(l,r+e),l.flush()),s.setUint32(d.VERSION,t==="inodes"?ut:yt,!0),s.setFloat64(d.INODE_OFFSET,e,!0),s.setFloat64(d.PATH_OFFSET,r-n,!0),It(i,s),l.write(i,{at:0}),Lt(l,i,s,t)}function Pt(l){const t=new Uint8Array(d.SIZE);if(l.read(t,{at:0})<d.SIZE)return!1;const e=new DataView(t.buffer),i=e.getUint32(d.VERSION,!0);if(i!==ut&&i!==yt||et(t,0,d.CRC32)!==e.getUint32(d.CRC32,!0))return!1;const s=i===ut?"inodes":"paths",{from:n,end:r}=bt(e,s),o=e.getFloat64(d.INODE_OFFSET,!0),a=e.getFloat64(d.PATH_OFFSET,!0);if(!(o>0)||!(a>=0&&a<=r-n)||l.getSize()<r+o)throw new Error(`Corrupt VFS: unusable record of a growing ${s} table (growth=${o}, remaining=${a})`);return Lt(l,t,e,s),!0}function bt(l,t){const e=t==="inodes"?d.SIZE+l.getUint32(d.INODE_COUNT,!0)*S:l.getFloat64(d.BITMAP_OFFSET,!0),i=l.getFloat64(d.DATA_OFFSET,!0)+l.getUint32(d.TOTAL_BLOCKS,!0)*l.getUint32(d.BLOCK_SIZE,!0);return{from:e,end:i}}function Lt(l,t,e,i){const{from:s}=bt(e,i),n=e.getFloat64(d.INODE_OFFSET,!0);let r=e.getFloat64(d.PATH_OFFSET,!0);for(;r>0;){const a=Math.min(n,r);r-=a,at(l,s+r,s+r+n,a),l.flush(),e.setFloat64(d.PATH_OFFSET,r,!0),It(t,e),l.write(t,{at:0}),l.flush()}let o=e.getUint32(d.INODE_COUNT,!0);if(i==="inodes"){const a=new Uint8Array(Math.min(Bt,n));for(let h=0;h<n;h+=a.length)l.write(a.subarray(0,Math.min(a.length,n-h)),{at:s+h});l.flush(),o+=n/S}e.setUint32(d.VERSION,tt,!0),e.setUint32(d.INODE_COUNT,o,!0),e.setFloat64(d.INODE_OFFSET,d.SIZE,!0),e.setFloat64(d.PATH_OFFSET,d.SIZE+o*S,!0),e.setFloat64(d.BITMAP_OFFSET,e.getFloat64(d.BITMAP_OFFSET,!0)+n,!0),e.setFloat64(d.DATA_OFFSET,e.getFloat64(d.DATA_OFFSET,!0)+n,!0),It(t,e),l.write(t,{at:0}),l.flush()}var p={OK:0,ENOENT:1,EEXIST:2,EISDIR:3,ENOTDIR:4,ENOTEMPTY:5,EACCES:6,EINVAL:7,EBADF:8,ELOOP:9,ENOSPC:10,EIO:11,ENOTSUP:12,EPERM:13},$=new TextEncoder,Tt=16384,Xt=3e4,ht=new TextDecoder,jt=1e3;function Jt(l,t,e){for(let i=0;i<e;i++)if(l.charCodeAt(i)!==t.charCodeAt(i))return!1;return!0}function Nt(l,t){return t==="/"?l!=="/":l.startsWith(t+"/")}function zt(l,t){return{type:l.getUint8(t+T.TYPE),pathOffset:l.getUint32(t+T.PATH_OFFSET,!0),pathLength:l.getUint16(t+T.PATH_LENGTH,!0),nlink:l.getUint16(t+T.NLINK,!0)||1,mode:l.getUint32(t+T.MODE,!0),size:l.getFloat64(t+T.SIZE,!0),firstBlock:l.getUint32(t+T.FIRST_BLOCK,!0),blockCount:l.getUint32(t+T.BLOCK_COUNT,!0),mtime:l.getFloat64(t+T.MTIME,!0),ctime:l.getFloat64(t+T.CTIME,!0),atime:l.getFloat64(t+T.ATIME,!0),uid:l.getUint32(t+T.UID,!0),gid:l.getUint32(t+T.GID,!0)}}var Qt=4096,qt=64,te=4096,gt=20,Et=class st{handle;pathIndex=new Map;inodeCount=0;blockSize=H;totalBlocks=0;freeBlocks=0;inodeTableOffset=0;pathTableOffset=0;pathTableUsed=0;pathTableSize=0;bitmapOffset=0;dataOffset=0;umask=Ct;processUid=0;processGid=0;strictPermissions=!1;debug=!1;fdTable=new Map;nextFd=3;orphans=new Set;static isReadable(t){const e=t&3;return e===0||e===2}static isWritable(t){const e=t&3;return e===1||e===2}inodeBuf=new Uint8Array(S);inodeView=new DataView(this.inodeBuf.buffer);dirTimesDirty=new Set;dirTimesPersistedAt=0;dirTimesLatest=0;parentHintPath=null;parentHintIdx=-1;parentHintGen=-1;dirTimesBuf=new Uint8Array(16);dirTimesView=new DataView(this.dirTimesBuf.buffer);nameParent=new Int32Array(0);inodeCache=new Map;superblockBuf=new Uint8Array(d.SIZE);superblockView=new DataView(this.superblockBuf.buffer);bitmap=null;bitmapDirtyLo=1/0;bitmapDirtyHi=-1;superblockDirty=!1;freeBlocksOnDisk=0;pathUsedOnDisk=0;reservedLo=0;reservedHi=0;allocatedLo=1/0;allocatedHi=-1;freeInodeHint=0;implicitDirs=new Map;implicitDirsGen=-1;pathIndexGen=0;descCount=new Map;descCountGen=0;childIndex=new Map;childIndexGen=0;linkInodes=new Map;linkPathsByTarget=new Map;allocCursor=0;symlinkLoopDetected=!1;resolveFailureStatus(){return this.symlinkLoopDetected?p.ELOOP:p.ENOENT}maxInodes=4e6;maxBlocks=vt;maxPathTable=256*1024*1024;maxVFSSize=100*1024*1024*1024;init(t,e){if(this.handle=t,this.formatted=!1,this.processUid=e?.uid??0,this.processGid=e?.gid??0,this.umask=e?.umask??Ct,this.strictPermissions=e?.strictPermissions??!1,this.debug=e?.debug??!1,e?.limits&&(e.limits.maxInodes!=null&&(this.maxInodes=e.limits.maxInodes),e.limits.maxBlocks!=null&&(this.maxBlocks=e.limits.maxBlocks),e.limits.maxPathTable!=null&&(this.maxPathTable=e.limits.maxPathTable),e.limits.maxVFSSize!=null&&(this.maxVFSSize=e.limits.maxVFSSize)),t.getSize()===0)this.format();else try{this.mount()}catch(s){const n=s.message??String(s);throw n.startsWith("Corrupt VFS:")?s:new Error(`Corrupt VFS: ${n}`)}}closeHandle(){try{this.writeBack()}catch{}try{this.handle?.close()}catch{}}formatted=!1;format(){this.formatted=!0,this.bitmapDirtyLo=this.allocatedLo=1/0,this.bitmapDirtyHi=this.allocatedHi=-1,this.reservedLo=this.reservedHi=0;const t=rt(V,H,Y,this.maxBlocks);this.linkInodes.clear(),this.linkPathsByTarget.clear(),this.inodeCount=V,this.nameParent=new Int32Array(this.inodeCount),this.blockSize=H,this.totalBlocks=t.totalBlocks,this.freeBlocks=t.totalBlocks,this.inodeTableOffset=t.inodeTableOffset,this.pathTableOffset=t.pathTableOffset,this.pathTableSize=t.pathTableSize,this.pathTableUsed=0,this.bitmapOffset=t.bitmapOffset,this.dataOffset=t.dataOffset,j(this.handle,t.totalSize),this.handle.write(new Uint8Array(t.inodeTableSize),{at:this.inodeTableOffset}),this.bitmap=new Uint8Array(t.bitmapSize),this.handle.write(this.bitmap,{at:this.bitmapOffset}),this.publishInode(this.prepareInode("/",m.DIRECTORY,ft,0)),this.writeSuperblock(),this.handle.flush()}isUnfinishedFormat(t){const e=this.superblockView,{inodeTableOffset:i,inodeTableSize:s,pathTableSize:n}=rt();if(!(e.getUint32(d.MAGIC,!0)===X&&e.getUint32(d.INODE_COUNT,!0)===V&&e.getUint32(d.PATH_USED,!0)===0)&&this.superblockBuf.some(h=>h!==0))return!1;const o=new Uint8Array(Math.max(0,Math.min(s+n,t-i)));this.handle.read(o,{at:i});const a=(h,I)=>!o.subarray(h,I).some(u=>u!==0);return a(S,s)&&a(s+1,o.length)}mount(){let t=this.handle.getSize();if(t<d.SIZE)throw new Error(`Corrupt VFS: file too small (${t} bytes, need at least ${d.SIZE})`);Pt(this.handle)&&(t=this.handle.getSize()),this.handle.read(this.superblockBuf,{at:0});const e=this.superblockView;if(this.isUnfinishedFormat(t)){this.format();return}const i=e.getUint32(d.MAGIC,!0);if(i!==X)throw new Error(`Corrupt VFS: bad magic 0x${i.toString(16)} (expected 0x${X.toString(16)})`);const s=e.getUint32(d.VERSION,!0);if(s!==tt)throw new Error(`Corrupt VFS: unsupported version ${s} (expected ${tt})`);const n=e.getUint32(d.CRC32,!0);if(n!==0){const D=et(this.superblockBuf,0,d.CRC32);if(D!==n)throw new Error(`Corrupt VFS: superblock checksum mismatch (stored 0x${n.toString(16)}, computed 0x${D.toString(16)})`)}const r=e.getUint32(d.INODE_COUNT,!0),o=e.getUint32(d.BLOCK_SIZE,!0),a=e.getUint32(d.TOTAL_BLOCKS,!0),h=e.getUint32(d.FREE_BLOCKS,!0),I=e.getFloat64(d.INODE_OFFSET,!0),u=e.getFloat64(d.PATH_OFFSET,!0),b=e.getFloat64(d.DATA_OFFSET,!0),f=e.getFloat64(d.BITMAP_OFFSET,!0),E=e.getUint32(d.PATH_USED,!0);if(o===0||(o&o-1)!==0)throw new Error(`Corrupt VFS: invalid block size ${o} (must be power of 2)`);if(r===0)throw new Error("Corrupt VFS: inode count is 0");if(h>a)throw new Error(`Corrupt VFS: free blocks (${h}) exceeds total blocks (${a})`);if(r>this.maxInodes)throw new Error(`Corrupt VFS: inode count ${r} exceeds maximum ${this.maxInodes}`);if(a>this.maxBlocks)throw new Error(`Corrupt VFS: total blocks ${a} exceeds maximum ${this.maxBlocks}`);if(t>this.maxVFSSize)throw new Error(`Corrupt VFS: file size ${t} exceeds maximum ${this.maxVFSSize}`);if(!Number.isFinite(I)||I<0||!Number.isFinite(u)||u<0||!Number.isFinite(f)||f<0||!Number.isFinite(b)||b<0)throw new Error("Corrupt VFS: non-finite or negative section offset");if(I!==d.SIZE)throw new Error(`Corrupt VFS: inode table offset ${I} (expected ${d.SIZE})`);const O=I+r*S;if(u!==O)throw new Error(`Corrupt VFS: path table offset ${u} (expected ${O})`);if(f<=u)throw new Error(`Corrupt VFS: bitmap offset ${f} must be after path table ${u}`);if(b<=f)throw new Error(`Corrupt VFS: data offset ${b} must be after bitmap ${f}`);if(a>(b-f)*8)throw new Error(`Corrupt VFS: total blocks (${a}) exceed bitmap region capacity (${(b-f)*8})`);const y=f-u;if(E>y)throw new Error(`Corrupt VFS: path used (${E}) exceeds path table size (${y})`);if(y>this.maxPathTable)throw new Error(`Corrupt VFS: path table size ${y} exceeds maximum ${this.maxPathTable}`);const R=b+a*o;if(R>this.maxVFSSize)throw new Error(`Corrupt VFS: computed layout size ${R} exceeds maximum ${this.maxVFSSize}`);if(t<b)throw new Error(`Corrupt VFS: file size ${t} too small for layout (the tables alone need ${b})`);this.inodeCount=r,this.blockSize=o,this.totalBlocks=a,this.freeBlocks=this.freeBlocksOnDisk=h,this.inodeTableOffset=I,this.pathTableOffset=u,this.dataOffset=b,this.bitmapOffset=f,this.pathTableUsed=this.pathUsedOnDisk=E,this.pathTableSize=y,this.load(t)}writeSuperblock(t=!1){const e=t?this.freeBlocks-this.freeInReserve():this.freeBlocks,i=t?Math.min(this.pathTableUsed+te,this.pathTableSize):this.pathTableUsed,s=this.superblockView;s.setUint32(d.MAGIC,X,!0),s.setUint32(d.VERSION,tt,!0),s.setUint32(d.INODE_COUNT,this.inodeCount,!0),s.setUint32(d.BLOCK_SIZE,this.blockSize,!0),s.setUint32(d.TOTAL_BLOCKS,this.totalBlocks,!0),s.setUint32(d.FREE_BLOCKS,e,!0),s.setFloat64(d.INODE_OFFSET,this.inodeTableOffset,!0),s.setFloat64(d.PATH_OFFSET,this.pathTableOffset,!0),s.setFloat64(d.DATA_OFFSET,this.dataOffset,!0),s.setFloat64(d.BITMAP_OFFSET,this.bitmapOffset,!0),s.setUint32(d.PATH_USED,i,!0),s.setUint32(d.CRC32,et(this.superblockBuf,0,d.CRC32),!0),this.handle.write(this.superblockBuf,{at:0}),this.superblockDirty=!1,this.freeBlocksOnDisk=e,this.pathUsedOnDisk=i}markBitmapDirty(t,e){const i=Math.max(e,this.bitmapDirtyHi)-Math.min(t,this.bitmapDirtyLo);this.bitmapDirtyHi>=0&&i>=Qt&&this.writeBitmap(),t<this.bitmapDirtyLo&&(this.bitmapDirtyLo=t),e>this.bitmapDirtyHi&&(this.bitmapDirtyHi=e)}freeInReserve(){let t=0;for(let e=this.reservedLo;e<this.reservedHi;e++)for(let i=~this.bitmap[e]&255;i;i&=i-1)t++;return t}writeBitmap(){if(this.bitmapDirtyHi<0)return;const t=this.bitmapDirtyLo;this.handle.write(this.bitmap.subarray(t,this.bitmapDirtyHi+1),{at:this.bitmapOffset+t}),this.bitmapDirtyLo=1/0,this.bitmapDirtyHi=-1,this.reservedLo=this.reservedHi=0}writeBitmapAhead(){if(this.allocatedHi>=0){const n=Math.min(this.allocatedHi+qt,this.totalBlocks>>>3);this.reservedLo=this.allocatedHi,this.reservedHi=Math.max(n,this.reservedLo)}if(this.bitmapDirtyHi<0)return;const{reservedLo:t,reservedHi:e}=this,i=this.bitmapDirtyLo,s=this.bitmap.slice(i,Math.max(this.bitmapDirtyHi+1,e));e>t&&s.fill(255,t-i,e-i),this.handle.write(s,{at:this.bitmapOffset+i}),this.bitmapDirtyLo=e>t?t:1/0,this.bitmapDirtyHi=e>t?e-1:-1}commitAllocations(){(!(this.allocatedHi<0||this.allocatedLo>=this.reservedLo&&this.allocatedHi<this.reservedHi)||this.superblockDirty||this.pathTableUsed>this.pathUsedOnDisk)&&(this.writeBitmapAhead(),this.writeSuperblock(!0)),this.allocatedLo=1/0,this.allocatedHi=-1}commitPending(){this.blocksFreedsinceTrim&&(this.trimTrailingBlocks(),this.blocksFreedsinceTrim=!1),this.superblockDirty&&this.commitAllocations(),this.dirTimesDirty.size&&this.dirTimesLatest-this.dirTimesPersistedAt>=jt&&this.persistDirTimes()}writeBack(){this.bitmap&&(this.writeBitmap(),(this.superblockDirty||this.freeBlocks!==this.freeBlocksOnDisk||this.pathTableUsed!==this.pathUsedOnDisk)&&this.writeSuperblock(),this.dirTimesDirty.size&&this.persistDirTimes())}findLastUsedBlock(){const t=this.bitmap;for(let e=Math.ceil(this.totalBlocks/8)-1;e>=0;e--)if(t[e]!==0)for(let i=7;i>=0;i--){const s=e*8+i;if(s<this.totalBlocks&&t[e]&1<<i)return s}return-1}trimTrailingBlocks(){const t=this.findLastUsedBlock(),e=Math.max(t+1+Tt,Y);e>=this.totalBlocks||(this.writeBitmap(),this.bitmap=this.bitmap.slice(0,Math.ceil(e/8)),this.freeBlocks-=this.totalBlocks-e,this.totalBlocks=e,this.writeSuperblock(),this.handle.truncate(this.dataOffset+e*this.blockSize))}lastPreGrowCheck=0;preGrowNotBefore=0;maybePreGrow(t=!1){if(!this.bitmap)return!1;const e=Date.now();if(e<this.preGrowNotBefore||!t&&e-this.lastPreGrowCheck<250)return!1;this.lastPreGrowCheck=e;const i=this.totalBlocks-(this.findLastUsedBlock()+1);if(i>=Tt)return!1;const s=Math.min(this.maxBlocks,this.bitmapCapacityBlocks()),n=Math.ceil((Tt-i)/8)*8,r=Math.min(n,s-this.totalBlocks);if(r<=0)return!1;const o=this.totalBlocks+r;try{j(this.handle,this.dataOffset+o*this.blockSize)}catch(h){throw this.preGrowNotBefore=e+Xt,h}const a=Math.ceil(o/8);if(a>this.bitmap.byteLength){const h=new Uint8Array(a);h.set(this.bitmap),this.bitmap=h}return this.totalBlocks=o,this.freeBlocks+=r,this.superblockDirty=!0,this.commitPending(),!0}readTable(t,e,i){const s=new Uint8Array(e),n=this.handle.read(s,{at:t});if(n<e)throw new Error(`Corrupt VFS: ${i} cut short (${n} of ${e} bytes)`);return s}load(t){this.pathIndex.clear(),this.inodeCache.clear(),this.nameParent=new Int32Array(this.inodeCount),this.linkInodes.clear(),this.linkPathsByTarget.clear(),this.dirTimesDirty.clear(),this.orphans.clear(),this.allocCursor=0,this.freeInodeHint=0,this.bitmapDirtyLo=this.allocatedLo=1/0,this.bitmapDirtyHi=this.allocatedHi=-1,this.reservedLo=this.reservedHi=0;const e=this.readTable(this.inodeTableOffset,this.inodeCount*S,"inode table"),i=new DataView(e.buffer),s=this.pathTableUsed;this.pathTableUsed=Kt(i,this.inodeCount,this.pathTableSize);const n=this.readTable(this.pathTableOffset,this.pathTableUsed,"path table"),r=Zt(e,n,{blockSize:this.blockSize,totalBlocks:this.totalBlocks,blocksInFile:Math.min(Math.floor((t-this.dataOffset)/this.blockSize),this.bitmapCapacityBlocks(),this.maxBlocks),pathTableUsed:s}),{names:o,repairs:a}=r,h=!o.has("/");if(h&&o.size===0)throw new Error(\'Corrupt VFS: root directory "/" not found in inode table\');const I=f=>{const E=this.inodeCache.get(f);if(E)return E;const O=zt(i,f*S);return this.inodeCache.set(f,O),O};for(const[f,E]of o){const O=I(E);if(O.type!==m.HARDLINK){this.setPathIndex(f,E);continue}I(O.firstBlock),this.setPathIndex(f,O.firstBlock),this.linkInodes.set(f,E),this.trackLinkPath(O.firstBlock,f)}this.pathIndexGen++;for(const f of r.changed)this.handle.write(e.subarray(f*S,(f+1)*S),{at:this.inodeTableOffset+f*S});const u=this.readTable(this.bitmapOffset,r.bitmap.length,"block bitmap");let b=0;this.bitmap=r.bitmap;for(let f=0;f<u.length;f++)u[f]!==this.bitmap[f]&&(this.markBitmapDirty(f,f),this.bitmap[f]&~u[f]&&b++);b&&a.push("blocks that files hold were marked free"),this.superblockDirty||=r.totalBlocks!==this.totalBlocks,this.totalBlocks=r.totalBlocks,this.freeBlocks=r.totalBlocks-r.usedBlocks,this.writeBack(),h&&(this.createInode("/",m.DIRECTORY,ft,0),a.push("the root directory was missing"));for(const f of r.sharing)a.push(this.separate(f));for(const f of r.moves)this.completeDirectoryMove(f.slot,f.from,f.to);if(this.commitPending(),this.writeBack(),a.length){const f=a.length>gt?`; and ${a.length-gt} more`:"";console.warn(`[VFS] volume repaired after an interrupted write: ${a.slice(0,gt).join("; ")}${f}`)}}separate(t){const e=this.readInode(t),{firstBlock:i,blockCount:s}=e,n=a=>`"${this.readPath(a.pathOffset,a.pathLength)}"`,r=[];for(const a of new Set(this.pathIndex.values())){const h=this.readInode(a);a!==t&&h.type!==m.DIRECTORY&&h.firstBlock<i+s&&i<h.firstBlock+h.blockCount&&r.push(h)}if(r.length===0)return`${n(e)} shared blocks with a file that has its own copy now`;const o=`${n(e)} and ${r.map(n).join(", ")} held the same blocks, so the contents of one of them are lost`;try{const a=this.allocateBlocks(s);at(this.handle,this.dataOffset+i*this.blockSize,this.dataOffset+a*this.blockSize,s*this.blockSize),this.commitAllocations(),e.firstBlock=a,this.writeInode(t,e),this.freeBlockRange(i,s);for(const h of r)this.reserveBlocks(h.firstBlock,h.blockCount);return o}catch(a){return`${o}, and they still do (${a.message})`}}takeParentHint(t){const e=this.parentHintPath===t?this.parentHintIdx:-1;return this.parentHintPath=null,e}nameSlot(t,e){return this.linkInodes.size===0?e:this.linkInodes.get(t)??e}touchRenameDirs(t,e,i,s,n){const r=this.touchParentDir(e,i,s);if(n>=0)return n!==r&&this.touchParentDir(t,i,n),r;const o=t.lastIndexOf("/");return(o!==e.lastIndexOf("/")||!Jt(t,e,o))&&this.touchParentDir(t,i,-1),r}touchParentDir(t,e,i){let s=i;if(s<0){const r=t.lastIndexOf("/"),o=this.pathIndex.get(r>0?t.substring(0,r):"/");if(o===void 0)return-1;s=o}const n=this.readInode(s);return n.type!==m.DIRECTORY?-1:(n.mtime===e&&n.ctime===e||(n.mtime=n.ctime=e,this.dirTimesDirty.add(s),this.dirTimesLatest=e),s)}persistDirTimes(){for(const t of this.dirTimesDirty){const e=this.inodeCache.get(t);!e||e.type!==m.DIRECTORY||(this.dirTimesView.setFloat64(0,e.mtime,!0),this.dirTimesView.setFloat64(8,e.ctime,!0),this.handle.write(this.dirTimesBuf,{at:this.inodeTableOffset+t*S+T.MTIME}))}this.dirTimesDirty.clear(),this.dirTimesPersistedAt=this.dirTimesLatest}readInode(t){const e=this.inodeCache.get(t);if(e)return e;this.handle.read(this.inodeBuf,{at:this.inodeTableOffset+t*S});const i=zt(this.inodeView,0);return this.inodeCache.set(t,i),i}writeInode(t,e,i){if(this.orphans.has(t))return;e.type===m.FREE?this.inodeCache.delete(t):this.inodeCache.set(t,e);const s=this.inodeView;s.setUint8(T.TYPE,e.type),s.setUint8(T.FLAGS,0),s.setUint16(T.MOVED_FROM_LENGTH,i?.length??0,!0),s.setUint32(T.PATH_OFFSET,e.pathOffset,!0),s.setUint16(T.PATH_LENGTH,e.pathLength,!0),s.setUint16(T.NLINK,e.nlink,!0),s.setUint32(T.MODE,e.mode,!0),s.setFloat64(T.SIZE,e.size,!0),s.setUint32(T.FIRST_BLOCK,i?.offset??e.firstBlock,!0),s.setUint32(T.BLOCK_COUNT,e.blockCount,!0),s.setFloat64(T.MTIME,e.mtime,!0),s.setFloat64(T.CTIME,e.ctime,!0),s.setFloat64(T.ATIME,e.atime,!0),s.setUint32(T.UID,e.uid,!0),s.setUint32(T.GID,e.gid,!0);const n=this.inodeTableOffset+t*S;this.handle.write(this.inodeBuf,{at:n})}readPath(t,e){const i=new Uint8Array(e);return this.handle.read(i,{at:this.pathTableOffset+t}),ht.decode(i)}appendPath(t){const e=$.encode(t),i=this.pathTableUsed;return i+e.byteLength>this.pathTableSize&&this.growPathTable(i+e.byteLength),this.handle.write(e,{at:this.pathTableOffset+i}),this.pathTableUsed+=e.byteLength,{offset:i,length:e.byteLength}}growPathTable(t){const e=this.dataOffset+this.totalBlocks*this.blockSize-this.bitmapOffset,i=At(Math.max(this.pathTableSize,t+xt-this.pathTableSize),e),s=Math.min(i,this.maxPathTable-this.pathTableSize);if(this.pathTableSize+s<t)throw new Error(`ENOSPC: path table cannot hold ${t} bytes (limit ${this.maxPathTable})`);this.writeBack(),Ut(this.handle,"paths",s),this.pathTableSize+=s,this.bitmapOffset+=s,this.dataOffset+=s}zeroFileRange(t,e,i=1/0){if(e<=0)return;const s=Math.min(t+e,i);if(s<=t)return;const n=4*1024*1024,r=s-t,o=new Uint8Array(Math.min(r,n));let a=0;for(;a<r;){const h=Math.min(n,r-a),I=h<o.length?o.subarray(0,h):o;this.handle.write(I,{at:t+a}),a+=h}}allocateBlocks(t){if(t===0)return 0;const e=this.findRun(t);return e<0?this.growAndAllocate(t):this.takeRun(e,t)}takeRun(t,e){return this.reserveBlocks(t,e),this.allocCursor=t+e>=this.totalBlocks?0:t+e,t}reserveBlocks(t,e){if(e===0)return;this.freeBlocks-=ot(this.bitmap,t,e);const i=t>>>3,s=t+e-1>>>3;this.markBitmapDirty(i,s),i<this.allocatedLo&&(this.allocatedLo=i),s>this.allocatedHi&&(this.allocatedHi=s)}allocateForReplacement(t,e){if(e===0)return 0;let i=this.findRun(e);if(i<0&&t.blockCount>0){const{firstBlock:s,blockCount:n}=t;if(e<=n)return s;Rt(this.bitmap,s,n),i=this.findRun(e),ot(this.bitmap,s,n)}return i<0?this.growAndAllocate(e):this.takeRun(i,e)}findRun(t){const e=this.scanForRun(this.allocCursor,this.totalBlocks,t);return e>=0||this.allocCursor===0?e:this.scanForRun(0,Math.min(this.allocCursor+t-1,this.totalBlocks),t)}scanForRun(t,e,i){const s=this.bitmap;let n=0,r=t;for(let o=t;o<e;o++){if(n===0&&(o&7)===0&&s[o>>>3]===255){o+=7,r=o+1;continue}if(s[o>>>3]>>>(o&7)&1)n=0,r=o+1;else if(++n===i)return r}return-1}bitmapCapacityBlocks(){return(this.dataOffset-this.bitmapOffset)*8}growAndAllocate(t){const e=this.totalBlocks,i=Math.min(this.maxBlocks,this.bitmapCapacityBlocks());let s=Math.max(e*2,e+t);if(s>i&&(s=i),s<e+t)throw new Error(`ENOSPC: cannot allocate ${t} blocks (total ${e}, ceiling ${i})`);try{j(this.handle,this.dataOffset+s*this.blockSize)}catch(a){if(s===e+t)throw a;s=e+t,j(this.handle,this.dataOffset+s*this.blockSize)}const n=s-e,r=Math.ceil(s/8),o=new Uint8Array(r);return o.set(this.bitmap),this.bitmap=o,this.totalBlocks=s,this.freeBlocks+=n,this.superblockDirty=!0,this.reserveBlocks(e,t),e}blocksFreedsinceTrim=!1;freeBlockRange(t,e){e!==0&&(this.freeBlocks+=Rt(this.bitmap,t,e),this.markBitmapDirty(t>>>3,t+e-1>>>3),this.blocksFreedsinceTrim=!0)}setContents(t,e,i,s,n){const{firstBlock:r,blockCount:o}=e;(i!==r||s>o)&&this.commitAllocations(),e.firstBlock=s===0?0:i,e.blockCount=s,e.size=n,e.mtime=e.ctime=Date.now(),this.writeInode(t,e);const a=r+o;s===0||i>=a||i+s<=r?this.freeBlockRange(r,o):(this.freeBlockRange(r,Math.max(0,i-r)),this.freeBlockRange(i+s,Math.max(0,a-(i+s))))}copyToLargerRun(t,e){const i=this.allocateBlocks(e);return at(this.handle,this.blockAt(t.firstBlock),this.blockAt(i),t.size),i}blockAt(t){return this.dataOffset+t*this.blockSize}findFreeInode(){for(let e=this.freeInodeHint;e<this.inodeCount;e++){if(this.inodeCache.has(e))continue;const i=this.inodeTableOffset+e*S,s=new Uint8Array(1);if(this.handle.read(s,{at:i}),s[0]===m.FREE)return this.freeInodeHint=e+1,e}const t=this.growInodeTable();return this.freeInodeHint=t+1,t}growInodeTable(){const t=this.inodeCount,e=this.dataOffset+this.totalBlocks*this.blockSize-this.pathTableOffset,i=Math.ceil(At(t*S,e)/S),s=Math.min(t+i,this.maxInodes);if(s<=t)throw new Error(`ENOSPC: no free inode (limit ${this.maxInodes})`);const n=(s-t)*S;this.writeBack(),Ut(this.handle,"inodes",n),this.pathTableOffset+=n,this.bitmapOffset+=n,this.dataOffset+=n,this.inodeCount=s;const r=new Int32Array(s);return r.set(this.nameParent.subarray(0,Math.min(this.nameParent.length,s))),this.nameParent=r,t}readData(t,e,i){const s=new Uint8Array(i),n=this.dataOffset+t*this.blockSize;return this.handle.read(s,{at:n}),s}writeData(t,e){const i=this.dataOffset+t*this.blockSize;this.handle.write(e,{at:i})}resolvePath(t,e=0){if(e===0&&(this.symlinkLoopDetected=!1),e>pt){this.symlinkLoopDetected=!0;return}const i=this.pathIndex.get(t);if(i===void 0)return this.resolvePathComponents(t,!0,e);const s=this.readInode(i);if(s.type===m.SYMLINK){const n=ht.decode(this.readData(s.firstBlock,s.blockCount,s.size)),r=n.startsWith("/")?n:this.resolveRelative(t,n);return this.resolvePath(r,e+1)}return i}resolvePathComponents(t,e=!0,i=0){return this.resolvePathFull(t,e,i)?.idx}resolvePathFull(t,e=!0,i=0){if(i===0&&(this.symlinkLoopDetected=!1),i>pt){this.symlinkLoopDetected=!0;return}const s=t.split("/").filter(Boolean);let n="/";for(let o=0;o<s.length;o++){const a=o===s.length-1;n=n==="/"?"/"+s[o]:n+"/"+s[o];const h=this.pathIndex.get(n);if(h===void 0)return;const I=this.readInode(h);if(I.type===m.SYMLINK&&(!a||e)){const u=ht.decode(this.readData(I.firstBlock,I.blockCount,I.size)),b=u.startsWith("/")?u:this.resolveRelative(n,u);if(a)return this.resolvePathFull(b,!0,i+1);const f=s.slice(o+1).join("/"),E=b+(f?"/"+f:"");return this.resolvePathFull(E,e,i+1)}}const r=this.pathIndex.get(n);if(r!==void 0)return{idx:r,resolvedPath:n}}resolveDanglingLink(t,e=0){if(e>pt)return null;const i=this.pathIndex.get(t);if(i===void 0)return t;const s=this.readInode(i);if(s.type!==m.SYMLINK)return t;const n=ht.decode(this.readData(s.firstBlock,s.blockCount,s.size)),r=n.startsWith("/")?n:this.resolveRelative(t,n);return this.resolveDanglingLink(r,e+1)}resolveRelative(t,e){const s=((t.substring(0,t.lastIndexOf("/"))||"/")+"/"+e).split("/").filter(Boolean),n=[];for(const r of s)if(r!=="."){if(r===".."){n.pop();continue}n.push(r)}return"/"+n.join("/")}createInode(t,e,i,s,n){const r=this.prepareInode(t,e,i,s,n);return this.commitAllocations(),this.publishInode(r)}prepareInode(t,e,i,s,n){const r=this.findFreeInode(),{offset:o,length:a}=this.appendPath(t),h=Date.now();let I=0,u=0;n&&n.byteLength>0&&(u=Math.ceil(n.byteLength/this.blockSize),I=this.allocateBlocks(u),this.writeData(I,n));const b={type:e,pathOffset:o,pathLength:a,nlink:e===m.DIRECTORY?2:1,mode:i,size:s,firstBlock:I,blockCount:u,mtime:h,ctime:h,atime:h,uid:this.processUid,gid:this.processGid};return{idx:r,path:t,inode:b}}publishInode({idx:t,path:e,inode:i}){const s=e===this.parentHintPath&&this.pathIndexGen===this.parentHintGen?this.parentHintIdx:-1;return this.parentHintPath=null,this.writeInode(t,i),this.setPathIndex(e,t),this.pathIndexGen++,this.nameParent[t]=this.touchParentDir(e,i.mtime,s)+1,t}createLinkInode(t,e){const i=this.findFreeInode(),{offset:s,length:n}=this.appendPath(t),r=Date.now(),o={type:m.HARDLINK,pathOffset:s,pathLength:n,nlink:1,mode:0,size:0,firstBlock:e,blockCount:0,mtime:r,ctime:r,atime:r,uid:this.processUid,gid:this.processGid};return this.commitAllocations(),this.writeInode(i,o),i}trackLinkPath(t,e){let i=this.linkPathsByTarget.get(t);i||(i=new Set,this.linkPathsByTarget.set(t,i)),i.add(e)}untrackLinkPath(t,e){const i=this.linkPathsByTarget.get(t);i&&(i.delete(e),i.size===0&&this.linkPathsByTarget.delete(t))}nameCount(t){return this.orphans.has(t)?0:1+(this.linkPathsByTarget.get(t)?.size??0)}releaseInode(t,e){e.type=m.FREE,this.writeInode(t,e),this.nameParent[t]=0,t<this.freeInodeHint&&(this.freeInodeHint=t)}removeName(t,e){const i=this.linkInodes.size===0?void 0:this.linkInodes.get(t);if(i!==void 0){this.linkInodes.delete(t),this.untrackLinkPath(e,t),this.releaseInode(i,this.readInode(i));const r=this.readInode(e);r.nlink=this.nameCount(e),r.ctime=Date.now(),this.writeInode(e,r),this.deletePathIndex(t);return}const s=this.readInode(e),n=this.linkPathsByTarget.size===0?void 0:this.linkPathsByTarget.get(e);if(n&&n.size>0){const r=n.values().next().value,o=this.linkInodes.get(r);this.nameParent[e]=this.nameParent[o],this.linkInodes.delete(r),this.untrackLinkPath(e,r);const a=this.readInode(o);s.pathOffset=a.pathOffset,s.pathLength=a.pathLength,s.nlink=this.nameCount(e),s.ctime=Date.now(),this.writeInode(e,s),this.releaseInode(o,a),this.deletePathIndex(t);return}if(s.nlink=0,this.isOpen(e)){const r={...s};this.writeInode(e,{...s,type:m.FREE}),this.inodeCache.set(e,r),this.orphans.add(e)}else this.releaseInode(e,s),this.freeBlockRange(s.firstBlock,s.blockCount);this.deletePathIndex(t)}writeNewPath(t,e,i,s,n){const r=this.nameSlot(t,e),o=this.readInode(r);o.pathOffset=i.offset,o.pathLength=i.length,s&&(o.ctime=s),this.writeInode(r,o,n)}moveName(t,e,i){const s=this.linkInodes.size===0?void 0:this.linkInodes.get(t);s!==void 0&&(this.linkInodes.delete(t),this.linkInodes.set(e,s),this.untrackLinkPath(i,t),this.trackLinkPath(i,e)),this.deletePathIndex(t),this.setPathIndex(e,i)}completeDirectoryMove(t,e,i){const s=this.readInode(t),n=e+"/",r=i+"/";if(this.hasDescendants(i)){const a=[];for(const[h,I]of this.pathIndex)h.startsWith(r)&&this.readInode(this.nameSlot(h,I)).pathOffset<s.pathOffset&&a.push(h);for(const h of a)this.removeName(h,this.pathIndex.get(h))}const o=[];for(const[a,h]of this.pathIndex)a.startsWith(n)&&o.push({path:a,idx:h,to:this.appendPath(i+a.substring(e.length))});this.commitAllocations();for(const{path:a,idx:h,to:I}of o){const u=i+a.substring(e.length),b=this.pathIndex.get(u);b!==void 0&&this.removeName(u,b),this.writeNewPath(a,h,I,0),this.moveName(a,u,h)}this.pathIndexGen++,this.writeInode(t,s)}linkNamesFor(t){if(this.linkPathsByTarget.size===0)return[];t=this.normalizePath(t);const e=this.pathIndex.get(t);if(e===void 0)return[];const i=this.linkPathsByTarget.get(e);if(!i||i.size===0)return[];const s=[],n=this.readInode(e),r=this.readPath(n.pathOffset,n.pathLength);r!==t&&s.push(r);for(const o of i)o!==t&&s.push(o);return s}normalizePath(t){if(t.charCodeAt(0)!==47&&(t="/"+t),t.length===1||t.indexOf("/.")===-1&&t.indexOf("//")===-1&&t.charCodeAt(t.length-1)!==47)return t;const e=t.split("/").filter(Boolean),i=[];for(const s of e)if(s!=="."){if(s===".."){i.pop();continue}i.push(s)}return"/"+i.join("/")}read(t){const e=this.debug?performance.now():0;t=this.normalizePath(t);let i=this.pathIndex.get(t);if(i!==void 0){const r=this.inodeCache.get(i);if(r)if(r.type===m.SYMLINK)i=this.resolvePathComponents(t,!0);else{if(r.type===m.DIRECTORY)return{status:p.EISDIR,data:null};{const o=r.size>0?this.readData(r.firstBlock,r.blockCount,r.size):new Uint8Array(0);if(this.debug){const a=performance.now();console.log(`[VFS read] path=${t} size=${r.size} TOTAL=${(a-e).toFixed(3)}ms (fast)`)}return{status:0,data:o}}}}if(i===void 0&&(i=this.resolvePathComponents(t,!0)),i===void 0)return{status:this.resolveFailureStatus(),data:null};const s=this.readInode(i);if(s.type===m.DIRECTORY)return{status:p.EISDIR,data:null};const n=s.size>0?this.readData(s.firstBlock,s.blockCount,s.size):new Uint8Array(0);if(this.debug){const r=performance.now();console.log(`[VFS read] path=${t} size=${s.size} TOTAL=${(r-e).toFixed(3)}ms (slow path)`)}return{status:0,data:n}}resolveWriteTarget(t){const e=this.ensureParent(t);if(e!==0)return{status:e,path:t};let i=this.resolvePathComponents(t,!0);if(i===void 0){const n=this.resolveDanglingLink(t);if(n===null)return{status:p.ELOOP,path:t};if(n!==t){t=n;const r=this.ensureParent(t);if(r!==0)return{status:r,path:t};i=this.resolvePathComponents(t,!0)}}return{status:(i===void 0?this.isImplicitDirectory(t):this.readInode(i).type===m.DIRECTORY)?p.EISDIR:0,path:t,idx:i}}write(t,e,i=0){const s=this.debug?performance.now():0;t=this.normalizePath(t);const n=this.debug?performance.now():0,r=this.resolveWriteTarget(t);if(r.status!==0)return{status:r.status};t=r.path;const o=r.idx,a=this.debug?performance.now():0;let h=a,I=a,u=a;if(o!==void 0){const f=this.readInode(o),E=Math.ceil(e.byteLength/this.blockSize),O=this.allocateForReplacement(f,E);h=this.debug?performance.now():0,E>0&&this.writeData(O,e),I=this.debug?performance.now():0,this.setContents(o,f,O,E,e.byteLength),u=this.debug?performance.now():0}else{const f=Ht&~(this.umask&511);this.createInode(t,m.FILE,f,e.byteLength,e),h=this.debug?performance.now():0,I=h,u=h}this.commitPending(),i&1&&this.flush();const b=this.debug?performance.now():0;if(this.debug){const f=o!==void 0;console.log(`[VFS write] path=${t} size=${e.byteLength} ${f?"UPDATE":"CREATE"} normalize=${(n-s).toFixed(3)}ms resolve=${(a-n).toFixed(3)}ms alloc=${(h-a).toFixed(3)}ms data=${(I-h).toFixed(3)}ms inode=${(u-I).toFixed(3)}ms flush=${(b-u).toFixed(3)}ms TOTAL=${(b-s).toFixed(3)}ms`)}return{status:0}}append(t,e){t=this.normalizePath(t);const i=this.resolvePathComponents(t,!0);if(i===void 0)return this.write(t,e);const s=this.readInode(i);if(s.type===m.DIRECTORY)return{status:p.EISDIR};const n=s.size+e.byteLength,r=Math.ceil(n/this.blockSize);if(r<=s.blockCount)return this.handle.write(e,{at:this.dataOffset+s.firstBlock*this.blockSize+s.size}),this.setContents(i,s,s.firstBlock,s.blockCount,n),this.commitPending(),{status:0};const o=this.copyToLargerRun(s,r);return this.handle.write(e,{at:this.blockAt(o)+s.size}),this.setContents(i,s,o,r,n),this.commitPending(),{status:0}}unlink(t){if(!t)return{status:p.ENOENT};const e=t.length>1&&(t.endsWith("/")||t.endsWith("/."));t=this.normalizePath(t);const i=this.pathIndex.get(t);if(i===void 0)return e&&this.isImplicitDirectory(t)?{status:p.EISDIR}:{status:p.ENOENT};if(this.readInode(i).type===m.DIRECTORY)return{status:p.EISDIR};if(e)return{status:p.ENOTDIR};const n=this.nameParent[this.nameSlot(t,i)]-1;return this.removeName(t,i),this.pathIndexGen++,this.touchParentDir(t,Date.now(),n),this.commitPending(),{status:0}}stat(t){t=this.normalizePath(t);const e=this.resolvePathComponents(t,!0);if(e===void 0){const i=this.resolveFailureStatus();return this.isImplicitDirectory(t)?this.encodeImplicitDirStatResponse(t):{status:i,data:null}}return this.encodeStatResponse(e)}lstat(t){t=this.normalizePath(t);let e=this.resolvePathComponents(t,!1);return e===void 0&&(e=this.resolvePathComponents(t,!0),e===void 0)?this.isImplicitDirectory(t)?this.encodeImplicitDirStatResponse(t):{status:p.ENOENT,data:null}:this.encodeStatResponse(e)}encodeStatResponse(t){const e=this.readInode(t),i=e.type===m.DIRECTORY?2+this.countSubdirectories(this.readPath(e.pathOffset,e.pathLength)):this.nameCount(t),s=new Uint8Array(53),n=new DataView(s.buffer);return n.setUint8(0,e.type),n.setUint32(1,e.mode,!0),n.setFloat64(5,e.size,!0),n.setFloat64(13,e.mtime,!0),n.setFloat64(21,e.ctime,!0),n.setFloat64(29,e.atime,!0),n.setUint32(37,e.uid,!0),n.setUint32(41,e.gid,!0),n.setUint32(45,t,!0),n.setUint32(49,i,!0),{status:0,data:s}}mkdir(t,e=0,i=511){if(t=this.normalizePath(t),(e&1)!==0)return this.mkdirRecursive(t,i);if(this.pathIndex.has(t)||this.isImplicitDirectory(t))return{status:p.EEXIST,data:null};const n=this.ensureParent(t);return n!==0?{status:n,data:null}:(this.createInode(t,m.DIRECTORY,this.dirModeFor(i),0),this.commitPending(),{status:0,data:null})}dirModeFor(t){return $t|t&4095&~(this.umask&511)}fileModeFor(t){return Ft|t&4095&~(this.umask&511)}mkdirRecursive(t,e=511){const i=t.split("/").filter(Boolean);let s="";const n=[];let r=-1;for(const o of i){if(s+="/"+o,this.pathIndex.has(s)){const a=this.pathIndex.get(s);if(this.readInode(a).type!==m.DIRECTORY)return{status:p.ENOTDIR,data:null};r=a;continue}n.push(this.prepareInode(s,m.DIRECTORY,this.dirModeFor(e),0))}n.length&&this.commitAllocations();for(const o of n)r>=0&&(this.parentHintPath=o.path,this.parentHintIdx=r,this.parentHintGen=this.pathIndexGen),r=this.publishInode(o);return this.commitPending(),{status:0,data:n.length?$.encode(n[0].path):null}}rmdir(t,e=0){if(!t)return{status:p.ENOENT};if(t==="."||t.endsWith("/."))return{status:p.EINVAL};t=this.normalizePath(t);const i=(e&1)!==0,s=this.pathIndex.get(t);if(s===void 0){if(this.isImplicitDirectory(t)){if(this.getDirectChildrenWithImplicit(t).length>0){if(!i)return{status:p.ENOTEMPTY};for(const h of this.getAllDescendants(t))this.removeName(h,this.pathIndex.get(h));this.pathIndexGen++,this.commitPending()}return{status:0}}return{status:p.ENOENT}}if(this.readInode(s).type!==m.DIRECTORY)return{status:p.ENOTDIR};if(this.getDirectChildren(t).length>0){if(!i)return{status:p.ENOTEMPTY};for(const a of this.getAllDescendants(t))this.removeName(a,this.pathIndex.get(a))}if(t==="/")return this.pathIndexGen++,this.commitPending(),{status:0};const o=this.nameParent[s]-1;return this.removeName(t,s),this.pathIndexGen++,this.touchParentDir(t,Date.now(),o),this.commitPending(),{status:0}}readdir(t,e=0){t=this.normalizePath(t);const i=this.resolvePathFull(t,!0);let s;if(i){if(this.readInode(i.idx).type!==m.DIRECTORY)return{status:p.ENOTDIR,data:null};s=i.resolvedPath}else if(this.isImplicitDirectory(t))s=t;else return{status:p.ENOENT,data:null};if((e&1)!==0){this.ensureChildIndex();const b=this.childIndex.get(s);if(!b)return{status:0,data:new Uint8Array([0,0,0,0])};const f=[...b.keys()].sort(),E=s==="/"?"/":s+"/";let O=4;for(const U of f)O+=3+U.length*3;const y=new Uint8Array(O),R=new DataView(y.buffer);R.setUint32(0,f.length,!0);let D=4;for(const U of f){const{written:_}=$.encodeInto(U,y.subarray(D+2));R.setUint16(D,_,!0),D+=2+_;const z=this.pathIndex.get(E+U);y[D++]=z===void 0?m.DIRECTORY:this.readInode(z).type}return{status:0,data:y.subarray(0,D)}}this.ensureChildIndex();const r=this.childIndex.get(s);if(!r)return{status:0,data:new Uint8Array([0,0,0,0])};const o=[...r.keys()].sort();let a=4;for(const b of o)a+=2+b.length*3;const h=new Uint8Array(a),I=new DataView(h.buffer);I.setUint32(0,o.length,!0);let u=4;for(const b of o){const{written:f}=$.encodeInto(b,h.subarray(u+2));I.setUint16(u,f,!0),u+=2+f}return{status:0,data:h.subarray(0,u)}}rename(t,e,i=!1){if(!t||!e)return{status:p.ENOENT};const s=e.length>1&&(e.endsWith("/")||e.endsWith("/."));t=this.normalizePath(t),e=this.normalizePath(e);const n=this.pathIndex.get(t);if(n===void 0)return{status:p.ENOENT};if(s&&this.readInode(n).type!==m.DIRECTORY){const R=this.pathIndex.get(e);return R===void 0&&!this.isImplicitDirectory(e)?{status:p.ENOENT}:R!==void 0&&this.readInode(R).type!==m.DIRECTORY?{status:p.ENOTDIR}:{status:p.EISDIR}}if(t===e)return{status:0};if(this.pathIndex.get(e)===n)return{status:0};if(this.readInode(n).type===m.DIRECTORY){if(Nt(e,t))return{status:p.EINVAL};if(Nt(t,e))return{status:p.ENOTEMPTY}}const r=this.ensureParent(e);if(r!==0)return{status:r};const o=this.takeParentHint(e),a=this.pathIndex.get(e),h=a===void 0&&this.isImplicitDirectory(e);if(a!==void 0||h){const R=this.readInode(n).type===m.DIRECTORY,D=h||a!==void 0&&this.readInode(a).type===m.DIRECTORY;if(R&&!D)return{status:p.ENOTDIR};if(!R&&D)return{status:p.EISDIR};if(D&&!i&&this.hasDescendants(e))return{status:p.ENOTEMPTY}}const I=this.readInode(n),u=this.nameSlot(t,n),b=this.nameParent[u]-1,f=Date.now(),E=I.type===m.DIRECTORY&&(this.hasDescendants(t)||this.hasDescendants(e)),O={offset:I.pathOffset,length:I.pathLength},y=this.appendPath(e);return this.commitAllocations(),this.writeNewPath(t,n,y,f,E?O:void 0),a!==void 0&&this.removeName(e,a),this.moveName(t,e,n),this.pathIndexGen++,E&&this.completeDirectoryMove(n,t,e),this.nameParent[u]=this.touchRenameDirs(t,e,f,o,b)+1,this.commitPending(),{status:0}}exists(t){t=this.normalizePath(t);const e=this.resolvePathComponents(t,!0),i=new Uint8Array(1);return i[0]=e!==void 0||this.isImplicitDirectory(t)?1:0,{status:0,data:i}}truncate(t,e=0){t=this.normalizePath(t);const i=this.resolvePathComponents(t,!0);return i===void 0?{status:this.resolveFailureStatus()}:this.truncateInode(i,e)}truncateInode(t,e){const i=this.readInode(t);if(i.type===m.DIRECTORY)return{status:p.EISDIR};const s=Math.ceil(e/this.blockSize);let n=i.firstBlock;if(e>i.size){const r=this.handle.getSize();s>i.blockCount&&(n=this.copyToLargerRun(i,s)),this.zeroFileRange(this.blockAt(n)+i.size,e-i.size,r)}return this.setContents(t,i,n,s,e),this.commitPending(),{status:0}}copy(t,e,i=0){t=this.normalizePath(t),e=this.normalizePath(e);const s=this.resolvePathComponents(t,!0);if(s===void 0)return{status:this.resolveFailureStatus()};const n=this.readInode(s);if(n.type===m.DIRECTORY)return{status:p.ENOTSUP};if(i&1&&(this.pathIndex.has(e)||this.isImplicitDirectory(e)))return{status:p.EEXIST};if(t===e)return{status:0};const r=this.resolveWriteTarget(e);if(r.status!==0)return{status:r.status};const o=Ft|n.mode&4095,{size:a}=n,h=Math.ceil(a/this.blockSize),I=r.idx===void 0?this.prepareInode(r.path,m.FILE,o,a):{idx:r.idx,path:r.path,inode:this.readInode(r.idx)},{inode:u}=I,b=r.idx===void 0||r.idx===s?this.allocateBlocks(h):this.allocateForReplacement(u,h);return at(this.handle,this.blockAt(n.firstBlock),this.blockAt(b),a),r.idx===void 0?(u.firstBlock=b,u.blockCount=h,this.commitAllocations(),this.publishInode(I)):(u.mode=u.mode&mt|n.mode&4095,this.setContents(r.idx,u,b,h,a)),this.commitPending(),{status:0}}access(t,e=0){if(!t)return{status:p.ENOENT};t=this.normalizePath(t);const i=this.resolvePathComponents(t,!0);if(i===void 0){const r=this.resolveFailureStatus();return this.isImplicitDirectory(t)?{status:0}:{status:r}}if(e===0)return{status:0};if(!this.strictPermissions)return{status:0};const s=this.readInode(i),n=this.getEffectivePermission(s);return e&4&&!(n&4)?{status:p.EACCES}:e&2&&!(n&2)?{status:p.EACCES}:e&1&&!(n&1)?{status:p.EACCES}:{status:0}}getEffectivePermission(t){const e=t.mode&511;return this.processUid===t.uid?e>>>6&7:this.processGid===t.gid?e>>>3&7:e&7}realpath(t){t=this.normalizePath(t);const e=this.resolvePathComponents(t,!0);if(e===void 0){const n=this.resolveFailureStatus();return this.isImplicitDirectory(t)?{status:0,data:$.encode(t)}:{status:n,data:null}}const i=this.readInode(e),s=this.readPath(i.pathOffset,i.pathLength);return{status:0,data:$.encode(s)}}chmod(t,e,i=!0){if(!t)return{status:p.ENOENT};t=this.normalizePath(t);const s=this.resolvePathComponents(t,i);if(s===void 0)return{status:this.resolveFailureStatus()};const n=this.readInode(s);return n.mode=n.mode&mt|e&4095,n.ctime=Date.now(),this.writeInode(s,n),{status:0}}chown(t,e,i,s=!0){if(!t)return{status:p.ENOENT};t=this.normalizePath(t);const n=this.resolvePathComponents(t,s);if(n===void 0)return{status:this.resolveFailureStatus()};const r=this.readInode(n);return r.uid=e,r.gid=i,r.ctime=Date.now(),this.writeInode(n,r),{status:0}}utimes(t,e,i,s=!0){if(!t)return{status:p.ENOENT};t=this.normalizePath(t);const n=this.resolvePathComponents(t,s);if(n===void 0)return{status:this.resolveFailureStatus()};const r=this.readInode(n);return r.atime=e,r.mtime=i,r.ctime=Date.now(),this.writeInode(n,r),{status:0}}symlink(t,e){if(e=this.normalizePath(e),this.pathIndex.has(e)||this.isImplicitDirectory(e))return{status:p.EEXIST};const i=this.ensureParent(e);if(i!==0)return{status:i};const s=$.encode(t);return this.createInode(e,m.SYMLINK,Vt,s.byteLength,s),this.commitPending(),{status:0}}readlink(t){if(!t)return{status:p.ENOENT,data:null};const e=t.length>1&&(t.endsWith("/")||t.endsWith("/."));if(t=this.normalizePath(t),e)return this.resolvePathComponents(t,!0)===void 0?{status:this.resolveFailureStatus(),data:null}:{status:p.EINVAL,data:null};const i=this.pathIndex.get(t);if(i===void 0)return{status:p.ENOENT,data:null};const s=this.readInode(i);return s.type!==m.SYMLINK?{status:p.EINVAL,data:null}:{status:0,data:this.readData(s.firstBlock,s.blockCount,s.size)}}link(t,e){t=this.normalizePath(t),e=this.normalizePath(e);const i=this.resolvePathComponents(t,!0);if(i===void 0)return{status:this.resolveFailureStatus()};const s=this.readInode(i);if(s.type===m.DIRECTORY)return{status:p.EPERM};if(this.pathIndex.has(e)||this.isImplicitDirectory(e))return{status:p.EEXIST};const n=this.ensureParent(e);if(n!==0)return{status:n};const r=this.takeParentHint(e),o=this.createLinkInode(e,i);return this.linkInodes.set(e,o),this.trackLinkPath(i,e),this.setPathIndex(e,i),this.pathIndexGen++,s.nlink=this.nameCount(i),s.ctime=Date.now(),this.writeInode(i,s),this.nameParent[o]=this.touchParentDir(e,s.ctime,r)+1,this.commitPending(),{status:0}}open(t,e,i,s=438){if(!t)return{status:p.ENOENT,data:null};const n=t.length>1&&(t.endsWith("/")||t.endsWith("/."));t=this.normalizePath(t);const r=(e&64)!==0,o=(e&512)!==0,a=(e&128)!==0;let h=this.resolvePathComponents(t,!0);if(n&&h!==void 0&&this.readInode(h).type!==m.DIRECTORY)return{status:p.ENOTDIR,data:null};if(h===void 0){const b=this.resolveDanglingLink(t);if(b===null)return{status:p.ELOOP,data:null};b!==t&&(t=b,h=this.resolvePathComponents(t,!0))}if(st.isWritable(e)&&(h!==void 0?this.readInode(h).type===m.DIRECTORY:this.isImplicitDirectory(t)))return{status:p.EISDIR,data:null};if(h===void 0){if(!r)return{status:this.resolveFailureStatus(),data:null};const b=this.ensureParent(t);if(b!==0)return{status:b,data:null};h=this.createInode(t,m.FILE,this.fileModeFor(s),0),this.commitPending()}else{if(a&&r)return{status:p.EEXIST,data:null};o&&this.truncate(t,0)}const I=this.nextFd++;this.fdTable.set(I,{tabId:i,inodeIdx:h,position:0,flags:e});const u=new Uint8Array(4);return new DataView(u.buffer).setUint32(0,I,!0),{status:0,data:u}}close(t){const e=this.fdTable.get(t);return e?(this.fdTable.delete(t),this.dropOrphan(e.inodeIdx),{status:0}):{status:p.EBADF}}isOpen(t){for(const e of this.fdTable.values())if(e.inodeIdx===t)return!0;return!1}dropOrphan(t){if(!this.orphans.has(t)||this.isOpen(t))return;const{firstBlock:e,blockCount:i}=this.readInode(t);this.orphans.delete(t),this.inodeCache.delete(t),this.nameParent[t]=0,t<this.freeInodeHint&&(this.freeInodeHint=t),this.freeBlockRange(e,i)}fread(t,e,i){const s=this.fdTable.get(t);if(!s)return{status:p.EBADF,data:null};if(!st.isReadable(s.flags))return{status:p.EBADF,data:null};const n=this.readInode(s.inodeIdx);if(n.type===m.DIRECTORY)return{status:p.EISDIR,data:null};const r=i??s.position,o=Math.min(e,n.size-r);if(o<=0)return{status:0,data:new Uint8Array(0)};const a=this.dataOffset+n.firstBlock*this.blockSize+r,h=new Uint8Array(o);return this.handle.read(h,{at:a}),i===null&&(s.position+=o),{status:0,data:h}}fwrite(t,e,i){const s=this.fdTable.get(t);if(!s)return{status:p.EBADF,data:null};if(!st.isWritable(s.flags))return{status:p.EBADF,data:null};const n=this.readInode(s.inodeIdx),o=(s.flags&1024)!==0?n.size:i??s.position,a=o+e.byteLength,h=Math.ceil(a/this.blockSize);let{firstBlock:I,blockCount:u}=n;const b=h>u?this.handle.getSize():1/0;h>u&&(I=this.copyToLargerRun(n,h),u=h),this.zeroFileRange(this.blockAt(I)+n.size,o-n.size,b),this.handle.write(e,{at:this.blockAt(I)+o}),this.setContents(s.inodeIdx,n,I,u,Math.max(n.size,a)),i===null&&(s.position=a),this.commitPending();const f=new Uint8Array(4);return new DataView(f.buffer).setUint32(0,e.byteLength,!0),{status:0,data:f}}fstat(t){const e=this.fdTable.get(t);return e?e.implicitPath?this.encodeImplicitDirStatResponse(e.implicitPath):this.encodeStatResponse(e.inodeIdx):{status:p.EBADF,data:null}}ftruncate(t,e=0){const i=this.fdTable.get(t);return i?st.isWritable(i.flags)?this.truncateInode(i.inodeIdx,e):{status:p.EINVAL}:{status:p.EBADF}}statfs(t="/"){if(!t)return{status:p.ENOENT,data:null};if(t=this.normalizePath(t),this.resolvePathComponents(t,!0)===void 0&&!this.isImplicitDirectory(t))return{status:this.resolveFailureStatus(),data:null};const e=new Set(this.pathIndex.values()).size+this.linkInodes.size,i=new Uint8Array(24),s=new DataView(i.buffer);return s.setUint32(0,X,!0),s.setUint32(4,this.blockSize,!0),s.setUint32(8,this.totalBlocks,!0),s.setUint32(12,this.freeBlocks,!0),s.setUint32(16,this.inodeCount,!0),s.setUint32(20,Math.max(0,this.inodeCount-e),!0),{status:0,data:i}}fsync(t){return t!==void 0&&!this.fdTable.has(t)?{status:p.EBADF}:(this.flush(),{status:0})}fchmod(t,e){const i=this.fdTable.get(t);if(!i)return{status:p.EBADF};if(i.implicitPath)return{status:0};const s=this.readInode(i.inodeIdx);return s.mode=s.mode&mt|e&4095,s.ctime=Date.now(),this.writeInode(i.inodeIdx,s),{status:0}}fchown(t,e,i){const s=this.fdTable.get(t);if(!s)return{status:p.EBADF};if(s.implicitPath)return{status:0};const n=this.readInode(s.inodeIdx);return n.uid=e,n.gid=i,n.ctime=Date.now(),this.writeInode(s.inodeIdx,n),{status:0}}futimes(t,e,i){const s=this.fdTable.get(t);if(!s)return{status:p.EBADF};if(s.implicitPath)return{status:0};const n=this.readInode(s.inodeIdx);return n.atime=e,n.mtime=i,n.ctime=Date.now(),this.writeInode(s.inodeIdx,n),{status:0}}opendir(t,e){t=this.normalizePath(t);const i=this.resolvePathComponents(t,!0);if(i===void 0){if(this.isImplicitDirectory(t)){const o=this.nextFd++;this.fdTable.set(o,{tabId:e,inodeIdx:-1,position:0,flags:0,implicitPath:t});const a=new Uint8Array(4);return new DataView(a.buffer).setUint32(0,o,!0),{status:0,data:a}}return{status:p.ENOENT,data:null}}if(this.readInode(i).type!==m.DIRECTORY)return{status:p.ENOTDIR,data:null};const n=this.nextFd++;this.fdTable.set(n,{tabId:e,inodeIdx:i,position:0,flags:0});const r=new Uint8Array(4);return new DataView(r.buffer).setUint32(0,n,!0),{status:0,data:r}}mkdtemp(t){const e=Math.random().toString(36).substring(2,8),i=this.normalizePath(t+e),s=i.substring(0,i.lastIndexOf("/"))||"/";return s!=="/"&&this.resolvePathComponents(s,!0)===void 0&&!this.isImplicitDirectory(s)?{status:p.ENOENT,data:null}:(this.createInode(i,m.DIRECTORY,this.dirModeFor(448),0),this.commitPending(),{status:0,data:$.encode(i)})}getDirectChildren(t){this.ensureChildIndex();const e=this.childIndex.get(t);if(!e)return[];const i=t==="/"?"/":t+"/",s=[];for(const n of e.keys()){const r=i+n;this.pathIndex.has(r)&&s.push(r)}return s.sort()}rebuildImplicitDirs(){if(this.implicitDirsGen===this.pathIndexGen)return;const t=Date.now(),e=this.implicitDirs;this.implicitDirs=new Map;for(const i of this.pathIndex.keys()){let s=i.length;for(;s=i.lastIndexOf("/",s-1),!(s<=0);){const n=i.substring(0,s);if(this.implicitDirs.has(n))break;this.pathIndex.has(n)||this.implicitDirs.set(n,e.get(n)??t)}}this.implicitDirsGen=this.pathIndexGen}isImplicitDirectory(t){return t==="/"?!1:!this.pathIndex.has(t)&&this.hasDescendants(t)}hasDescendants(t){return this.descCountGen<this.pathIndexGen&&this.rebuildDescCount(),(this.descCount.get(t)??0)>0}rebuildDescCount(){this.descCount.clear();for(const t of this.pathIndex.keys())this.bumpDescCount(t);this.descCountGen=this.pathIndexGen}setPathIndex(t,e){const i=this.pathIndex.has(t);this.pathIndex.set(t,e),i||(this.bumpDescCount(t),this.bumpChildIndex(t)),this.descCountGen=this.pathIndexGen+1,this.childIndexGen=this.pathIndexGen+1}deletePathIndex(t){const e=this.pathIndex.delete(t);return e&&(this.decDescCount(t),this.decChildIndex(t)),this.descCountGen=this.pathIndexGen+1,this.childIndexGen=this.pathIndexGen+1,e}bumpDescCount(t){let e=t.length;for(;e=t.lastIndexOf("/",e-1),!(e<=0);){const i=t.substring(0,e);this.descCount.set(i,(this.descCount.get(i)??0)+1)}}decDescCount(t){let e=t.length;for(;e=t.lastIndexOf("/",e-1),!(e<=0);){const i=t.substring(0,e),s=this.descCount.get(i);if(s===void 0)break;s<=1?this.descCount.delete(i):this.descCount.set(i,s-1)}}bumpChildIndex(t){if(t==="/"||t.length===0)return;let e="/",i=1,s=t.charCodeAt(0)===47;for(;i<=t.length;){let n=t.indexOf("/",i);n===-1&&(n=t.length);const r=t.substring(i,n);if(r.length>0){let o=this.childIndex.get(e);o||(o=new Map,this.childIndex.set(e,o)),o.set(r,(o.get(r)??0)+1),e=s?t.substring(0,n):e==="/"?"/"+r:e+"/"+r}else s=!1;i=n+1}}decChildIndex(t){if(t==="/"||t.length===0)return;let e="/",i=1,s=t.charCodeAt(0)===47;for(;i<=t.length;){let n=t.indexOf("/",i);n===-1&&(n=t.length);const r=t.substring(i,n);if(r.length>0){const o=this.childIndex.get(e);if(!o)break;const a=o.get(r);if(a===void 0)break;a<=1?(o.delete(r),o.size===0&&this.childIndex.delete(e)):o.set(r,a-1),e=s?t.substring(0,n):e==="/"?"/"+r:e+"/"+r}else s=!1;i=n+1}}ensureChildIndex(){if(!(this.childIndexGen>=this.pathIndexGen)){this.childIndex.clear();for(const t of this.pathIndex.keys())this.bumpChildIndex(t);this.childIndexGen=this.pathIndexGen}}countSubdirectories(t){this.ensureChildIndex();const e=this.childIndex.get(t);if(!e)return 0;const i=t==="/"?"/":t+"/";let s=0;for(const n of e.keys()){const r=this.pathIndex.get(i+n);(r===void 0||this.readInode(r).type===m.DIRECTORY)&&s++}return s}getDirectChildrenWithImplicit(t){this.ensureChildIndex();const e=this.childIndex.get(t);if(!e)return[];const i=t==="/"?"/":t+"/",s=[];for(const n of e.keys()){const r=i+n;s.push({path:r,type:this.pathIndex.has(r)?"real":"implicit"})}return s.sort((n,r)=>n.path<r.path?-1:n.path>r.path?1:0),s}encodeImplicitDirStatResponse(t){this.rebuildImplicitDirs();const e=this.implicitDirs.get(t)??Date.now(),i=ft&~(this.umask&511),s=2+this.countSubdirectories(t),n=new Uint8Array(53),r=new DataView(n.buffer);return r.setUint8(0,m.DIRECTORY),r.setUint32(1,i,!0),r.setFloat64(5,0,!0),r.setFloat64(13,e,!0),r.setFloat64(21,e,!0),r.setFloat64(29,e,!0),r.setUint32(37,this.processUid,!0),r.setUint32(41,this.processGid,!0),r.setUint32(45,0,!0),r.setUint32(49,s,!0),{status:0,data:n}}getAllDescendants(t){const e=t==="/"?"/":t+"/",i=[];for(const s of this.pathIndex.keys())s!==t&&s.startsWith(e)&&i.push(s);return i.sort((s,n)=>{const r=s.split("/").length;return n.split("/").length-r})}ensureParent(t){const e=t.lastIndexOf("/");if(e<=0)return 0;const i=t.substring(0,e),s=this.pathIndex.get(i);return s===void 0?this.isImplicitDirectory(i)?0:p.ENOENT:this.readInode(s).type!==m.DIRECTORY?p.ENOTDIR:(this.parentHintPath=t,this.parentHintIdx=s,this.parentHintGen=this.pathIndexGen,0)}cleanupTab(t){for(const[e,i]of this.fdTable)i.tabId===t&&this.close(e)}getAllFiles(){const t=[];for(const[e,i]of this.pathIndex)t.push({path:e,idx:i});return t}getPathForFd(t){const e=this.fdTable.get(t);if(!e||this.orphans.has(e.inodeIdx))return null;const i=this.readInode(e.inodeIdx);return this.readPath(i.pathOffset,i.pathLength)}getInodeData(t){const e=this.readInode(t),i=e.size>0?this.readData(e.firstBlock,e.blockCount,e.size):new Uint8Array(0);return{type:e.type,data:i,mtime:e.mtime}}exportAll(){const t=[];for(const[e,i]of this.pathIndex){const s=this.readInode(i);let n=null;(s.type===m.FILE||s.type===m.SYMLINK)&&(n=s.size>0?this.readData(s.firstBlock,s.blockCount,s.size):new Uint8Array(0)),t.push({path:e,type:s.type,data:n,mode:s.mode,mtime:s.mtime})}return t.sort((e,i)=>e.type===m.DIRECTORY&&i.type!==m.DIRECTORY?-1:e.type!==m.DIRECTORY&&i.type===m.DIRECTORY?1:e.path.localeCompare(i.path)),t}flush(){this.writeBack(),this.handle.flush()}};self.onmessage=async l=>{try{const t=l.data;if(t.type==="repair")self.postMessage(await ie(t.root));else if(t.type==="load")self.postMessage(await ne(t.root));else throw new Error(`Unknown message type: ${t.type}`)}catch(t){self.postMessage({error:t.message||String(t)})}};async function Mt(l){let t=await navigator.storage.getDirectory();if(l&&l!=="/")for(const e of l.split("/").filter(Boolean))t=await t.getDirectoryHandle(e,{create:!0});return t}async function _t(l,t,e){const i=[];for await(const[s,n]of l.entries()){if(t===""&&e.has(s))continue;const r=t?`${t}/${s}`:`/${s}`;if(n.kind==="directory"){i.push({path:r,type:"directory"});const o=await _t(n,r,e);i.push(...o)}else{const a=await(await n.getFile()).arrayBuffer();i.push({path:r,type:"file",data:a})}}return i}async function J(l){try{await l.removeEntry(".vfs.bin.tmp")}catch{}}async function ee(l){const t=await l.createSyncAccessHandle();try{new Et().init(t)}finally{t.close()}}async function kt(l,t){await ee(t);const e=await l.getFileHandle(".vfs.bin",{create:!0}),i=await t.createSyncAccessHandle(),s=await e.createSyncAccessHandle();try{const n=i.getSize();s.write(new Uint8Array(d.SIZE),{at:0}),s.flush(),j(s,n);const r=1024*1024,o=new Uint8Array(r);for(let h=d.SIZE;h<n;){const I=i.read(o,{at:h});if(I<=0)throw new Error(`read of the repaired volume stopped at ${h} of ${n} bytes`);s.write(I<r?o.subarray(0,I):o,{at:h}),h+=I}s.flush();const a=new Uint8Array(d.SIZE);i.read(a,{at:0}),s.write(a,{at:0}),s.flush()}finally{s.close(),i.close()}try{await l.removeEntry(".vfs.bin.tmp")}catch{}}async function se(l){let t,e;try{t=await l.getFileHandle(".vfs.bin.tmp"),e=await l.getFileHandle(".vfs.bin")}catch{return}const i=await e.createSyncAccessHandle(),s=new Uint8Array(d.SIZE);try{if(i.getSize()<d.SIZE)return;i.read(s,{at:0})}finally{i.close()}if(!s.some(n=>n!==0))try{await kt(l,t)}catch{}}async function ie(l){const t=await Mt(l);await se(t),await J(t);const e=await t.getFileHandle(".vfs.bin"),i=await e.createSyncAccessHandle();try{Pt(i)}finally{i.close()}const s=await e.getFile(),n=new Uint8Array(await s.arrayBuffer()),r=n.byteLength;if(r<d.SIZE)throw new Error(`VFS file too small to repair (${r} bytes)`);const o=new DataView(n.buffer);let a,h,I,u,b,f,E,O;const y=o.getUint32(d.MAGIC,!0),R=o.getUint32(d.VERSION,!0),D=o.getUint32(d.CRC32,!0),U=D===0||et(n,0,d.CRC32)===D;if(y===X&&R===tt&&U){if(a=o.getUint32(d.INODE_COUNT,!0),h=o.getUint32(d.BLOCK_SIZE,!0),I=o.getUint32(d.TOTAL_BLOCKS,!0),u=o.getFloat64(d.INODE_OFFSET,!0),b=o.getFloat64(d.PATH_OFFSET,!0),f=o.getFloat64(d.DATA_OFFSET,!0),E=o.getFloat64(d.BITMAP_OFFSET,!0),O=E-b,h===0||(h&h-1)!==0||a===0||u>=r||b>=r||f>=r||O<=0){const g=rt(V,H,Y);a=V,h=H,I=Y,u=g.inodeTableOffset,b=g.pathTableOffset,f=g.dataOffset,E=g.bitmapOffset,O=E-b}}else{const g=rt(V,H,Y);a=V,h=H,I=Y,u=g.inodeTableOffset,b=g.pathTableOffset,f=g.dataOffset,E=g.bitmapOffset,O=E-b}const z=new TextDecoder("utf-8",{fatal:!0}),L=[],P=[],K=new Map,G=new Map,Q=[];let x=0;const it=Math.min(a,Math.floor((r-u)/S));for(let g=0;g<it;g++){const C=u+g*S;if(C+S>r)break;const v=n[C+T.TYPE];if(v<m.FILE||v>m.HARDLINK)continue;const B=new DataView(n.buffer,C,S),k=B.getUint32(T.PATH_OFFSET,!0),A=B.getUint16(T.PATH_LENGTH,!0),N=B.getFloat64(T.SIZE,!0),nt=B.getUint32(T.FIRST_BLOCK,!0),lt=b+k;let M=null;if(A>0&&A<=4096&&lt+A<=r&&k+A<=O)try{const dt=z.decode(n.subarray(lt,lt+A));dt.startsWith("/")&&!dt.includes("\\0")&&(M=dt)}catch{}if(v===m.HARDLINK){if(M===null){x++;continue}P.push({path:M,targetIdx:nt});continue}if(v===m.DIRECTORY){if(M===null){x++;continue}K.set(g,{path:M,type:v,size:0}),L.push({path:M,type:v,dataOffset:0,dataSize:0,contentLost:!1});continue}if(N<0||N>r||!isFinite(N)){x++;continue}const Ot=B.getUint32(T.BLOCK_COUNT,!0),wt=f+nt*h,St=wt+N>r||nt>=I||Ot>0&&nt+Ot>I,ct=St?{dataOffset:0,dataSize:0,contentLost:!0}:{dataOffset:wt,dataSize:N,contentLost:!1};if(M===null){G.set(g,{type:v,...ct});continue}St&&x++,K.set(g,{path:M,type:v,size:ct.dataSize}),L.push({path:M,type:v,...ct})}for(const[g,C]of G){const v=P.findIndex(k=>k.targetIdx===g);if(v===-1){x++;continue}const[B]=P.splice(v,1);C.contentLost&&x++,K.set(g,{path:B.path,type:C.type,size:C.dataSize}),L.push({path:B.path,type:C.type,dataOffset:C.dataOffset,dataSize:C.dataSize,contentLost:C.contentLost})}const Z=await t.getFileHandle(".vfs.bin.tmp",{create:!0}),q=await Z.createSyncAccessHandle();let W=!1,c=0;const w=5;try{const g=new Et;g.init(q);const C=L.filter(k=>k.type===m.DIRECTORY&&k.path!=="/").sort((k,A)=>k.path.localeCompare(A.path)),v=L.filter(k=>k.type===m.FILE),B=L.filter(k=>k.type===m.SYMLINK);for(const k of C)if(g.mkdir(k.path,1,493).status!==0&&(c++,x++,c>=w))throw new Error(`Repair aborted: too many critical errors (${c} mkdir failures)`);for(const k of v){const A=k.dataSize>0?n.subarray(k.dataOffset,k.dataOffset+k.dataSize):new Uint8Array(0);g.write(k.path,A).status!==0&&x++}for(const k of B){if(k.dataSize===0&&k.contentLost){x++;continue}const A=k.dataSize>0?n.subarray(k.dataOffset,k.dataOffset+k.dataSize):new Uint8Array(0);let N;try{N=z.decode(A)}catch{x++;continue}if(N.length===0||N.includes("\\0")){x++;continue}g.symlink(N,k.path).status!==0&&x++}for(const k of P){const A=K.get(k.targetIdx);if(!A){x++;continue}g.link(A.path,k.path).status!==0?x++:Q.push({path:k.path,size:A.size})}g.flush(),W=!0}finally{q.close(),W||await J(t)}try{await kt(t,Z)}catch(g){throw await J(t),new Error(`Repair built a VFS but verification failed: ${g.message}`)}const F=L.filter(g=>g.path!=="/").map(g=>({path:g.path,type:g.type===m.FILE?"file":g.type===m.DIRECTORY?"directory":"symlink",size:g.dataSize,contentLost:g.contentLost})).concat(Q.map(g=>({path:g.path,type:"file",size:g.size,contentLost:!1})));return{recovered:F.length,lost:x,entries:F}}async function ne(l){const t=await Mt(l);await J(t);const e=await _t(t,"",new Set([".vfs.bin",".vfs.bin.tmp"])),i=await t.getFileHandle(".vfs.bin.tmp",{create:!0}),s=await i.createSyncAccessHandle();let n=!1,r=0,o=0;try{const a=new Et;a.init(s);const h=e.filter(u=>u.type==="directory").sort((u,b)=>u.path.localeCompare(b.path));for(const u of h)a.mkdir(u.path,1,493).status===0&&o++;const I=e.filter(u=>u.type==="file");for(const u of I)a.write(u.path,new Uint8Array(u.data??new ArrayBuffer(0))).status===0&&r++;a.flush(),n=!0}finally{s.close(),n||await J(t)}try{await kt(t,i)}catch(a){throw await J(t),new Error(`Load built a VFS but verification failed: ${a.message}`)}return{files:r,directories:o}}\n';

// src/vfs/crc32.ts
var TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();
function crc32(bytes, start = 0, end = bytes.byteLength) {
  let crc = 4294967295;
  for (let i = start; i < end; i++) {
    crc = TABLE[(crc ^ bytes[i]) & 255] ^ crc >>> 8;
  }
  return (crc ^ 4294967295) >>> 0;
}

// src/vfs/file-size.ts
var growth = { truncateUpTo: 960 * 1024 * 1024 };
function setFileSize(handle, size) {
  if (size <= growth.truncateUpTo) return handle.truncate(size);
  const now2 = handle.getSize();
  if (size < now2) {
    handle.truncate(size);
  } else if (size > now2) {
    const written = handle.write(new Uint8Array(1), { at: size - 1 });
    if (written !== 1) throw new Error(`ENOSPC: the file did not grow from ${now2} to ${size} bytes`);
  }
}

// src/vfs/reconcile.ts
function setBits(bitmap, start, count) {
  let fresh = 0;
  for (let i = start; i < start + count; i++) {
    const bit = 1 << (i & 7);
    if (!(bitmap[i >>> 3] & bit)) {
      bitmap[i >>> 3] |= bit;
      fresh++;
    }
  }
  return fresh;
}
function clearBits(bitmap, start, count) {
  let freed = 0;
  for (let i = start; i < start + count; i++) {
    const bit = 1 << (i & 7);
    if (bitmap[i >>> 3] & bit) {
      bitmap[i >>> 3] &= ~bit;
      freed++;
    }
  }
  return freed;
}
function pathTableExtent(table, inodeCount, pathTableSize) {
  let extent = 0;
  for (let off = 0; off < inodeCount * INODE_SIZE; off += INODE_SIZE) {
    if (table.getUint8(off + INODE.TYPE) === INODE_TYPE.FREE) continue;
    const end = table.getUint32(off + INODE.PATH_OFFSET, true) + table.getUint16(off + INODE.PATH_LENGTH, true);
    if (end > extent && end <= pathTableSize) extent = end;
  }
  return extent;
}
function reconcile(table, paths, geometry) {
  const view = new DataView(table.buffer, table.byteOffset, table.byteLength);
  const strict = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  const names = /* @__PURE__ */ new Map();
  const changed = [];
  const moves = [];
  const repairs = [];
  const replaced = [];
  const nameless = /* @__PURE__ */ new Set();
  const links = [];
  const setAside = /* @__PURE__ */ new Set();
  let { totalBlocks } = geometry;
  const at = (slot) => slot * INODE_SIZE;
  const typeOf = (slot) => view.getUint8(at(slot) + INODE.TYPE);
  const pathOffset = (slot) => view.getUint32(at(slot) + INODE.PATH_OFFSET, true);
  const target = (slot) => view.getUint32(at(slot) + INODE.LINK_TARGET, true);
  const firstBlock = (slot) => view.getUint32(at(slot) + INODE.FIRST_BLOCK, true);
  const blockCount = (slot) => view.getUint32(at(slot) + INODE.BLOCK_COUNT, true);
  const holdsData = (slot) => typeOf(slot) === INODE_TYPE.FILE || typeOf(slot) === INODE_TYPE.SYMLINK;
  const pathAt = (offset, length) => {
    if (length === 0 || offset + length > paths.length) return null;
    try {
      const path = strict.decode(paths.subarray(offset, offset + length));
      return path.charCodeAt(0) === 47 && !path.includes("\0") ? path : null;
    } catch {
      return null;
    }
  };
  const free = (slot) => {
    view.setUint8(at(slot) + INODE.TYPE, INODE_TYPE.FREE);
    changed.push(slot);
  };
  const leaveOut = (slot, why) => {
    setAside.add(slot);
    view.setUint8(at(slot) + INODE.FLAGS, INODE_FLAG_LEFT_OUT);
    changed.push(slot);
    repairs.push(`inode ${slot} left out (${why}); the rest of the volume is unaffected`);
  };
  for (let slot = 0; slot < table.length / INODE_SIZE; slot++) {
    const type = typeOf(slot);
    if (type === INODE_TYPE.FREE) continue;
    if (view.getUint8(at(slot) + INODE.FLAGS) === INODE_FLAG_LEFT_OUT) {
      setAside.add(slot);
      continue;
    }
    if (type > INODE_TYPE.HARDLINK) {
      leaveOut(slot, `unknown type ${type}`);
      continue;
    }
    if (holdsData(slot)) {
      const count = blockCount(slot);
      if (count > 0 && firstBlock(slot) + count > geometry.blocksInFile) {
        leaveOut(slot, `its blocks ${firstBlock(slot)}+${count} are past the end of the file`);
        continue;
      }
      const size = view.getFloat64(at(slot) + INODE.SIZE, true);
      if (!(size >= 0 && size <= count * geometry.blockSize)) {
        leaveOut(slot, `size ${size} in ${count} block(s)`);
        continue;
      }
    }
    const length = view.getUint16(at(slot) + INODE.PATH_LENGTH, true);
    const path = pathAt(pathOffset(slot), length);
    if (path === null) {
      if (holdsData(slot)) nameless.add(slot);
      else leaveOut(slot, "its name cannot be read");
      continue;
    }
    if (pathOffset(slot) + length > geometry.pathTableUsed) {
      repairs.push(`"${path}" was complete but not counted yet`);
    }
    if (type === INODE_TYPE.HARDLINK) links.push(slot);
    const other = names.get(path);
    if (other === void 0) {
      names.set(path, slot);
      continue;
    }
    const newer = pathOffset(slot) > pathOffset(other) || pathOffset(slot) === pathOffset(other) && typeOf(other) === INODE_TYPE.HARDLINK ? slot : other;
    names.set(path, newer);
    replaced.push(newer === slot ? other : slot);
    repairs.push(`"${path}": the entry it replaced was still there`);
  }
  const dropped = new Set(replaced);
  const linksTo = /* @__PURE__ */ new Map();
  for (const link2 of links) {
    if (dropped.has(link2)) continue;
    const to = target(link2);
    const known = linksTo.get(to);
    if (known) known.push(link2);
    else linksTo.set(to, [link2]);
  }
  const adoptLinkName = (slot) => {
    const link2 = linksTo.get(slot)?.shift();
    if (link2 === void 0) return false;
    const path = pathAt(pathOffset(link2), view.getUint16(at(link2) + INODE.PATH_LENGTH, true));
    view.setUint32(at(slot) + INODE.PATH_OFFSET, pathOffset(link2), true);
    view.setUint16(at(slot) + INODE.PATH_LENGTH, view.getUint16(at(link2) + INODE.PATH_LENGTH, true), true);
    changed.push(slot);
    free(link2);
    names.set(path, slot);
    return true;
  };
  for (const slot of replaced) {
    if (typeOf(slot) === INODE_TYPE.HARDLINK || !adoptLinkName(slot)) free(slot);
  }
  for (const slot of nameless) {
    if (adoptLinkName(slot)) repairs.push(`inode ${slot} had lost its name and goes by that of its hard link`);
    else leaveOut(slot, "its name cannot be read");
  }
  for (const [to, entries] of linksTo) {
    if (entries.length === 0) continue;
    if (at(to) < table.length && holdsData(to) && !setAside.has(to)) continue;
    for (const link2 of entries) {
      for (const [path, slot] of names) if (slot === link2) {
        names.delete(path);
        break;
      }
      leaveOut(link2, `a hard link to inode ${to}, which is not there`);
    }
  }
  for (const [path, slot] of names) {
    const length = view.getUint16(at(slot) + INODE.MOVED_FROM_LENGTH, true);
    if (typeOf(slot) !== INODE_TYPE.DIRECTORY || length === 0) continue;
    const from = pathAt(view.getUint32(at(slot) + INODE.MOVED_FROM, true), length);
    if (from === null) continue;
    moves.push({ slot, from, to: path });
    repairs.push(`the rename of "${from}" to "${path}" was carried through`);
  }
  if (totalBlocks > geometry.blocksInFile) {
    repairs.push(`the superblock counts ${totalBlocks} blocks and the file has ${geometry.blocksInFile}`);
    totalBlocks = geometry.blocksInFile;
  }
  const inUse = [...new Set(names.values())].filter(holdsData);
  const reserved = [...setAside].filter((slot) => typeOf(slot) !== INODE_TYPE.DIRECTORY && typeOf(slot) !== INODE_TYPE.HARDLINK && firstBlock(slot) + blockCount(slot) <= geometry.blocksInFile);
  for (const slot of [...inUse, ...reserved]) totalBlocks = Math.max(totalBlocks, firstBlock(slot) + blockCount(slot));
  const bitmap = new Uint8Array(Math.ceil(totalBlocks / 8));
  const sharing = [];
  let usedBlocks = 0;
  for (const slot of inUse) {
    const fresh = setBits(bitmap, firstBlock(slot), blockCount(slot));
    if (fresh < blockCount(slot)) sharing.push(slot);
    usedBlocks += fresh;
  }
  for (const slot of reserved) usedBlocks += setBits(bitmap, firstBlock(slot), blockCount(slot));
  return { names, changed, moves, sharing, totalBlocks, bitmap, usedBlocks, repairs };
}

// src/vfs/table-growth.ts
var COPY_CHUNK = 4 * 1024 * 1024;
var MAX_STEPS = 32;
function worthwhileGrowth(wanted, moving) {
  return Math.max(wanted, Math.ceil(moving / MAX_STEPS));
}
function seal(sb, view) {
  view.setUint32(SUPERBLOCK.CRC32, crc32(sb, 0, SUPERBLOCK.CRC32), true);
}
function copyWithin(handle, from, to, length) {
  const scratch = new Uint8Array(Math.min(COPY_CHUNK, length));
  for (let done = 0; done < length; ) {
    const n = Math.min(scratch.length, length - done);
    const piece = n < scratch.length ? scratch.subarray(0, n) : scratch;
    handle.read(piece, { at: from + done });
    handle.write(piece, { at: to + done });
    done += n;
  }
}
function growTable(handle, table, growth2) {
  const sb = new Uint8Array(SUPERBLOCK.SIZE);
  handle.read(sb, { at: 0 });
  const view = new DataView(sb.buffer);
  const { from, end } = movingPart(view, table);
  if (handle.getSize() < end + growth2) {
    setFileSize(handle, end + growth2);
    handle.flush();
  }
  view.setUint32(SUPERBLOCK.VERSION, table === "inodes" ? VFS_VERSION_GROWING_INODES : VFS_VERSION_GROWING_PATHS, true);
  view.setFloat64(SUPERBLOCK.INODE_OFFSET, growth2, true);
  view.setFloat64(SUPERBLOCK.PATH_OFFSET, end - from, true);
  seal(sb, view);
  handle.write(sb, { at: 0 });
  carryOn(handle, sb, view, table);
}
function finishTableGrowth(handle) {
  const sb = new Uint8Array(SUPERBLOCK.SIZE);
  if (handle.read(sb, { at: 0 }) < SUPERBLOCK.SIZE) return false;
  const view = new DataView(sb.buffer);
  const version = view.getUint32(SUPERBLOCK.VERSION, true);
  if (version !== VFS_VERSION_GROWING_INODES && version !== VFS_VERSION_GROWING_PATHS) return false;
  if (crc32(sb, 0, SUPERBLOCK.CRC32) !== view.getUint32(SUPERBLOCK.CRC32, true)) return false;
  const table = version === VFS_VERSION_GROWING_INODES ? "inodes" : "paths";
  const { from, end } = movingPart(view, table);
  const growth2 = view.getFloat64(SUPERBLOCK.INODE_OFFSET, true);
  const remaining = view.getFloat64(SUPERBLOCK.PATH_OFFSET, true);
  if (!(growth2 > 0) || !(remaining >= 0 && remaining <= end - from) || handle.getSize() < end + growth2) {
    throw new Error(`Corrupt VFS: unusable record of a growing ${table} table (growth=${growth2}, remaining=${remaining})`);
  }
  carryOn(handle, sb, view, table);
  return true;
}
function movingPart(view, table) {
  const from = table === "inodes" ? SUPERBLOCK.SIZE + view.getUint32(SUPERBLOCK.INODE_COUNT, true) * INODE_SIZE : view.getFloat64(SUPERBLOCK.BITMAP_OFFSET, true);
  const end = view.getFloat64(SUPERBLOCK.DATA_OFFSET, true) + view.getUint32(SUPERBLOCK.TOTAL_BLOCKS, true) * view.getUint32(SUPERBLOCK.BLOCK_SIZE, true);
  return { from, end };
}
function carryOn(handle, sb, view, table) {
  const { from } = movingPart(view, table);
  const growth2 = view.getFloat64(SUPERBLOCK.INODE_OFFSET, true);
  let remaining = view.getFloat64(SUPERBLOCK.PATH_OFFSET, true);
  while (remaining > 0) {
    const step = Math.min(growth2, remaining);
    remaining -= step;
    copyWithin(handle, from + remaining, from + remaining + growth2, step);
    handle.flush();
    view.setFloat64(SUPERBLOCK.PATH_OFFSET, remaining, true);
    seal(sb, view);
    handle.write(sb, { at: 0 });
    handle.flush();
  }
  let inodeCount = view.getUint32(SUPERBLOCK.INODE_COUNT, true);
  if (table === "inodes") {
    const zeros = new Uint8Array(Math.min(COPY_CHUNK, growth2));
    for (let done = 0; done < growth2; done += zeros.length) {
      handle.write(zeros.subarray(0, Math.min(zeros.length, growth2 - done)), { at: from + done });
    }
    handle.flush();
    inodeCount += growth2 / INODE_SIZE;
  }
  view.setUint32(SUPERBLOCK.VERSION, VFS_VERSION, true);
  view.setUint32(SUPERBLOCK.INODE_COUNT, inodeCount, true);
  view.setFloat64(SUPERBLOCK.INODE_OFFSET, SUPERBLOCK.SIZE, true);
  view.setFloat64(SUPERBLOCK.PATH_OFFSET, SUPERBLOCK.SIZE + inodeCount * INODE_SIZE, true);
  view.setFloat64(SUPERBLOCK.BITMAP_OFFSET, view.getFloat64(SUPERBLOCK.BITMAP_OFFSET, true) + growth2, true);
  view.setFloat64(SUPERBLOCK.DATA_OFFSET, view.getFloat64(SUPERBLOCK.DATA_OFFSET, true) + growth2, true);
  seal(sb, view);
  handle.write(sb, { at: 0 });
  handle.flush();
}

// src/vfs/engine.ts
var encoder10 = new TextEncoder();
var PREGROW_HEADROOM_BLOCKS = 16384;
var PREGROW_REFUSED_MS = 3e4;
var decoder8 = new TextDecoder();
var DIR_TIMES_PERSIST_MS = 1e3;
function samePrefix(a, b, n) {
  for (let i = 0; i < n; i++) if (a.charCodeAt(i) !== b.charCodeAt(i)) return false;
  return true;
}
function isUnder(child, parent) {
  return parent === "/" ? child !== "/" : child.startsWith(parent + "/");
}
function decodeInode(v, at) {
  return {
    type: v.getUint8(at + INODE.TYPE),
    pathOffset: v.getUint32(at + INODE.PATH_OFFSET, true),
    pathLength: v.getUint16(at + INODE.PATH_LENGTH, true),
    nlink: v.getUint16(at + INODE.NLINK, true) || 1,
    mode: v.getUint32(at + INODE.MODE, true),
    size: v.getFloat64(at + INODE.SIZE, true),
    firstBlock: v.getUint32(at + INODE.FIRST_BLOCK, true),
    blockCount: v.getUint32(at + INODE.BLOCK_COUNT, true),
    mtime: v.getFloat64(at + INODE.MTIME, true),
    ctime: v.getFloat64(at + INODE.CTIME, true),
    atime: v.getFloat64(at + INODE.ATIME, true),
    uid: v.getUint32(at + INODE.UID, true),
    gid: v.getUint32(at + INODE.GID, true)
  };
}
var BITMAP_WRITE_SPAN = 4096;
var RESERVED_BITMAP_BYTES = 64;
var RESERVED_PATH_BYTES = 4096;
var REPAIRS_NAMED = 20;
var VFSEngine = class _VFSEngine {
  handle;
  pathIndex = /* @__PURE__ */ new Map();
  // path → inode index
  inodeCount = 0;
  blockSize = DEFAULT_BLOCK_SIZE;
  totalBlocks = 0;
  freeBlocks = 0;
  inodeTableOffset = 0;
  pathTableOffset = 0;
  pathTableUsed = 0;
  pathTableSize = 0;
  bitmapOffset = 0;
  dataOffset = 0;
  umask = DEFAULT_UMASK;
  processUid = 0;
  processGid = 0;
  strictPermissions = false;
  debug = false;
  // File descriptor table
  fdTable = /* @__PURE__ */ new Map();
  nextFd = 3;
  // 0=stdin, 1=stdout, 2=stderr reserved
  /**
   * Inodes whose last name is gone while a descriptor still has them open. As on any unix they go on
   * working through it: the slot and the blocks stay taken, in memory only, until it is closed. On
   * disk they are free at once, so a tab that goes away first leaves nothing behind.
   */
  orphans = /* @__PURE__ */ new Set();
  /**
   * Whether an fd's open flags permit reading / writing.
   *
   * The low two bits of the flags are the access mode (O_RDONLY=0, O_WRONLY=1, O_RDWR=2). These
   * were not enforced: reading from a descriptor opened `'w'` returned 0 bytes instead of EBADF,
   * and writing through one opened `'r'` succeeded. Both are errors in Node, and code that
   * relies on the error to detect a mis-opened file saw silence instead. Found by the fd fuzzer.
   */
  static isReadable(flags) {
    const mode = flags & 3;
    return mode === 0 || mode === 2;
  }
  static isWritable(flags) {
    const mode = flags & 3;
    return mode === 1 || mode === 2;
  }
  // Reusable buffers to avoid allocations
  inodeBuf = new Uint8Array(INODE_SIZE);
  inodeView = new DataView(this.inodeBuf.buffer);
  // Directory mtime/ctime changes are applied to the cached inode at once (so stat is always right)
  // and written to disk in batches: at most once per DIR_TIMES_PERSIST_MS from commitPending, and
  // always on flush(). A burst of creates in one directory therefore costs no extra I/O per create.
  // MTIME and CTIME are adjacent in the inode record, so each directory is one 16-byte write.
  dirTimesDirty = /* @__PURE__ */ new Set();
  dirTimesPersistedAt = 0;
  dirTimesLatest = 0;
  // time of the latest pending change, so commitPending needs no clock read
  // ensureParent's lookup, reused by createInode when nothing in the namespace changed since.
  parentHintPath = null;
  parentHintIdx = -1;
  parentHintGen = -1;
  dirTimesBuf = new Uint8Array(16);
  dirTimesView = new DataView(this.dirTimesBuf.buffer);
  // Inode slot → (inode index of the directory holding that name) + 1; 0 = not known. The slot is
  // the one owning the name: the inode itself, or the hard-link record for a link name. Lets
  // unlink/rename stamp the parent directory without a path lookup. In memory only: filled as names
  // are created or moved, cleared when a slot is freed; an unknown entry falls back to a lookup.
  nameParent = new Int32Array(0);
  // In-memory inode cache — eliminates disk reads for hot inodes
  inodeCache = /* @__PURE__ */ new Map();
  superblockBuf = new Uint8Array(SUPERBLOCK.SIZE);
  superblockView = new DataView(this.superblockBuf.buffer);
  // In-memory bitmap cache — eliminates bitmap reads from OPFS
  bitmap = null;
  bitmapDirtyLo = Infinity;
  // lowest dirty byte index
  bitmapDirtyHi = -1;
  // highest dirty byte index (inclusive)
  /** The layout changed. A changed free count alone does not need writing at once. */
  superblockDirty = false;
  freeBlocksOnDisk = 0;
  /** PATH_USED as the disk has it: at least what any inode on disk refers to. */
  pathUsedOnDisk = 0;
  /** Bitmap bytes [lo, hi) that are all ones on disk, whatever memory says. Always within the dirty range. */
  reservedLo = 0;
  reservedHi = 0;
  /** Bitmap bytes holding blocks allocated since commitAllocations last ran (inclusive). */
  allocatedLo = Infinity;
  allocatedHi = -1;
  // Free inode hint — skip O(n) scan
  freeInodeHint = 0;
  // Implicit directory support — tracks all directory prefixes implied by file paths.
  // Rebuilt lazily when pathIndex changes (tracked via generation counter).
  // Map value is the stable timestamp (ms since epoch) assigned when the implicit
  // dir was first discovered, so that stat() returns consistent mtime/ctime/atime
  // across repeated calls.
  implicitDirs = /* @__PURE__ */ new Map();
  implicitDirsGen = -1;
  // generation when implicitDirs was last rebuilt
  pathIndexGen = 0;
  // bumped on every pathIndex mutation
  // Incrementally maintained "number of pathIndex entries that have this
  // path as a strict ancestor" map. Lets `isImplicitDirectory` answer in
  // O(1) — an implicit dir P is exactly !pathIndex.has(P) && descCount[P] > 0.
  // Without this, every `isImplicitDirectory` call triggered an O(N×depth)
  // rebuild of `implicitDirs`, and the 3.0.49 fix put one of those calls on
  // the hot path of every fresh write/symlink/link/copy — making batch
  // writes O(N²) on total path count.
  descCount = /* @__PURE__ */ new Map();
  // descCount is in sync with pathIndex iff descCountGen >= pathIndexGen.
  // Helpers `setPathIndex`/`deletePathIndex` keep them in sync. Code that
  // mutates `pathIndex` directly (only test scaffolding does this in
  // practice — see the implicit-directory tests in vfs-engine.test.ts)
  // bumps `pathIndexGen` without going through the helpers, which leaves
  // descCount stale; `isImplicitDirectory` notices the mismatch and
  // recomputes descCount on demand.
  descCountGen = 0;
  // Incrementally maintained directory-children index: parent dir path →
  // (child name → number of pathIndex entries whose path passes through
  // parent/name). Lets getDirectChildren / getDirectChildrenWithImplicit
  // answer in O(children) instead of scanning every path in the volume,
  // which made readdir and directory-stat O(total files) per call.
  // A child name with refcount > 0 but no pathIndex entry of its own is an
  // implicit directory. Same staleness contract as descCount: in sync iff
  // childIndexGen >= pathIndexGen, rebuilt from scratch on demand when test
  // scaffolding mutates pathIndex directly.
  childIndex = /* @__PURE__ */ new Map();
  childIndexGen = 0;
  // ---- Hard links ----
  //
  // A hard link is a second NAME for an existing inode, stored on disk as its own
  // INODE_TYPE.HARDLINK entry holding that name plus the target's inode index. The
  // path index maps the link's path straight to the TARGET inode, so read, write,
  // stat, truncate and every other path operation reach one shared inode with no
  // special-casing anywhere. These two maps hold the part the path index cannot
  // express — which names are links, and which inode owns which name:
  //
  //   linkInodes        link path → the HARDLINK inode that owns that directory entry
  //   linkPathsByTarget target idx → every link path pointing at it
  //
  // Both are rebuilt from the inode table in `rebuildIndex`, which is what makes the
  // second name survive a reload. An earlier attempt registered the extra name only
  // in `pathIndex`; since the index is rebuilt by scanning inodes, and an inode
  // stores exactly one path, that name silently disappeared on the next mount.
  linkInodes = /* @__PURE__ */ new Map();
  linkPathsByTarget = /* @__PURE__ */ new Map();
  /** Where the next block search resumes — see allocateBlocks. Reset on mount/format. */
  allocCursor = 0;
  /**
   * Set when path resolution gave up because a symlink chain exceeded MAX_SYMLINK_DEPTH.
   *
   * The resolvers return `undefined` for both "not there" and "went in circles", which every
   * caller then reported as ENOENT — so a symlink pointing at itself looked like a missing file
   * instead of the ELOOP Node reports. Reset at the start of every top-level resolve and read
   * immediately after, via `resolveFailureStatus`.
   */
  symlinkLoopDetected = false;
  /** ENOENT, or ELOOP when the last resolve gave up on a symlink cycle. */
  resolveFailureStatus() {
    return this.symlinkLoopDetected ? CODE_TO_STATUS.ELOOP : CODE_TO_STATUS.ENOENT;
  }
  // Configurable upper bounds
  maxInodes = 4e6;
  // Default ceiling on data blocks. The on-disk bitmap region is reserved for
  // this many blocks at format time (see calculateLayout), so the effective
  // limit and the reserved bitmap capacity stay in lock-step. Sourced from the
  // shared layout constant so both agree.
  maxBlocks = MAX_DATA_BLOCKS;
  maxPathTable = 256 * 1024 * 1024;
  // 256MB
  maxVFSSize = 100 * 1024 * 1024 * 1024;
  // 100GB
  init(handle, opts) {
    this.handle = handle;
    this.formatted = false;
    this.processUid = opts?.uid ?? 0;
    this.processGid = opts?.gid ?? 0;
    this.umask = opts?.umask ?? DEFAULT_UMASK;
    this.strictPermissions = opts?.strictPermissions ?? false;
    this.debug = opts?.debug ?? false;
    if (opts?.limits) {
      if (opts.limits.maxInodes != null) this.maxInodes = opts.limits.maxInodes;
      if (opts.limits.maxBlocks != null) this.maxBlocks = opts.limits.maxBlocks;
      if (opts.limits.maxPathTable != null) this.maxPathTable = opts.limits.maxPathTable;
      if (opts.limits.maxVFSSize != null) this.maxVFSSize = opts.limits.maxVFSSize;
    }
    const size = handle.getSize();
    if (size === 0) {
      this.format();
    } else {
      try {
        this.mount();
      } catch (err) {
        const msg = err.message ?? String(err);
        if (msg.startsWith("Corrupt VFS:")) throw err;
        throw new Error(`Corrupt VFS: ${msg}`);
      }
    }
  }
  /** Release the sync access handle (call on fatal error or shutdown) */
  closeHandle() {
    try {
      this.writeBack();
    } catch (_) {
    }
    try {
      this.handle?.close();
    } catch (_) {
    }
  }
  /** Whether init() made a new, empty volume rather than mounting one. */
  formatted = false;
  /** Format a fresh VFS */
  format() {
    this.formatted = true;
    this.bitmapDirtyLo = this.allocatedLo = Infinity;
    this.bitmapDirtyHi = this.allocatedHi = -1;
    this.reservedLo = this.reservedHi = 0;
    const layout = calculateLayout(DEFAULT_INODE_COUNT, DEFAULT_BLOCK_SIZE, INITIAL_DATA_BLOCKS, this.maxBlocks);
    this.linkInodes.clear();
    this.linkPathsByTarget.clear();
    this.inodeCount = DEFAULT_INODE_COUNT;
    this.nameParent = new Int32Array(this.inodeCount);
    this.blockSize = DEFAULT_BLOCK_SIZE;
    this.totalBlocks = layout.totalBlocks;
    this.freeBlocks = layout.totalBlocks;
    this.inodeTableOffset = layout.inodeTableOffset;
    this.pathTableOffset = layout.pathTableOffset;
    this.pathTableSize = layout.pathTableSize;
    this.pathTableUsed = 0;
    this.bitmapOffset = layout.bitmapOffset;
    this.dataOffset = layout.dataOffset;
    setFileSize(this.handle, layout.totalSize);
    this.handle.write(new Uint8Array(layout.inodeTableSize), { at: this.inodeTableOffset });
    this.bitmap = new Uint8Array(layout.bitmapSize);
    this.handle.write(this.bitmap, { at: this.bitmapOffset });
    this.publishInode(this.prepareInode("/", INODE_TYPE.DIRECTORY, DEFAULT_DIR_MODE, 0));
    this.writeSuperblock();
    this.handle.flush();
  }
  /**
   * Whether a format was cut short: there is no superblock, and no inode but perhaps the root.
   *
   * Checked by the tables rather than taken from the missing superblock alone, which a damaged
   * volume full of files could lack as well.
   */
  isUnfinishedFormat(fileSize) {
    const v = this.superblockView;
    const { inodeTableOffset, inodeTableSize, pathTableSize } = calculateLayout();
    const early = v.getUint32(SUPERBLOCK.MAGIC, true) === VFS_MAGIC && v.getUint32(SUPERBLOCK.INODE_COUNT, true) === DEFAULT_INODE_COUNT && v.getUint32(SUPERBLOCK.PATH_USED, true) === 0;
    if (!early && this.superblockBuf.some((b) => b !== 0)) return false;
    const tables = new Uint8Array(Math.max(0, Math.min(inodeTableSize + pathTableSize, fileSize - inodeTableOffset)));
    this.handle.read(tables, { at: inodeTableOffset });
    const empty = (from, to) => !tables.subarray(from, to).some((b) => b !== 0);
    return empty(INODE_SIZE, inodeTableSize) && empty(inodeTableSize + 1, tables.length);
  }
  /** Mount an existing VFS from disk — validates superblock integrity */
  mount() {
    let fileSize = this.handle.getSize();
    if (fileSize < SUPERBLOCK.SIZE) {
      throw new Error(`Corrupt VFS: file too small (${fileSize} bytes, need at least ${SUPERBLOCK.SIZE})`);
    }
    if (finishTableGrowth(this.handle)) fileSize = this.handle.getSize();
    this.handle.read(this.superblockBuf, { at: 0 });
    const v = this.superblockView;
    if (this.isUnfinishedFormat(fileSize)) {
      this.format();
      return;
    }
    const magic = v.getUint32(SUPERBLOCK.MAGIC, true);
    if (magic !== VFS_MAGIC) {
      throw new Error(`Corrupt VFS: bad magic 0x${magic.toString(16)} (expected 0x${VFS_MAGIC.toString(16)})`);
    }
    const version = v.getUint32(SUPERBLOCK.VERSION, true);
    if (version !== VFS_VERSION) {
      throw new Error(`Corrupt VFS: unsupported version ${version} (expected ${VFS_VERSION})`);
    }
    const storedCrc = v.getUint32(SUPERBLOCK.CRC32, true);
    if (storedCrc !== 0) {
      const computedCrc = crc32(this.superblockBuf, 0, SUPERBLOCK.CRC32);
      if (computedCrc !== storedCrc) {
        throw new Error(
          `Corrupt VFS: superblock checksum mismatch (stored 0x${storedCrc.toString(16)}, computed 0x${computedCrc.toString(16)})`
        );
      }
    }
    const inodeCount = v.getUint32(SUPERBLOCK.INODE_COUNT, true);
    const blockSize = v.getUint32(SUPERBLOCK.BLOCK_SIZE, true);
    const totalBlocks = v.getUint32(SUPERBLOCK.TOTAL_BLOCKS, true);
    const freeBlocks = v.getUint32(SUPERBLOCK.FREE_BLOCKS, true);
    const inodeTableOffset = v.getFloat64(SUPERBLOCK.INODE_OFFSET, true);
    const pathTableOffset = v.getFloat64(SUPERBLOCK.PATH_OFFSET, true);
    const dataOffset = v.getFloat64(SUPERBLOCK.DATA_OFFSET, true);
    const bitmapOffset = v.getFloat64(SUPERBLOCK.BITMAP_OFFSET, true);
    const pathUsed = v.getUint32(SUPERBLOCK.PATH_USED, true);
    if (blockSize === 0 || (blockSize & blockSize - 1) !== 0) {
      throw new Error(`Corrupt VFS: invalid block size ${blockSize} (must be power of 2)`);
    }
    if (inodeCount === 0) {
      throw new Error("Corrupt VFS: inode count is 0");
    }
    if (freeBlocks > totalBlocks) {
      throw new Error(`Corrupt VFS: free blocks (${freeBlocks}) exceeds total blocks (${totalBlocks})`);
    }
    if (inodeCount > this.maxInodes) {
      throw new Error(`Corrupt VFS: inode count ${inodeCount} exceeds maximum ${this.maxInodes}`);
    }
    if (totalBlocks > this.maxBlocks) {
      throw new Error(`Corrupt VFS: total blocks ${totalBlocks} exceeds maximum ${this.maxBlocks}`);
    }
    if (fileSize > this.maxVFSSize) {
      throw new Error(`Corrupt VFS: file size ${fileSize} exceeds maximum ${this.maxVFSSize}`);
    }
    if (!Number.isFinite(inodeTableOffset) || inodeTableOffset < 0 || !Number.isFinite(pathTableOffset) || pathTableOffset < 0 || !Number.isFinite(bitmapOffset) || bitmapOffset < 0 || !Number.isFinite(dataOffset) || dataOffset < 0) {
      throw new Error(`Corrupt VFS: non-finite or negative section offset`);
    }
    if (inodeTableOffset !== SUPERBLOCK.SIZE) {
      throw new Error(`Corrupt VFS: inode table offset ${inodeTableOffset} (expected ${SUPERBLOCK.SIZE})`);
    }
    const expectedPathOffset = inodeTableOffset + inodeCount * INODE_SIZE;
    if (pathTableOffset !== expectedPathOffset) {
      throw new Error(`Corrupt VFS: path table offset ${pathTableOffset} (expected ${expectedPathOffset})`);
    }
    if (bitmapOffset <= pathTableOffset) {
      throw new Error(`Corrupt VFS: bitmap offset ${bitmapOffset} must be after path table ${pathTableOffset}`);
    }
    if (dataOffset <= bitmapOffset) {
      throw new Error(`Corrupt VFS: data offset ${dataOffset} must be after bitmap ${bitmapOffset}`);
    }
    if (totalBlocks > (dataOffset - bitmapOffset) * 8) {
      throw new Error(`Corrupt VFS: total blocks (${totalBlocks}) exceed bitmap region capacity (${(dataOffset - bitmapOffset) * 8})`);
    }
    const pathTableSize = bitmapOffset - pathTableOffset;
    if (pathUsed > pathTableSize) {
      throw new Error(`Corrupt VFS: path used (${pathUsed}) exceeds path table size (${pathTableSize})`);
    }
    if (pathTableSize > this.maxPathTable) {
      throw new Error(`Corrupt VFS: path table size ${pathTableSize} exceeds maximum ${this.maxPathTable}`);
    }
    const expectedSize = dataOffset + totalBlocks * blockSize;
    if (expectedSize > this.maxVFSSize) {
      throw new Error(`Corrupt VFS: computed layout size ${expectedSize} exceeds maximum ${this.maxVFSSize}`);
    }
    if (fileSize < dataOffset) {
      throw new Error(`Corrupt VFS: file size ${fileSize} too small for layout (the tables alone need ${dataOffset})`);
    }
    this.inodeCount = inodeCount;
    this.blockSize = blockSize;
    this.totalBlocks = totalBlocks;
    this.freeBlocks = this.freeBlocksOnDisk = freeBlocks;
    this.inodeTableOffset = inodeTableOffset;
    this.pathTableOffset = pathTableOffset;
    this.dataOffset = dataOffset;
    this.bitmapOffset = bitmapOffset;
    this.pathTableUsed = this.pathUsedOnDisk = pathUsed;
    this.pathTableSize = pathTableSize;
    this.load(fileSize);
  }
  /** `ahead`: cover what is reserved as well, rather than exactly what is in use. */
  writeSuperblock(ahead = false) {
    const freeBlocks = ahead ? this.freeBlocks - this.freeInReserve() : this.freeBlocks;
    const pathUsed = ahead ? Math.min(this.pathTableUsed + RESERVED_PATH_BYTES, this.pathTableSize) : this.pathTableUsed;
    const v = this.superblockView;
    v.setUint32(SUPERBLOCK.MAGIC, VFS_MAGIC, true);
    v.setUint32(SUPERBLOCK.VERSION, VFS_VERSION, true);
    v.setUint32(SUPERBLOCK.INODE_COUNT, this.inodeCount, true);
    v.setUint32(SUPERBLOCK.BLOCK_SIZE, this.blockSize, true);
    v.setUint32(SUPERBLOCK.TOTAL_BLOCKS, this.totalBlocks, true);
    v.setUint32(SUPERBLOCK.FREE_BLOCKS, freeBlocks, true);
    v.setFloat64(SUPERBLOCK.INODE_OFFSET, this.inodeTableOffset, true);
    v.setFloat64(SUPERBLOCK.PATH_OFFSET, this.pathTableOffset, true);
    v.setFloat64(SUPERBLOCK.DATA_OFFSET, this.dataOffset, true);
    v.setFloat64(SUPERBLOCK.BITMAP_OFFSET, this.bitmapOffset, true);
    v.setUint32(SUPERBLOCK.PATH_USED, pathUsed, true);
    v.setUint32(SUPERBLOCK.CRC32, crc32(this.superblockBuf, 0, SUPERBLOCK.CRC32), true);
    this.handle.write(this.superblockBuf, { at: 0 });
    this.superblockDirty = false;
    this.freeBlocksOnDisk = freeBlocks;
    this.pathUsedOnDisk = pathUsed;
  }
  markBitmapDirty(lo, hi) {
    const span = Math.max(hi, this.bitmapDirtyHi) - Math.min(lo, this.bitmapDirtyLo);
    if (this.bitmapDirtyHi >= 0 && span >= BITMAP_WRITE_SPAN) this.writeBitmap();
    if (lo < this.bitmapDirtyLo) this.bitmapDirtyLo = lo;
    if (hi > this.bitmapDirtyHi) this.bitmapDirtyHi = hi;
  }
  /** Blocks the disk has as used only because they are reserved. */
  freeInReserve() {
    let free = 0;
    for (let i = this.reservedLo; i < this.reservedHi; i++) {
      for (let clear = ~this.bitmap[i] & 255; clear; clear &= clear - 1) free++;
    }
    return free;
  }
  /** Write the part of the bitmap that changed since it was last written, as it is. */
  writeBitmap() {
    if (this.bitmapDirtyHi < 0) return;
    const lo = this.bitmapDirtyLo;
    this.handle.write(this.bitmap.subarray(lo, this.bitmapDirtyHi + 1), { at: this.bitmapOffset + lo });
    this.bitmapDirtyLo = Infinity;
    this.bitmapDirtyHi = -1;
    this.reservedLo = this.reservedHi = 0;
  }
  /** Write what changed in the bitmap, and everything from the last allocation some way on as used. */
  writeBitmapAhead() {
    if (this.allocatedHi >= 0) {
      const end = Math.min(this.allocatedHi + RESERVED_BITMAP_BYTES, this.totalBlocks >>> 3);
      this.reservedLo = this.allocatedHi;
      this.reservedHi = Math.max(end, this.reservedLo);
    }
    if (this.bitmapDirtyHi < 0) return;
    const { reservedLo, reservedHi } = this;
    const lo = this.bitmapDirtyLo;
    const bytes = this.bitmap.slice(lo, Math.max(this.bitmapDirtyHi + 1, reservedHi));
    if (reservedHi > reservedLo) bytes.fill(255, reservedLo - lo, reservedHi - lo);
    this.handle.write(bytes, { at: this.bitmapOffset + lo });
    this.bitmapDirtyLo = reservedHi > reservedLo ? reservedLo : Infinity;
    this.bitmapDirtyHi = reservedHi > reservedLo ? reservedHi - 1 : -1;
  }
  /**
   * Make the bitmap and the superblock on disk cover what was allocated, which they may do already.
   * Comes before the inode record that refers to it: see "Write order" above.
   */
  commitAllocations() {
    const blocksCovered = this.allocatedHi < 0 || this.allocatedLo >= this.reservedLo && this.allocatedHi < this.reservedHi;
    if (!blocksCovered || this.superblockDirty || this.pathTableUsed > this.pathUsedOnDisk) {
      this.writeBitmapAhead();
      this.writeSuperblock(true);
    }
    this.allocatedLo = Infinity;
    this.allocatedHi = -1;
  }
  /** End of an operation. Blocks given up may stay pending: a mount finds them by itself. */
  commitPending() {
    if (this.blocksFreedsinceTrim) {
      this.trimTrailingBlocks();
      this.blocksFreedsinceTrim = false;
    }
    if (this.superblockDirty) this.commitAllocations();
    if (this.dirTimesDirty.size && this.dirTimesLatest - this.dirTimesPersistedAt >= DIR_TIMES_PERSIST_MS) {
      this.persistDirTimes();
    }
  }
  /** Write everything that is only in memory. */
  writeBack() {
    if (!this.bitmap) return;
    this.writeBitmap();
    if (this.superblockDirty || this.freeBlocks !== this.freeBlocksOnDisk || this.pathTableUsed !== this.pathUsedOnDisk) this.writeSuperblock();
    if (this.dirTimesDirty.size) this.persistDirTimes();
  }
  /** Find the last used block index (-1 if the data region is empty). */
  findLastUsedBlock() {
    const bitmap = this.bitmap;
    for (let byteIdx = Math.ceil(this.totalBlocks / 8) - 1; byteIdx >= 0; byteIdx--) {
      if (bitmap[byteIdx] !== 0) {
        for (let bit = 7; bit >= 0; bit--) {
          const blockIdx = byteIdx * 8 + bit;
          if (blockIdx < this.totalBlocks && bitmap[byteIdx] & 1 << bit) {
            return blockIdx;
          }
        }
      }
    }
    return -1;
  }
  /** Shrink the OPFS file by removing trailing free blocks from the data region.
   *  Keeps PREGROW_HEADROOM_BLOCKS of free tail (see maybePreGrow) so trim and
   *  idle pre-growth don't oscillate — each truncate is a storage-IPC round
   *  trip that can stall badly on WebKit while a sync caller spins. */
  trimTrailingBlocks() {
    const lastUsed = this.findLastUsedBlock();
    const newTotal = Math.max(lastUsed + 1 + PREGROW_HEADROOM_BLOCKS, INITIAL_DATA_BLOCKS);
    if (newTotal >= this.totalBlocks) return;
    this.writeBitmap();
    this.bitmap = this.bitmap.slice(0, Math.ceil(newTotal / 8));
    this.freeBlocks -= this.totalBlocks - newTotal;
    this.totalBlocks = newTotal;
    this.writeSuperblock();
    this.handle.truncate(this.dataOffset + newTotal * this.blockSize);
  }
  // Throttle for maybePreGrow's tail scan (cheap, but no need to run it
  // thousands of times per second from the dispatch loop's idle phase).
  lastPreGrowCheck = 0;
  preGrowNotBefore = 0;
  /**
   * Idle-time data-region pre-growth — call from the dispatch loop when no
   * request is pending.
   *
   * Growing the VFS file (`handle.truncate`) is the one engine operation
   * that can block on a storage-IPC round trip for ~20 seconds on WebKit
   * while a sync caller busy-spins the page's main thread (observed:
   * FWRITE engine time of exactly ~20s when allocation landed on a growth
   * boundary). Growing during idle — when nobody is spinning — takes
   * milliseconds. This keeps PREGROW_HEADROOM_BLOCKS of CONTIGUOUS trailing
   * free space (allocation is contiguous, so scattered free blocks don't
   * prevent an in-request growth), so request-path growth only happens for
   * single writes larger than the headroom.
   *
   * Returns true if the file was grown.
   */
  maybePreGrow(force = false) {
    if (!this.bitmap) return false;
    const now2 = Date.now();
    if (now2 < this.preGrowNotBefore) return false;
    if (!force && now2 - this.lastPreGrowCheck < 250) return false;
    this.lastPreGrowCheck = now2;
    const trailingFree = this.totalBlocks - (this.findLastUsedBlock() + 1);
    if (trailingFree >= PREGROW_HEADROOM_BLOCKS) return false;
    const hardCap = Math.min(this.maxBlocks, this.bitmapCapacityBlocks());
    const wanted = Math.ceil((PREGROW_HEADROOM_BLOCKS - trailingFree) / 8) * 8;
    const addedBlocks = Math.min(wanted, hardCap - this.totalBlocks);
    if (addedBlocks <= 0) return false;
    const newTotal = this.totalBlocks + addedBlocks;
    try {
      setFileSize(this.handle, this.dataOffset + newTotal * this.blockSize);
    } catch (err) {
      this.preGrowNotBefore = now2 + PREGROW_REFUSED_MS;
      throw err;
    }
    const newBitmapSize = Math.ceil(newTotal / 8);
    if (newBitmapSize > this.bitmap.byteLength) {
      const newBitmap = new Uint8Array(newBitmapSize);
      newBitmap.set(this.bitmap);
      this.bitmap = newBitmap;
    }
    this.totalBlocks = newTotal;
    this.freeBlocks += addedBlocks;
    this.superblockDirty = true;
    this.commitPending();
    return true;
  }
  /** Read `length` bytes of the volume. A short read is an error: what is missing is not zeros. */
  readTable(at, length, what) {
    const buf = new Uint8Array(length);
    const got = this.handle.read(buf, { at });
    if (got < length) throw new Error(`Corrupt VFS: ${what} cut short (${got} of ${length} bytes)`);
    return buf;
  }
  /**
   * Build the in-memory state from the inode table, and put right on disk what an interrupted write
   * left behind (reconcile.ts). On a volume with nothing to repair this only reads: the inode table
   * and the path table in one call each, and the bitmap.
   */
  load(fileSize) {
    this.pathIndex.clear();
    this.inodeCache.clear();
    this.nameParent = new Int32Array(this.inodeCount);
    this.linkInodes.clear();
    this.linkPathsByTarget.clear();
    this.dirTimesDirty.clear();
    this.orphans.clear();
    this.allocCursor = 0;
    this.freeInodeHint = 0;
    this.bitmapDirtyLo = this.allocatedLo = Infinity;
    this.bitmapDirtyHi = this.allocatedHi = -1;
    this.reservedLo = this.reservedHi = 0;
    const table = this.readTable(this.inodeTableOffset, this.inodeCount * INODE_SIZE, "inode table");
    const view = new DataView(table.buffer);
    const counted = this.pathTableUsed;
    this.pathTableUsed = pathTableExtent(view, this.inodeCount, this.pathTableSize);
    const paths = this.readTable(this.pathTableOffset, this.pathTableUsed, "path table");
    const found = reconcile(table, paths, {
      blockSize: this.blockSize,
      totalBlocks: this.totalBlocks,
      blocksInFile: Math.min(
        Math.floor((fileSize - this.dataOffset) / this.blockSize),
        this.bitmapCapacityBlocks(),
        this.maxBlocks
      ),
      pathTableUsed: counted
    });
    const { names, repairs } = found;
    const rootMissing = !names.has("/");
    if (rootMissing && names.size === 0) {
      throw new Error('Corrupt VFS: root directory "/" not found in inode table');
    }
    const cache = (slot) => {
      const known = this.inodeCache.get(slot);
      if (known) return known;
      const inode = decodeInode(view, slot * INODE_SIZE);
      this.inodeCache.set(slot, inode);
      return inode;
    };
    for (const [path, slot] of names) {
      const inode = cache(slot);
      if (inode.type !== INODE_TYPE.HARDLINK) {
        this.setPathIndex(path, slot);
        continue;
      }
      cache(inode.firstBlock);
      this.setPathIndex(path, inode.firstBlock);
      this.linkInodes.set(path, slot);
      this.trackLinkPath(inode.firstBlock, path);
    }
    this.pathIndexGen++;
    for (const slot of found.changed) {
      this.handle.write(table.subarray(slot * INODE_SIZE, (slot + 1) * INODE_SIZE), { at: this.inodeTableOffset + slot * INODE_SIZE });
    }
    const onDisk = this.readTable(this.bitmapOffset, found.bitmap.length, "block bitmap");
    let unmarked = 0;
    this.bitmap = found.bitmap;
    for (let i = 0; i < onDisk.length; i++) {
      if (onDisk[i] === this.bitmap[i]) continue;
      this.markBitmapDirty(i, i);
      if (this.bitmap[i] & ~onDisk[i]) unmarked++;
    }
    if (unmarked) repairs.push("blocks that files hold were marked free");
    this.superblockDirty ||= found.totalBlocks !== this.totalBlocks;
    this.totalBlocks = found.totalBlocks;
    this.freeBlocks = found.totalBlocks - found.usedBlocks;
    this.writeBack();
    if (rootMissing) {
      this.createInode("/", INODE_TYPE.DIRECTORY, DEFAULT_DIR_MODE, 0);
      repairs.push("the root directory was missing");
    }
    for (const slot of found.sharing) repairs.push(this.separate(slot));
    for (const move of found.moves) this.completeDirectoryMove(move.slot, move.from, move.to);
    this.commitPending();
    this.writeBack();
    if (repairs.length) {
      const more = repairs.length > REPAIRS_NAMED ? `; and ${repairs.length - REPAIRS_NAMED} more` : "";
      console.warn(`[VFS] volume repaired after an interrupted write: ${repairs.slice(0, REPAIRS_NAMED).join("; ")}${more}`);
    }
  }
  /**
   * Give an inode its own copy of blocks another inode holds as well. Builds before 4.3.7 could hand
   * a file's blocks to a second file after a kill. Which of the two wrote them last is not on record,
   * so both keep what is there now, neither can damage the other further, and both are named.
   */
  separate(slot) {
    const inode = this.readInode(slot);
    const { firstBlock, blockCount } = inode;
    const nameOf = (i) => `"${this.readPath(i.pathOffset, i.pathLength)}"`;
    const others = [];
    for (const other of new Set(this.pathIndex.values())) {
      const o = this.readInode(other);
      if (other !== slot && o.type !== INODE_TYPE.DIRECTORY && o.firstBlock < firstBlock + blockCount && firstBlock < o.firstBlock + o.blockCount) others.push(o);
    }
    if (others.length === 0) return `${nameOf(inode)} shared blocks with a file that has its own copy now`;
    const names = `${nameOf(inode)} and ${others.map(nameOf).join(", ")} held the same blocks, so the contents of one of them are lost`;
    try {
      const own = this.allocateBlocks(blockCount);
      copyWithin(this.handle, this.dataOffset + firstBlock * this.blockSize, this.dataOffset + own * this.blockSize, blockCount * this.blockSize);
      this.commitAllocations();
      inode.firstBlock = own;
      this.writeInode(slot, inode);
      this.freeBlockRange(firstBlock, blockCount);
      for (const o of others) this.reserveBlocks(o.firstBlock, o.blockCount);
      return names;
    } catch (err) {
      return `${names}, and they still do (${err.message})`;
    }
  }
  // ========== Low-level inode I/O ==========
  /** ensureParent's resolved parent for `path`, if that was the last lookup; consumes it. */
  takeParentHint(path) {
    const idx = this.parentHintPath === path ? this.parentHintIdx : -1;
    this.parentHintPath = null;
    return idx;
  }
  /** The inode slot that owns this name: its hard-link record, or the inode itself. */
  nameSlot(path, idx) {
    return this.linkInodes.size === 0 ? idx : this.linkInodes.get(path) ?? idx;
  }
  /**
   * rename(2): both directories changed — one directory when it stays in the same one.
   * Returns the new parent's inode index (-1 if it has none), like touchParentDir.
   */
  touchRenameDirs(oldPath, newPath, now2, newParentIdx, oldParentIdx) {
    const newParent = this.touchParentDir(newPath, now2, newParentIdx);
    if (oldParentIdx >= 0) {
      if (oldParentIdx !== newParent) this.touchParentDir(oldPath, now2, oldParentIdx);
      return newParent;
    }
    const slash = oldPath.lastIndexOf("/");
    if (slash !== newPath.lastIndexOf("/") || !samePrefix(oldPath, newPath, slash)) {
      this.touchParentDir(oldPath, now2, -1);
    }
    return newParent;
  }
  /**
   * A directory's entries changed (a name was added, removed or renamed in it): like POSIX, its
   * mtime and ctime move to `now`. Updates the cached inode; persistDirTimes writes it later.
   * Implicit directories have no inode, so there is nothing to update. `knownParentIdx` skips the
   * lookup when the caller already has the parent. Returns the parent's inode index, or -1.
   */
  touchParentDir(path, now2, knownParentIdx) {
    let idx = knownParentIdx;
    if (idx < 0) {
      const slash = path.lastIndexOf("/");
      const found = this.pathIndex.get(slash > 0 ? path.substring(0, slash) : "/");
      if (found === void 0) return -1;
      idx = found;
    }
    const dir = this.readInode(idx);
    if (dir.type !== INODE_TYPE.DIRECTORY) return -1;
    if (dir.mtime === now2 && dir.ctime === now2) return idx;
    dir.mtime = dir.ctime = now2;
    this.dirTimesDirty.add(idx);
    this.dirTimesLatest = now2;
    return idx;
  }
  /** Write the pending directory timestamps (the cached values) to the inode table. */
  persistDirTimes() {
    for (const idx of this.dirTimesDirty) {
      const dir = this.inodeCache.get(idx);
      if (!dir || dir.type !== INODE_TYPE.DIRECTORY) continue;
      this.dirTimesView.setFloat64(0, dir.mtime, true);
      this.dirTimesView.setFloat64(8, dir.ctime, true);
      this.handle.write(this.dirTimesBuf, { at: this.inodeTableOffset + idx * INODE_SIZE + INODE.MTIME });
    }
    this.dirTimesDirty.clear();
    this.dirTimesPersistedAt = this.dirTimesLatest;
  }
  readInode(idx) {
    const cached = this.inodeCache.get(idx);
    if (cached) return cached;
    this.handle.read(this.inodeBuf, { at: this.inodeTableOffset + idx * INODE_SIZE });
    const inode = decodeInode(this.inodeView, 0);
    this.inodeCache.set(idx, inode);
    return inode;
  }
  /** `movedFrom`: the old path of a directory whose contents have yet to follow it. */
  writeInode(idx, inode, movedFrom) {
    if (this.orphans.has(idx)) return;
    if (inode.type === INODE_TYPE.FREE) {
      this.inodeCache.delete(idx);
    } else {
      this.inodeCache.set(idx, inode);
    }
    const v = this.inodeView;
    v.setUint8(INODE.TYPE, inode.type);
    v.setUint8(INODE.FLAGS, 0);
    v.setUint16(INODE.MOVED_FROM_LENGTH, movedFrom?.length ?? 0, true);
    v.setUint32(INODE.PATH_OFFSET, inode.pathOffset, true);
    v.setUint16(INODE.PATH_LENGTH, inode.pathLength, true);
    v.setUint16(INODE.NLINK, inode.nlink, true);
    v.setUint32(INODE.MODE, inode.mode, true);
    v.setFloat64(INODE.SIZE, inode.size, true);
    v.setUint32(INODE.FIRST_BLOCK, movedFrom?.offset ?? inode.firstBlock, true);
    v.setUint32(INODE.BLOCK_COUNT, inode.blockCount, true);
    v.setFloat64(INODE.MTIME, inode.mtime, true);
    v.setFloat64(INODE.CTIME, inode.ctime, true);
    v.setFloat64(INODE.ATIME, inode.atime, true);
    v.setUint32(INODE.UID, inode.uid, true);
    v.setUint32(INODE.GID, inode.gid, true);
    const offset = this.inodeTableOffset + idx * INODE_SIZE;
    this.handle.write(this.inodeBuf, { at: offset });
  }
  // ========== Path table I/O ==========
  readPath(offset, length) {
    const buf = new Uint8Array(length);
    this.handle.read(buf, { at: this.pathTableOffset + offset });
    return decoder8.decode(buf);
  }
  appendPath(path) {
    const bytes = encoder10.encode(path);
    const offset = this.pathTableUsed;
    if (offset + bytes.byteLength > this.pathTableSize) {
      this.growPathTable(offset + bytes.byteLength);
    }
    this.handle.write(bytes, { at: this.pathTableOffset + offset });
    this.pathTableUsed += bytes.byteLength;
    return { offset, length: bytes.byteLength };
  }
  /** Make room in the path table for `needed` bytes in all. */
  growPathTable(needed) {
    const moving = this.dataOffset + this.totalBlocks * this.blockSize - this.bitmapOffset;
    const wanted = worthwhileGrowth(Math.max(this.pathTableSize, needed + INITIAL_PATH_TABLE_SIZE - this.pathTableSize), moving);
    const growth2 = Math.min(wanted, this.maxPathTable - this.pathTableSize);
    if (this.pathTableSize + growth2 < needed) {
      throw new Error(`ENOSPC: path table cannot hold ${needed} bytes (limit ${this.maxPathTable})`);
    }
    this.writeBack();
    growTable(this.handle, "paths", growth2);
    this.pathTableSize += growth2;
    this.bitmapOffset += growth2;
    this.dataOffset += growth2;
  }
  // ========== Bitmap I/O ==========
  // Write `length` zero bytes at absolute file offset `at` via a small
  // reusable scratch buffer. Used to materialize POSIX "holes" when a
  // write starts past the current file size — those bytes must read as
  // zeros rather than whatever stale data happened to live in the
  // underlying storage blocks.
  zeroFileRange(at, length, knownZeroFrom = Infinity) {
    if (length <= 0) return;
    const end = Math.min(at + length, knownZeroFrom);
    if (end <= at) return;
    const CHUNK = 4 * 1024 * 1024;
    const total = end - at;
    const zeros = new Uint8Array(Math.min(total, CHUNK));
    let written = 0;
    while (written < total) {
      const n = Math.min(CHUNK, total - written);
      const slice = n < zeros.length ? zeros.subarray(0, n) : zeros;
      this.handle.write(slice, { at: at + written });
      written += n;
    }
  }
  /**
   * Find and reserve `count` contiguous free blocks.
   *
   * Next-fit: the search resumes where the last allocation ended and wraps once, rather than
   * restarting at block 0 every time. Restarting meant each allocation first walked past every
   * block already in use, so creating files into a filling volume cost O(allocated) each and
   * O(n²) overall — measured at 8 µs per create on an empty volume rising to 16 µs by 16k files.
   * With a cursor, sequential allocation is O(count).
   *
   * Wrapping preserves the old guarantee that the volume only grows when no contiguous run
   * exists anywhere: the second pass covers everything below the cursor, extended by `count - 1`
   * so a run straddling the cursor is still found.
   */
  allocateBlocks(count) {
    if (count === 0) return 0;
    const start = this.findRun(count);
    if (start < 0) return this.growAndAllocate(count);
    return this.takeRun(start, count);
  }
  takeRun(start, count) {
    this.reserveBlocks(start, count);
    this.allocCursor = start + count >= this.totalBlocks ? 0 : start + count;
    return start;
  }
  reserveBlocks(start, count) {
    if (count === 0) return;
    this.freeBlocks -= setBits(this.bitmap, start, count);
    const lo = start >>> 3;
    const hi = start + count - 1 >>> 3;
    this.markBitmapDirty(lo, hi);
    if (lo < this.allocatedLo) this.allocatedLo = lo;
    if (hi > this.allocatedHi) this.allocatedHi = hi;
  }
  /**
   * Find blocks for new contents of a file, to be written while the old contents are still whole.
   *
   * That takes room for both at once. When there is none the volume is not grown for it (growing
   * while a synchronous caller waits is what deadlocks WebKit, see PREGROW_HEADROOM_BLOCKS): the
   * old blocks are then part of what may be used, and an interrupted write can leave the file with
   * some of its new bytes, as a write in place does on any filesystem.
   */
  allocateForReplacement(inode, count) {
    if (count === 0) return 0;
    let start = this.findRun(count);
    if (start < 0 && inode.blockCount > 0) {
      const { firstBlock, blockCount } = inode;
      if (count <= blockCount) return firstBlock;
      clearBits(this.bitmap, firstBlock, blockCount);
      start = this.findRun(count);
      setBits(this.bitmap, firstBlock, blockCount);
    }
    return start < 0 ? this.growAndAllocate(count) : this.takeRun(start, count);
  }
  /** Start of a free run of `count` blocks, searched from the cursor round, or -1. */
  findRun(count) {
    const start = this.scanForRun(this.allocCursor, this.totalBlocks, count);
    if (start >= 0 || this.allocCursor === 0) return start;
    return this.scanForRun(0, Math.min(this.allocCursor + count - 1, this.totalBlocks), count);
  }
  /**
   * First index in [from, to) starting a run of `count` free blocks, or -1.
   *
   * Fully-allocated bytes are skipped eight blocks at a time. That matters on a filling volume,
   * where the overwhelming majority of the bitmap the scan crosses is solid 0xFF.
   */
  scanForRun(from, to, count) {
    const bitmap = this.bitmap;
    let run = 0;
    let start = from;
    for (let i = from; i < to; i++) {
      if (run === 0 && (i & 7) === 0 && bitmap[i >>> 3] === 255) {
        i += 7;
        start = i + 1;
        continue;
      }
      if (bitmap[i >>> 3] >>> (i & 7) & 1) {
        run = 0;
        start = i + 1;
      } else if (++run === count) {
        return start;
      }
    }
    return -1;
  }
  /** Highest block count the reserved on-disk bitmap region can represent.
   *  The bitmap lives in [bitmapOffset, dataOffset); each byte covers 8 blocks.
   *  Growing past this would write bitmap bytes into the data region (silent
   *  corruption) — the bug fixed by reserving the region for maxBlocks at
   *  format. This is the authoritative ceiling for any layout, new or legacy. */
  bitmapCapacityBlocks() {
    return (this.dataOffset - this.bitmapOffset) * 8;
  }
  growAndAllocate(count) {
    const oldTotal = this.totalBlocks;
    const hardCap = Math.min(this.maxBlocks, this.bitmapCapacityBlocks());
    let newTotal = Math.max(oldTotal * 2, oldTotal + count);
    if (newTotal > hardCap) newTotal = hardCap;
    if (newTotal < oldTotal + count) {
      throw new Error(`ENOSPC: cannot allocate ${count} blocks (total ${oldTotal}, ceiling ${hardCap})`);
    }
    try {
      setFileSize(this.handle, this.dataOffset + newTotal * this.blockSize);
    } catch (err) {
      if (newTotal === oldTotal + count) throw err;
      newTotal = oldTotal + count;
      setFileSize(this.handle, this.dataOffset + newTotal * this.blockSize);
    }
    const addedBlocks = newTotal - oldTotal;
    const newBitmapSize = Math.ceil(newTotal / 8);
    const newBitmap = new Uint8Array(newBitmapSize);
    newBitmap.set(this.bitmap);
    this.bitmap = newBitmap;
    this.totalBlocks = newTotal;
    this.freeBlocks += addedBlocks;
    this.superblockDirty = true;
    this.reserveBlocks(oldTotal, count);
    return oldTotal;
  }
  blocksFreedsinceTrim = false;
  /** Give blocks up. Only once the inode that held them has been written without them. */
  freeBlockRange(start, count) {
    if (count === 0) return;
    this.freeBlocks += clearBits(this.bitmap, start, count);
    this.markBitmapDirty(start >>> 3, start + count - 1 >>> 3);
    this.blocksFreedsinceTrim = true;
  }
  /**
   * Point a file at `count` blocks from `first`, holding `size` bytes that are already written, and
   * give up the blocks it had and does not keep. The one way a file's contents move or change length.
   */
  setContents(idx, inode, first, count, size) {
    const { firstBlock: oldFirst, blockCount: oldCount } = inode;
    if (first !== oldFirst || count > oldCount) this.commitAllocations();
    inode.firstBlock = count === 0 ? 0 : first;
    inode.blockCount = count;
    inode.size = size;
    inode.mtime = inode.ctime = Date.now();
    this.writeInode(idx, inode);
    const oldEnd = oldFirst + oldCount;
    if (count === 0 || first >= oldEnd || first + count <= oldFirst) {
      this.freeBlockRange(oldFirst, oldCount);
    } else {
      this.freeBlockRange(oldFirst, Math.max(0, first - oldFirst));
      this.freeBlockRange(first + count, Math.max(0, oldEnd - (first + count)));
    }
  }
  /** Move a file's bytes to a run of `count` free blocks, for the caller to add to; returns its start. */
  copyToLargerRun(inode, count) {
    const first = this.allocateBlocks(count);
    copyWithin(this.handle, this.blockAt(inode.firstBlock), this.blockAt(first), inode.size);
    return first;
  }
  blockAt(block) {
    return this.dataOffset + block * this.blockSize;
  }
  // ========== Inode allocation ==========
  findFreeInode() {
    for (let i = this.freeInodeHint; i < this.inodeCount; i++) {
      if (this.inodeCache.has(i)) continue;
      const offset = this.inodeTableOffset + i * INODE_SIZE;
      const typeBuf = new Uint8Array(1);
      this.handle.read(typeBuf, { at: offset });
      if (typeBuf[0] === INODE_TYPE.FREE) {
        this.freeInodeHint = i + 1;
        return i;
      }
    }
    const idx = this.growInodeTable();
    this.freeInodeHint = idx + 1;
    return idx;
  }
  growInodeTable() {
    const oldCount = this.inodeCount;
    const moving = this.dataOffset + this.totalBlocks * this.blockSize - this.pathTableOffset;
    const wanted = Math.ceil(worthwhileGrowth(oldCount * INODE_SIZE, moving) / INODE_SIZE);
    const newCount = Math.min(oldCount + wanted, this.maxInodes);
    if (newCount <= oldCount) throw new Error(`ENOSPC: no free inode (limit ${this.maxInodes})`);
    const growth2 = (newCount - oldCount) * INODE_SIZE;
    this.writeBack();
    growTable(this.handle, "inodes", growth2);
    this.pathTableOffset += growth2;
    this.bitmapOffset += growth2;
    this.dataOffset += growth2;
    this.inodeCount = newCount;
    const nameParent = new Int32Array(newCount);
    nameParent.set(this.nameParent.subarray(0, Math.min(this.nameParent.length, newCount)));
    this.nameParent = nameParent;
    return oldCount;
  }
  // ========== Data I/O ==========
  readData(firstBlock, blockCount, size) {
    const buf = new Uint8Array(size);
    const offset = this.dataOffset + firstBlock * this.blockSize;
    this.handle.read(buf, { at: offset });
    return buf;
  }
  writeData(firstBlock, data) {
    const offset = this.dataOffset + firstBlock * this.blockSize;
    this.handle.write(data, { at: offset });
  }
  // ========== Path resolution ==========
  resolvePath(path, depth = 0) {
    if (depth === 0) this.symlinkLoopDetected = false;
    if (depth > MAX_SYMLINK_DEPTH) {
      this.symlinkLoopDetected = true;
      return void 0;
    }
    const idx = this.pathIndex.get(path);
    if (idx === void 0) {
      return this.resolvePathComponents(path, true, depth);
    }
    const inode = this.readInode(idx);
    if (inode.type === INODE_TYPE.SYMLINK) {
      const target = decoder8.decode(this.readData(inode.firstBlock, inode.blockCount, inode.size));
      const resolved = target.startsWith("/") ? target : this.resolveRelative(path, target);
      return this.resolvePath(resolved, depth + 1);
    }
    return idx;
  }
  /** Resolve symlinks in intermediate path components */
  resolvePathComponents(path, followLast = true, depth = 0) {
    const result = this.resolvePathFull(path, followLast, depth);
    return result?.idx;
  }
  /**
   * Resolve a path following symlinks, returning both the inode index AND the
   * fully resolved path. This is needed by readdir: when listing a symlinked
   * directory, we must search for children under the resolved target path
   * (where files actually exist in pathIndex), not under the symlink path.
   */
  resolvePathFull(path, followLast = true, depth = 0) {
    if (depth === 0) this.symlinkLoopDetected = false;
    if (depth > MAX_SYMLINK_DEPTH) {
      this.symlinkLoopDetected = true;
      return void 0;
    }
    const parts = path.split("/").filter(Boolean);
    let current = "/";
    for (let i = 0; i < parts.length; i++) {
      const isLast = i === parts.length - 1;
      current = current === "/" ? "/" + parts[i] : current + "/" + parts[i];
      const idx = this.pathIndex.get(current);
      if (idx === void 0) return void 0;
      const inode = this.readInode(idx);
      if (inode.type === INODE_TYPE.SYMLINK && (!isLast || followLast)) {
        const target = decoder8.decode(this.readData(inode.firstBlock, inode.blockCount, inode.size));
        const resolved = target.startsWith("/") ? target : this.resolveRelative(current, target);
        if (isLast) {
          return this.resolvePathFull(resolved, true, depth + 1);
        }
        const remaining = parts.slice(i + 1).join("/");
        const newPath = resolved + (remaining ? "/" + remaining : "");
        return this.resolvePathFull(newPath, followLast, depth + 1);
      }
    }
    const finalIdx = this.pathIndex.get(current);
    if (finalIdx === void 0) return void 0;
    return { idx: finalIdx, resolvedPath: current };
  }
  /**
   * Follow a symlink chain to the path a *create* should land on.
   *
   * `resolvePathFull` gives up when the final target does not exist, which is exactly the
   * dangling-link case: `writeFileSync('/link', …)` where `/link` → `t3` and `t3` is absent.
   * Callers then created a file at `/link` itself, destroying the symlink — Node follows the
   * link and creates `/t3`, leaving the link intact.
   *
   * Returns `path` unchanged when it is not a symlink, so callers on the common path pay a
   * single Map lookup, and `null` when the chain exceeds MAX_SYMLINK_DEPTH — a cycle, which
   * callers must report as ELOOP rather than writing to wherever the walk happened to stop.
   */
  resolveDanglingLink(path, depth = 0) {
    if (depth > MAX_SYMLINK_DEPTH) return null;
    const idx = this.pathIndex.get(path);
    if (idx === void 0) return path;
    const inode = this.readInode(idx);
    if (inode.type !== INODE_TYPE.SYMLINK) return path;
    const target = decoder8.decode(this.readData(inode.firstBlock, inode.blockCount, inode.size));
    const resolved = target.startsWith("/") ? target : this.resolveRelative(path, target);
    return this.resolveDanglingLink(resolved, depth + 1);
  }
  resolveRelative(from, target) {
    const dir = from.substring(0, from.lastIndexOf("/")) || "/";
    const parts = (dir + "/" + target).split("/").filter(Boolean);
    const resolved = [];
    for (const p of parts) {
      if (p === ".") continue;
      if (p === "..") {
        resolved.pop();
        continue;
      }
      resolved.push(p);
    }
    return "/" + resolved.join("/");
  }
  // ========== Core inode creation helper ==========
  createInode(path, type, mode, size, data) {
    const prepared = this.prepareInode(path, type, mode, size, data);
    this.commitAllocations();
    return this.publishInode(prepared);
  }
  /** Write everything a new inode will refer to. Until it is published nothing refers to any of it. */
  prepareInode(path, type, mode, size, data) {
    const idx = this.findFreeInode();
    const { offset: pathOffset, length: pathLength } = this.appendPath(path);
    const now2 = Date.now();
    let firstBlock = 0;
    let blockCount = 0;
    if (data && data.byteLength > 0) {
      blockCount = Math.ceil(data.byteLength / this.blockSize);
      firstBlock = this.allocateBlocks(blockCount);
      this.writeData(firstBlock, data);
    }
    const inode = {
      type,
      pathOffset,
      pathLength,
      nlink: type === INODE_TYPE.DIRECTORY ? 2 : 1,
      mode,
      size,
      firstBlock,
      blockCount,
      mtime: now2,
      ctime: now2,
      atime: now2,
      uid: this.processUid,
      gid: this.processGid
    };
    return { idx, path, inode };
  }
  publishInode({ idx, path, inode }) {
    const knownParentIdx = path === this.parentHintPath && this.pathIndexGen === this.parentHintGen ? this.parentHintIdx : -1;
    this.parentHintPath = null;
    this.writeInode(idx, inode);
    this.setPathIndex(path, idx);
    this.pathIndexGen++;
    this.nameParent[idx] = this.touchParentDir(path, inode.mtime, knownParentIdx) + 1;
    return idx;
  }
  // ========== Hard links ==========
  /**
   * Create the on-disk record for a second name.
   *
   * Unlike {@link createInode} this does NOT register the path against the entry it
   * writes: the name has to resolve to `targetIdx`, so the caller sets the path index.
   * The entry carries no metadata of its own — mode, size, ownership and timestamps all
   * belong to the target and are read through it — so only the path and the target
   * pointer are meaningful.
   */
  createLinkInode(path, targetIdx) {
    const idx = this.findFreeInode();
    const { offset: pathOff, length: pathLen } = this.appendPath(path);
    const now2 = Date.now();
    const inode = {
      type: INODE_TYPE.HARDLINK,
      pathOffset: pathOff,
      pathLength: pathLen,
      nlink: 1,
      mode: 0,
      size: 0,
      firstBlock: targetIdx,
      // INODE.LINK_TARGET
      blockCount: 0,
      mtime: now2,
      ctime: now2,
      atime: now2,
      uid: this.processUid,
      gid: this.processGid
    };
    this.commitAllocations();
    this.writeInode(idx, inode);
    return idx;
  }
  trackLinkPath(targetIdx, linkPath) {
    let paths = this.linkPathsByTarget.get(targetIdx);
    if (!paths) {
      paths = /* @__PURE__ */ new Set();
      this.linkPathsByTarget.set(targetIdx, paths);
    }
    paths.add(linkPath);
  }
  untrackLinkPath(targetIdx, linkPath) {
    const paths = this.linkPathsByTarget.get(targetIdx);
    if (!paths) return;
    paths.delete(linkPath);
    if (paths.size === 0) this.linkPathsByTarget.delete(targetIdx);
  }
  /**
   * How many names reach this inode: the one it stores itself, plus every hard link.
   *
   * This is what `stat` reports as `nlink`, in preference to the stored NLINK field.
   * Deriving it means the count cannot drift from the names that actually exist, and it
   * corrects volumes written before links were real — where `link()` copied the file and
   * stamped `nlink: 2` on two inodes that were never related.
   */
  nameCount(idx) {
    if (this.orphans.has(idx)) return 0;
    return 1 + (this.linkPathsByTarget.get(idx)?.size ?? 0);
  }
  /** Mark an inode slot free and make it available to the next allocation. */
  releaseInode(idx, inode) {
    inode.type = INODE_TYPE.FREE;
    this.writeInode(idx, inode);
    this.nameParent[idx] = 0;
    if (idx < this.freeInodeHint) this.freeInodeHint = idx;
  }
  /**
   * Remove ONE name for `idx`, freeing exactly what that name owned.
   *
   * Every path that destroys a directory entry — `unlink`, the target-replacement and
   * descendant sweeps in `rename`, recursive `rmdir` — goes through here, because
   * "free the blocks and mark the inode free" is only correct for the *last* name. With
   * hard links there are three cases:
   *
   *  - the name is a hard link → free the link entry alone; the file is untouched;
   *  - the name is the one the inode stores, and links remain → promote a link to be
   *    the inode's own name (the inode adopts its path, that link entry is freed), so
   *    the data keeps a name that still resolves after a remount;
   *  - it was the last name → free the data blocks and the inode.
   *
   * The decision is made from the link registry rather than the stored `nlink`, so a
   * stale or bogus count on an old volume can neither leak blocks nor free live ones.
   *
   * The caller still owns `pathIndexGen++` and `commitPending()` — one bump and one
   * commit per logical operation, not per name.
   */
  removeName(path, idx) {
    const linkIdx = this.linkInodes.size === 0 ? void 0 : this.linkInodes.get(path);
    if (linkIdx !== void 0) {
      this.linkInodes.delete(path);
      this.untrackLinkPath(idx, path);
      this.releaseInode(linkIdx, this.readInode(linkIdx));
      const target = this.readInode(idx);
      target.nlink = this.nameCount(idx);
      target.ctime = Date.now();
      this.writeInode(idx, target);
      this.deletePathIndex(path);
      return;
    }
    const inode = this.readInode(idx);
    const links = this.linkPathsByTarget.size === 0 ? void 0 : this.linkPathsByTarget.get(idx);
    if (links && links.size > 0) {
      const promoted = links.values().next().value;
      const promotedLinkIdx = this.linkInodes.get(promoted);
      this.nameParent[idx] = this.nameParent[promotedLinkIdx];
      this.linkInodes.delete(promoted);
      this.untrackLinkPath(idx, promoted);
      const link2 = this.readInode(promotedLinkIdx);
      inode.pathOffset = link2.pathOffset;
      inode.pathLength = link2.pathLength;
      inode.nlink = this.nameCount(idx);
      inode.ctime = Date.now();
      this.writeInode(idx, inode);
      this.releaseInode(promotedLinkIdx, link2);
      this.deletePathIndex(path);
      return;
    }
    inode.nlink = 0;
    if (this.isOpen(idx)) {
      const open2 = { ...inode };
      this.writeInode(idx, { ...inode, type: INODE_TYPE.FREE });
      this.inodeCache.set(idx, open2);
      this.orphans.add(idx);
    } else {
      this.releaseInode(idx, inode);
      this.freeBlockRange(inode.firstBlock, inode.blockCount);
    }
    this.deletePathIndex(path);
  }
  /**
   * Give the directory entry `oldPath` the path at `to`, on disk: in whichever inode owns the name,
   * the hard-link entry if it is a second name, otherwise the inode itself. Renaming a link must not
   * touch the file it names, and renaming the file must not disturb the links pointing at it.
   */
  writeNewPath(oldPath, idx, to, ctimeNow, movedFrom) {
    const ownerIdx = this.nameSlot(oldPath, idx);
    const owner = this.readInode(ownerIdx);
    owner.pathOffset = to.offset;
    owner.pathLength = to.length;
    if (ctimeNow) owner.ctime = ctimeNow;
    this.writeInode(ownerIdx, owner, movedFrom);
  }
  /** The same move in memory: the path index and the link registry. `newPath` must be free. */
  moveName(oldPath, newPath, idx) {
    const linkIdx = this.linkInodes.size === 0 ? void 0 : this.linkInodes.get(oldPath);
    if (linkIdx !== void 0) {
      this.linkInodes.delete(oldPath);
      this.linkInodes.set(newPath, linkIdx);
      this.untrackLinkPath(idx, oldPath);
      this.trackLinkPath(idx, newPath);
    }
    this.deletePathIndex(oldPath);
    this.setPathIndex(newPath, idx);
  }
  /**
   * Everything a directory rename does after the directory itself: remove what the old directory at
   * `to` still holds, and move what is under `from` along.
   *
   * Every entry stores its full path, so this is one write per entry, and a tab can go away among
   * them. The directory's own record, written first, therefore says where it came from until this is
   * done, and the next mount calls this again for whatever is left. Paths are only ever appended to
   * the path table, so an entry under `to` whose path lies before the directory's own was there
   * before the rename, and one behind it has already been moved.
   */
  completeDirectoryMove(dirIdx, from, to) {
    const dir = this.readInode(dirIdx);
    const oldPrefix = from + "/";
    const newPrefix = to + "/";
    if (this.hasDescendants(to)) {
      const replaced = [];
      for (const [path, idx] of this.pathIndex) {
        if (path.startsWith(newPrefix) && this.readInode(this.nameSlot(path, idx)).pathOffset < dir.pathOffset) replaced.push(path);
      }
      for (const path of replaced) this.removeName(path, this.pathIndex.get(path));
    }
    const moving = [];
    for (const [path, idx] of this.pathIndex) {
      if (path.startsWith(oldPrefix)) moving.push({ path, idx, to: this.appendPath(to + path.substring(from.length)) });
    }
    this.commitAllocations();
    for (const { path, idx, to: ref } of moving) {
      const newPath = to + path.substring(from.length);
      const there = this.pathIndex.get(newPath);
      if (there !== void 0) this.removeName(newPath, there);
      this.writeNewPath(path, idx, ref, 0);
      this.moveName(path, newPath, idx);
    }
    this.pathIndexGen++;
    this.writeInode(dirIdx, dir);
  }
  /**
   * Every OTHER name that reaches the same inode as `path`.
   *
   * Empty for the overwhelmingly common case of a file with one name, and answered
   * from a single map probe in that case. The OPFS mirror needs it: a write through
   * one name changes the bytes behind all of them, but OPFS has no hard links, so each
   * name is a separate file over there and has to be re-mirrored.
   */
  linkNamesFor(path) {
    if (this.linkPathsByTarget.size === 0) return [];
    path = this.normalizePath(path);
    const idx = this.pathIndex.get(path);
    if (idx === void 0) return [];
    const links = this.linkPathsByTarget.get(idx);
    if (!links || links.size === 0) return [];
    const names = [];
    const inode = this.readInode(idx);
    const primary = this.readPath(inode.pathOffset, inode.pathLength);
    if (primary !== path) names.push(primary);
    for (const link2 of links) if (link2 !== path) names.push(link2);
    return names;
  }
  // ========== Public API — called by server worker dispatch ==========
  /** Normalize a path: ensure leading /, resolve . and .. */
  normalizePath(p) {
    if (p.charCodeAt(0) !== 47) p = "/" + p;
    if (p.length === 1) return p;
    if (p.indexOf("/.") === -1 && p.indexOf("//") === -1 && p.charCodeAt(p.length - 1) !== 47) {
      return p;
    }
    const parts = p.split("/").filter(Boolean);
    const resolved = [];
    for (const part of parts) {
      if (part === ".") continue;
      if (part === "..") {
        resolved.pop();
        continue;
      }
      resolved.push(part);
    }
    return "/" + resolved.join("/");
  }
  // ---- READ ----
  read(path) {
    const t0 = this.debug ? performance.now() : 0;
    path = this.normalizePath(path);
    let idx = this.pathIndex.get(path);
    if (idx !== void 0) {
      const inode2 = this.inodeCache.get(idx);
      if (inode2) {
        if (inode2.type === INODE_TYPE.SYMLINK) {
          idx = this.resolvePathComponents(path, true);
        } else if (inode2.type === INODE_TYPE.DIRECTORY) {
          return { status: CODE_TO_STATUS.EISDIR, data: null };
        } else {
          const data2 = inode2.size > 0 ? this.readData(inode2.firstBlock, inode2.blockCount, inode2.size) : new Uint8Array(0);
          if (this.debug) {
            const t1 = performance.now();
            console.log(`[VFS read] path=${path} size=${inode2.size} TOTAL=${(t1 - t0).toFixed(3)}ms (fast)`);
          }
          return { status: 0, data: data2 };
        }
      }
    }
    if (idx === void 0) idx = this.resolvePathComponents(path, true);
    if (idx === void 0) return { status: this.resolveFailureStatus(), data: null };
    const inode = this.readInode(idx);
    if (inode.type === INODE_TYPE.DIRECTORY) return { status: CODE_TO_STATUS.EISDIR, data: null };
    const data = inode.size > 0 ? this.readData(inode.firstBlock, inode.blockCount, inode.size) : new Uint8Array(0);
    if (this.debug) {
      const t1 = performance.now();
      console.log(`[VFS read] path=${path} size=${inode.size} TOTAL=${(t1 - t0).toFixed(3)}ms (slow path)`);
    }
    return { status: 0, data };
  }
  /**
   * The file a write to `path` lands in: an existing one (`idx`), or the path to create. Neither is
   * a directory.
   */
  resolveWriteTarget(path) {
    const parentStatus = this.ensureParent(path);
    if (parentStatus !== 0) return { status: parentStatus, path };
    let idx = this.resolvePathComponents(path, true);
    if (idx === void 0) {
      const linkTarget = this.resolveDanglingLink(path);
      if (linkTarget === null) return { status: CODE_TO_STATUS.ELOOP, path };
      if (linkTarget !== path) {
        path = linkTarget;
        const targetParentStatus = this.ensureParent(path);
        if (targetParentStatus !== 0) return { status: targetParentStatus, path };
        idx = this.resolvePathComponents(path, true);
      }
    }
    const isDirectory = idx === void 0 ? this.isImplicitDirectory(path) : this.readInode(idx).type === INODE_TYPE.DIRECTORY;
    return { status: isDirectory ? CODE_TO_STATUS.EISDIR : 0, path, idx };
  }
  // ---- WRITE ----
  write(path, data, flags = 0) {
    const t0 = this.debug ? performance.now() : 0;
    path = this.normalizePath(path);
    const t1 = this.debug ? performance.now() : 0;
    const target = this.resolveWriteTarget(path);
    if (target.status !== 0) return { status: target.status };
    path = target.path;
    const existingIdx = target.idx;
    const t3 = this.debug ? performance.now() : 0;
    let tAlloc = t3, tData = t3, tInode = t3;
    if (existingIdx !== void 0) {
      const inode = this.readInode(existingIdx);
      const neededBlocks = Math.ceil(data.byteLength / this.blockSize);
      const first = this.allocateForReplacement(inode, neededBlocks);
      tAlloc = this.debug ? performance.now() : 0;
      if (neededBlocks > 0) this.writeData(first, data);
      tData = this.debug ? performance.now() : 0;
      this.setContents(existingIdx, inode, first, neededBlocks, data.byteLength);
      tInode = this.debug ? performance.now() : 0;
    } else {
      const mode = DEFAULT_FILE_MODE & ~(this.umask & 511);
      this.createInode(path, INODE_TYPE.FILE, mode, data.byteLength, data);
      tAlloc = this.debug ? performance.now() : 0;
      tData = tAlloc;
      tInode = tAlloc;
    }
    this.commitPending();
    if (flags & 1) this.flush();
    const tFlush = this.debug ? performance.now() : 0;
    if (this.debug) {
      const existing = existingIdx !== void 0;
      console.log(`[VFS write] path=${path} size=${data.byteLength} ${existing ? "UPDATE" : "CREATE"} normalize=${(t1 - t0).toFixed(3)}ms resolve=${(t3 - t1).toFixed(3)}ms alloc=${(tAlloc - t3).toFixed(3)}ms data=${(tData - tAlloc).toFixed(3)}ms inode=${(tInode - tData).toFixed(3)}ms flush=${(tFlush - tInode).toFixed(3)}ms TOTAL=${(tFlush - t0).toFixed(3)}ms`);
    }
    return { status: 0 };
  }
  // ---- APPEND ----
  append(path, data) {
    path = this.normalizePath(path);
    const existingIdx = this.resolvePathComponents(path, true);
    if (existingIdx === void 0) {
      return this.write(path, data);
    }
    const inode = this.readInode(existingIdx);
    if (inode.type === INODE_TYPE.DIRECTORY) return { status: CODE_TO_STATUS.EISDIR };
    const combinedSize = inode.size + data.byteLength;
    const neededBlocks = Math.ceil(combinedSize / this.blockSize);
    if (neededBlocks <= inode.blockCount) {
      this.handle.write(data, { at: this.dataOffset + inode.firstBlock * this.blockSize + inode.size });
      this.setContents(existingIdx, inode, inode.firstBlock, inode.blockCount, combinedSize);
      this.commitPending();
      return { status: 0 };
    }
    const first = this.copyToLargerRun(inode, neededBlocks);
    this.handle.write(data, { at: this.blockAt(first) + inode.size });
    this.setContents(existingIdx, inode, first, neededBlocks, combinedSize);
    this.commitPending();
    return { status: 0 };
  }
  // ---- UNLINK ----
  unlink(path) {
    if (!path) return { status: CODE_TO_STATUS.ENOENT };
    const trailingSlash = path.length > 1 && (path.endsWith("/") || path.endsWith("/."));
    path = this.normalizePath(path);
    const idx = this.pathIndex.get(path);
    if (idx === void 0) {
      if (trailingSlash && this.isImplicitDirectory(path)) return { status: CODE_TO_STATUS.EISDIR };
      return { status: CODE_TO_STATUS.ENOENT };
    }
    const inode = this.readInode(idx);
    if (inode.type === INODE_TYPE.DIRECTORY) return { status: CODE_TO_STATUS.EISDIR };
    if (trailingSlash) return { status: CODE_TO_STATUS.ENOTDIR };
    const parentIdx = this.nameParent[this.nameSlot(path, idx)] - 1;
    this.removeName(path, idx);
    this.pathIndexGen++;
    this.touchParentDir(path, Date.now(), parentIdx);
    this.commitPending();
    return { status: 0 };
  }
  // ---- STAT ----
  stat(path) {
    path = this.normalizePath(path);
    const idx = this.resolvePathComponents(path, true);
    if (idx === void 0) {
      const failure = this.resolveFailureStatus();
      if (this.isImplicitDirectory(path)) {
        return this.encodeImplicitDirStatResponse(path);
      }
      return { status: failure, data: null };
    }
    return this.encodeStatResponse(idx);
  }
  // ---- LSTAT (no symlink follow for the FINAL component) ----
  lstat(path) {
    path = this.normalizePath(path);
    let idx = this.resolvePathComponents(path, false);
    if (idx === void 0) {
      idx = this.resolvePathComponents(path, true);
      if (idx === void 0) {
        if (this.isImplicitDirectory(path)) {
          return this.encodeImplicitDirStatResponse(path);
        }
        return { status: CODE_TO_STATUS.ENOENT, data: null };
      }
    }
    return this.encodeStatResponse(idx);
  }
  encodeStatResponse(idx) {
    const inode = this.readInode(idx);
    const nlink = inode.type === INODE_TYPE.DIRECTORY ? 2 + this.countSubdirectories(this.readPath(inode.pathOffset, inode.pathLength)) : this.nameCount(idx);
    const buf = new Uint8Array(53);
    const view = new DataView(buf.buffer);
    view.setUint8(0, inode.type);
    view.setUint32(1, inode.mode, true);
    view.setFloat64(5, inode.size, true);
    view.setFloat64(13, inode.mtime, true);
    view.setFloat64(21, inode.ctime, true);
    view.setFloat64(29, inode.atime, true);
    view.setUint32(37, inode.uid, true);
    view.setUint32(41, inode.gid, true);
    view.setUint32(45, idx, true);
    view.setUint32(49, nlink, true);
    return { status: 0, data: buf };
  }
  // ---- MKDIR ----
  /**
   * mkdir(2). `reqMode` is the caller's requested permission mode; the umask is subtracted from it
   * here exactly as the kernel does. It defaults to 0o777 so an omitted mode still lands on the
   * historical 0o755 under the default 0o022 umask.
   *
   * Honouring the mode is not cosmetic: software that creates a private directory and then stats it
   * back treats a widened mode as a security failure and aborts. Chrome's ProcessSingleton is the
   * canonical case — it mkdtemp()s its socket directory and CHECKs that the mode is exactly 0700,
   * killing the browser at startup when the filesystem silently returns 0755.
   */
  mkdir(path, flags = 0, reqMode = 511) {
    path = this.normalizePath(path);
    const recursive = (flags & 1) !== 0;
    if (recursive) {
      return this.mkdirRecursive(path, reqMode);
    }
    if (this.pathIndex.has(path) || this.isImplicitDirectory(path)) {
      return { status: CODE_TO_STATUS.EEXIST, data: null };
    }
    const parentStatus = this.ensureParent(path);
    if (parentStatus !== 0) return { status: parentStatus, data: null };
    this.createInode(path, INODE_TYPE.DIRECTORY, this.dirModeFor(reqMode), 0);
    this.commitPending();
    return { status: 0, data: null };
  }
  /** Permission bits a new directory gets: the request minus the umask, plus the S_IFDIR type. */
  dirModeFor(reqMode) {
    return S_IFDIR | reqMode & 4095 & ~(this.umask & 511);
  }
  /** Same, for a newly created regular file. Node's open defaults reqMode to 0o666 → 0o644. */
  fileModeFor(reqMode) {
    return S_IFREG | reqMode & 4095 & ~(this.umask & 511);
  }
  mkdirRecursive(path, reqMode = 511) {
    const parts = path.split("/").filter(Boolean);
    let current = "";
    const missing = [];
    let parentIdx = -1;
    for (const part of parts) {
      current += "/" + part;
      if (this.pathIndex.has(current)) {
        const idx = this.pathIndex.get(current);
        const inode = this.readInode(idx);
        if (inode.type !== INODE_TYPE.DIRECTORY) {
          return { status: CODE_TO_STATUS.ENOTDIR, data: null };
        }
        parentIdx = idx;
        continue;
      }
      missing.push(this.prepareInode(current, INODE_TYPE.DIRECTORY, this.dirModeFor(reqMode), 0));
    }
    if (missing.length) this.commitAllocations();
    for (const dir of missing) {
      if (parentIdx >= 0) {
        this.parentHintPath = dir.path;
        this.parentHintIdx = parentIdx;
        this.parentHintGen = this.pathIndexGen;
      }
      parentIdx = this.publishInode(dir);
    }
    this.commitPending();
    return { status: 0, data: missing.length ? encoder10.encode(missing[0].path) : null };
  }
  // ---- RMDIR ----
  rmdir(path, flags = 0) {
    if (!path) return { status: CODE_TO_STATUS.ENOENT };
    if (path === "." || path.endsWith("/.")) return { status: CODE_TO_STATUS.EINVAL };
    path = this.normalizePath(path);
    const recursive = (flags & 1) !== 0;
    const idx = this.pathIndex.get(path);
    if (idx === void 0) {
      if (this.isImplicitDirectory(path)) {
        const children2 = this.getDirectChildrenWithImplicit(path);
        if (children2.length > 0) {
          if (!recursive) return { status: CODE_TO_STATUS.ENOTEMPTY };
          for (const desc of this.getAllDescendants(path)) {
            this.removeName(desc, this.pathIndex.get(desc));
          }
          this.pathIndexGen++;
          this.commitPending();
        }
        return { status: 0 };
      }
      return { status: CODE_TO_STATUS.ENOENT };
    }
    const inode = this.readInode(idx);
    if (inode.type !== INODE_TYPE.DIRECTORY) return { status: CODE_TO_STATUS.ENOTDIR };
    const children = this.getDirectChildren(path);
    if (children.length > 0) {
      if (!recursive) return { status: CODE_TO_STATUS.ENOTEMPTY };
      for (const child of this.getAllDescendants(path)) {
        this.removeName(child, this.pathIndex.get(child));
      }
    }
    if (path === "/") {
      this.pathIndexGen++;
      this.commitPending();
      return { status: 0 };
    }
    const parentIdx = this.nameParent[idx] - 1;
    this.removeName(path, idx);
    this.pathIndexGen++;
    this.touchParentDir(path, Date.now(), parentIdx);
    this.commitPending();
    return { status: 0 };
  }
  // ---- READDIR ----
  readdir(path, flags = 0) {
    path = this.normalizePath(path);
    const resolved = this.resolvePathFull(path, true);
    let effectiveDirPath;
    if (resolved) {
      const inode = this.readInode(resolved.idx);
      if (inode.type !== INODE_TYPE.DIRECTORY) return { status: CODE_TO_STATUS.ENOTDIR, data: null };
      effectiveDirPath = resolved.resolvedPath;
    } else if (this.isImplicitDirectory(path)) {
      effectiveDirPath = path;
    } else {
      return { status: CODE_TO_STATUS.ENOENT, data: null };
    }
    const withFileTypes = (flags & 1) !== 0;
    if (withFileTypes) {
      this.ensureChildIndex();
      const typedNames = this.childIndex.get(effectiveDirPath);
      if (!typedNames) return { status: 0, data: new Uint8Array([0, 0, 0, 0]) };
      const names2 = [...typedNames.keys()].sort();
      const prefix = effectiveDirPath === "/" ? "/" : effectiveDirPath + "/";
      let capacity2 = 4;
      for (const name of names2) capacity2 += 3 + name.length * 3;
      const buf2 = new Uint8Array(capacity2);
      const view2 = new DataView(buf2.buffer);
      view2.setUint32(0, names2.length, true);
      let offset2 = 4;
      for (const name of names2) {
        const { written } = encoder10.encodeInto(name, buf2.subarray(offset2 + 2));
        view2.setUint16(offset2, written, true);
        offset2 += 2 + written;
        const childIdx = this.pathIndex.get(prefix + name);
        buf2[offset2++] = childIdx === void 0 ? INODE_TYPE.DIRECTORY : this.readInode(childIdx).type;
      }
      return { status: 0, data: buf2.subarray(0, offset2) };
    }
    this.ensureChildIndex();
    const childNames = this.childIndex.get(effectiveDirPath);
    if (!childNames) return { status: 0, data: new Uint8Array([0, 0, 0, 0]) };
    const names = [...childNames.keys()].sort();
    let capacity = 4;
    for (const name of names) capacity += 2 + name.length * 3;
    const buf = new Uint8Array(capacity);
    const view = new DataView(buf.buffer);
    view.setUint32(0, names.length, true);
    let offset = 4;
    for (const name of names) {
      const { written } = encoder10.encodeInto(name, buf.subarray(offset + 2));
      view.setUint16(offset, written, true);
      offset += 2 + written;
    }
    return { status: 0, data: buf.subarray(0, offset) };
  }
  // ---- RENAME ----
  /**
   * `replaceContents` is what builds before 4.3.8 did when a directory was renamed onto one that is
   * not empty: everything in it was deleted. rename(2) and node refuse, and so does every caller now.
   * It remains because a volume can still arrive with such a rename half done, which a mount
   * completes ({@link completeDirectoryMove}), and the crash tests have to be able to make one.
   */
  rename(oldPath, newPath, replaceContents = false) {
    if (!oldPath || !newPath) return { status: CODE_TO_STATUS.ENOENT };
    const dstTrailingSlash = newPath.length > 1 && (newPath.endsWith("/") || newPath.endsWith("/."));
    oldPath = this.normalizePath(oldPath);
    newPath = this.normalizePath(newPath);
    const idx = this.pathIndex.get(oldPath);
    if (idx === void 0) return { status: CODE_TO_STATUS.ENOENT };
    if (dstTrailingSlash && this.readInode(idx).type !== INODE_TYPE.DIRECTORY) {
      const dstIdx = this.pathIndex.get(newPath);
      if (dstIdx === void 0 && !this.isImplicitDirectory(newPath)) {
        return { status: CODE_TO_STATUS.ENOENT };
      }
      if (dstIdx !== void 0 && this.readInode(dstIdx).type !== INODE_TYPE.DIRECTORY) {
        return { status: CODE_TO_STATUS.ENOTDIR };
      }
      return { status: CODE_TO_STATUS.EISDIR };
    }
    if (oldPath === newPath) return { status: 0 };
    if (this.pathIndex.get(newPath) === idx) return { status: 0 };
    if (this.readInode(idx).type === INODE_TYPE.DIRECTORY) {
      if (isUnder(newPath, oldPath)) return { status: CODE_TO_STATUS.EINVAL };
      if (isUnder(oldPath, newPath)) return { status: CODE_TO_STATUS.ENOTEMPTY };
    }
    const parentStatus = this.ensureParent(newPath);
    if (parentStatus !== 0) return { status: parentStatus };
    const newParentIdx = this.takeParentHint(newPath);
    const existingIdx = this.pathIndex.get(newPath);
    const targetIsImplicitDir = existingIdx === void 0 && this.isImplicitDirectory(newPath);
    if (existingIdx !== void 0 || targetIsImplicitDir) {
      const srcIsDir = this.readInode(idx).type === INODE_TYPE.DIRECTORY;
      const dstIsDir = targetIsImplicitDir || existingIdx !== void 0 && this.readInode(existingIdx).type === INODE_TYPE.DIRECTORY;
      if (srcIsDir && !dstIsDir) return { status: CODE_TO_STATUS.ENOTDIR };
      if (!srcIsDir && dstIsDir) return { status: CODE_TO_STATUS.EISDIR };
      if (dstIsDir && !replaceContents && this.hasDescendants(newPath)) return { status: CODE_TO_STATUS.ENOTEMPTY };
    }
    const inode = this.readInode(idx);
    const slot = this.nameSlot(oldPath, idx);
    const oldParentIdx = this.nameParent[slot] - 1;
    const now2 = Date.now();
    const contentsMove = inode.type === INODE_TYPE.DIRECTORY && (this.hasDescendants(oldPath) || this.hasDescendants(newPath));
    const oldRef = { offset: inode.pathOffset, length: inode.pathLength };
    const newRef = this.appendPath(newPath);
    this.commitAllocations();
    this.writeNewPath(oldPath, idx, newRef, now2, contentsMove ? oldRef : void 0);
    if (existingIdx !== void 0) this.removeName(newPath, existingIdx);
    this.moveName(oldPath, newPath, idx);
    this.pathIndexGen++;
    if (contentsMove) this.completeDirectoryMove(idx, oldPath, newPath);
    this.nameParent[slot] = this.touchRenameDirs(oldPath, newPath, now2, newParentIdx, oldParentIdx) + 1;
    this.commitPending();
    return { status: 0 };
  }
  // ---- EXISTS ----
  exists(path) {
    path = this.normalizePath(path);
    const idx = this.resolvePathComponents(path, true);
    const buf = new Uint8Array(1);
    buf[0] = idx !== void 0 || this.isImplicitDirectory(path) ? 1 : 0;
    return { status: 0, data: buf };
  }
  // ---- TRUNCATE ----
  truncate(path, len = 0) {
    path = this.normalizePath(path);
    const idx = this.resolvePathComponents(path, true);
    if (idx === void 0) return { status: this.resolveFailureStatus() };
    return this.truncateInode(idx, len);
  }
  truncateInode(idx, len) {
    const inode = this.readInode(idx);
    if (inode.type === INODE_TYPE.DIRECTORY) return { status: CODE_TO_STATUS.EISDIR };
    const neededBlocks = Math.ceil(len / this.blockSize);
    let first = inode.firstBlock;
    if (len > inode.size) {
      const knownZeroFrom = this.handle.getSize();
      if (neededBlocks > inode.blockCount) first = this.copyToLargerRun(inode, neededBlocks);
      this.zeroFileRange(this.blockAt(first) + inode.size, len - inode.size, knownZeroFrom);
    }
    this.setContents(idx, inode, first, neededBlocks, len);
    this.commitPending();
    return { status: 0 };
  }
  // ---- COPY ----
  copy(srcPath, destPath, flags = 0) {
    srcPath = this.normalizePath(srcPath);
    destPath = this.normalizePath(destPath);
    const srcIdx = this.resolvePathComponents(srcPath, true);
    if (srcIdx === void 0) return { status: this.resolveFailureStatus() };
    const srcInode = this.readInode(srcIdx);
    if (srcInode.type === INODE_TYPE.DIRECTORY) return { status: CODE_TO_STATUS.ENOTSUP };
    if (flags & 1 && (this.pathIndex.has(destPath) || this.isImplicitDirectory(destPath))) {
      return { status: CODE_TO_STATUS.EEXIST };
    }
    if (srcPath === destPath) return { status: 0 };
    const dest = this.resolveWriteTarget(destPath);
    if (dest.status !== 0) return { status: dest.status };
    const mode = S_IFREG | srcInode.mode & 4095;
    const { size } = srcInode;
    const blockCount = Math.ceil(size / this.blockSize);
    const prepared = dest.idx === void 0 ? this.prepareInode(dest.path, INODE_TYPE.FILE, mode, size) : { idx: dest.idx, path: dest.path, inode: this.readInode(dest.idx) };
    const { inode } = prepared;
    const first = dest.idx === void 0 || dest.idx === srcIdx ? this.allocateBlocks(blockCount) : this.allocateForReplacement(inode, blockCount);
    copyWithin(this.handle, this.blockAt(srcInode.firstBlock), this.blockAt(first), size);
    if (dest.idx === void 0) {
      inode.firstBlock = first;
      inode.blockCount = blockCount;
      this.commitAllocations();
      this.publishInode(prepared);
    } else {
      inode.mode = inode.mode & S_IFMT | srcInode.mode & 4095;
      this.setContents(dest.idx, inode, first, blockCount, size);
    }
    this.commitPending();
    return { status: 0 };
  }
  // ---- ACCESS ----
  access(path, mode = 0) {
    if (!path) return { status: CODE_TO_STATUS.ENOENT };
    path = this.normalizePath(path);
    const idx = this.resolvePathComponents(path, true);
    if (idx === void 0) {
      const failure = this.resolveFailureStatus();
      if (this.isImplicitDirectory(path)) return { status: 0 };
      return { status: failure };
    }
    if (mode === 0) return { status: 0 };
    if (!this.strictPermissions) return { status: 0 };
    const inode = this.readInode(idx);
    const filePerm = this.getEffectivePermission(inode);
    if (mode & 4 && !(filePerm & 4)) return { status: CODE_TO_STATUS.EACCES };
    if (mode & 2 && !(filePerm & 2)) return { status: CODE_TO_STATUS.EACCES };
    if (mode & 1 && !(filePerm & 1)) return { status: CODE_TO_STATUS.EACCES };
    return { status: 0 };
  }
  getEffectivePermission(inode) {
    const modeBits = inode.mode & 511;
    if (this.processUid === inode.uid) return modeBits >>> 6 & 7;
    if (this.processGid === inode.gid) return modeBits >>> 3 & 7;
    return modeBits & 7;
  }
  // ---- REALPATH ----
  realpath(path) {
    path = this.normalizePath(path);
    const idx = this.resolvePathComponents(path, true);
    if (idx === void 0) {
      const failure = this.resolveFailureStatus();
      if (this.isImplicitDirectory(path)) {
        return { status: 0, data: encoder10.encode(path) };
      }
      return { status: failure, data: null };
    }
    const inode = this.readInode(idx);
    const resolvedPath = this.readPath(inode.pathOffset, inode.pathLength);
    return { status: 0, data: encoder10.encode(resolvedPath) };
  }
  // ---- CHMOD ----
  /**
   * `follow: false` is `lchmod` — act on the symlink itself rather than what it points at.
   *
   * This used to have no such parameter and `lchmod` simply called `chmod`, so it changed the
   * **target's** permissions: the one thing the `l` prefix exists to prevent. `resolvePathComponents`
   * already distinguishes the two, exactly as `stat` and `lstat` do.
   */
  chmod(path, mode, follow = true) {
    if (!path) return { status: CODE_TO_STATUS.ENOENT };
    path = this.normalizePath(path);
    const idx = this.resolvePathComponents(path, follow);
    if (idx === void 0) return { status: this.resolveFailureStatus() };
    const inode = this.readInode(idx);
    inode.mode = inode.mode & S_IFMT | mode & 4095;
    inode.ctime = Date.now();
    this.writeInode(idx, inode);
    return { status: 0 };
  }
  // ---- CHOWN ----
  /** `follow: false` is `lchown` — the link's own ownership, not its target's. */
  chown(path, uid, gid, follow = true) {
    if (!path) return { status: CODE_TO_STATUS.ENOENT };
    path = this.normalizePath(path);
    const idx = this.resolvePathComponents(path, follow);
    if (idx === void 0) return { status: this.resolveFailureStatus() };
    const inode = this.readInode(idx);
    inode.uid = uid;
    inode.gid = gid;
    inode.ctime = Date.now();
    this.writeInode(idx, inode);
    return { status: 0 };
  }
  // ---- UTIMES ----
  /** `follow: false` is `lutimes` — timestamps on the symlink itself, not on its target. */
  utimes(path, atime, mtime, follow = true) {
    if (!path) return { status: CODE_TO_STATUS.ENOENT };
    path = this.normalizePath(path);
    const idx = this.resolvePathComponents(path, follow);
    if (idx === void 0) return { status: this.resolveFailureStatus() };
    const inode = this.readInode(idx);
    inode.atime = atime;
    inode.mtime = mtime;
    inode.ctime = Date.now();
    this.writeInode(idx, inode);
    return { status: 0 };
  }
  // ---- SYMLINK ----
  symlink(target, linkPath) {
    linkPath = this.normalizePath(linkPath);
    if (this.pathIndex.has(linkPath) || this.isImplicitDirectory(linkPath)) {
      return { status: CODE_TO_STATUS.EEXIST };
    }
    const parentStatus = this.ensureParent(linkPath);
    if (parentStatus !== 0) return { status: parentStatus };
    const targetBytes = encoder10.encode(target);
    this.createInode(linkPath, INODE_TYPE.SYMLINK, DEFAULT_SYMLINK_MODE, targetBytes.byteLength, targetBytes);
    this.commitPending();
    return { status: 0 };
  }
  // ---- READLINK ----
  readlink(path) {
    if (!path) return { status: CODE_TO_STATUS.ENOENT, data: null };
    const trailingSlash = path.length > 1 && (path.endsWith("/") || path.endsWith("/."));
    path = this.normalizePath(path);
    if (trailingSlash) {
      const resolved = this.resolvePathComponents(path, true);
      if (resolved === void 0) return { status: this.resolveFailureStatus(), data: null };
      return { status: CODE_TO_STATUS.EINVAL, data: null };
    }
    const idx = this.pathIndex.get(path);
    if (idx === void 0) return { status: CODE_TO_STATUS.ENOENT, data: null };
    const inode = this.readInode(idx);
    if (inode.type !== INODE_TYPE.SYMLINK) return { status: CODE_TO_STATUS.EINVAL, data: null };
    const target = this.readData(inode.firstBlock, inode.blockCount, inode.size);
    return { status: 0, data: target };
  }
  /**
   * link(2) — a real second name for one inode, not a copy.
   *
   * `newPath` becomes an INODE_TYPE.HARDLINK entry holding that name and the target's
   * inode index, and the path index maps it straight to the target. So the two names
   * share an inode number, a write through either is visible through the other, and
   * `nlink` counts the names that exist. The entry is in the inode table, so the mount
   * scan rebuilds the second name — the property the previous in-memory-only attempt
   * lacked, which made every link vanish on reload.
   *
   * Linking a directory is EPERM, as it is on Linux. The final component of
   * `existingPath` is resolved through symlinks (long-standing behaviour here), so a
   * link to a symlink names the file the symlink points at.
   */
  link(existingPath, newPath) {
    existingPath = this.normalizePath(existingPath);
    newPath = this.normalizePath(newPath);
    const srcIdx = this.resolvePathComponents(existingPath, true);
    if (srcIdx === void 0) return { status: this.resolveFailureStatus() };
    const srcInode = this.readInode(srcIdx);
    if (srcInode.type === INODE_TYPE.DIRECTORY) return { status: CODE_TO_STATUS.EPERM };
    if (this.pathIndex.has(newPath) || this.isImplicitDirectory(newPath)) {
      return { status: CODE_TO_STATUS.EEXIST };
    }
    const parentStatus = this.ensureParent(newPath);
    if (parentStatus !== 0) return { status: parentStatus };
    const newParentIdx = this.takeParentHint(newPath);
    const linkIdx = this.createLinkInode(newPath, srcIdx);
    this.linkInodes.set(newPath, linkIdx);
    this.trackLinkPath(srcIdx, newPath);
    this.setPathIndex(newPath, srcIdx);
    this.pathIndexGen++;
    srcInode.nlink = this.nameCount(srcIdx);
    srcInode.ctime = Date.now();
    this.writeInode(srcIdx, srcInode);
    this.nameParent[linkIdx] = this.touchParentDir(newPath, srcInode.ctime, newParentIdx) + 1;
    this.commitPending();
    return { status: 0 };
  }
  // ---- OPEN (file descriptor) ----
  /**
   * open(2). `reqMode` is the mode an O_CREAT open asks for; the umask is subtracted from it
   * here, as the kernel does. It defaults to 0o666 — Node's default for `open` — so an omitted
   * mode still lands on the historical 0o644 under the default 0o022 umask.
   *
   * The mode applies **only when the file is created**. Re-opening an existing file with a
   * different mode leaves its permissions alone, matching open(2) and Node.
   */
  open(path, flags, tabId, reqMode = 438) {
    if (!path) return { status: CODE_TO_STATUS.ENOENT, data: null };
    const trailingSlash = path.length > 1 && (path.endsWith("/") || path.endsWith("/."));
    path = this.normalizePath(path);
    const hasCreate = (flags & 64) !== 0;
    const hasTrunc = (flags & 512) !== 0;
    const hasExcl = (flags & 128) !== 0;
    let idx = this.resolvePathComponents(path, true);
    if (trailingSlash && idx !== void 0 && this.readInode(idx).type !== INODE_TYPE.DIRECTORY) {
      return { status: CODE_TO_STATUS.ENOTDIR, data: null };
    }
    if (idx === void 0) {
      const linkTarget = this.resolveDanglingLink(path);
      if (linkTarget === null) return { status: CODE_TO_STATUS.ELOOP, data: null };
      if (linkTarget !== path) {
        path = linkTarget;
        idx = this.resolvePathComponents(path, true);
      }
    }
    if (_VFSEngine.isWritable(flags)) {
      const isDirectory = idx !== void 0 ? this.readInode(idx).type === INODE_TYPE.DIRECTORY : this.isImplicitDirectory(path);
      if (isDirectory) return { status: CODE_TO_STATUS.EISDIR, data: null };
    }
    if (idx === void 0) {
      if (!hasCreate) return { status: this.resolveFailureStatus(), data: null };
      const parentStatus = this.ensureParent(path);
      if (parentStatus !== 0) return { status: parentStatus, data: null };
      idx = this.createInode(path, INODE_TYPE.FILE, this.fileModeFor(reqMode), 0);
      this.commitPending();
    } else if (hasExcl && hasCreate) {
      return { status: CODE_TO_STATUS.EEXIST, data: null };
    } else if (hasTrunc) {
      this.truncate(path, 0);
    }
    const fd = this.nextFd++;
    this.fdTable.set(fd, { tabId, inodeIdx: idx, position: 0, flags });
    const buf = new Uint8Array(4);
    new DataView(buf.buffer).setUint32(0, fd, true);
    return { status: 0, data: buf };
  }
  // ---- CLOSE ----
  close(fd) {
    const entry = this.fdTable.get(fd);
    if (!entry) return { status: CODE_TO_STATUS.EBADF };
    this.fdTable.delete(fd);
    this.dropOrphan(entry.inodeIdx);
    return { status: 0 };
  }
  isOpen(idx) {
    for (const entry of this.fdTable.values()) if (entry.inodeIdx === idx) return true;
    return false;
  }
  /** Give up an inode without a name when its last descriptor is closed. */
  dropOrphan(idx) {
    if (!this.orphans.has(idx) || this.isOpen(idx)) return;
    const { firstBlock, blockCount } = this.readInode(idx);
    this.orphans.delete(idx);
    this.inodeCache.delete(idx);
    this.nameParent[idx] = 0;
    if (idx < this.freeInodeHint) this.freeInodeHint = idx;
    this.freeBlockRange(firstBlock, blockCount);
  }
  // ---- FREAD ----
  fread(fd, length, position) {
    const entry = this.fdTable.get(fd);
    if (!entry) return { status: CODE_TO_STATUS.EBADF, data: null };
    if (!_VFSEngine.isReadable(entry.flags)) return { status: CODE_TO_STATUS.EBADF, data: null };
    const inode = this.readInode(entry.inodeIdx);
    if (inode.type === INODE_TYPE.DIRECTORY) return { status: CODE_TO_STATUS.EISDIR, data: null };
    const pos = position ?? entry.position;
    const readLen = Math.min(length, inode.size - pos);
    if (readLen <= 0) return { status: 0, data: new Uint8Array(0) };
    const dataOffset = this.dataOffset + inode.firstBlock * this.blockSize + pos;
    const buf = new Uint8Array(readLen);
    this.handle.read(buf, { at: dataOffset });
    if (position === null) {
      entry.position += readLen;
    }
    return { status: 0, data: buf };
  }
  // ---- FWRITE ----
  fwrite(fd, data, position) {
    const entry = this.fdTable.get(fd);
    if (!entry) return { status: CODE_TO_STATUS.EBADF, data: null };
    if (!_VFSEngine.isWritable(entry.flags)) return { status: CODE_TO_STATUS.EBADF, data: null };
    const inode = this.readInode(entry.inodeIdx);
    const isAppend = (entry.flags & 1024) !== 0;
    const pos = isAppend ? inode.size : position ?? entry.position;
    const endPos = pos + data.byteLength;
    const neededBlocks = Math.ceil(endPos / this.blockSize);
    let { firstBlock: first, blockCount } = inode;
    const knownZeroFrom = neededBlocks > blockCount ? this.handle.getSize() : Infinity;
    if (neededBlocks > blockCount) {
      first = this.copyToLargerRun(inode, neededBlocks);
      blockCount = neededBlocks;
    }
    this.zeroFileRange(this.blockAt(first) + inode.size, pos - inode.size, knownZeroFrom);
    this.handle.write(data, { at: this.blockAt(first) + pos });
    this.setContents(entry.inodeIdx, inode, first, blockCount, Math.max(inode.size, endPos));
    if (position === null) {
      entry.position = endPos;
    }
    this.commitPending();
    const buf = new Uint8Array(4);
    new DataView(buf.buffer).setUint32(0, data.byteLength, true);
    return { status: 0, data: buf };
  }
  // ---- FSTAT ----
  fstat(fd) {
    const entry = this.fdTable.get(fd);
    if (!entry) return { status: CODE_TO_STATUS.EBADF, data: null };
    if (entry.implicitPath) return this.encodeImplicitDirStatResponse(entry.implicitPath);
    return this.encodeStatResponse(entry.inodeIdx);
  }
  // ---- FTRUNCATE ----
  ftruncate(fd, len = 0) {
    const entry = this.fdTable.get(fd);
    if (!entry) return { status: CODE_TO_STATUS.EBADF };
    if (!_VFSEngine.isWritable(entry.flags)) return { status: CODE_TO_STATUS.EINVAL };
    return this.truncateInode(entry.inodeIdx, len);
  }
  // ---- FSYNC ----
  /**
   * Real volume statistics.
   *
   * `statfs` used to be answered by the filesystem layer with fixed constants — always ~4 GB
   * capacity and ~2 GB free, whatever the volume actually held — so anything checking free space
   * before a large write got a number unrelated to reality. These come from the superblock the
   * allocator maintains.
   *
   * Payload: [type u32][bsize u32][blocks u32][bfree u32][files u32][ffree u32].
   */
  statfs(path = "/") {
    if (!path) return { status: CODE_TO_STATUS.ENOENT, data: null };
    path = this.normalizePath(path);
    if (this.resolvePathComponents(path, true) === void 0 && !this.isImplicitDirectory(path)) {
      return { status: this.resolveFailureStatus(), data: null };
    }
    const usedInodes = new Set(this.pathIndex.values()).size + this.linkInodes.size;
    const buf = new Uint8Array(24);
    const dv = new DataView(buf.buffer);
    dv.setUint32(0, VFS_MAGIC, true);
    dv.setUint32(4, this.blockSize, true);
    dv.setUint32(8, this.totalBlocks, true);
    dv.setUint32(12, this.freeBlocks, true);
    dv.setUint32(16, this.inodeCount, true);
    dv.setUint32(20, Math.max(0, this.inodeCount - usedInodes), true);
    return { status: 0, data: buf };
  }
  /**
   * fsync(2) / fdatasync(2).
   *
   * Everything here is committed to one backing handle, so there is nothing per-descriptor to
   * flush — but the descriptor still has to be *checked*. `fs.fsyncSync(fd)` on a closed or
   * never-opened fd answers EBADF in node, and reporting success instead turns a use-after-close
   * into silence at the one call whose entire job is to confirm the data is safe.
   *
   * `fd` is optional because the volume-wide flush behind `promises.flush()` has no descriptor
   * to name, and because a request encoded by an older worker carries no fd payload.
   */
  fsync(fd) {
    if (fd !== void 0 && !this.fdTable.has(fd)) return { status: CODE_TO_STATUS.EBADF };
    this.flush();
    return { status: 0 };
  }
  // ---- FCHMOD ----
  // fd-based chmod: look up the inode directly from the fd table and mutate
  // its mode bits. Native Node does the same thing at the libuv layer.
  fchmod(fd, mode) {
    const entry = this.fdTable.get(fd);
    if (!entry) return { status: CODE_TO_STATUS.EBADF };
    if (entry.implicitPath) return { status: 0 };
    const inode = this.readInode(entry.inodeIdx);
    inode.mode = inode.mode & S_IFMT | mode & 4095;
    inode.ctime = Date.now();
    this.writeInode(entry.inodeIdx, inode);
    return { status: 0 };
  }
  // ---- FCHOWN ----
  fchown(fd, uid, gid) {
    const entry = this.fdTable.get(fd);
    if (!entry) return { status: CODE_TO_STATUS.EBADF };
    if (entry.implicitPath) return { status: 0 };
    const inode = this.readInode(entry.inodeIdx);
    inode.uid = uid;
    inode.gid = gid;
    inode.ctime = Date.now();
    this.writeInode(entry.inodeIdx, inode);
    return { status: 0 };
  }
  // ---- FUTIMES ----
  futimes(fd, atime, mtime) {
    const entry = this.fdTable.get(fd);
    if (!entry) return { status: CODE_TO_STATUS.EBADF };
    if (entry.implicitPath) return { status: 0 };
    const inode = this.readInode(entry.inodeIdx);
    inode.atime = atime;
    inode.mtime = mtime;
    inode.ctime = Date.now();
    this.writeInode(entry.inodeIdx, inode);
    return { status: 0 };
  }
  // ---- OPENDIR ----
  opendir(path, tabId) {
    path = this.normalizePath(path);
    const idx = this.resolvePathComponents(path, true);
    if (idx === void 0) {
      if (this.isImplicitDirectory(path)) {
        const fd2 = this.nextFd++;
        this.fdTable.set(fd2, { tabId, inodeIdx: -1, position: 0, flags: 0, implicitPath: path });
        const buf2 = new Uint8Array(4);
        new DataView(buf2.buffer).setUint32(0, fd2, true);
        return { status: 0, data: buf2 };
      }
      return { status: CODE_TO_STATUS.ENOENT, data: null };
    }
    const inode = this.readInode(idx);
    if (inode.type !== INODE_TYPE.DIRECTORY) return { status: CODE_TO_STATUS.ENOTDIR, data: null };
    const fd = this.nextFd++;
    this.fdTable.set(fd, { tabId, inodeIdx: idx, position: 0, flags: 0 });
    const buf = new Uint8Array(4);
    new DataView(buf.buffer).setUint32(0, fd, true);
    return { status: 0, data: buf };
  }
  // ---- MKDTEMP ----
  mkdtemp(prefix) {
    const suffix = Math.random().toString(36).substring(2, 8);
    const path = this.normalizePath(prefix + suffix);
    const parentPath = path.substring(0, path.lastIndexOf("/")) || "/";
    if (parentPath !== "/" && this.resolvePathComponents(parentPath, true) === void 0 && !this.isImplicitDirectory(parentPath)) {
      return { status: CODE_TO_STATUS.ENOENT, data: null };
    }
    this.createInode(path, INODE_TYPE.DIRECTORY, this.dirModeFor(448), 0);
    this.commitPending();
    return { status: 0, data: encoder10.encode(path) };
  }
  // ========== Helpers ==========
  getDirectChildren(dirPath) {
    this.ensureChildIndex();
    const names = this.childIndex.get(dirPath);
    if (!names) return [];
    const prefix = dirPath === "/" ? "/" : dirPath + "/";
    const children = [];
    for (const name of names.keys()) {
      const full = prefix + name;
      if (this.pathIndex.has(full)) children.push(full);
    }
    return children.sort();
  }
  /**
   * Rebuild the set of all implicit directory paths.
   * An implicit directory is any ancestor path of a file/symlink in pathIndex
   * that doesn't itself have an explicit inode entry.
   * Only rebuilt when pathIndex has changed (tracked via generation counter).
   */
  rebuildImplicitDirs() {
    if (this.implicitDirsGen === this.pathIndexGen) return;
    const now2 = Date.now();
    const prev = this.implicitDirs;
    this.implicitDirs = /* @__PURE__ */ new Map();
    for (const filePath of this.pathIndex.keys()) {
      let pos = filePath.length;
      while (true) {
        pos = filePath.lastIndexOf("/", pos - 1);
        if (pos <= 0) break;
        const ancestor = filePath.substring(0, pos);
        if (this.implicitDirs.has(ancestor)) break;
        if (!this.pathIndex.has(ancestor)) {
          this.implicitDirs.set(ancestor, prev.get(ancestor) ?? now2);
        }
      }
    }
    this.implicitDirsGen = this.pathIndexGen;
  }
  /**
   * Check if a path is an implicit directory (exists because files exist under it,
   * but no explicit directory inode was created for it).
   *
   * O(1) via the incrementally maintained `descCount` map (an implicit dir
   * is exactly !pathIndex.has(P) && descCount[P] > 0). If `pathIndex` was
   * mutated directly without going through the helpers (test scaffolding),
   * descCount is stale and we rebuild it from scratch — once — to resync.
   */
  isImplicitDirectory(path) {
    if (path === "/") return false;
    return !this.pathIndex.has(path) && this.hasDescendants(path);
  }
  /** Whether anything lies under `path` (any path but the root, which is not counted for). */
  hasDescendants(path) {
    if (this.descCountGen < this.pathIndexGen) this.rebuildDescCount();
    return (this.descCount.get(path) ?? 0) > 0;
  }
  /**
   * Recompute `descCount` from scratch by walking every pathIndex entry's
   * ancestor chain. O(N×depth). Only triggered when something bypassed the
   * setPathIndex/deletePathIndex helpers — in production code that's
   * never; the tests exercise this path.
   */
  rebuildDescCount() {
    this.descCount.clear();
    for (const path of this.pathIndex.keys()) {
      this.bumpDescCount(path);
    }
    this.descCountGen = this.pathIndexGen;
  }
  // ---- pathIndex helpers — keep `descCount` in sync ----
  // Every pathIndex.set/delete in the engine MUST go through these so the
  // `descCount` map (used by `isImplicitDirectory`) stays correct. We
  // anticipate the caller's `pathIndexGen++` by setting `descCountGen` to
  // `pathIndexGen + 1`; idempotent across multiple helper calls within a
  // single logical op (e.g. rmdir doing N deletes then one bump). Test
  // code that mutates `pathIndex` directly leaves descCountGen behind,
  // which is what triggers the rebuild path in `isImplicitDirectory`.
  setPathIndex(path, idx) {
    const had = this.pathIndex.has(path);
    this.pathIndex.set(path, idx);
    if (!had) {
      this.bumpDescCount(path);
      this.bumpChildIndex(path);
    }
    this.descCountGen = this.pathIndexGen + 1;
    this.childIndexGen = this.pathIndexGen + 1;
  }
  deletePathIndex(path) {
    const had = this.pathIndex.delete(path);
    if (had) {
      this.decDescCount(path);
      this.decChildIndex(path);
    }
    this.descCountGen = this.pathIndexGen + 1;
    this.childIndexGen = this.pathIndexGen + 1;
    return had;
  }
  bumpDescCount(path) {
    let pos = path.length;
    while (true) {
      pos = path.lastIndexOf("/", pos - 1);
      if (pos <= 0) break;
      const ancestor = path.substring(0, pos);
      this.descCount.set(ancestor, (this.descCount.get(ancestor) ?? 0) + 1);
    }
  }
  decDescCount(path) {
    let pos = path.length;
    while (true) {
      pos = path.lastIndexOf("/", pos - 1);
      if (pos <= 0) break;
      const ancestor = path.substring(0, pos);
      const cur = this.descCount.get(ancestor);
      if (cur === void 0) break;
      if (cur <= 1) this.descCount.delete(ancestor);
      else this.descCount.set(ancestor, cur - 1);
    }
  }
  // ---- children index maintenance ----
  // For path /a/b/c.txt, registers: '/'→'a', '/a'→'b', '/a/b'→'c.txt',
  // each with a refcount of how many pathIndex entries pass through that edge.
  bumpChildIndex(path) {
    if (path === "/" || path.length === 0) return;
    let parent = "/";
    let start = 1;
    let flat = path.charCodeAt(0) === 47;
    while (start <= path.length) {
      let end = path.indexOf("/", start);
      if (end === -1) end = path.length;
      const name = path.substring(start, end);
      if (name.length > 0) {
        let children = this.childIndex.get(parent);
        if (!children) {
          children = /* @__PURE__ */ new Map();
          this.childIndex.set(parent, children);
        }
        children.set(name, (children.get(name) ?? 0) + 1);
        parent = flat ? path.substring(0, end) : parent === "/" ? "/" + name : parent + "/" + name;
      } else {
        flat = false;
      }
      start = end + 1;
    }
  }
  decChildIndex(path) {
    if (path === "/" || path.length === 0) return;
    let parent = "/";
    let start = 1;
    let flat = path.charCodeAt(0) === 47;
    while (start <= path.length) {
      let end = path.indexOf("/", start);
      if (end === -1) end = path.length;
      const name = path.substring(start, end);
      if (name.length > 0) {
        const children = this.childIndex.get(parent);
        if (!children) break;
        const cur = children.get(name);
        if (cur === void 0) break;
        if (cur <= 1) {
          children.delete(name);
          if (children.size === 0) this.childIndex.delete(parent);
        } else {
          children.set(name, cur - 1);
        }
        parent = flat ? path.substring(0, end) : parent === "/" ? "/" + name : parent + "/" + name;
      } else {
        flat = false;
      }
      start = end + 1;
    }
  }
  /**
   * Resync childIndex with pathIndex if test scaffolding (or repair paths)
   * mutated pathIndex directly. Mirrors the descCount staleness contract.
   */
  ensureChildIndex() {
    if (this.childIndexGen >= this.pathIndexGen) return;
    this.childIndex.clear();
    for (const path of this.pathIndex.keys()) {
      this.bumpChildIndex(path);
    }
    this.childIndexGen = this.pathIndexGen;
  }
  /**
   * Get direct children of a directory path, including implicit subdirectories.
   * Returns unique child full paths. Each entry is tagged with whether it's a
   * real inode or an implicit directory.
   */
  /**
   * How many direct children of `dirPath` are directories — the `nlink` a directory reports
   * (`2 + subdirectories`, as on a real filesystem).
   *
   * Counting through {@link getDirectChildrenWithImplicit} meant every `stat` on a directory
   * allocated one object and one string per child, built an array, and then **sorted** it, all to
   * arrive at a single integer. The sort in particular is entirely wasted: order cannot change a
   * count. This walks the child index directly and allocates nothing per child beyond the lookup
   * key, which is why `stat` on a directory was ~40× the cost of `stat` on a file.
   */
  countSubdirectories(dirPath) {
    this.ensureChildIndex();
    const names = this.childIndex.get(dirPath);
    if (!names) return 0;
    const prefix = dirPath === "/" ? "/" : dirPath + "/";
    let subdirs = 0;
    for (const name of names.keys()) {
      const childIdx = this.pathIndex.get(prefix + name);
      if (childIdx === void 0) subdirs++;
      else if (this.readInode(childIdx).type === INODE_TYPE.DIRECTORY) subdirs++;
    }
    return subdirs;
  }
  getDirectChildrenWithImplicit(dirPath) {
    this.ensureChildIndex();
    const names = this.childIndex.get(dirPath);
    if (!names) return [];
    const prefix = dirPath === "/" ? "/" : dirPath + "/";
    const result = [];
    for (const name of names.keys()) {
      const full = prefix + name;
      result.push({ path: full, type: this.pathIndex.has(full) ? "real" : "implicit" });
    }
    result.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
    return result;
  }
  /**
   * Encode a synthetic stat response for an implicit directory.
   * Returns directory stats with default mode, zero size, current timestamps.
   */
  encodeImplicitDirStatResponse(path) {
    this.rebuildImplicitDirs();
    const ts = this.implicitDirs.get(path) ?? Date.now();
    const mode = DEFAULT_DIR_MODE & ~(this.umask & 511);
    const nlink = 2 + this.countSubdirectories(path);
    const buf = new Uint8Array(53);
    const view = new DataView(buf.buffer);
    view.setUint8(0, INODE_TYPE.DIRECTORY);
    view.setUint32(1, mode, true);
    view.setFloat64(5, 0, true);
    view.setFloat64(13, ts, true);
    view.setFloat64(21, ts, true);
    view.setFloat64(29, ts, true);
    view.setUint32(37, this.processUid, true);
    view.setUint32(41, this.processGid, true);
    view.setUint32(45, 0, true);
    view.setUint32(49, nlink, true);
    return { status: 0, data: buf };
  }
  getAllDescendants(dirPath) {
    const prefix = dirPath === "/" ? "/" : dirPath + "/";
    const descendants = [];
    for (const path of this.pathIndex.keys()) {
      if (path !== dirPath && path.startsWith(prefix)) descendants.push(path);
    }
    return descendants.sort((a, b) => {
      const da = a.split("/").length;
      const db = b.split("/").length;
      return db - da;
    });
  }
  ensureParent(path) {
    const lastSlash = path.lastIndexOf("/");
    if (lastSlash <= 0) return 0;
    const parentPath = path.substring(0, lastSlash);
    const parentIdx = this.pathIndex.get(parentPath);
    if (parentIdx === void 0) {
      if (this.isImplicitDirectory(parentPath)) return 0;
      return CODE_TO_STATUS.ENOENT;
    }
    const parentInode = this.readInode(parentIdx);
    if (parentInode.type !== INODE_TYPE.DIRECTORY) return CODE_TO_STATUS.ENOTDIR;
    this.parentHintPath = path;
    this.parentHintIdx = parentIdx;
    this.parentHintGen = this.pathIndexGen;
    return 0;
  }
  /** Clean up all fds owned by a tab */
  cleanupTab(tabId) {
    for (const [fd, entry] of this.fdTable) {
      if (entry.tabId === tabId) this.close(fd);
    }
  }
  /** Get all file paths and their data for OPFS sync */
  getAllFiles() {
    const files = [];
    for (const [path, idx] of this.pathIndex) {
      files.push({ path, idx });
    }
    return files;
  }
  /** Get file path for a file descriptor (used by OPFS sync for FD-based ops) */
  getPathForFd(fd) {
    const entry = this.fdTable.get(fd);
    if (!entry || this.orphans.has(entry.inodeIdx)) return null;
    const inode = this.readInode(entry.inodeIdx);
    return this.readPath(inode.pathOffset, inode.pathLength);
  }
  /** Get file data by inode index */
  getInodeData(idx) {
    const inode = this.readInode(idx);
    const data = inode.size > 0 ? this.readData(inode.firstBlock, inode.blockCount, inode.size) : new Uint8Array(0);
    return { type: inode.type, data, mtime: inode.mtime };
  }
  /** Export all files/dirs/symlinks from the VFS */
  exportAll() {
    const result = [];
    for (const [path, idx] of this.pathIndex) {
      const inode = this.readInode(idx);
      let data = null;
      if (inode.type === INODE_TYPE.FILE || inode.type === INODE_TYPE.SYMLINK) {
        data = inode.size > 0 ? this.readData(inode.firstBlock, inode.blockCount, inode.size) : new Uint8Array(0);
      }
      result.push({ path, type: inode.type, data, mode: inode.mode, mtime: inode.mtime });
    }
    result.sort((a, b) => {
      if (a.type === INODE_TYPE.DIRECTORY && b.type !== INODE_TYPE.DIRECTORY) return -1;
      if (a.type !== INODE_TYPE.DIRECTORY && b.type === INODE_TYPE.DIRECTORY) return 1;
      return a.path.localeCompare(b.path);
    });
    return result;
  }
  flush() {
    this.writeBack();
    this.handle.flush();
  }
};

// src/helpers.ts
var MemoryHandle = class {
  buf;
  len;
  constructor(initialData) {
    if (initialData && initialData.byteLength > 0) {
      this.buf = new Uint8Array(initialData);
      this.len = initialData.byteLength;
    } else {
      this.buf = new Uint8Array(1024 * 1024);
      this.len = 0;
    }
  }
  getSize() {
    return this.len;
  }
  read(target, opts) {
    const offset = opts?.at ?? 0;
    const dst = new Uint8Array(target.buffer, target.byteOffset, target.byteLength);
    const bytesToRead = Math.min(dst.length, this.len - offset);
    if (bytesToRead <= 0) return 0;
    dst.set(this.buf.subarray(offset, offset + bytesToRead));
    return bytesToRead;
  }
  write(data, opts) {
    const offset = opts?.at ?? 0;
    const src = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    const needed = offset + src.length;
    if (needed > this.buf.length) {
      this.grow(needed);
    }
    this.buf.set(src, offset);
    if (needed > this.len) this.len = needed;
    return src.length;
  }
  truncate(size) {
    if (size > this.buf.length) {
      this.grow(size);
    }
    if (size > this.len) {
      this.buf.fill(0, this.len, size);
    }
    this.len = size;
  }
  flush() {
  }
  close() {
  }
  getBuffer() {
    return this.buf.buffer.slice(0, this.len);
  }
  grow(minSize) {
    const MAX_SIZE = 4 * 1024 * 1024 * 1024;
    if (minSize > MAX_SIZE) {
      throw new Error(`MemoryHandle: cannot grow to ${minSize} bytes (max ${MAX_SIZE})`);
    }
    const newSize = Math.max(minSize, this.buf.length * 2);
    const newBuf = new Uint8Array(newSize);
    newBuf.set(this.buf.subarray(0, this.len));
    this.buf = newBuf;
  }
};
async function openVFSHandle(fileHandle) {
  try {
    const handle = await fileHandle.createSyncAccessHandle();
    return { handle, isMemory: false };
  } catch {
    const file = await fileHandle.getFile();
    const data = await file.arrayBuffer();
    return { handle: new MemoryHandle(data), isMemory: true };
  }
}
async function navigateToRoot(root) {
  let dir = await navigator.storage.getDirectory();
  if (root && root !== "/") {
    for (const seg of root.split("/").filter(Boolean)) {
      dir = await dir.getDirectoryHandle(seg, { create: true });
    }
  }
  return dir;
}
async function ensureParentDirs(rootDir, path) {
  const parts = path.split("/").filter(Boolean);
  parts.pop();
  let dir = rootDir;
  for (const part of parts) {
    dir = await dir.getDirectoryHandle(part, { create: true });
  }
  return dir;
}
function basename2(path) {
  const parts = path.split("/").filter(Boolean);
  return parts[parts.length - 1] || "";
}
async function writeOPFSFile(rootDir, path, data) {
  const parentDir = await ensureParentDirs(rootDir, path);
  const name = basename2(path);
  const fileHandle = await parentDir.getFileHandle(name, { create: true });
  try {
    const syncHandle = await fileHandle.createSyncAccessHandle();
    try {
      syncHandle.truncate(0);
      if (data.byteLength > 0) {
        syncHandle.write(data, { at: 0 });
      }
      syncHandle.flush();
    } finally {
      syncHandle.close();
    }
  } catch {
    const writable = await fileHandle.createWritable();
    await writable.write(data);
    await writable.close();
  }
}
async function clearDirectory(dir, skip) {
  const entries = [];
  for await (const name of dir.keys()) {
    if (!skip.has(name)) entries.push(name);
  }
  for (const name of entries) {
    await dir.removeEntry(name, { recursive: true });
  }
}
async function readOPFSRecursive(dir, prefix, skip) {
  const result = [];
  for await (const [name, handle] of dir.entries()) {
    if (prefix === "" && skip.has(name)) continue;
    const fullPath = prefix ? `${prefix}/${name}` : `/${name}`;
    if (handle.kind === "directory") {
      result.push({ path: fullPath, type: "directory" });
      const children = await readOPFSRecursive(handle, fullPath, skip);
      result.push(...children);
    } else {
      const file = await handle.getFile();
      const data = await file.arrayBuffer();
      result.push({ path: fullPath, type: "file", data });
    }
  }
  return result;
}
function readVFSRecursive(fs, vfsPath) {
  const result = [];
  let entries;
  try {
    entries = fs.readdirSync(vfsPath, { withFileTypes: true });
  } catch {
    return result;
  }
  for (const entry of entries) {
    const fullPath = vfsPath === "/" ? `/${entry.name}` : `${vfsPath}/${entry.name}`;
    if (entry.isDirectory()) {
      result.push({ path: fullPath, type: "directory" });
      result.push(...readVFSRecursive(fs, fullPath));
    } else {
      try {
        const data = fs.readFileSync(fullPath);
        result.push({ path: fullPath, type: "file", data });
      } catch {
      }
    }
  }
  return result;
}
async function unpackToOPFS(root = "/", fs) {
  const rootDir = await navigateToRoot(root);
  if (fs) {
    const vfsEntries = readVFSRecursive(fs, "/");
    let files2 = 0;
    let directories2 = 0;
    for (const entry of vfsEntries) {
      if (entry.type === "directory") {
        const name = basename2(entry.path);
        const parent = await ensureParentDirs(rootDir, entry.path);
        await parent.getDirectoryHandle(name, { create: true });
        directories2++;
      } else {
        try {
          await writeOPFSFile(rootDir, entry.path, entry.data ?? new Uint8Array(0));
          files2++;
        } catch (err) {
          console.warn(`[VFS] Failed to write OPFS file ${entry.path}: ${err.message}`);
        }
      }
    }
    return { files: files2, directories: directories2 };
  }
  const vfsFileHandle = await rootDir.getFileHandle(".vfs.bin");
  const { handle } = await openVFSHandle(vfsFileHandle);
  let entries;
  try {
    const engine = new VFSEngine();
    engine.init(handle);
    entries = engine.exportAll();
  } finally {
    handle.close();
  }
  await clearDirectory(rootDir, /* @__PURE__ */ new Set([".vfs.bin"]));
  let files = 0;
  let directories = 0;
  for (const entry of entries) {
    if (entry.path === "/") continue;
    if (entry.type === INODE_TYPE.DIRECTORY) {
      const name = basename2(entry.path);
      const parent = await ensureParentDirs(rootDir, entry.path);
      await parent.getDirectoryHandle(name, { create: true });
      directories++;
    } else if (entry.type === INODE_TYPE.FILE || entry.type === INODE_TYPE.SYMLINK) {
      await writeOPFSFile(rootDir, entry.path, entry.data ?? new Uint8Array(0));
      files++;
    }
  }
  return { files, directories };
}
async function loadFromOPFS(root = "/", fs) {
  const rootDir = await navigateToRoot(root);
  const opfsEntries = await readOPFSRecursive(rootDir, "", /* @__PURE__ */ new Set([".vfs.bin"]));
  if (fs) {
    try {
      const rootEntries = fs.readdirSync("/");
      for (const entry of rootEntries) {
        try {
          fs.rmSync(`/${entry}`, { recursive: true, force: true });
        } catch {
        }
      }
    } catch {
    }
    const dirs = opfsEntries.filter((e) => e.type === "directory").sort((a, b) => a.path.localeCompare(b.path));
    let files = 0;
    let directories = 0;
    for (const dir of dirs) {
      try {
        fs.mkdirSync(dir.path, { recursive: true, mode: 493 });
        directories++;
      } catch {
      }
    }
    const fileEntries = opfsEntries.filter((e) => e.type === "file");
    for (const file of fileEntries) {
      try {
        const parentPath = file.path.substring(0, file.path.lastIndexOf("/")) || "/";
        if (parentPath !== "/") {
          try {
            fs.mkdirSync(parentPath, { recursive: true, mode: 493 });
          } catch {
          }
        }
        fs.writeFileSync(file.path, new Uint8Array(file.data));
        files++;
      } catch (err) {
        console.warn(`[VFS] Failed to write ${file.path}: ${err.message}`);
      }
    }
    return { files, directories };
  }
  return spawnRepairWorker({ type: "load", root });
}
async function repairVFS(root = "/", fs) {
  if (fs) {
    const loadResult = await loadFromOPFS(root, fs);
    await unpackToOPFS(root, fs);
    const total = loadResult.files + loadResult.directories;
    return {
      recovered: total,
      lost: 0,
      entries: []
      // Detailed entries not available in fs-based path
    };
  }
  return spawnRepairWorker({ type: "repair", root });
}
function spawnRepairWorker(msg) {
  return new Promise((resolve2, reject) => {
    const worker = workerFromSource(repair_default, "vfs-repair");
    worker.onmessage = (event) => {
      terminateWorker(worker);
      if (event.data.error) {
        reject(new Error(event.data.error));
      } else {
        resolve2(event.data);
      }
    };
    worker.onerror = (event) => {
      terminateWorker(worker);
      reject(new Error(event.message || "Repair worker failed"));
    };
    worker.postMessage(msg);
  });
}

// src/drives/manager.ts
var STREAM_THRESHOLD = 4 * 1024 * 1024;
function join2(dir, name) {
  if (dir === "/" || dir === "") return "/" + name;
  return dir.replace(/\/$/, "") + "/" + name;
}
function normPath(p) {
  const parts = [];
  for (const seg of p.split("/")) {
    if (!seg || seg === ".") continue;
    if (seg === "..") parts.pop();
    else parts.push(seg);
  }
  return "/" + parts.join("/");
}
var DriveManager = class {
  drives = /* @__PURE__ */ new Map();
  listeners = /* @__PURE__ */ new Set();
  // ---- registry ----
  mount(drive) {
    if (this.drives.has(drive.id)) throw new Error(`drive already mounted: ${drive.id}`);
    this.drives.set(drive.id, drive);
    this.emit({ type: "mounted", drive });
    return drive;
  }
  async unmount(id) {
    const d = this.drives.get(id);
    if (!d) return;
    this.drives.delete(id);
    try {
      await d.dispose?.();
    } finally {
      this.emit({ type: "unmounted", id });
    }
  }
  get(id) {
    return this.drives.get(id);
  }
  list() {
    return [...this.drives.values()];
  }
  has(id) {
    return this.drives.has(id);
  }
  /** drivers call this when a drive's state/label changes (e.g. OAuth completes). */
  notifyChanged(id) {
    if (this.drives.has(id)) this.emit({ type: "changed", id });
  }
  on(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  emit(e) {
    for (const fn of this.listeners) {
      try {
        fn(e);
      } catch {
      }
    }
  }
  // ---- transfer ----
  /**
   * Copy (or move) a file or directory tree from one drive to another, emitting
   * progress. Pre-walks the source to compute totals so the Finder bar is exact,
   * then copies file-by-file. On `move`, sources are removed only after the whole
   * tree copies successfully (fast in-drive rename when src===dst).
   *
   * Semantics worth knowing:
   * - Directory copies **merge** into an existing destination (per-file overwrite
   *   governed by `opts.overwrite`); they do not replace it wholesale.
   * - A cross-drive `move` is copy-then-delete, so it is **not atomic** — an abort
   *   or error mid-transfer can leave a partial copy at the destination with the
   *   source still intact. Same-drive moves use the drive's atomic `rename`.
   * - `opts.signal` cancels between files and mid-file during streaming, rejecting
   *   with an `AbortError`.
   */
  async transfer(src, srcPath, dst, dstPath, opts = {}) {
    const { move = false, overwrite = true, onProgress, signal } = opts;
    srcPath = normPath(srcPath);
    dstPath = normPath(dstPath);
    if (src === dst) {
      const st = await src.stat(srcPath);
      const totalBytes2 = st.type === "dir" ? 0 : st.size;
      await dst.mkdir(parentOf(dstPath), { recursive: true });
      if (move) {
        await src.rename(srcPath, dstPath);
        onProgress?.({ totalBytes: totalBytes2, movedBytes: totalBytes2, totalFiles: 1, movedFiles: 1, current: dstPath });
        return;
      }
      if (src.copy) {
        await src.copy(srcPath, dstPath);
        onProgress?.({ totalBytes: totalBytes2, movedBytes: totalBytes2, totalFiles: 1, movedFiles: 1, current: dstPath });
        return;
      }
    }
    const files = await this.walk(src, srcPath);
    const totalBytes = files.reduce((n, f) => n + f.size, 0);
    const totalFiles = files.filter((f) => f.type === "file").length;
    const progress = { totalBytes, movedBytes: 0, totalFiles, movedFiles: 0, current: "" };
    onProgress?.({ ...progress });
    const writeAll = async () => {
      for (const f of files) {
        throwIfAborted(signal);
        const rel = f.path.slice(srcPath.length).replace(/^\//, "");
        const target = rel ? join2(dstPath, rel) : dstPath;
        progress.current = f.path;
        if (f.type === "dir") {
          await dst.mkdir(target, { recursive: true });
          continue;
        }
        if (!overwrite && await dst.exists(target)) {
          progress.movedFiles++;
          progress.movedBytes += f.size;
          onProgress?.({ ...progress });
          continue;
        }
        await dst.mkdir(parentOf(target), { recursive: true });
        await this.copyFile(src, f.path, dst, target, f.size, (delta) => {
          progress.movedBytes += delta;
          onProgress?.({ ...progress });
        }, signal);
        progress.movedFiles++;
        onProgress?.({ ...progress });
      }
    };
    if (dst.batch) await dst.batch(writeAll);
    else await writeAll();
    if (move) {
      throwIfAborted(signal);
      await src.remove(srcPath, { recursive: true });
    }
  }
  /** Stream a single file when both ends support it and it's large; else buffer. */
  async copyFile(src, srcPath, dst, dstPath, size, onBytes, signal) {
    const canStream = size >= STREAM_THRESHOLD && src.capabilities.streaming && dst.capabilities.streaming && src.createReadable && dst.createWritable;
    if (canStream) {
      const r = await src.createReadable(srcPath);
      const w = await dst.createWritable(dstPath, size).catch(async (e) => {
        await r.close();
        throw e;
      });
      try {
        for (; ; ) {
          throwIfAborted(signal);
          const chunk = await r.read();
          if (!chunk) break;
          await w.write(chunk);
          onBytes(chunk.byteLength);
        }
        await w.close();
      } catch (e) {
        await w.abort?.(e);
        throw e;
      } finally {
        await r.close();
      }
      return;
    }
    const data = await src.readFile(srcPath);
    await dst.writeFile(dstPath, data);
    onBytes(data.byteLength);
  }
  /** Depth-first listing of a path: dirs (parents before children) then files. */
  async walk(drive, root) {
    const st = await drive.stat(root);
    if (st.type !== "dir") return [{ path: root, type: st.type, size: st.size }];
    const out = [{ path: root, type: "dir", size: 0 }];
    const stack = [root];
    while (stack.length) {
      const dir = stack.pop();
      for (const e of await drive.list(dir)) {
        const p = join2(dir, e.name);
        if (e.type === "dir") {
          out.push({ path: p, type: "dir", size: 0 });
          stack.push(p);
        } else out.push({ path: p, type: e.type, size: e.size });
      }
    }
    return out;
  }
  async dispose() {
    for (const id of [...this.drives.keys()]) await this.unmount(id);
    this.listeners.clear();
  }
};
function parentOf(path) {
  const i = path.lastIndexOf("/");
  return i <= 0 ? "/" : path.slice(0, i);
}
function throwIfAborted(signal) {
  if (signal?.aborted) {
    const e = new Error("transfer aborted");
    e.name = "AbortError";
    throw e;
  }
}

// src/drives/tree-drive.ts
function norm(p) {
  const parts = [];
  for (const seg of (p || "/").split("/")) {
    if (!seg || seg === ".") continue;
    if (seg === "..") parts.pop();
    else parts.push(seg);
  }
  return "/" + parts.join("/");
}
var dirname2 = (p) => {
  const i = p.lastIndexOf("/");
  return i <= 0 ? "/" : p.slice(0, i);
};
var basename3 = (p) => p.slice(p.lastIndexOf("/") + 1);
var childPath = (dir, name) => dir === "/" ? "/" + name : dir + "/" + name;
function fsError2(code, msg) {
  const e = new Error(`${code}: ${msg}`);
  e.code = code;
  return e;
}
var TreeDrive = class {
  constructor(id, label) {
    this.id = id;
    this.label = label;
    this.nodes.set("/", { type: "dir", mtimeMs: this.now(), ctimeMs: this.now(), children: /* @__PURE__ */ new Set() });
  }
  id;
  label;
  capabilities = { writable: true, streaming: true, nativeSync: false, watch: false, syncBadges: false };
  state = "ready";
  nodes = /* @__PURE__ */ new Map();
  now = () => Date.now();
  /**
   * Load the whole node set from the backing store into `this.nodes` (records
   * only — the base rebuilds dir `children` sets centrally in `ready()`). Default:
   * no-op (a pure RAM disk).
   */
  async hydrate() {
  }
  /**
   * Commit just what changed since the last flush: write/replace every node at a
   * path in `puts`, delete every path in `dels`. Default: no-op. This is the seam
   * that makes a single small write touch a single record, not the whole tree.
   */
  async commit(_puts, _dels) {
  }
  // Paths changed/removed since the last flush (mutually exclusive per path).
  dirtyPuts = /* @__PURE__ */ new Set();
  dirtyDels = /* @__PURE__ */ new Set();
  markPut(p) {
    this.dirtyDels.delete(p);
    this.dirtyPuts.add(p);
  }
  markDel(p) {
    this.dirtyPuts.delete(p);
    this.dirtyDels.add(p);
  }
  /** >0 while a multi-step op (copy / batch) is in flight — coalesces its writes
   *  into a single commit instead of one store round-trip per file. */
  suspend = 0;
  async save() {
    if (this.suspend !== 0) return;
    if (this.dirtyPuts.size === 0 && this.dirtyDels.size === 0) return;
    const puts = this.dirtyPuts, dels = this.dirtyDels;
    this.dirtyPuts = /* @__PURE__ */ new Set();
    this.dirtyDels = /* @__PURE__ */ new Set();
    await this.commit(puts, dels);
  }
  /**
   * Run `fn` with persistence suspended, then commit once. Lets a caller (e.g.
   * `DriveManager.transfer`) collapse a whole burst of writes into a single
   * commit. Nests safely; commits on the outermost exit even if `fn` throws.
   */
  async batch(fn) {
    this.suspend++;
    try {
      return await fn();
    } finally {
      this.suspend--;
      await this.save();
    }
  }
  // Memoised so concurrent ops await the SAME hydration — otherwise a second call
  // arriving mid-`hydrate()` (async IndexedDB) would see a half-built tree.
  readyOnce = null;
  ready() {
    if (!this.readyOnce) {
      this.readyOnce = (async () => {
        try {
          await this.hydrate();
        } catch {
        }
        if (!this.nodes.has("/")) this.nodes.set("/", { type: "dir", mtimeMs: this.now(), ctimeMs: this.now(), children: /* @__PURE__ */ new Set() });
        this.rebuildChildren();
      })();
    }
    return this.readyOnce;
  }
  /** Reconstruct every dir's `children` set from the flat path set (the store
   *  persists records, not edges) — so subclasses' `hydrate` only loads nodes. */
  rebuildChildren() {
    for (const n of this.nodes.values()) if (n.type === "dir") n.children.clear();
    for (const p of this.nodes.keys()) {
      if (p === "/") continue;
      const parent = this.nodes.get(dirname2(p));
      if (parent?.type === "dir") parent.children.add(basename3(p));
    }
  }
  link(p, node) {
    this.nodes.set(p, node);
    this.markPut(p);
    if (p === "/") return;
    const parent = this.nodes.get(dirname2(p));
    if (parent?.type === "dir") parent.children.add(basename3(p));
  }
  unlink(p) {
    this.nodes.delete(p);
    this.markDel(p);
    if (p === "/") return;
    const parent = this.nodes.get(dirname2(p));
    if (parent?.type === "dir") parent.children.delete(basename3(p));
  }
  descendants(dir) {
    const out = [];
    const stack = [dir];
    while (stack.length) {
      const d = stack.pop();
      const node = this.nodes.get(d);
      if (node?.type !== "dir") continue;
      for (const name of node.children) {
        const c = childPath(d, name);
        out.push(c);
        stack.push(c);
      }
    }
    return out;
  }
  requireDirOf(p) {
    const d = this.nodes.get(dirname2(p));
    if (!d) throw fsError2("ENOENT", `no such file or directory, '${dirname2(p)}'`);
    if (d.type !== "dir") throw fsError2("ENOTDIR", `not a directory, '${dirname2(p)}'`);
  }
  async stat(path) {
    await this.ready();
    const n = this.nodes.get(norm(path));
    if (!n) throw fsError2("ENOENT", `no such file or directory, '${path}'`);
    return { type: n.type, size: n.type === "file" ? n.data.byteLength : 0, mtimeMs: n.mtimeMs, ctimeMs: n.ctimeMs, sync: "local" };
  }
  async exists(path) {
    await this.ready();
    return this.nodes.has(norm(path));
  }
  async list(path) {
    await this.ready();
    const dir = norm(path);
    const n = this.nodes.get(dir);
    if (!n) throw fsError2("ENOENT", `no such file or directory, '${path}'`);
    if (n.type !== "dir") throw fsError2("ENOTDIR", `not a directory, '${path}'`);
    const out = [];
    for (const name of n.children) {
      const node = this.nodes.get(childPath(dir, name));
      out.push({ name, type: node.type, size: node.type === "file" ? node.data.byteLength : 0, mtimeMs: node.mtimeMs, ctimeMs: node.ctimeMs, sync: "local" });
    }
    return out;
  }
  async readFile(path) {
    await this.ready();
    const n = this.nodes.get(norm(path));
    if (!n) throw fsError2("ENOENT", `no such file or directory, '${path}'`);
    if (n.type !== "file") throw fsError2("EISDIR", `illegal operation on a directory, '${path}'`);
    return n.data.slice();
  }
  async writeFile(path, data) {
    await this.ready();
    const target = norm(path);
    this.requireDirOf(target);
    const existing = this.nodes.get(target);
    if (existing?.type === "dir") throw fsError2("EISDIR", `illegal operation on a directory, '${path}'`);
    this.link(target, { type: "file", data: data.slice(), mtimeMs: this.now(), ctimeMs: existing?.ctimeMs ?? this.now() });
    await this.save();
  }
  async mkdir(path, opts) {
    await this.ready();
    const segs2 = norm(path).split("/").filter(Boolean);
    let cur = "";
    for (let i = 0; i < segs2.length; i++) {
      cur += "/" + segs2[i];
      const ex = this.nodes.get(cur);
      if (ex) {
        if (ex.type !== "dir") throw fsError2("ENOTDIR", `not a directory, '${cur}'`);
        continue;
      }
      if (!opts?.recursive && i < segs2.length - 1) throw fsError2("ENOENT", `no such file or directory, '${cur}'`);
      this.link(cur, { type: "dir", mtimeMs: this.now(), ctimeMs: this.now(), children: /* @__PURE__ */ new Set() });
    }
    await this.save();
  }
  async remove(path, opts) {
    await this.ready();
    const target = norm(path);
    const n = this.nodes.get(target);
    if (!n) return;
    if (n.type === "dir") {
      const desc = this.descendants(target);
      if (desc.length && !opts?.recursive) throw fsError2("ENOTEMPTY", `directory not empty, '${path}'`);
      for (const c of desc) {
        this.nodes.delete(c);
        this.markDel(c);
      }
    }
    this.unlink(target);
    await this.save();
  }
  async rename(from, to) {
    await this.ready();
    const a = norm(from), b = norm(to);
    const n = this.nodes.get(a);
    if (!n) throw fsError2("ENOENT", `no such file or directory, '${from}'`);
    if (a === b) return;
    this.requireDirOf(b);
    if (n.type === "dir" && b.startsWith(a + "/")) throw fsError2("EINVAL", `invalid argument, rename '${from}' -> '${to}'`);
    this.suspend++;
    try {
      if (this.nodes.has(b)) await this.remove(b, { recursive: true });
      const desc = n.type === "dir" ? this.descendants(a) : [];
      const grafts = desc.map((p) => [b + p.slice(a.length), this.nodes.get(p)]);
      this.unlink(a);
      for (const p of desc) {
        this.nodes.delete(p);
        this.markDel(p);
      }
      this.link(b, n);
      for (const [p, node] of grafts) {
        this.nodes.set(p, node);
        this.markPut(p);
      }
      n.mtimeMs = this.now();
    } finally {
      this.suspend--;
      await this.save();
    }
  }
  async copy(from, to) {
    await this.ready();
    const a = norm(from), b = norm(to);
    if (!this.nodes.has(a)) throw fsError2("ENOENT", `no such file or directory, '${from}'`);
    if (this.nodes.get(a).type === "dir" && (b === a || b.startsWith(a + "/"))) {
      throw fsError2("EINVAL", `cannot copy a directory into itself, '${from}' -> '${to}'`);
    }
    this.suspend++;
    try {
      await this.copyInto(a, b);
    } finally {
      this.suspend--;
    }
    await this.save();
  }
  async copyInto(a, b) {
    const n = this.nodes.get(a);
    if (n.type === "file") {
      await this.writeFile(b, n.data);
      return;
    }
    await this.mkdir(b, { recursive: true });
    for (const e of await this.list(a)) await this.copyInto(childPath(a, e.name), childPath(b, e.name));
  }
  async createReadable(path) {
    const data = await this.readFile(path);
    let done = false;
    return { async read() {
      if (done) return null;
      done = true;
      return data;
    }, async close() {
    } };
  }
  async createWritable(path) {
    const chunks = [];
    const self = this;
    return {
      async write(c) {
        chunks.push(c.slice());
      },
      async close() {
        let n = 0;
        for (const c of chunks) n += c.byteLength;
        const b = new Uint8Array(n);
        let o = 0;
        for (const c of chunks) {
          b.set(c, o);
          o += c.byteLength;
        }
        await self.writeFile(path, b);
      },
      async abort() {
        chunks.length = 0;
      }
    };
  }
  async usage() {
    await this.ready();
    let used = 0;
    for (const n of this.nodes.values()) if (n.type === "file") used += n.data.byteLength;
    return { total: this.quotaBytes(), used };
  }
  quotaBytes() {
    return 0;
  }
  dispose() {
    this.nodes.clear();
  }
};

// src/drives/memory-drive.ts
var enc = new TextEncoder();
var MemoryDrive = class extends TreeDrive {
  kind = "memory";
  icon = "memory";
  constructor(id, label = "Memory") {
    super(id, label);
  }
  /** convenience for seeding/tests */
  writeText(path, text) {
    return this.writeFile(path, enc.encode(text));
  }
};

// src/drives/localstorage-drive.ts
function toB64(u) {
  let s = "";
  const CH = 32768;
  for (let i = 0; i < u.length; i += CH) s += String.fromCharCode(...u.subarray(i, i + CH));
  return btoa(s);
}
function fromB64(b) {
  const s = atob(b);
  const u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return u;
}
var LocalStorageDrive = class extends TreeDrive {
  kind = "localstorage";
  icon = "database";
  prefix;
  constructor(id, label = "localStorage") {
    super(id, label);
    this.prefix = `td.drive.ls.${id}:`;
  }
  quotaBytes() {
    return 5 * 1024 * 1024;
  }
  keys() {
    const out = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(this.prefix)) out.push(k);
    }
    return out;
  }
  async hydrate() {
    const keys = this.keys();
    if (!keys.length) return;
    this.nodes.clear();
    for (const k of keys) {
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const n = JSON.parse(raw);
      const path = k.slice(this.prefix.length);
      this.nodes.set(path, n.t === "file" ? { type: "file", data: n.d ? fromB64(n.d) : new Uint8Array(0), mtimeMs: n.m, ctimeMs: n.c } : { type: "dir", mtimeMs: n.m, ctimeMs: n.c, children: /* @__PURE__ */ new Set() });
    }
  }
  /** Incremental: write only changed keys, remove only deleted ones. */
  async commit(puts, dels) {
    try {
      for (const p of dels) localStorage.removeItem(this.prefix + p);
      for (const p of puts) {
        const n = this.nodes.get(p);
        if (!n) continue;
        const ser = n.type === "file" ? { t: "file", m: n.mtimeMs, c: n.ctimeMs, d: toB64(n.data) } : { t: "dir", m: n.mtimeMs, c: n.ctimeMs };
        localStorage.setItem(this.prefix + p, JSON.stringify(ser));
      }
    } catch (e) {
      throw Object.assign(new Error("ENOSPC: localStorage quota exceeded"), { code: "ENOSPC", cause: e });
    }
  }
  dispose() {
    this.nodes.clear();
  }
  /** Wipe persisted contents (when the user removes the disk). */
  async destroy() {
    try {
      for (const k of this.keys()) localStorage.removeItem(k);
    } catch {
    }
    this.nodes.clear();
  }
};

// src/drives/indexeddb-drive.ts
function openDb(name) {
  return new Promise((resolve2, reject) => {
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("nodes", { keyPath: "path" });
    };
    req.onsuccess = () => resolve2(req.result);
    req.onerror = () => reject(req.error);
  });
}
function txDone(tx) {
  return new Promise((resolve2, reject) => {
    tx.oncomplete = () => resolve2();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}
var IndexedDbDrive = class extends TreeDrive {
  kind = "indexeddb";
  icon = "database";
  dbName;
  db = null;
  constructor(id, label = "IndexedDB") {
    super(id, label);
    this.dbName = `td-drive-idb-${id}`;
  }
  async getDb() {
    if (!this.db) this.db = await openDb(this.dbName);
    return this.db;
  }
  async hydrate() {
    const db = await this.getDb();
    const recs = await new Promise((resolve2, reject) => {
      const req = db.transaction("nodes", "readonly").objectStore("nodes").getAll();
      req.onsuccess = () => resolve2(req.result);
      req.onerror = () => reject(req.error);
    });
    if (!recs.length) return;
    this.nodes.clear();
    for (const r of recs) {
      this.nodes.set(r.path, r.t === "file" ? { type: "file", data: r.d ?? new Uint8Array(0), mtimeMs: r.m, ctimeMs: r.c } : { type: "dir", mtimeMs: r.m, ctimeMs: r.c, children: /* @__PURE__ */ new Set() });
    }
  }
  /** Incremental: write only changed records, delete only removed ones — one tx. */
  async commit(puts, dels) {
    const db = await this.getDb();
    const tx = db.transaction("nodes", "readwrite");
    const store = tx.objectStore("nodes");
    for (const p of dels) store.delete(p);
    for (const p of puts) {
      const n = this.nodes.get(p);
      if (!n) continue;
      store.put(n.type === "file" ? { path: p, t: "file", m: n.mtimeMs, c: n.ctimeMs, d: n.data } : { path: p, t: "dir", m: n.mtimeMs, c: n.ctimeMs });
    }
    await txDone(tx);
  }
  dispose() {
    this.db?.close();
    this.db = null;
    this.nodes.clear();
  }
  async destroy() {
    this.dispose();
    await new Promise((resolve2) => {
      const r = indexedDB.deleteDatabase(this.dbName);
      r.onsuccess = r.onerror = () => resolve2();
    });
  }
};

// src/drives/vfs-drive.ts
function norm2(p) {
  const parts = [];
  for (const seg of (p || "/").split("/")) {
    if (!seg || seg === ".") continue;
    if (seg === "..") parts.pop();
    else parts.push(seg);
  }
  return "/" + parts.join("/");
}
function join3(dir, name) {
  return dir === "/" ? "/" + name : dir + "/" + name;
}
var VfsDrive = class {
  /**
   * @param id     drive id
   * @param label  sidebar label
   * @param vfs    the VFS engine instance
   * @param root   kernel root for this disk ("/" = whole VFS; "/Volumes/x" scoped)
   * @param scoped marks a scoped sub-tree disk (icon/kind differ)
   */
  constructor(id, label, vfs, root = "/", scoped = false) {
    this.id = id;
    this.label = label;
    this.vfs = vfs;
    this.root = root;
    this.root = norm2(root);
    this.kind = "opfs";
    this.icon = scoped ? "hard-drive" : "hard-drive";
  }
  id;
  label;
  vfs;
  root;
  kind;
  icon;
  capabilities = { writable: true, streaming: false, nativeSync: true, watch: false, syncBadges: false };
  state = "ready";
  get p() {
    return this.vfs.promises;
  }
  abs(path) {
    const rel = norm2(path);
    return this.root === "/" ? rel : rel === "/" ? this.root : this.root + rel;
  }
  entryType(s) {
    return s.isSymbolicLink?.() ? "symlink" : s.isDirectory() ? "dir" : "file";
  }
  /** Ensure the scoped root exists (no-op for the whole-VFS disk). */
  async ensureRoot() {
    if (this.root !== "/") await this.p.mkdir(this.root, { recursive: true });
  }
  async stat(path) {
    const s = await this.p.lstat(this.abs(path));
    return { type: this.entryType(s), size: s.size, mtimeMs: s.mtimeMs, ctimeMs: s.ctimeMs, sync: "local" };
  }
  async exists(path) {
    try {
      await this.p.lstat(this.abs(path));
      return true;
    } catch {
      return false;
    }
  }
  async list(path) {
    const ents = await this.p.readdir(this.abs(path), { withFileTypes: true });
    const out = [];
    for (const d of ents) {
      let size = 0, mtimeMs = 0, ctimeMs;
      try {
        const s = await this.p.lstat(join3(this.abs(path), d.name));
        size = s.size;
        mtimeMs = s.mtimeMs;
        ctimeMs = s.ctimeMs;
      } catch {
      }
      out.push({ name: d.name, type: this.entryType(d), size, mtimeMs, ctimeMs, sync: "local" });
    }
    return out;
  }
  async readFile(path) {
    const d = await this.p.readFile(this.abs(path));
    return d instanceof Uint8Array ? new Uint8Array(d) : new Uint8Array(d);
  }
  async writeFile(path, data) {
    await this.p.writeFile(this.abs(path), data);
  }
  async mkdir(path, opts) {
    await this.p.mkdir(this.abs(path), { recursive: opts?.recursive ?? false });
  }
  async remove(path, opts) {
    await this.p.rm(this.abs(path), { recursive: opts?.recursive ?? false, force: true });
  }
  async rename(from, to) {
    await this.p.rename(this.abs(from), this.abs(to));
  }
  async copy(from, to) {
    await this.p.cp(this.abs(from), this.abs(to), { recursive: true });
  }
  async usage() {
    try {
      const s = await this.p.statfs(this.abs("/"));
      const total = s.blocks * s.bsize;
      return { total, used: total - s.bfree * s.bsize };
    } catch {
      return null;
    }
  }
  // Streaming over the buffered engine API (keeps the Drive contract complete).
  async createReadable(path) {
    const data = await this.readFile(path);
    let done = false;
    return { async read() {
      if (done) return null;
      done = true;
      return data;
    }, async close() {
    } };
  }
  async createWritable(path) {
    const chunks = [];
    const self = this;
    return {
      async write(c) {
        chunks.push(c);
      },
      async close() {
        let n = 0;
        for (const c of chunks) n += c.byteLength;
        const b = new Uint8Array(n);
        let o = 0;
        for (const c of chunks) {
          b.set(c, o);
          o += c.byteLength;
        }
        await self.writeFile(path, b);
      },
      async abort() {
        chunks.length = 0;
      }
    };
  }
};

// src/drives/localfolder-drive.ts
var HANDLE_DB = "td-drive-handles";
function norm3(p) {
  const parts = [];
  for (const seg of (p || "/").split("/")) {
    if (!seg || seg === ".") continue;
    if (seg === "..") parts.pop();
    else parts.push(seg);
  }
  return "/" + parts.join("/");
}
var segs = (p) => norm3(p).split("/").filter(Boolean);
var baseName = (p) => segs(p).slice(-1)[0] || "";
var dirName = (p) => "/" + segs(p).slice(0, -1).join("/");
function fsError3(code, msg) {
  const e = new Error(`${code}: ${msg}`);
  e.code = code;
  return e;
}
function openHandleDb() {
  return new Promise((resolve2, reject) => {
    const req = indexedDB.open(HANDLE_DB, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("handles");
    };
    req.onsuccess = () => resolve2(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function saveHandle(id, handle) {
  const db = await openHandleDb();
  await new Promise((resolve2, reject) => {
    const tx = db.transaction("handles", "readwrite");
    tx.objectStore("handles").put(handle, id);
    tx.oncomplete = () => resolve2();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}
async function loadHandle(id) {
  const db = await openHandleDb();
  const h = await new Promise((resolve2, reject) => {
    const r = db.transaction("handles", "readonly").objectStore("handles").get(id);
    r.onsuccess = () => resolve2(r.result ?? null);
    r.onerror = () => reject(r.error);
  });
  db.close();
  return h;
}
async function dropHandle(id) {
  const db = await openHandleDb();
  await new Promise((resolve2) => {
    const tx = db.transaction("handles", "readwrite");
    tx.objectStore("handles").delete(id);
    tx.oncomplete = tx.onerror = () => resolve2();
  });
  db.close();
}
function localFolderSupported() {
  return typeof globalThis.showDirectoryPicker === "function";
}
async function pickDirectory() {
  const picker = globalThis.showDirectoryPicker;
  if (!picker) throw fsError3("ENOTSUP", "directory picker not supported");
  return picker({ mode: "readwrite" });
}
var LocalFolderDrive = class {
  constructor(id, label, root) {
    this.id = id;
    this.label = label;
    this.root = root;
    if (root) this.state = "ready";
  }
  id;
  label;
  root;
  kind = "localfolder";
  icon = "usb";
  capabilities = { writable: true, streaming: true, nativeSync: false, watch: false, syncBadges: false };
  state = "disconnected";
  async connect() {
    if (!this.root) this.root = await loadHandle(this.id);
    if (!this.root) {
      this.state = "disconnected";
      throw fsError3("ENOENT", "no folder handle; pick a folder");
    }
    const perm = await this.ensurePermission(true);
    this.state = perm === "granted" ? "ready" : "disconnected";
    if (perm === "granted") await saveHandle(this.id, this.root);
  }
  async ensurePermission(request) {
    const h = this.root;
    const opt = { mode: "readwrite" };
    let p = await h.queryPermission?.(opt) ?? "granted";
    if (p !== "granted" && request) p = await h.requestPermission?.(opt) ?? p;
    return p;
  }
  async dirHandle(path, create = false) {
    if (!this.root) throw fsError3("ENOENT", "folder not attached");
    let cur = this.root;
    for (const seg of segs(path)) cur = await cur.getDirectoryHandle(seg, { create });
    return cur;
  }
  async fileHandle(path, create = false) {
    return (await this.dirHandle(dirName(path), create)).getFileHandle(baseName(path), { create });
  }
  async stat(path) {
    if (!segs(path).length) return { type: "dir", size: 0, mtimeMs: 0, sync: "local" };
    try {
      const f = await (await this.fileHandle(path)).getFile();
      return { type: "file", size: f.size, mtimeMs: f.lastModified, sync: "local" };
    } catch {
      await this.dirHandle(path);
      return { type: "dir", size: 0, mtimeMs: 0, sync: "local" };
    }
  }
  async exists(path) {
    try {
      await this.stat(path);
      return true;
    } catch {
      return false;
    }
  }
  async list(path) {
    const dir = await this.dirHandle(path);
    const out = [];
    for await (const [name, handle] of dir.entries()) {
      if (handle.kind === "directory") out.push({ name, type: "dir", size: 0, mtimeMs: 0, sync: "local" });
      else {
        const f = await handle.getFile();
        out.push({ name, type: "file", size: f.size, mtimeMs: f.lastModified, sync: "local" });
      }
    }
    return out;
  }
  async readFile(path) {
    return new Uint8Array(await (await (await this.fileHandle(path)).getFile()).arrayBuffer());
  }
  async writeFile(path, data) {
    const w = await (await this.fileHandle(path, true)).createWritable();
    await w.write(data);
    await w.close();
  }
  async createReadable(path) {
    const reader = (await (await this.fileHandle(path)).getFile()).stream().getReader();
    return { async read() {
      const { value, done } = await reader.read();
      return done ? null : value;
    }, async close() {
      try {
        await reader.cancel();
      } catch {
      }
    } };
  }
  async createWritable(path) {
    const w = await (await this.fileHandle(path, true)).createWritable();
    return { async write(c) {
      await w.write(c);
    }, async close() {
      await w.close();
    }, async abort(r) {
      try {
        await w.abort?.(r);
      } catch {
      }
    } };
  }
  async mkdir(path, opts) {
    if (opts?.recursive) {
      await this.dirHandle(path, true);
      return;
    }
    await (await this.dirHandle(dirName(path))).getDirectoryHandle(baseName(path), { create: true });
  }
  async remove(path, opts) {
    try {
      await (await this.dirHandle(dirName(path))).removeEntry(baseName(path), { recursive: opts?.recursive ?? false });
    } catch (e) {
      if (e.name !== "NotFoundError") throw e;
    }
  }
  async rename(from, to) {
    await this.copy(from, to);
    await this.remove(from, { recursive: true });
  }
  async copy(from, to) {
    const s = await this.stat(from);
    if (s.type === "file") {
      await this.writeFile(to, await this.readFile(from));
      return;
    }
    const a = norm3(from), b = norm3(to);
    if (b === a || b.startsWith(a + "/")) throw fsError3("EINVAL", `cannot copy a directory into itself, '${from}' -> '${to}'`);
    await this.mkdir(to, { recursive: true });
    for (const e of await this.list(from)) await this.copy(`${from}/${e.name}`, `${to}/${e.name}`);
  }
  async usage() {
    return null;
  }
  dispose() {
  }
  async destroy() {
    await dropHandle(this.id);
  }
};

// src/drives/cloud-drive.ts
function norm4(p) {
  const parts = [];
  for (const seg of (p || "/").split("/")) {
    if (!seg || seg === ".") continue;
    if (seg === "..") parts.pop();
    else parts.push(seg);
  }
  return "/" + parts.join("/");
}
function fsError4(code, msg) {
  const e = new Error(`${code}: ${msg}`);
  e.code = code;
  return e;
}
var DEFAULT_ICON = { gdrive: "gdrive", dropbox: "dropbox", onedrive: "onedrive" };
var CloudDrive = class {
  id;
  label;
  kind;
  icon;
  capabilities = { writable: true, streaming: false, nativeSync: false, watch: false, syncBadges: true };
  state = "disconnected";
  base;
  connId;
  provider;
  _fetch;
  constructor(opts) {
    this.id = opts.id;
    this.label = opts.label;
    this.provider = opts.provider;
    this.kind = opts.provider;
    this.icon = opts.icon || DEFAULT_ICON[opts.provider];
    this.base = opts.baseUrl.replace(/\/$/, "");
    this.connId = opts.connectionId;
    const f = opts.fetch || globalThis.fetch.bind(globalThis);
    this._fetch = ((input, init2) => f(input, { credentials: "include", ...init2 }));
  }
  async connect() {
    try {
      await this.list("/");
      this.state = "ready";
    } catch (e) {
      this.state = e.code === "EAUTH" ? "disconnected" : "error";
      throw e;
    }
  }
  url(op, q) {
    const u = new URL(`${this.base}/drives/${this.connId}/${op}`);
    if (q) for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v);
    return u.toString();
  }
  async api(op, init2, q) {
    const res = await this._fetch(this.url(op, q), init2);
    if (res.status === 401) {
      this.state = "disconnected";
      throw fsError4("EAUTH", "cloud session expired; reconnect");
    }
    if (res.status === 404) throw fsError4("ENOENT", "not found");
    if (!res.ok) throw fsError4("EIO", `cloud ${op} failed (${res.status})`);
    return res.json();
  }
  async stat(path) {
    const r = await this.api("stat", void 0, { path: norm4(path) });
    return { type: r.type, size: r.size, mtimeMs: r.mtimeMs, sync: "synced" };
  }
  async exists(path) {
    try {
      await this.stat(path);
      return true;
    } catch {
      return false;
    }
  }
  async list(path) {
    const r = await this.api("list", void 0, { path: norm4(path) });
    return r.entries.map((x) => ({ name: x.name, type: x.type, size: x.size, mtimeMs: x.mtimeMs, sync: "synced" }));
  }
  async readFile(path) {
    const res = await this._fetch(this.url("read", { path: norm4(path) }));
    if (res.status === 401) {
      this.state = "disconnected";
      throw fsError4("EAUTH", "cloud session expired; reconnect");
    }
    if (!res.ok) throw fsError4("EIO", `cloud read failed (${res.status})`);
    return new Uint8Array(await res.arrayBuffer());
  }
  async writeFile(path, data) {
    const res = await this._fetch(this.url("write", { path: norm4(path) }), { method: "PUT", headers: { "Content-Type": "application/octet-stream" }, body: new Blob([data]) });
    if (res.status === 401) {
      this.state = "disconnected";
      throw fsError4("EAUTH", "cloud session expired; reconnect");
    }
    if (!res.ok) throw fsError4("EIO", `cloud write failed (${res.status})`);
  }
  async mkdir(path) {
    await this.api("mkdir", { method: "POST" }, { path: norm4(path) });
  }
  async remove(path) {
    await this.api("remove", { method: "POST" }, { path: norm4(path) });
  }
  async rename(from, to) {
    await this.api("rename", { method: "POST" }, { from: norm4(from), to: norm4(to) });
  }
  async copy(from, to) {
    await this.api("copy", { method: "POST" }, { from: norm4(from), to: norm4(to) });
  }
  async usage() {
    try {
      return await this.api("usage");
    } catch {
      return null;
    }
  }
};

// src/drives/sync-engine.ts
var MANIFEST = ".tdsync.json";
function join4(dir, rel) {
  if (!rel) return dir;
  return dir === "/" ? "/" + rel : dir.replace(/\/$/, "") + "/" + rel;
}
var SyncEngine = class {
  constructor(remote, remotePath, local, localPath) {
    this.remote = remote;
    this.remotePath = remotePath;
    this.local = local;
    this.localPath = localPath;
  }
  remote;
  remotePath;
  local;
  localPath;
  /** live per-path status (rel → status), readable by the UI between syncs. */
  statuses = /* @__PURE__ */ new Map();
  running = false;
  status(rel) {
    return this.statuses.get(rel) || "local";
  }
  async sync(opts = {}) {
    if (this.running) throw new Error("sync already running");
    this.running = true;
    const direction = opts.direction || "two-way";
    const set = (rel, s) => {
      this.statuses.set(rel, s);
      opts.onStatus?.(rel, s);
    };
    const result = { downloaded: 0, uploaded: 0, deleted: 0, conflicts: [], errors: [] };
    try {
      await this.local.mkdir(this.localPath, { recursive: true });
      const manifest = await this.readManifest();
      const [remoteList, localList] = await Promise.all([
        this.walk(this.remote, this.remotePath),
        this.walk(this.local, this.localPath)
      ]);
      const rMap = new Map(remoteList.map((e) => [e.rel, e]));
      const lMap = new Map(localList.map((e) => [e.rel, e]));
      const rels = [.../* @__PURE__ */ new Set([...rMap.keys(), ...lMap.keys()])].filter((r) => r !== MANIFEST).sort();
      let done = 0;
      for (const rel of rels) {
        if (opts.signal?.aborted) throw Object.assign(new Error("sync aborted"), { name: "AbortError" });
        const r = rMap.get(rel), l = lMap.get(rel), m = manifest[rel];
        try {
          if (r?.type === "dir" || l?.type === "dir") {
            if (!l && r && direction !== "push") await this.local.mkdir(join4(this.localPath, rel), { recursive: true });
            if (!r && l && direction !== "pull") await this.remote.mkdir(join4(this.remotePath, rel), { recursive: true });
            done++;
            opts.onProgress?.(done, rels.length);
            continue;
          }
          const rChanged = !!r && (!m || r.mtime !== m.rMtime || r.size !== m.size);
          const lChanged = !!l && (!m || l.mtime !== m.lMtime || l.size !== m.size);
          if (r && l) {
            if (rChanged && lChanged) {
              if (direction === "two-way") {
                set(rel, "conflict");
                result.conflicts.push(rel);
              } else if (direction === "pull") {
                await this.download(rel, manifest, set);
                result.downloaded++;
              } else {
                await this.upload(rel, manifest, set);
                result.uploaded++;
              }
            } else if (rChanged && direction !== "push") {
              await this.download(rel, manifest, set);
              result.downloaded++;
            } else if (lChanged && direction !== "pull") {
              await this.upload(rel, manifest, set);
              result.uploaded++;
            } else set(rel, "synced");
          } else if (r && !l) {
            if (m && direction !== "pull") {
              await this.remote.remove(join4(this.remotePath, rel), { recursive: true });
              delete manifest[rel];
              result.deleted++;
              this.statuses.delete(rel);
            } else if (direction !== "push") {
              await this.download(rel, manifest, set);
              result.downloaded++;
            }
          } else if (l && !r) {
            if (m && direction !== "push") {
              await this.local.remove(join4(this.localPath, rel), { recursive: true });
              delete manifest[rel];
              result.deleted++;
              this.statuses.delete(rel);
            } else if (direction !== "pull") {
              await this.upload(rel, manifest, set);
              result.uploaded++;
            }
          }
        } catch (e) {
          set(rel, "error");
          result.errors.push({ path: rel, error: e.message });
        }
        done++;
        opts.onProgress?.(done, rels.length);
      }
      await this.writeManifest(manifest);
      return result;
    } finally {
      this.running = false;
    }
  }
  async download(rel, manifest, set) {
    set(rel, "downloading");
    const rp = join4(this.remotePath, rel), lp = join4(this.localPath, rel);
    await this.local.mkdir(parentRel(lp), { recursive: true });
    await this.local.writeFile(lp, await this.remote.readFile(rp));
    await this.record(rel, manifest);
    set(rel, "synced");
  }
  async upload(rel, manifest, set) {
    set(rel, "uploading");
    const rp = join4(this.remotePath, rel), lp = join4(this.localPath, rel);
    await this.remote.mkdir(parentRel(rp), { recursive: true });
    await this.remote.writeFile(rp, await this.local.readFile(lp));
    await this.record(rel, manifest);
    set(rel, "synced");
  }
  /** Re-stat both sides after an op and store their current mtimes/size. */
  async record(rel, manifest) {
    const [r, l] = await Promise.all([
      this.remote.stat(join4(this.remotePath, rel)).catch(() => null),
      this.local.stat(join4(this.localPath, rel)).catch(() => null)
    ]);
    manifest[rel] = { rMtime: r?.mtimeMs || 0, lMtime: l?.mtimeMs || 0, size: l?.size ?? r?.size ?? 0 };
  }
  async readManifest() {
    try {
      return JSON.parse(new TextDecoder().decode(await this.local.readFile(join4(this.localPath, MANIFEST))));
    } catch {
      return {};
    }
  }
  async writeManifest(m) {
    await this.local.writeFile(join4(this.localPath, MANIFEST), new TextEncoder().encode(JSON.stringify(m)));
  }
  /** Depth-first relative listing of a tree (paths relative to `root`). */
  async walk(drive, root) {
    const out = [];
    const stack = [""];
    while (stack.length) {
      const rel = stack.pop();
      let entries;
      try {
        entries = await drive.list(rel ? join4(root, rel) : root);
      } catch {
        continue;
      }
      for (const e of entries) {
        const childRel = rel ? `${rel}/${e.name}` : e.name;
        if (e.type === "dir") {
          out.push({ rel: childRel, type: "dir", size: 0, mtime: e.mtimeMs });
          stack.push(childRel);
        } else out.push({ rel: childRel, type: e.type, size: e.size, mtime: e.mtimeMs });
      }
    }
    return out;
  }
};
function parentRel(p) {
  const i = p.lastIndexOf("/");
  return i <= 0 ? "/" : p.slice(0, i);
}

// src/index.ts
function createFS(config) {
  return new VFSFileSystem(config);
}
var _defaultFS;
function getDefaultFS() {
  if (!_defaultFS) _defaultFS = new VFSFileSystem();
  return _defaultFS;
}
function init() {
  return getDefaultFS().init();
}

export { BigIntStats, CloudDrive, Dir, Dirent, DriveManager, FSError, IndexedDbDrive, LocalFolderDrive, LocalStorageDrive, MemoryDrive, NodeReadable, NodeWritable, NodeReadable as ReadStream, SAB_OFFSETS, SIGNAL, SimpleEventEmitter, Stats, SyncEngine, TreeDrive, VFSFileSystem, VfsDrive, NodeWritable as WriteStream, acquireFsLock, constants, createError, createFS, createServiceWorkerBridge, disposeAll, dropHandle, getDefaultFS, init, loadFromOPFS, loadHandle, localFolderSupported, path_exports as path, pickDirectory, releaseFsLock, repairVFS, statusToError, unpackToOPFS };
//# sourceMappingURL=index.js.map
//# sourceMappingURL=index.js.map