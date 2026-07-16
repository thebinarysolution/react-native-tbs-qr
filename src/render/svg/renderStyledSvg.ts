import type { QRMatrix, QRStyleOptions } from '../../types';
import { createQRError } from '../../types';
import { assertStyleSafe, validateStyle } from '../../core/validateStyle';

import { assertSvgColor, type SvgRenderOptions } from './renderToSvg';

export type StyledSvgOptions = SvgRenderOptions & {
  qrStyle?: QRStyleOptions;
  /** When true (default under safe policy), throw if validation fails. */
  enforceSafeStyle?: boolean;
};

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function modulePath(
  x: number,
  y: number,
  shape: NonNullable<QRStyleOptions['moduleShape']>,
  radiusRatio: number,
): string {
  if (shape === 'square') {
    return `M${x} ${y}h1v1h-1z`;
  }
  if (shape === 'circle' || shape === 'dot') {
    const scale = shape === 'dot' ? 0.35 : 0.45;
    const cx = x + 0.5;
    const cy = y + 0.5;
    // Approximate circle with relative arc path in module units.
    return `M${cx} ${cy - scale}a${scale} ${scale} 0 1 1 0 ${scale * 2}a${scale} ${scale} 0 1 1 0 ${-scale * 2}z`;
  }
  // rounded
  const r = Math.min(0.5, Math.max(0, radiusRatio));
  if (r === 0) {
    return `M${x} ${y}h1v1h-1z`;
  }
  return `M${x + r} ${y}h${1 - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${1 - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(1 - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(1 - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
}

function isFinderModule(row: number, col: number, size: number): boolean {
  const inTL = row < 7 && col < 7;
  const inTR = row < 7 && col >= size - 7;
  const inBL = row >= size - 7 && col < 7;
  return inTL || inTR || inBL;
}

/**
 * Render a styled SVG. Runs `validateStyle` and, under safe policy, throws on errors.
 */
export function renderStyledSvg(matrix: QRMatrix, options: StyledSvgOptions = {}) {
  const qrStyle = options.qrStyle ?? {};
  const report = validateStyle({
    matrix,
    style: {
      ...qrStyle,
      size: qrStyle.size ?? options.size,
      pixelsPerModule: qrStyle.pixelsPerModule ?? options.pixelsPerModule,
      color: qrStyle.color ?? options.color,
      backgroundColor: qrStyle.backgroundColor ?? options.backgroundColor,
    },
    ecc: matrix.ecc,
  });

  const enforce =
    options.enforceSafeStyle ?? (qrStyle.policy ?? 'safe') === 'safe';
  if (enforce) {
    assertStyleSafe(report);
  }

  const color = assertSvgColor('color', qrStyle.color ?? options.color ?? '#000000');
  const backgroundColor = assertSvgColor(
    'backgroundColor',
    qrStyle.backgroundColor ?? options.backgroundColor ?? '#ffffff',
  );
  const totalModules = matrix.size + matrix.quietZone * 2;
  const outputSize =
    options.pixelsPerModule !== undefined
      ? totalModules * options.pixelsPerModule
      : (qrStyle.size ?? options.size ?? 256);
  const qz = matrix.quietZone;
  const moduleShape = qrStyle.moduleShape ?? 'square';
  const radiusRatio = qrStyle.moduleRadiusRatio ?? 0.2;
  const eyeShape = qrStyle.eyeShape ?? 'square';

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalModules} ${totalModules}" width="${outputSize}" height="${outputSize}" shape-rendering="crispEdges">`,
  );

  let fillRef = escapeXmlAttr(color);
  if (qrStyle.gradient && qrStyle.gradient.colors.length >= 2) {
    const gradId = 'qrgrad';
    const stops = qrStyle.gradient.colors
      .map((c, i, arr) => {
        const offset = arr.length === 1 ? 0 : (i / (arr.length - 1)) * 100;
        return `<stop offset="${offset}%" stop-color="${escapeXmlAttr(assertSvgColor('gradient', c))}"/>`;
      })
      .join('');
    if (qrStyle.gradient.type === 'radial') {
      parts.push(
        `<defs><radialGradient id="${gradId}" cx="50%" cy="50%" r="70%">${stops}</radialGradient></defs>`,
      );
    } else {
      parts.push(
        `<defs><linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%">${stops}</linearGradient></defs>`,
      );
    }
    fillRef = `url(#${gradId})`;
  }

  if (backgroundColor.toLowerCase() !== 'transparent') {
    parts.push(
      `<rect width="100%" height="100%" fill="${escapeXmlAttr(backgroundColor)}"/>`,
    );
  }

  const dark: string[] = [];
  for (let row = 0; row < matrix.size; row += 1) {
    for (let col = 0; col < matrix.size; col += 1) {
      if (!matrix.get(row, col)) {
        continue;
      }
      const x = qz + col;
      const y = qz + row;
      const shape =
        isFinderModule(row, col, matrix.size) && eyeShape === 'square'
          ? 'square'
          : isFinderModule(row, col, matrix.size) && eyeShape === 'rounded'
            ? 'rounded'
            : moduleShape;
      dark.push(modulePath(x, y, shape, radiusRatio));
    }
  }
  if (dark.length > 0) {
    parts.push(`<path fill="${fillRef}" d="${dark.join('')}"/>`);
  }

  if (qrStyle.logo) {
    const sizeRatio = qrStyle.logo.sizeRatio ?? 0.2;
    const side = Math.max(1, matrix.size * sizeRatio);
    const x = qz + (matrix.size - side) / 2;
    const y = qz + (matrix.size - side) / 2;
    const source = qrStyle.logo.source;
    if (typeof source === 'number') {
      throw createQRError(
        'configuration-error',
        'SVG logo embedding requires { uri: string } (RN asset numbers need the RN SVG/Skia renderers)',
      );
    }
    if (!source.uri) {
      throw createQRError('configuration-error', 'logo.source.uri is required for SVG embedding');
    }
    parts.push(
      `<image href="${escapeXmlAttr(source.uri)}" x="${x}" y="${y}" width="${side}" height="${side}" preserveAspectRatio="xMidYMid meet"/>`,
    );
  }

  parts.push('</svg>');
  return { svg: parts.join(''), report };
}

export function renderStyledDataUri(matrix: QRMatrix, options: StyledSvgOptions = {}) {
  const { svg, report } = renderStyledSvg(matrix, options);
  return {
    uri: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    report,
  };
}
