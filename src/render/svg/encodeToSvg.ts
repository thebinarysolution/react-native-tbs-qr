import { encode } from '../../core/encode';
import type { EncodeOptions } from '../../types';

import { renderToDataUri, renderToSvg, type SvgRenderOptions } from './renderToSvg';

export type EncodeSvgOptions = EncodeOptions & SvgRenderOptions;

/** Encode payload then render SVG in one call. */
export function encodeToSvg(options: EncodeSvgOptions): string {
  const {
    size,
    pixelsPerModule,
    color,
    backgroundColor,
    value,
    bytes,
    ecc,
    version,
    quietZone,
    mask,
  } = options;

  const matrix = encode({ value, bytes, ecc, version, quietZone, mask });
  return renderToSvg(matrix, { size, pixelsPerModule, color, backgroundColor });
}

/** Encode payload then render a data URI. */
export function encodeToDataUri(options: EncodeSvgOptions): string {
  const {
    size,
    pixelsPerModule,
    color,
    backgroundColor,
    value,
    bytes,
    ecc,
    version,
    quietZone,
    mask,
  } = options;

  const matrix = encode({ value, bytes, ecc, version, quietZone, mask });
  return renderToDataUri(matrix, { size, pixelsPerModule, color, backgroundColor });
}
