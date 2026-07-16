import { encode } from '../../core/encode';
import { resolveEccForStyle } from '../../core/validateStyle';
import type { EncodeOptions, QRMatrix, QRStyleOptions, QRStyleReport } from '../../types';

import { renderStyledSvg, type StyledSvgOptions } from './renderStyledSvg';

export type EncodeStyledOptions = EncodeOptions & {
  qrStyle?: QRStyleOptions;
  size?: number;
  pixelsPerModule?: number;
  color?: string;
  backgroundColor?: string;
  enforceSafeStyle?: boolean;
};

export type EncodeStyledResult = {
  matrix: QRMatrix;
  report: QRStyleReport;
  svg: string;
  dataUri: string;
};

/**
 * Encode with ECC auto-upgraded to H when a logo is present, then validate + render SVG.
 */
export function encodeStyled(options: EncodeStyledOptions): EncodeStyledResult {
  const ecc = resolveEccForStyle(options.ecc, options.qrStyle);
  const matrix = encode({
    value: options.value,
    bytes: options.bytes,
    ecc,
    version: options.version,
    quietZone: options.quietZone ?? options.qrStyle?.margin,
    mask: options.mask,
  });

  const styled: StyledSvgOptions = {
    size: options.size ?? options.qrStyle?.size,
    pixelsPerModule: options.pixelsPerModule ?? options.qrStyle?.pixelsPerModule,
    color: options.color ?? options.qrStyle?.color,
    backgroundColor: options.backgroundColor ?? options.qrStyle?.backgroundColor,
    qrStyle: options.qrStyle,
    enforceSafeStyle: options.enforceSafeStyle,
  };

  const { svg, report } = renderStyledSvg(matrix, styled);
  return {
    matrix,
    report,
    svg,
    dataUri: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
  };
}
