import { useMemo } from 'react';
import { Image, type ImageStyle, type StyleProp } from 'react-native';

import type { QRCodeProps } from '../types';

import { encodeStyled } from '../render/svg/encodeStyled';
import { encodeToDataUri } from '../render/svg/encodeToSvg';

export type QRCodeComponentProps = QRCodeProps & {
  /** React Native image layout style (not QR module styling). */
  style?: StyleProp<ImageStyle>;
};

/**
 * Zero-peer QR view: encodes to an SVG data URI and renders with RN `Image`.
 */
export function QRCode(props: QRCodeComponentProps) {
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
    accessibilityLabel,
    style,
  } = props;

  const resolvedEcc = ecc ?? ecl;
  const hasAdvanced =
    qrStyle !== undefined &&
    (qrStyle.logo !== undefined ||
      qrStyle.gradient !== undefined ||
      qrStyle.moduleShape !== undefined ||
      qrStyle.eyeShape !== undefined ||
      qrStyle.moduleRadiusRatio !== undefined);

  const uri = useMemo(() => {
    if (hasAdvanced) {
      return encodeStyled({
        value,
        bytes,
        size: qrStyle?.size ?? size,
        color: qrStyle?.color ?? color,
        backgroundColor: qrStyle?.backgroundColor ?? backgroundColor,
        ecc: resolvedEcc,
        quietZone: quietZone ?? qrStyle?.margin,
        qrStyle,
      }).dataUri;
    }
    return encodeToDataUri({
      value,
      bytes,
      size: qrStyle?.size ?? size,
      color: qrStyle?.color ?? color,
      backgroundColor: qrStyle?.backgroundColor ?? backgroundColor,
      ecc: resolvedEcc,
      quietZone: quietZone ?? qrStyle?.margin,
    });
  }, [
    value,
    bytes,
    size,
    color,
    backgroundColor,
    resolvedEcc,
    quietZone,
    qrStyle,
    hasAdvanced,
  ]);

  const dim = qrStyle?.size ?? size;

  return (
    <Image
      source={{ uri }}
      style={[{ width: dim, height: dim }, style]}
      accessibilityLabel={
        accessibilityLabel ?? (value !== undefined ? `QR code for ${value}` : 'QR code')
      }
      accessibilityRole="image"
    />
  );
}
