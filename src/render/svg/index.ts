/**
 * Dependency-free SVG string / data-URI renderer (`react-native-tbs-qr/render/svg`).
 */
export type { EncodeOptions, QRCodeProps, QRMatrix, QRStyleOptions, QRStyleReport } from '../../types';

export type { SvgRenderOptions } from './renderToSvg';
export { assertSvgColor, renderToDataUri, renderToSvg } from './renderToSvg';

export type { EncodeSvgOptions } from './encodeToSvg';
export { encodeToDataUri, encodeToSvg } from './encodeToSvg';

export type { StyledSvgOptions } from './renderStyledSvg';
export { renderStyledDataUri, renderStyledSvg } from './renderStyledSvg';

export type { EncodeStyledOptions, EncodeStyledResult } from './encodeStyled';
export { encodeStyled } from './encodeStyled';

export {
  assertStyleSafe,
  contrastRatio,
  parseHexColor,
  relativeLuminance,
  resolveEccForStyle,
  validateStyle,
} from '../../core/validateStyle';
export type { ValidateStyleInput } from '../../core/validateStyle';
