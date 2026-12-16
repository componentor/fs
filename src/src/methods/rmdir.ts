import type { RmdirOptions } from '../types.js';
import type { SyncRequestFn, AsyncRequestFn } from './context.js';
import { OP, encodeRequest } from '../protocol/opcodes.js';
import { statusToError, invalidArgType, outOfRange } from '../errors.js';

function validateRmdirOptions(options: unknown): void {
  if (options === undefined || options === null) return;
  if (typeof options !== 'object') throw invalidArgType('options', 'Object', options);
  const o = options as Record<string, unknown>;
  if (o.recursive !== undefined && typeof o.recursive !== 'boolean') {
    throw invalidArgType('options.recursive', 'boolean', o.recursive);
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

export function rmdirSync(
  syncRequest: SyncRequestFn,
  filePath: string,
  options?: RmdirOptions
): void {
  validateRmdirOptions(options);
  const flags = options?.recursive ? 1 : 0;
  const buf = encodeRequest(OP.RMDIR, filePath, flags);
  const { status } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, 'rmdir', filePath);
}

export async function rmdir(
  asyncRequest: AsyncRequestFn,
  filePath: string,
  options?: RmdirOptions
): Promise<void> {
  validateRmdirOptions(options);
  const flags = options?.recursive ? 1 : 0;
  const { status } = await asyncRequest(OP.RMDIR, filePath, flags);
  if (status !== 0) throw statusToError(status, 'rmdir', filePath);
}
