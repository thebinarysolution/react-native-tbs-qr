import { createQRError } from '../types';

import { assertNonEmptyString, encodeQueryParams } from './internal';

const BASE32_RE = /^[A-Z2-7]+=*$/i;

export type OtpAuthPayload = {
  type: 'totp' | 'hotp';
  /** Account label (may include issuer prefix visually). */
  label: string;
  /** Base32 secret — never log. */
  secret: string;
  issuer?: string;
  algorithm?: 'SHA1' | 'SHA256' | 'SHA512';
  digits?: 6 | 8;
  period?: number;
  /** Required for HOTP. */
  counter?: number;
};

/**
 * Google Authenticator-compatible `otpauth://` URI.
 * Contains secrets — treat as untrusted; never log.
 */
export function otpauth(options: OtpAuthPayload): string {
  const type = options.type;
  if (type !== 'totp' && type !== 'hotp') {
    throw createQRError('configuration-error', 'otpauth().type must be totp or hotp');
  }
  const label = assertNonEmptyString('label', options.label);
  const secret = assertNonEmptyString('secret', options.secret).replace(/\s+/g, '');
  if (!BASE32_RE.test(secret)) {
    throw createQRError(
      'configuration-error',
      'otpauth().secret must be Base32 (A–Z2–7 with optional padding)',
    );
  }
  if (type === 'hotp' && options.counter === undefined) {
    throw createQRError('configuration-error', 'otpauth() requires counter for hotp');
  }
  if (options.digits !== undefined && options.digits !== 6 && options.digits !== 8) {
    throw createQRError('configuration-error', 'otpauth().digits must be 6 or 8');
  }
  if (options.period !== undefined && (!Number.isSafeInteger(options.period) || options.period <= 0)) {
    throw createQRError('configuration-error', 'otpauth().period must be a positive integer');
  }

  const pathLabel = encodeURIComponent(label).replace(/%2F/gi, '/');
  const query = encodeQueryParams({
    secret: secret.toUpperCase(),
    issuer: options.issuer,
    algorithm: options.algorithm,
    digits: options.digits,
    period: type === 'totp' ? options.period : undefined,
    counter: type === 'hotp' ? options.counter : undefined,
  });

  return `otpauth://${type}/${pathLabel}?${query}`;
}
