/**
 * OPFS Engine — operates directly on real OPFS files.
 *
 * Drop-in async replacement for VFSEngine. Used when mode='opfs' or as
 * fallback when VFS binary corruption is detected in hybrid mode.
 *
 * All methods are async because OPFS directory operations require async APIs.
 * File content operations use createSyncAccessHandle for speed.
 *
 * Limitations compared to VFSEngine:
 * - No symlinks (OPFS doesn't support them)
 * - No permissions/ownership (OPFS doesn't support them)
 * - Slower directory operations (async OPFS API calls)
 */

import { setFileSize } from './vfs/file-size.js';
import { VFS_MAGIC, VOLUME_FILE, VOLUME_TMP_FILE } from './vfs/layout.js';

const encoder = new TextEncoder();

/**
 * The root directory without the volume's own files.
 *
 * This engine takes over when a volume cannot be read, in the directory that volume is in. The
 * damaged file is the only copy of what it holds, and to a program walking the tree it would be one
 * more file: `rm -r` of the root, or a write to that name, would finish it off before `repairVFS`
 * gets to it. So here it does not exist, in either direction.
 */
function withoutVolumeFiles(dir: FileSystemDirectoryHandle): FileSystemDirectoryHandle {
  const guard = (name: string) => {
    if (name === VOLUME_FILE || name === VOLUME_TMP_FILE) throw new DOMException(`${name} is the volume itself`, 'NotFoundError');
  };
  return {
    kind: 'directory',
    name: dir.name,
    async getFileHandle(name: string, opts?: FileSystemGetFileOptions) { guard(name); return dir.getFileHandle(name, opts); },
    async getDirectoryHandle(name: string, opts?: FileSystemGetDirectoryOptions) { guard(name); return dir.getDirectoryHandle(name, opts); },
    async removeEntry(name: string, opts?: FileSystemRemoveOptions) { guard(name); return dir.removeEntry(name, opts); },
    async *entries() {
      for await (const entry of (dir as any).entries()) {
        if (entry[0] !== VOLUME_FILE && entry[0] !== VOLUME_TMP_FILE) yield entry;
      }
    },
  } as unknown as FileSystemDirectoryHandle;
}

// Match VFS inode types for stat encoding
const TYPE_FILE = 1;
const TYPE_DIRECTORY = 2;

// Match binary protocol status codes from errors.ts
const OK = 0;
const ENOENT = 1;
const EEXIST = 2;
const EISDIR = 3;
const ENOTDIR = 4;
const ENOTEMPTY = 5;
const EINVAL = 7;
const EBADF = 8;

interface OPFSResult {
  status: number;
  data?: Uint8Array | null;
}

interface FdEntry {
  handle: FileSystemSyncAccessHandle;
  path: string;
  position: number;
  flags: number;
}

/** Bytes moved between two progress reports inside one read or write. */
const PROGRESS_CHUNK = 4 * 1024 * 1024;

export class OPFSEngine {
  /**
   * Called as an operation advances, so a synchronous caller waiting on the other side of the SAB
   * can tell a long operation from a stalled one without either side guessing at durations.
   *
   * It matters most in the middle of a large read or write: those run through a *synchronous*
   * access handle, so nothing else in this worker gets to run while one is in flight — not even
   * the heartbeat timer. Reporting per chunk is what keeps a multi-gigabyte transfer legible as
   * work rather than looking like a wedged worker.
   */
  onProgress: (() => void) | null = null;
  private rootDir!: FileSystemDirectoryHandle;
  private fdTable = new Map<number, FdEntry>();
  private nextFd = 3;
  private nextIno = 1;
  private processUid = 0;
  private processGid = 0;

  async init(
    rootDir: FileSystemDirectoryHandle,
    opts?: { uid?: number; gid?: number },
  ): Promise<void> {
    this.rootDir = withoutVolumeFiles(rootDir);
    this.processUid = opts?.uid ?? 0;
    this.processGid = opts?.gid ?? 0;
  }

  cleanupTab(_tabId: string): void {
    for (const [fd, entry] of this.fdTable) {
      try { entry.handle.close(); } catch {}
      this.fdTable.delete(fd);
    }
  }

  getPathForFd(fd: number): string | null {
    return this.fdTable.get(fd)?.path ?? null;
  }

  // ========== Path helpers ==========

