import { useMemo, type ComponentType } from 'react';

import { encode } from '../../core/encode';
import { resolveEccForStyle } from '../../core/validateStyle';
import { loadOptionalPeer } from '../../scan/loadPeer';
import type { QRCodeProps } from '../../types';
import { createQRError } from '../../types';
import { renderStyledSvg } from '../svg/renderStyledSvg';
import { renderToSvg } from '../svg/renderToSvg';

type RnSvgModule = {
  SvgXml: ComponentType<{ xml: string; width?: number | string; height?: number | string }>;
};

/**
 * Optional `react-native-svg` renderer. Requires peer `react-native-svg`.
 */
export function QRCodeSVG(props: QRCodeProps & { width?: number; height?: number }) {
  const {
    value,
    bytes,
    size = 256,
    color,
    backgroundColor,
    ecl,
    ecc,
    quietZone,
    qrStyle,
    width,
    height,
  } = props;

  let SvgXml: RnSvgModule['SvgXml'];
  try {
    SvgXml = loadOptionalPeer<RnSvgModule>('react-native-svg').SvgXml;
  } catch (cause) {
    throw createQRError(
      'unsupported-provider',
      'QRCodeSVG requires peer dependency react-native-svg',
      { cause },
    );
  }

  const xml = useMemo(() => {
    const resolvedEcc = resolveEccForStyle(ecc ?? ecl, qrStyle);
    const matrix = encode({
      value,
      bytes,
      ecc: resolvedEcc,
      quietZone: quietZone ?? qrStyle?.margin,
    });
    if (
      qrStyle &&
      (qrStyle.moduleShape ||
        qrStyle.gradient ||
        qrStyle.logo ||
        qrStyle.eyeShape ||
        qrStyle.moduleRadiusRatio !== undefined)
    ) {
      return renderStyledSvg(matrix, {
        size: qrStyle.size ?? size,
        color: qrStyle.color ?? color,
        backgroundColor: qrStyle.backgroundColor ?? backgroundColor,
        qrStyle,
      }).svg;
    }
    return renderToSvg(matrix, {
      size: qrStyle?.size ?? size,
      color: qrStyle?.color ?? color,
      backgroundColor: qrStyle?.backgroundColor ?? backgroundColor,
    });
  }, [value, bytes, size, color, backgroundColor, ecl, ecc, quietZone, qrStyle]);

  const dim = qrStyle?.size ?? size;
  return <SvgXml xml={xml} width={width ?? dim} height={height ?? dim} />;
}
