import { createQRError } from '../types';

import { assertNonEmptyString } from './internal';

/** Pass-through text payload for the encoder. */
export function text(value: string): string {
  return assertNonEmptyString('value', value);
}

/** Pass-through binary payload for the encoder. */
export function bytes(value: Uint8Array): Uint8Array {
  if (!(value instanceof Uint8Array)) {
    throw createQRError('configuration-error', 'bytes() expects a Uint8Array');
  }
  if (value.byteLength === 0) {
    throw createQRError('configuration-error', 'bytes() expects a non-empty Uint8Array');
  }
  return value;
}