  private normalizePath(path: string): string {
    if (!path.startsWith('/')) path = '/' + path;
    while (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);
    const parts = path.split('/');
    const resolved: string[] = [];
    for (const part of parts) {
      if (part === '' || part === '.') continue;
      if (part === '..') { resolved.pop(); continue; }
      resolved.push(part);
    }
    return '/' + resolved.join('/');
  }

  /** Navigate to the parent directory of a path, returning the parent handle and child name. */
  private async navigateToParent(
    path: string,
  ): Promise<{ dir: FileSystemDirectoryHandle; name: string } | null> {
    const parts = path.split('/').filter(Boolean);
    if (parts.length === 0) return null;
    const name = parts.pop()!;
    let dir = this.rootDir;
    for (const part of parts) {
      try {
        dir = await dir.getDirectoryHandle(part);
      } catch {
        return null;
      }
    }
    return { dir, name };
  }

  /** Navigate to a directory by path. */
  private async navigateToDir(path: string): Promise<FileSystemDirectoryHandle | null> {
    if (path === '/') return this.rootDir;
    const parts = path.split('/').filter(Boolean);
    let dir = this.rootDir;
    for (const part of parts) {
      try {
        dir = await dir.getDirectoryHandle(part);
      } catch {
        return null;
      }
    }
    return dir;
  }

  /** Get a file or directory handle for a path. */
  private async getEntry(
    path: string,
  ): Promise<{ handle: FileSystemFileHandle | FileSystemDirectoryHandle; kind: 'file' | 'directory' } | null> {
    if (path === '/') return { handle: this.rootDir, kind: 'directory' };
    const nav = await this.navigateToParent(path);
    if (!nav) return null;
    try {
      return { handle: await nav.dir.getFileHandle(nav.name), kind: 'file' };
    } catch {
      try {
        return { handle: await nav.dir.getDirectoryHandle(nav.name), kind: 'directory' };
      } catch {
        return null;
      }
    }
  }

  /** Ensure all parent directories exist (recursive mkdir for parents). */
  private async ensureParent(path: string): Promise<FileSystemDirectoryHandle | null> {
    const parts = path.split('/').filter(Boolean);
    parts.pop(); // remove the leaf
    let dir = this.rootDir;
    for (const part of parts) {
      try {
        dir = await dir.getDirectoryHandle(part, { create: true });
      } catch {
        return null;
      }
    }
    return dir;
  }

  private encodeStat(
    kind: 'file' | 'directory',
    size: number,
    mtime: number,
    ino: number,
  ): Uint8Array {
    const buf = new Uint8Array(53);
    const view = new DataView(buf.buffer);
    view.setUint8(0, kind === 'file' ? TYPE_FILE : TYPE_DIRECTORY);
    view.setUint32(1, kind === 'file' ? 0o100644 : 0o040755, true);
    view.setFloat64(5, size, true);
    view.setFloat64(13, mtime, true);
    view.setFloat64(21, mtime, true);
    view.setFloat64(29, mtime, true);
    view.setUint32(37, this.processUid, true);
    view.setUint32(41, this.processGid, true);
    view.setUint32(45, ino, true);
    view.setUint32(49, kind === 'directory' ? 2 : 1, true); // nlink
    return buf;
  }

  // ========== FS Operations ==========

  async read(path: string): Promise<OPFSResult> {
    path = this.normalizePath(path);
    const nav = await this.navigateToParent(path);
    if (!nav) return { status: ENOENT, data: null };
    try {
      const fh = await nav.dir.getFileHandle(nav.name);
      // Read through a sync access handle rather than getFile()/arrayBuffer().
      //
      // The Blob path stalls on Firefox when the caller is a page main thread spinning on the
      // SharedArrayBuffer: `File`/`Blob` reads appear to need main-thread involvement, so the
      // continuation never runs and the sync caller waits forever. `createSyncAccessHandle` is
      // worker-local — the same primitive `write` already used, which is why writes worked there
      // and reads did not. Also avoids materialising the file twice (Blob, then ArrayBuffer).
      const sh = await (fh as any).createSyncAccessHandle();
      try {
        const size: number = sh.getSize();
        const buf = new Uint8Array(size);
        // Chunked so the work counter advances during the read, not only once it is over.
        for (let at = 0; at < size; at += PROGRESS_CHUNK) {
          sh.read(buf.subarray(at, Math.min(at + PROGRESS_CHUNK, size)), { at });
          this.onProgress?.();
        }
        return { status: OK, data: buf };
      } finally {
        sh.close();
      }
    } catch {
      return { status: ENOENT, data: null };
    }
  }

