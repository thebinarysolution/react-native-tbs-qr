import { createQRError } from '../types';

import { assertNonEmptyString, encodeQueryParams } from './internal';

/** Normalize a URL string or `URL` instance to an absolute href. */
export function url(input: string | URL): string {
  if (input instanceof URL) {
    return input.href;
  }
  const value = assertNonEmptyString('url', input);
  try {
    return new URL(value).href;
  } catch (cause) {
    throw createQRError(
      'configuration-error',
      `url() requires an absolute URL (received ${JSON.stringify(value)})`,
      { cause },
    );
  }
}

export type EmailPayload = {
  to: string;
  subject?: string;
  body?: string;
  cc?: string;
  bcc?: string;
};

/** RFC 6068 `mailto:` URI. */
export function email(options: EmailPayload): string {
  const to = assertNonEmptyString('to', options.to);
  const query = encodeQueryParams({
    subject: options.subject,
    body: options.body,
    cc: options.cc,
    bcc: options.bcc,
  });
  return query.length > 0 ? `mailto:${to}?${query}` : `mailto:${to}`;
}

/** RFC 3966 `tel:` URI (digits and leading + preserved; spaces stripped). */
export function tel(number: string): string {
  const raw = assertNonEmptyString('number', number).replace(/[\s()-]/g, '');
  if (!/^\+?[0-9]+$/.test(raw)) {
    throw createQRError(
      'configuration-error',
      'tel() expects a phone number with optional leading + and digits',
    );
  }
  return `tel:${raw}`;
}

export type SmsPayload = {
  to: string;
  body?: string;
};

/** `sms:` URI (`sms:+15551212?body=...`). */
export function sms(options: SmsPayload): string {
  const to = assertNonEmptyString('to', options.to).replace(/[\s()-]/g, '');
  if (!/^\+?[0-9]+$/.test(to)) {
    throw createQRError(
      'configuration-error',
      'sms().to expects a phone number with optional leading + and digits',
    );
  }
  if (options.body === undefined || options.body.length === 0) {
    return `sms:${to}`;
  }
  return `sms:${to}?body=${encodeURIComponent(options.body)}`;
}

export type GeoPayload = {
  lat: number;
  lng: number;
  alt?: number;
};

/** RFC 5870 `geo:` URI. */
export function geo(options: GeoPayload): string {
  const { lat, lng, alt } = options;
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    throw createQRError('configuration-error', 'geo().lat must be between -90 and 90');
  }
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw createQRError('configuration-error', 'geo().lng must be between -180 and 180');
  }
  if (alt !== undefined && !Number.isFinite(alt)) {
    throw createQRError('configuration-error', 'geo().alt must be a finite number');
  }
  const base = `geo:${lat},${lng}`;
  return alt === undefined ? base : `${base},${alt}`;
}
