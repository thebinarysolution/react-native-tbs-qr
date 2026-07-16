import { useMemo } from 'react';

import type { EncodeOptions } from '../types';

import {
  encodeToDataUri,
  type EncodeSvgOptions,
} from '../render/svg/encodeToSvg';
import type { SvgRenderOptions } from '../render/svg/renderToSvg';

export type UseQRCodeDataURIOptions = EncodeOptions & SvgRenderOptions;

/**
 * Memoized SVG data URI for the given encode + render options.
 */
export function useQRCodeDataURI(options: UseQRCodeDataURIOptions): string {
  const {
    value,
    bytes,
    ecc,
    version,
    quietZone,
    mask,
    size,
    pixelsPerModule,
    color,
    backgroundColor,
  } = options;

  return useMemo(
    () =>
      encodeToDataUri({
        value,
        bytes,
        ecc,
        version,
        quietZone,
        mask,
        size,
        pixelsPerModule,
        color,
        backgroundColor,
      } satisfies EncodeSvgOptions),
    [
      value,
      bytes,
      ecc,
      version,
      quietZone,
      mask,
      size,
      pixelsPerModule,
      color,
      backgroundColor,
    ],
  );
}