  async write(path: string, data: Uint8Array, _flags?: number): Promise<OPFSResult> {
    path = this.normalizePath(path);
    const parentDir = await this.ensureParent(path);
    if (!parentDir) return { status: ENOENT, data: null };
    const name = path.split('/').filter(Boolean).pop()!;
    try {
      const fh = await parentDir.getFileHandle(name, { create: true });
      const sh = await (fh as any).createSyncAccessHandle();
      try {
        sh.truncate(0);
        for (let at = 0; at < data.byteLength; at += PROGRESS_CHUNK) {
          sh.write(data.subarray(at, Math.min(at + PROGRESS_CHUNK, data.byteLength)), { at });
          this.onProgress?.();
        }
        sh.flush();
      } finally {
        sh.close();
      }
      return { status: OK, data: null };
    } catch {
      return { status: ENOENT, data: null };
    }
  }

  async append(path: string, data: Uint8Array): Promise<OPFSResult> {
    path = this.normalizePath(path);
    const parentDir = await this.ensureParent(path);
    if (!parentDir) return { status: ENOENT, data: null };
    const name = path.split('/').filter(Boolean).pop()!;
    try {
      const fh = await parentDir.getFileHandle(name, { create: true });
      const sh = await (fh as any).createSyncAccessHandle();
      try {
        const size: number = sh.getSize();
        sh.write(data, { at: size });
        sh.flush();
      } finally {
        sh.close();
      }
      return { status: OK, data: null };
    } catch {
      return { status: ENOENT, data: null };
    }
  }

  async unlink(path: string): Promise<OPFSResult> {
    path = this.normalizePath(path);
    const nav = await this.navigateToParent(path);
    if (!nav) return { status: ENOENT, data: null };
    try {
      // Verify it exists and is a file
      await nav.dir.getFileHandle(nav.name);
      await nav.dir.removeEntry(nav.name);
      return { status: OK, data: null };
    } catch {
      return { status: ENOENT, data: null };
    }
  }

  async stat(path: string): Promise<OPFSResult> {
    path = this.normalizePath(path);
    const entry = await this.getEntry(path);
    if (!entry) return { status: ENOENT, data: null };
    if (entry.kind === 'file') {
      const file = await (entry.handle as FileSystemFileHandle).getFile();
      return { status: OK, data: this.encodeStat('file', file.size, file.lastModified, this.nextIno++) };
    }
    return { status: OK, data: this.encodeStat('directory', 0, Date.now(), this.nextIno++) };
  }

  async lstat(path: string): Promise<OPFSResult> {
    return this.stat(path);
  }

  /**
   * mkdir. `_reqMode` keeps this signature interchangeable with {@link VFSEngine.mkdir}, but OPFS
   * stores no permission metadata, so — like this engine's chmod — the mode is accepted and
   * discarded. Directories therefore always read back as the synthetic 0755 encodeStat reports.
   * This engine is only reached as the corruption fallback; the hybrid default uses VFSEngine,
   * which does persist modes.
   */
  async mkdir(path: string, flags: number = 0, _reqMode: number = 0o777): Promise<OPFSResult> {
    path = this.normalizePath(path);
    const recursive = (flags & 1) !== 0;

    if (recursive) {
      const parts = path.split('/').filter(Boolean);
      let dir = this.rootDir;
      let firstCreated: string | null = null;
      let current = '';
      for (const part of parts) {
        current += '/' + part;
        let existed = true;
        try {
          dir = await dir.getDirectoryHandle(part);
        } catch {
          existed = false;
          dir = await dir.getDirectoryHandle(part, { create: true });
        }
        if (!existed && !firstCreated) firstCreated = current;
      }
      return { status: OK, data: firstCreated ? encoder.encode(firstCreated) : null };
    }

    const nav = await this.navigateToParent(path);
    if (!nav) return { status: ENOENT, data: null };
    try {
      // Check if already exists
      try {
        await nav.dir.getDirectoryHandle(nav.name);
        return { status: EEXIST, data: null };
      } catch {
        // doesn't exist — create it
      }
      await nav.dir.getDirectoryHandle(nav.name, { create: true });
      // Non-recursive mkdir returns undefined (null data) per Node.js spec
      return { status: OK, data: null };
    } catch {
      return { status: ENOENT, data: null };
    }
  }

