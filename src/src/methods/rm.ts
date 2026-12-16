import type { RmOptions } from '../types.js';
import type { SyncRequestFn, AsyncRequestFn } from './context.js';
import { OP, encodeRequest } from '../protocol/opcodes.js';
import { statusToError, eisdirNotRecursive, invalidArgType, outOfRange } from '../errors.js';
import { FSError } from '../errors.js';

const RETRYABLE_CODES = new Set(['EBUSY', 'ENOTEMPTY', 'EPERM']);

function isRetryable(e: unknown): boolean {
  return e instanceof FSError && RETRYABLE_CODES.has(e.code);
}

function rmSyncCore(
  syncRequest: SyncRequestFn,
  filePath: string,
  options?: RmOptions
): void {
  const flags = (options?.recursive ? 1 : 0) | (options?.force ? 2 : 0);
  const buf = encodeRequest(OP.UNLINK, filePath, flags);
  const { status } = syncRequest(buf);
  if (status === 3) {
    // EISDIR — the target is a directory. Node requires `recursive` to remove one and throws
    // ERR_FS_EISDIR otherwise, whether or not the directory is empty, and `force` does NOT
    // suppress it (unlike ENOENT). Falling through to rmdir made `rm(emptyDir)` succeed and
    // `rm(nonEmptyDir)` report ENOTEMPTY, neither of which is what Node does.
    if (!options?.recursive) throw eisdirNotRecursive(filePath);
    const rmdirBuf = encodeRequest(OP.RMDIR, filePath, flags);
    const rmdirResult = syncRequest(rmdirBuf);
    if (rmdirResult.status !== 0) {
      if (options?.force && rmdirResult.status === 1) return;
      throw statusToError(rmdirResult.status, 'rm', filePath);
    }
    return;
  }
  if (status !== 0) {
    if (options?.force && status === 1) return;
    throw statusToError(status, 'rm', filePath);
  }
}

function validateRmOptions(options: unknown): void {
  if (options === undefined || options === null) return;
  if (typeof options !== 'object') throw invalidArgType('options', 'Object', options);
  const o = options as Record<string, unknown>;
  if (o.recursive !== undefined && typeof o.recursive !== 'boolean') {
    throw invalidArgType('options.recursive', 'boolean', o.recursive);
  }
  if (o.force !== undefined && typeof o.force !== 'boolean') {
    throw invalidArgType('options.force', 'boolean', o.force);
  }
  if (o.maxRetries !== undefined) {
    if (typeof o.maxRetries !== 'number') throw invalidArgType('options.maxRetries', 'number', o.maxRetries);
    if (!Number.isInteger(o.maxRetries) || o.maxRetries < 0 || o.maxRetries > 0x7fffffff) {
      throw outOfRange('options.maxRetries', '>= 0 && <= 2147483647', o.maxRetries);
    }
  }
  if (o.retryDelay !== undefined) {
    if (typeof o.retryDelay !== 'number') throw invalidArgType('options.retryDelay', 'number', o.retryDelay);
    if (!Number.isInteger(o.retryDelay) || o.retryDelay < 0 || o.retryDelay > 0x7fffffff) {
      throw outOfRange('options.retryDelay', '>= 0 && <= 2147483647', o.retryDelay);
    }
  }
}

export function rmSync(
  syncRequest: SyncRequestFn,
  filePath: string,
  options?: RmOptions
): void {
  validateRmOptions(options);
  const maxRetries = options?.maxRetries ?? 0;
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      rmSyncCore(syncRequest, filePath, options);
      return;
    } catch (e) {
      lastError = e;
      if (attempt < maxRetries && isRetryable(e)) {
        // For sync, we cannot delay without blocking APIs, so retry immediately.
        continue;
      }
      throw e;
    }
  }
  /* istanbul ignore next -- safety net; loop always throws or returns */
  throw lastError;
}

async function rmAsyncCore(
  asyncRequest: AsyncRequestFn,
  filePath: string,
  options?: RmOptions
): Promise<void> {
  const flags = (options?.recursive ? 1 : 0) | (options?.force ? 2 : 0);
  const { status } = await asyncRequest(OP.UNLINK, filePath, flags);
  if (status === 3) {
    // See rmSyncCore: a directory needs `recursive`, and `force` does not excuse it.
    if (!options?.recursive) throw eisdirNotRecursive(filePath);
    const { status: s2 } = await asyncRequest(OP.RMDIR, filePath, flags);
    if (s2 !== 0) {
      if (options?.force && s2 === 1) return;
      throw statusToError(s2, 'rm', filePath);
    }
    return;
  }
  if (status !== 0) {
    if (options?.force && status === 1) return;
    throw statusToError(status, 'rm', filePath);
  }
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function rm(
  asyncRequest: AsyncRequestFn,
  filePath: string,
  options?: RmOptions
): Promise<void> {
  validateRmOptions(options);
  const maxRetries = options?.maxRetries ?? 0;
  const retryDelay = options?.retryDelay ?? 100;
  let lastError: unknown;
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
  /* istanbul ignore next -- safety net; loop always throws or returns */
  throw lastError;
}
