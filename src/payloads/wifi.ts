import { createQRError } from '../types';

import { assertNonEmptyString, escapeWifiField } from './internal';

export type WifiSecurity = 'WPA' | 'WEP' | 'nopass';

export type WifiPayload = {
  ssid: string;
  password?: string;
  security?: WifiSecurity;
  hidden?: boolean;
};

/**
 * Common `WIFI:...;;` credential string.
 * Contains plaintext secrets — treat as untrusted; never log.
 */
export function wifi(options: WifiPayload): string {
  const ssid = escapeWifiField(assertNonEmptyString('ssid', options.ssid));
  const security = options.security ?? (options.password ? 'WPA' : 'nopass');
  if (security !== 'WPA' && security !== 'WEP' && security !== 'nopass') {
    throw createQRError(
      'configuration-error',
      `wifi().security must be WPA, WEP, or nopass (received ${String(security)})`,
    );
  }
  if (security !== 'nopass' && (options.password === undefined || options.password.length === 0)) {
    throw createQRError(
      'configuration-error',
      `wifi() requires password when security is ${security}`,
    );
  }
  const parts = [`T:${security}`, `S:${ssid}`];
  if (options.password !== undefined && options.password.length > 0) {
    parts.push(`P:${escapeWifiField(options.password)}`);
  }
  if (options.hidden) {
    parts.push('H:true');
  }
  return `WIFI:${parts.join(';')};;`;
}
