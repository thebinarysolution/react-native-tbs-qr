import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { encode } from '../src/core/encode';
import {
  encodeToDataUri,
  encodeToSvg,
  renderToSvg,
} from '../src/render/svg';
import type { QRError } from '../src/types';

describe('renderToSvg', () => {
  it('produces deterministic SVG for a fixed payload and mask', () => {
    const matrix = encode({
      value: 'HELLO-TBS',
      version: 2,
      mask: 0,
      ecc: 'M',
      quietZone: 4,
    });
    const svg = renderToSvg(matrix, {
      size: 128,
      color: '#000000',
      backgroundColor: '#ffffff',
    });

    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    assert.match(svg, /viewBox="0 0 33 33"/); // 25 + 8 quiet
    assert.match(svg, /width="128" height="128"/);
    assert.match(svg, /shape-rendering="crispEdges"/);
    assert.match(svg, /<rect width="100%" height="100%" fill="#ffffff"\/>/);
    assert.match(svg, /<path fill="#000000" d="/);
    assert.match(svg, /<\/svg>$/);

    const again = renderToSvg(matrix, {
      size: 128,
      color: '#000000',
      backgroundColor: '#ffffff',
    });
    assert.equal(svg, again);
  });

  it('omits background rect when transparent', () => {
    const matrix = encode({ value: 'x', mask: 1, version: 1 });
    const svg = renderToSvg(matrix, { backgroundColor: 'transparent', size: 64 });
    assert.doesNotMatch(svg, /<rect width="100%"/);
  });

  it('rejects invalid colors', () => {
    const matrix = encode({ value: 'x' });
    assert.throws(
      () => renderToSvg(matrix, { color: 'not a color!!' }),
      (err: unknown) => {
        assert.equal((err as QRError).code, 'configuration-error');
        return true;
      },
    );
  });

  it('encodeToSvg / encodeToDataUri round-trip wrappers', () => {
    const svg = encodeToSvg({
      value: 'https://thebinarysolution.com',
      size: 96,
      mask: 3,
      version: 3,
    });
    assert.match(svg, /<svg /);
    const uri = encodeToDataUri({
      value: 'https://thebinarysolution.com',
      size: 96,
      mask: 3,
      version: 3,
    });
    assert.ok(uri.startsWith('data:image/svg+xml;charset=utf-8,'));
    assert.equal(decodeURIComponent(uri.slice('data:image/svg+xml;charset=utf-8,'.length)), svg);
  });

  it('golden snapshot: version 1 numeric', () => {
    const matrix = encode({
      value: '1',
      version: 1,
      mask: 0,
      ecc: 'L',
      quietZone: 4,
    });
    const svg = renderToSvg(matrix, {
      pixelsPerModule: 4,
      color: '#111111',
      backgroundColor: '#eeeeee',
    });
    // 21 + 8 = 29 modules; 29*4 = 116px
    assert.match(svg, /viewBox="0 0 29 29"/);
    assert.match(svg, /width="116" height="116"/);
    assert.match(svg, /fill="#eeeeee"/);
    assert.match(svg, /fill="#111111"/);
    // Finder corner module present in path (quiet zone offset 4 → M4 4)
    assert.match(svg, /M4 4h1v1h-1z/);
  });
});