  async rmdir(path: string, flags: number = 0): Promise<OPFSResult> {
    path = this.normalizePath(path);
    if (path === '/') return { status: EINVAL, data: null };
    const recursive = (flags & 1) !== 0;
    const nav = await this.navigateToParent(path);
    if (!nav) return { status: ENOENT, data: null };
    try {
      // Verify it's a directory
      await nav.dir.getDirectoryHandle(nav.name);
      await nav.dir.removeEntry(nav.name, { recursive });
      return { status: OK, data: null };
    } catch (err: any) {
      if (err.name === 'InvalidModificationError') return { status: ENOTEMPTY, data: null };
      return { status: ENOENT, data: null };
    }
  }

  async readdir(path: string, flags: number = 0): Promise<OPFSResult> {
    path = this.normalizePath(path);
    const dir = await this.navigateToDir(path);
    if (!dir) return { status: ENOENT, data: null };

    // Verify it's a directory (navigateToDir already guarantees this)
    const withFileTypes = (flags & 1) !== 0;
    const entries: { name: string; kind: string }[] = [];

    for await (const [name, handle] of (dir as any).entries()) {
      entries.push({ name, kind: handle.kind });
      this.onProgress?.();
    }

    if (withFileTypes) {
      let totalSize = 4;
      const encoded: { nameBytes: Uint8Array; type: number }[] = [];
      for (const e of entries) {
        const nameBytes = encoder.encode(e.name);
        encoded.push({ nameBytes, type: e.kind === 'file' ? TYPE_FILE : TYPE_DIRECTORY });
        totalSize += 2 + nameBytes.byteLength + 1;
      }

      const buf = new Uint8Array(totalSize);
      const view = new DataView(buf.buffer);
      view.setUint32(0, encoded.length, true);
      let offset = 4;
      for (const e of encoded) {
        view.setUint16(offset, e.nameBytes.byteLength, true);
        offset += 2;
        buf.set(e.nameBytes, offset);
        offset += e.nameBytes.byteLength;
        buf[offset++] = e.type;
      }
      return { status: OK, data: buf };
    }

    // Simple name list
    let totalSize = 4;
    const nameEntries: Uint8Array[] = [];
    for (const e of entries) {
      const nameBytes = encoder.encode(e.name);
      nameEntries.push(nameBytes);
      totalSize += 2 + nameBytes.byteLength;
    }

    const buf = new Uint8Array(totalSize);
    const view = new DataView(buf.buffer);
    view.setUint32(0, nameEntries.length, true);
    let offset = 4;
    for (const nameBytes of nameEntries) {
      view.setUint16(offset, nameBytes.byteLength, true);
      offset += 2;
      buf.set(nameBytes, offset);
      offset += nameBytes.byteLength;
    }
    return { status: OK, data: buf };
  }

  async rename(oldPath: string, newPath: string): Promise<OPFSResult> {
    oldPath = this.normalizePath(oldPath);
    newPath = this.normalizePath(newPath);

    // Renaming a path onto itself is a no-op (matches VFSEngine.rename and
    // POSIX). Must come before the target-replacement below, which would
    // otherwise delete the source thinking it was a stale destination.
    if (oldPath === newPath) return { status: OK, data: null };

    const entry = await this.getEntry(oldPath);
    if (!entry) return { status: ENOENT, data: null };

    // What cannot replace what, as in VFSEngine.rename. Decided before anything is touched: this
    // used to delete the target, whatever it was and whatever it held, and then copy.
    const target = await this.getEntry(newPath);
    if (entry.kind === 'directory') {
      if (newPath.startsWith(oldPath === '/' ? '/' : oldPath + '/')) return { status: EINVAL, data: null };
      if (target && target.kind !== 'directory') return { status: ENOTDIR, data: null };
      if (target) {
        for await (const _ of (target.handle as any).entries()) return { status: ENOTEMPTY, data: null };
      }
    } else if (target?.kind === 'directory') {
      return { status: EISDIR, data: null };
    }

    if (entry.kind === 'file') {
      // File rename: read → write new → delete old.
      const fh = entry.handle as FileSystemFileHandle;
      const file = await fh.getFile();
      const data = new Uint8Array(await file.arrayBuffer());
      const writeResult = await this.write(newPath, data);
      if (writeResult.status !== OK) return writeResult;
      // A rename must NOT leave the original behind. If removing the source
      // fails the operation is only half-done, so surface that instead of
      // reporting a false success (which would leave the file in both places).
      const rm = await this.removeSourceWithRetry(() => this.unlink(oldPath));
      if (rm.status !== OK) return rm;
    } else {
      // Directory rename: recursive copy → delete old. A target that exists is empty.
      const mkdirResult = await this.mkdir(newPath, 1);
      if (mkdirResult.status !== OK && mkdirResult.status !== EEXIST) return mkdirResult;
      await this.copyDirectoryContents(oldPath, newPath);
      // Same invariant as the file path: the source directory must be gone once
      // the copy lands, or the tree ends up duplicated in both locations.
      const rm = await this.removeSourceWithRetry(() => this.rmdir(oldPath, 1));
      if (rm.status !== OK) return rm;
    }
    return { status: OK, data: null };
  }

