import { createQRError } from '../types';

/** Escape WIFI: special characters per common WIFI QR conventions. */
export function escapeWifiField(value: string): string {
  return value.replace(/([\\;,:"])/g, '\\$1');
}

export function assertNonEmptyString(name: string, value: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw createQRError('configuration-error', `${name} must be a non-empty string`);
  }
  return value;
}

export function encodeQueryParams(
  params: Record<string, string | number | undefined>,
): string {
  const parts: string[] = [];
  for (const [key, raw] of Object.entries(params)) {
    if (raw === undefined) {
      continue;
    }
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(raw))}`);
  }
  return parts.join('&');
}
