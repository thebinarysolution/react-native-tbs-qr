import { createQRError } from '../types';

import { assertNonEmptyString } from './internal';

export type VCardInput = {
  /** Formatted name (FN). Required. */
  fullName: string;
  organization?: string;
  title?: string;
  phone?: string | string[];
  email?: string | string[];
  url?: string | string[];
  note?: string;
};

function asList(value: string | string[] | undefined): string[] {
  if (value === undefined) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
}

function escapeVCardText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

/**
 * Minimal vCard 3.0 serializer.
 * Returns a string suitable for QR encoding; does not validate email/phone formats deeply.
 */
export function vcard(input: VCardInput, version: '3.0' | '4.0' = '3.0'): string {
  if (version !== '3.0' && version !== '4.0') {
    throw createQRError('configuration-error', `Unsupported vCard version ${String(version)}`);
  }
  const fullName = assertNonEmptyString('fullName', input.fullName);
  const lines = ['BEGIN:VCARD', `VERSION:${version}`, `FN:${escapeVCardText(fullName)}`];

  if (input.organization) {
    lines.push(`ORG:${escapeVCardText(input.organization)}`);
  }
  if (input.title) {
    lines.push(`TITLE:${escapeVCardText(input.title)}`);
  }
  for (const phone of asList(input.phone)) {
    lines.push(`TEL:${escapeVCardText(assertNonEmptyString('phone', phone))}`);
  }
  for (const email of asList(input.email)) {
    lines.push(`EMAIL:${escapeVCardText(assertNonEmptyString('email', email))}`);
  }
  for (const url of asList(input.url)) {
    lines.push(`URL:${escapeVCardText(assertNonEmptyString('url', url))}`);
  }
  if (input.note) {
    lines.push(`NOTE:${escapeVCardText(input.note)}`);
  }
  lines.push('END:VCARD');
  return lines.join('\n');
}
