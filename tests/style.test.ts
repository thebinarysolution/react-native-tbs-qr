import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { encode } from '../src/core/encode';
import {
  contrastRatio,
  resolveEccForStyle,
  validateStyle,
} from '../src/core/validateStyle';
import { encodeStyled, renderStyledSvg } from '../src/render/svg';
import type { QRError } from '../src/types';

describe('validateStyle', () => {
  it('passes high-contrast square style', () => {
    const matrix = encode({ value: 'ok', ecc: 'M' });
    const report = validateStyle({
      matrix,
      ecc: 'M',
      style: { color: '#000000', backgroundColor: '#ffffff' },
    });
    assert.equal(report.ok, true);
    assert.ok(report.minContrast >= 4.5);
  });

  it('fails low contrast under safe policy', () => {
    const matrix = encode({ value: 'ok', ecc: 'M' });
    const report = validateStyle({
      matrix,
      ecc: 'M',
      style: { color: '#777777', backgroundColor: '#888888', policy: 'safe' },
    });
    assert.equal(report.ok, false);
    assert.ok(report.errors.some((e) => /Contrast/.test(e)));
  });

  it('requires H for logos and rejects oversized logos', () => {
    const matrix = encode({ value: 'logo-test', ecc: 'H', version: 5 });
    const badEcc = validateStyle({
      matrix,
      ecc: 'M',
      style: { logo: { source: { uri: 'https://example.com/l.png' }, sizeRatio: 0.15 } },
    });
    assert.equal(badEcc.ok, false);

    const tooBig = validateStyle({
      matrix,
      ecc: 'H',
      style: { logo: { source: { uri: 'https://example.com/l.png' }, sizeRatio: 0.35 } },
    });
    assert.equal(tooBig.ok, false);
  });

  it('resolveEccForStyle upgrades to H when logo present', () => {
    assert.equal(resolveEccForStyle('L', { logo: { source: { uri: 'x' } } }), 'H');
    assert.equal(resolveEccForStyle('Q', undefined), 'Q');
  });

  it('contrastRatio matches known black/white', () => {
    const ratio = contrastRatio('#000000', '#ffffff');
    assert.ok(ratio !== null && ratio > 20);
  });
});

describe('renderStyledSvg', () => {
  it('renders rounded modules', () => {
    const matrix = encode({ value: 'style', mask: 0, version: 2, ecc: 'M' });
    const { svg, report } = renderStyledSvg(matrix, {
      size: 120,
      qrStyle: { moduleShape: 'rounded', moduleRadiusRatio: 0.2 },
    });
    assert.equal(report.ok, true);
    assert.match(svg, /<path /);
    assert.match(svg, /a0\.2 0\.2/);
  });

  it('encodeStyled returns data uri and forces H for logo', () => {
    const result = encodeStyled({
      value: 'https://example.com',
      version: 6,
      qrStyle: {
        logo: { source: { uri: 'https://example.com/logo.png' }, sizeRatio: 0.12 },
        color: '#000000',
        backgroundColor: '#ffffff',
      },
      enforceSafeStyle: true,
    });
    assert.equal(result.matrix.ecc, 'H');
    assert.equal(result.report.ok, true);
    assert.match(result.svg, /<image href="https:\/\/example.com\/logo.png"/);
    assert.ok(result.dataUri.startsWith('data:image/svg+xml'));
  });

  it('throws style-validation-error for unsafe contrast when enforced', () => {
    const matrix = encode({ value: 'x', ecc: 'M' });
    assert.throws(
      () =>
        renderStyledSvg(matrix, {
          qrStyle: {
            color: '#aaaaaa',
            backgroundColor: '#bbbbbb',
            policy: 'safe',
          },
        }),
      (err: unknown) => {
        assert.equal((err as QRError).code, 'style-validation-error');
        return true;
      },
    );
  });
});