  // Remove a just-renamed source, retrying a few times to ride out transient
  // OPFS lock / consistency hiccups (a handle that hasn't fully released yet).
  // Returns the final status so the caller can propagate a genuine failure
  // rather than silently leaving the source in place.
  private async removeSourceWithRetry(fn: () => Promise<OPFSResult>): Promise<OPFSResult> {
    let res = await fn();
    for (let i = 0; i < 3 && res.status !== OK; i++) {
      await new Promise((r) => setTimeout(r, 10 * (i + 1)));
      res = await fn();
    }
    return res;
  }

  private async copyDirectoryContents(srcPath: string, dstPath: string): Promise<void> {
    const srcDir = await this.navigateToDir(srcPath);
    if (!srcDir) return;

    for await (const [name, handle] of (srcDir as any).entries()) {
      this.onProgress?.();
      const srcChild = srcPath === '/' ? `/${name}` : `${srcPath}/${name}`;
      const dstChild = dstPath === '/' ? `/${name}` : `${dstPath}/${name}`;

      if (handle.kind === 'directory') {
        await this.mkdir(dstChild, 1);
        await this.copyDirectoryContents(srcChild, dstChild);
      } else {
        const file = await (handle as FileSystemFileHandle).getFile();
        const data = new Uint8Array(await file.arrayBuffer());
        await this.write(dstChild, data);
      }
    }
  }

  async exists(path: string): Promise<OPFSResult> {
    path = this.normalizePath(path);
    const entry = await this.getEntry(path);
    return { status: OK, data: new Uint8Array([entry ? 1 : 0]) };
  }

  async truncate(path: string, len: number): Promise<OPFSResult> {
    path = this.normalizePath(path);
    const nav = await this.navigateToParent(path);
    if (!nav) return { status: ENOENT, data: null };
    try {
      const fh = await nav.dir.getFileHandle(nav.name);
      const sh = await (fh as any).createSyncAccessHandle();
      try {
        setFileSize(sh, len);
        sh.flush();
      } finally {
        sh.close();
      }
      return { status: OK, data: null };
    } catch {
      return { status: ENOENT, data: null };
    }
  }

  async copy(src: string, dest: string, _flags?: number): Promise<OPFSResult> {
    src = this.normalizePath(src);
    dest = this.normalizePath(dest);
    const readResult = await this.read(src);
    if (readResult.status !== OK) return readResult;
    return this.write(dest, readResult.data ?? new Uint8Array(0));
  }

  async access(path: string, _mode?: number): Promise<OPFSResult> {
    path = this.normalizePath(path);
    const entry = await this.getEntry(path);
    if (!entry) return { status: ENOENT, data: null };
    return { status: OK, data: null };
  }

  async realpath(path: string): Promise<OPFSResult> {
    path = this.normalizePath(path);
    const entry = await this.getEntry(path);
    if (!entry) return { status: ENOENT, data: null };
    return { status: OK, data: encoder.encode(path) };
  }

  // OPFS doesn't support permissions/ownership/timestamps — these succeed as
  // no-ops when the target exists, mirroring the VFS engine's behavior so
  // callers can write code that works in both modes.

