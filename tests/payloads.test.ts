import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { encode } from '../src/core/encode';
import {
  bytes,
  email,
  geo,
  otpauth,
  sms,
  tel,
  text,
  url,
  vcard,
  wifi,
} from '../src/payloads';
import type { QRError } from '../src/types';

describe('payloads', () => {
  it('serializes text and bytes', () => {
    assert.equal(text('hello'), 'hello');
    assert.deepEqual(bytes(new Uint8Array([1, 2, 3])), new Uint8Array([1, 2, 3]));
  });

  it('builds absolute urls and mailto/tel/sms/geo', () => {
    assert.equal(url('https://example.com/path'), 'https://example.com/path');
    assert.equal(
      email({ to: 'a@b.com', subject: 'Hi', body: 'Hello' }),
      'mailto:a@b.com?subject=Hi&body=Hello',
    );
    assert.equal(tel('+1 (555) 123-4567'), 'tel:+15551234567');
    assert.equal(sms({ to: '5551234', body: 'Yo' }), 'sms:5551234?body=Yo');
    assert.equal(geo({ lat: 37.7, lng: -122.4, alt: 10 }), 'geo:37.7,-122.4,10');
  });

  it('builds WIFI and escapes special chars', () => {
    assert.equal(
      wifi({ ssid: 'Cafe;Net', password: 'p\\ass,word', security: 'WPA' }),
      'WIFI:T:WPA;S:Cafe\\;Net;P:p\\\\ass\\,word;;',
    );
  });

  it('builds vCard and otpauth', () => {
    const card = vcard({
      fullName: 'Ada Lovelace',
      email: 'ada@example.com',
      phone: '+1555',
    });
    assert.match(card, /BEGIN:VCARD/);
    assert.match(card, /FN:Ada Lovelace/);
    assert.match(card, /END:VCARD/);

    const otp = otpauth({
      type: 'totp',
      label: 'GitHub:ada',
      secret: 'JBSWY3DPEHPK3PXP',
      issuer: 'GitHub',
      digits: 6,
      period: 30,
    });
    assert.match(otp, /^otpauth:\/\/totp\//);
    assert.match(otp, /secret=JBSWY3DPEHPK3PXP/);
    assert.match(otp, /issuer=GitHub/);
  });

  it('rejects invalid otpauth secrets and hotp without counter', () => {
    assert.throws(
      () => otpauth({ type: 'totp', label: 'x', secret: '!!!' }),
      (err: unknown) => {
        assert.equal((err as QRError).code, 'configuration-error');
        return true;
      },
    );
    assert.throws(
      () => otpauth({ type: 'hotp', label: 'x', secret: 'JBSWY3DPEHPK3PXP' }),
      (err: unknown) => {
        assert.equal((err as QRError).code, 'configuration-error');
        return true;
      },
    );
  });

  it('encodes wifi payload into a scannable matrix', () => {
    const payload = wifi({ ssid: 'Home', password: 'secret', security: 'WPA' });
    const matrix = encode({ value: payload, ecc: 'M' });
    assert.ok(matrix.version >= 1);
    assert.equal(matrix.get(0, 0), true);
  });
});
