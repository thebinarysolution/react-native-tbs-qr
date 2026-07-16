import { useMemo, type ComponentType, type ReactNode } from 'react';
import { View } from 'react-native';

import { encode } from '../../core/encode';
import { resolveEccForStyle } from '../../core/validateStyle';
import { loadOptionalPeer } from '../../scan/loadPeer';
import type { QRCodeProps, QRMatrix } from '../../types';
import { createQRError } from '../../types';

type SkiaModule = {
  Canvas: ComponentType<{ style?: object; children?: ReactNode }>;
  Rect: ComponentType<{
    x: number;
    y: number;
    width: number;
    height: number;
    color?: string;
  }>;
};

function buildRects(matrix: QRMatrix, moduleSize: number, quietZone: number) {
  const rects: Array<{ x: number; y: number; size: number }> = [];
  for (let row = 0; row < matrix.size; row += 1) {
    for (let col = 0; col < matrix.size; col += 1) {
      if (matrix.get(row, col)) {
        rects.push({
          x: (quietZone + col) * moduleSize,
          y: (quietZone + row) * moduleSize,
          size: moduleSize,
        });
      }
    }
  }
  return rects;
}

/**
 * Optional Skia renderer. Requires peer `@shopify/react-native-skia`.
 * Square modules only in v1; advanced shapes remain on the SVG path.
 */
export function QRCodeSkia(props: QRCodeProps) {
  const {
    value,
    bytes,
    size = 256,
    color = '#000000',
    backgroundColor = '#ffffff',
    ecl,
    ecc,
    quietZone,
    qrStyle,
  } = props;

  if (qrStyle?.moduleShape && qrStyle.moduleShape !== 'square') {
    throw createQRError(
      'not-implemented',
      'QRCodeSkia currently supports square modules only. Use QRCode / render/svg for rounded/circle/dot styles.',
    );
  }

  let skia: SkiaModule;
  try {
    skia = loadOptionalPeer<SkiaModule>('@shopify/react-native-skia');
  } catch (cause) {
    throw createQRError(
      'unsupported-provider',
      'QRCodeSkia requires peer dependency @shopify/react-native-skia',
      { cause },
    );
  }

  const { Canvas, Rect } = skia;
  const dim = qrStyle?.size ?? size;
  const resolvedColor = qrStyle?.color ?? color;
  const resolvedBackground = qrStyle?.backgroundColor ?? backgroundColor;

  const { rects, total } = useMemo(() => {
    const resolvedEcc = resolveEccForStyle(ecc ?? ecl, qrStyle);
    const matrix = encode({
      value,
      bytes,
      ecc: resolvedEcc,
      quietZone: quietZone ?? qrStyle?.margin,
    });
    const totalModules = matrix.size + matrix.quietZone * 2;
    const moduleSize = dim / totalModules;
    return {
      total: dim,
      rects: buildRects(matrix, moduleSize, matrix.quietZone),
    };
  }, [value, bytes, dim, ecl, ecc, quietZone, qrStyle]);

  return (
    <View style={{ width: total, height: total }}>
      <Canvas style={{ width: total, height: total }}>
        {resolvedBackground.toLowerCase() !== 'transparent' ? (
          <Rect x={0} y={0} width={total} height={total} color={resolvedBackground} />
        ) : null}
        {rects.map((rect, index) => (
          <Rect
            key={`${rect.x}-${rect.y}-${index}`}
            x={rect.x}
            y={rect.y}
            width={rect.size}
            height={rect.size}
            color={resolvedColor}
          />
        ))}
      </Canvas>
    </View>
  );
}
