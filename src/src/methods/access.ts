import type { SyncRequestFn, AsyncRequestFn } from './context.js';
import { OP, encodeRequest } from '../protocol/opcodes.js';
import { statusToError, invalidArgType, outOfRange } from '../errors.js';
import { constants } from '../constants.js';

function validateAccessMode(mode: unknown): number {
  if (mode === undefined) return constants.F_OK;
  if (typeof mode !== 'number') throw invalidArgType('mode', 'number', mode);
  if (!Number.isInteger(mode) || mode < 0 || mode > 0xffffffff) {
    throw outOfRange('mode', '>= 0 && <= 4294967295', mode);
  }
  return mode;
}

export function accessSync(
  syncRequest: SyncRequestFn,
  filePath: string,
  mode: number = constants.F_OK
): void {
  const validMode = validateAccessMode(mode);
  const buf = encodeRequest(OP.ACCESS, filePath, validMode);
  const { status } = syncRequest(buf);
  if (status !== 0) throw statusToError(status, 'access', filePath);
}

export async function access(
  asyncRequest: AsyncRequestFn,
  filePath: string,
  mode: number = constants.F_OK
): Promise<void> {
  const validMode = validateAccessMode(mode);
  const { status } = await asyncRequest(OP.ACCESS, filePath, validMode);
  if (status !== 0) throw statusToError(status, 'access', filePath);
}
