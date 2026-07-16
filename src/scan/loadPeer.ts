import type { QRPermissionStatus } from '../types';
import { createQRError } from '../types';

export function loadOptionalPeer<T>(name: string): T {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require(name) as T;
  } catch (cause) {
    throw createQRError(
      'unsupported-provider',
      `Missing optional peer dependency "${name}". Install it to use this adapter.`,
      { recoverable: true, cause },
    );
  }
}

export function mapVisionPermissionStatus(status: string): QRPermissionStatus {
  switch (status) {
    case 'authorized':
      return 'granted';
    case 'denied':
      return 'blocked';
    case 'restricted':
      return 'unavailable';
    case 'not-determined':
      return 'undetermined';
    default:
      return 'undetermined';
  }
}

export function mapExpoPermissionStatus(
  status: string | null | undefined,
  canAskAgain?: boolean,
): QRPermissionStatus {
  switch (status) {
    case 'granted':
      return 'granted';
    case 'denied':
      return canAskAgain === false ? 'blocked' : 'denied';
    case 'undetermined':
      return 'undetermined';
    default:
      return 'undetermined';
  }
}
