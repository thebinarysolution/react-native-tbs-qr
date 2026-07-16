import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  mapExpoPermissionStatus,
  mapVisionPermissionStatus,
} from '../src/scan/loadPeer';
import { normalizeExpoBarcode, normalizeVisionBarcode } from '../src/scan/normalize';

describe('scan normalize', () => {
  it('normalizes vision-camera QR barcodes and ignores other formats', () => {
    const qr = normalizeVisionBarcode({
      format: 'qr-code',
      rawValue: 'https://example.com',
      boundingBox: { x: 1, y: 2, width: 3, height: 4 },
      cornerPoints: [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 1, y: 1 },
        { x: 0, y: 1 },
      ],
    });
    assert.equal(qr?.provider, 'vision-camera');
    assert.equal(qr?.value, 'https://example.com');
    assert.equal(qr?.format, 'qr');
    assert.equal(normalizeVisionBarcode({ format: 'ean-13', rawValue: '123' }), null);
  });

  it('normalizes expo camera QR results', () => {
    const qr = normalizeExpoBarcode({
      type: 'qr',
      data: 'WIFI:T:WPA;S:Home;P:x;;',
      bounds: { origin: { x: 5, y: 6 }, size: { width: 7, height: 8 } },
    });
    assert.equal(qr?.provider, 'expo-camera');
    assert.equal(qr?.bounds?.x, 5);
    assert.equal(qr?.bounds?.width, 7);
  });

  it('maps permission statuses', () => {
    assert.equal(mapVisionPermissionStatus('authorized'), 'granted');
    assert.equal(mapVisionPermissionStatus('denied'), 'blocked');
    assert.equal(mapExpoPermissionStatus('granted'), 'granted');
    assert.equal(mapExpoPermissionStatus('denied', false), 'blocked');
    assert.equal(mapExpoPermissionStatus('denied', true), 'denied');
  });
});