  async chmod(path: string, _mode: number): Promise<OPFSResult> {
    path = this.normalizePath(path);
    const entry = await this.getEntry(path);
    if (!entry) return { status: ENOENT, data: null };
    return { status: OK, data: null };
  }

  async chown(path: string, _uid: number, _gid: number): Promise<OPFSResult> {
    path = this.normalizePath(path);
    const entry = await this.getEntry(path);
    if (!entry) return { status: ENOENT, data: null };
    return { status: OK, data: null };
  }

  async utimes(path: string, _atime: number, _mtime: number): Promise<OPFSResult> {
    path = this.normalizePath(path);
    const entry = await this.getEntry(path);
    if (!entry) return { status: ENOENT, data: null };
    return { status: OK, data: null };
  }

  // fd-based variants: validate the fd and succeed. There's nowhere to store
  // mode/uid/gid/timestamps in OPFS, so they're accepted and discarded.
  async fchmod(fd: number, _mode: number): Promise<OPFSResult> {
    return this.fdTable.has(fd) ? { status: OK, data: null } : { status: EBADF, data: null };
  }

  async fchown(fd: number, _uid: number, _gid: number): Promise<OPFSResult> {
    return this.fdTable.has(fd) ? { status: OK, data: null } : { status: EBADF, data: null };
  }

  async futimes(fd: number, _atime: number, _mtime: number): Promise<OPFSResult> {
    return this.fdTable.has(fd) ? { status: OK, data: null } : { status: EBADF, data: null };
  }

  // OPFS has no symlinks or hard links

  async symlink(_target: string, _linkPath: string): Promise<OPFSResult> {
    return { status: EINVAL, data: null };
  }

  async readlink(_path: string): Promise<OPFSResult> {
    return { status: EINVAL, data: null };
  }

  async link(existingPath: string, newPath: string): Promise<OPFSResult> {
    return this.copy(existingPath, newPath);
  }

  // ========== File descriptor operations ==========

  /**
   * open. `_reqMode` keeps this signature interchangeable with {@link VFSEngine.open}; as with
   * this engine's mkdir and chmod, OPFS stores no permission metadata, so the mode is accepted
   * and discarded and files read back as the synthetic 0644 encodeStat reports.
   */
  async open(path: string, flags: number, _tabId: string, _reqMode: number = 0o666): Promise<OPFSResult> {
    path = this.normalizePath(path);
    const hasCreate = (flags & 64) !== 0;   // O_CREAT
    const hasTrunc = (flags & 512) !== 0;    // O_TRUNC
    const hasExcl = (flags & 128) !== 0;     // O_EXCL

    const parentDir = await this.ensureParent(path);
    if (!parentDir) return { status: ENOENT, data: null };
    const name = path.split('/').filter(Boolean).pop()!;

    try {
      // Check existence
      let exists = true;
      try {
        await parentDir.getFileHandle(name);
      } catch {
        exists = false;
      }

      if (!exists && !hasCreate) return { status: ENOENT, data: null };
      if (exists && hasExcl && hasCreate) return { status: EEXIST, data: null };

      const fh = await parentDir.getFileHandle(name, { create: hasCreate });
      const sh = await (fh as any).createSyncAccessHandle();

      if (hasTrunc) {
        sh.truncate(0);
        sh.flush();
      }

      const fd = this.nextFd++;
      this.fdTable.set(fd, { handle: sh, path, position: 0, flags });

      const buf = new Uint8Array(4);
      new DataView(buf.buffer).setUint32(0, fd, true);
      return { status: OK, data: buf };
    } catch {
      return { status: ENOENT, data: null };
    }
  }

  async close(fd: number): Promise<OPFSResult> {
    const entry = this.fdTable.get(fd);
    if (!entry) return { status: EBADF, data: null };
    try { entry.handle.close(); } catch {}
    this.fdTable.delete(fd);
    return { status: OK, data: null };
  }

  async fread(fd: number, length: number, position: number | null): Promise<OPFSResult> {
    const entry = this.fdTable.get(fd);
    if (!entry) return { status: EBADF, data: null };

    const pos = position ?? entry.position;
    const size: number = entry.handle.getSize();
    const readLen = Math.min(length, size - pos);
    if (readLen <= 0) return { status: OK, data: new Uint8Array(0) };

    const buf = new Uint8Array(readLen);
    for (let off = 0; off < readLen; off += PROGRESS_CHUNK) {
      entry.handle.read(buf.subarray(off, Math.min(off + PROGRESS_CHUNK, readLen)), { at: pos + off });
      this.onProgress?.();
    }

    if (position === null) {
      entry.position += readLen;
    }
    return { status: OK, data: buf };
  }

