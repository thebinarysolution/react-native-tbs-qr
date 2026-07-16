import type { ProviderId } from './common';

export type QRErrorCode =
  | 'permission-denied'
  | 'permission-blocked'
  | 'no-camera'
  | 'camera-in-use'
  | 'unsupported-provider'
  | 'model-unavailable'
  | 'session-interrupted'
  | 'configuration-error'
  | 'decode-error'
  | 'capacity-overflow'
  | 'style-validation-error'
  | 'not-implemented';

export type QRError = Error & {
  code: QRErrorCode;
  provider?: ProviderId;
  recoverable: boolean;
};

export function createQRError(
  code: QRErrorCode,
  message: string,
  options?: { provider?: ProviderId; recoverable?: boolean; cause?: unknown },
): QRError {
  const error = new Error(message) as QRError;
  error.name = 'QRError';
  error.code = code;
  error.provider = options?.provider;
  error.recoverable = options?.recoverable ?? false;
  if (options?.cause !== undefined) {
    (error as Error & { cause?: unknown }).cause = options.cause;
  }
  return error;
}
