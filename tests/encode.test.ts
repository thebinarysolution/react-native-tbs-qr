import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { encode } from '../src/core/encode';
import type { QRError } from '../src/types';

describe('encode', () => {
  it('encodes a simple URL with default ECC M and quiet zone 4', () => {
    const matrix = encode({ value: 'https://example.com' });
    assert.equal(matrix.ecc, 'M');
    assert.equal(matrix.quietZone, 4);
    assert.ok(matrix.version >= 1 && matrix.version <= 40);
    assert.equal(matrix.size, 21 + 4 * (matrix.version - 1));
    assert.equal(matrix.rows.length, matrix.size);
    assert.equal(matrix.rows[0]?.length, matrix.size);
    assert.equal(typeof matrix.get(0, 0), 'boolean');
    assert.ok(matrix.mask >= 0 && matrix.mask <= 7);
  });

  it('honors forced version and mask', () => {
    const matrix = encode({
      value: 'HELLO',
      version: 5,
      mask: 2,
      ecc: 'Q',
    });
    assert.equal(matrix.version, 5);
    assert.equal(matrix.mask, 2);
    assert.equal(matrix.ecc, 'Q');
    assert.equal(matrix.size, 37);
  });

  it('encodes raw bytes in byte mode', () => {
    const bytes = new Uint8Array([0x00, 0xff, 0x80, 0x7f]);
    const matrix = encode({ bytes, ecc: 'L' });
    assert.equal(matrix.ecc, 'L');
    assert.ok(matrix.size >= 21);
  });

  it('rejects missing value/bytes', () => {
    assert.throws(() => encode({}), (err: unknown) => {
      assert.equal((err as QRError).code, 'configuration-error');
      return true;
    });
  });

  it('rejects quiet zone below 4', () => {
    assert.throws(
      () => encode({ value: 'x', quietZone: 2 }),
      (err: unknown) => {
        assert.equal((err as QRError).code, 'configuration-error');
        return true;
      },
    );
  });

  it('rejects oversized forced version', () => {
    const huge = 'A'.repeat(3000);
    assert.throws(
      () => encode({ value: huge, version: 1, ecc: 'H' }),
      (err: unknown) => {
        assert.equal((err as QRError).code, 'capacity-overflow');
        return true;
      },
    );
  });

  it('finder pattern dark module at (0,0)', () => {
    const matrix = encode({ value: '1' });
    assert.equal(matrix.get(0, 0), true);
  });
});