  async fwrite(fd: number, data: Uint8Array, position: number | null): Promise<OPFSResult> {
    const entry = this.fdTable.get(fd);
    if (!entry) return { status: EBADF, data: null };

    const isAppend = (entry.flags & 1024) !== 0; // O_APPEND
    const pos = isAppend ? entry.handle.getSize() : (position ?? entry.position);

    for (let off = 0; off < data.byteLength; off += PROGRESS_CHUNK) {
      entry.handle.write(data.subarray(off, Math.min(off + PROGRESS_CHUNK, data.byteLength)), { at: pos + off });
      this.onProgress?.();
    }

    if (position === null) {
      entry.position = pos + data.byteLength;
    }

    const buf = new Uint8Array(4);
    new DataView(buf.buffer).setUint32(0, data.byteLength, true);
    return { status: OK, data: buf };
  }

  async fstat(fd: number): Promise<OPFSResult> {
    const entry = this.fdTable.get(fd);
    if (!entry) return { status: EBADF, data: null };

    const size: number = entry.handle.getSize();
    return { status: OK, data: this.encodeStat('file', size, Date.now(), fd) };
  }

  async ftruncate(fd: number, len: number = 0): Promise<OPFSResult> {
    const entry = this.fdTable.get(fd);
    if (!entry) return { status: EBADF, data: null };
    setFileSize(entry.handle, len);
    entry.handle.flush();
    return { status: OK, data: null };
  }

  /**
   * Volume statistics for OPFS mode, from the Storage API rather than a VFS superblock.
   *
   * There is no block allocator here to ask, but `navigator.storage.estimate()` reports the
   * origin's real quota and usage, which is the honest answer to "how much space is there".
   * Reported in the same 4 KB blocks the VFS uses so callers see one unit across both modes.
   *
   * Inode counts have no meaning in OPFS — there is no fixed table — so `files`/`ffree` are 0.
   * Node always returns numbers here, and 0 is the least misleading one available: any other
   * value would be invented, which is exactly what this method used to do in both modes.
   *
   * Payload matches VFSEngine.statfs: [type u32][bsize u32][blocks u32][bfree u32][files u32][ffree u32].
   */
  async statfs(): Promise<OPFSResult> {
    const BSIZE = 4096;
    let quota = 0;
    let usage = 0;
    try {
      const est = await navigator.storage.estimate();
      quota = est.quota ?? 0;
      usage = est.usage ?? 0;
    } catch { /* Storage API unavailable — report zeros rather than invent a capacity */ }

    const blocks = Math.floor(quota / BSIZE);
    const free = Math.max(0, Math.floor((quota - usage) / BSIZE));

    const buf = new Uint8Array(24);
    const dv = new DataView(buf.buffer);
    dv.setUint32(0, VFS_MAGIC, true);
    dv.setUint32(4, BSIZE, true);
    dv.setUint32(8, Math.min(blocks, 0xffffffff), true);
    dv.setUint32(12, Math.min(free, 0xffffffff), true);
    dv.setUint32(16, 0, true);
    dv.setUint32(20, 0, true);
    return { status: 0, data: buf };
  }

  /**
   * `fd` is optional: the volume-wide flush behind `flushSync()` names no descriptor. When one is
   * given it is checked first, because node answers EBADF for a closed descriptor and reporting
   * success instead turns a use-after-close into silence at the call whose job is to confirm the
   * data is safe. Everything is flushed either way — the handles share no per-fd buffering.
   */
  async fsync(fd?: number): Promise<OPFSResult> {
    if (fd !== undefined && !this.fdTable.has(fd)) return { status: EBADF, data: null };
    for (const [, entry] of this.fdTable) {
      try { entry.handle.flush(); } catch {}
    }
    return { status: OK, data: null };
  }

  async opendir(path: string, _tabId: string): Promise<OPFSResult> {
    return this.readdir(path, 1);
  }

  async mkdtemp(prefix: string): Promise<OPFSResult> {
    const random = Math.random().toString(36).substring(2, 8);
    const path = this.normalizePath(prefix + random);
    return this.mkdir(path, 1);
  }
}
