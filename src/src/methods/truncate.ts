import type { SyncRequestFn, AsyncRequestFn } from './context.js';
import { OP, encodeRequest } from '../protocol/opcodes.js';
import { invalidArgType, outOfRange, statusToError } from '../errors.js';
import { encodeTruncatePayload } from '../protocol/payloads.js';

/** The length argument of every truncate, checked as node checks it. A fraction or `NaN` would be stored as the file's size. */
export function toLength(len: unknown): number {
  if (len === undefined || len === null) return 0;
  if (typeof len !== 'number') throw invalidArgType('len', 'number', len);
  if (!Number.isInteger(len)) throw outOfRange('len', 'an integer', len);
  if (!Number.isSafeInteger(len)) throw outOfRange('len', `>= ${Number.MIN_SAFE_INTEGER} && <= ${Number.MAX_SAFE_INTEGER}`, len);
  return Math.max(0, len);
}

export function truncateSync(
  syncRequest: SyncRequestFn,
  filePath: string,
  len: number = 0
): void {
  const buf = encodeRequest(OP.TRUNCATE, filePath, 0, encodeTruncatePayload(toLength(len)));
  const { status } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, 'truncate', filePath);
}

export async function truncate(
  asyncRequest: AsyncRequestFn,
  filePath: string,
  len?: number
): Promise<void> {
  const { status } = await asyncRequest(OP.TRUNCATE, filePath, 0, encodeTruncatePayload(toLength(len)));
  if (status !== 0) throw statusToError(status, 'truncate', filePath);
}
