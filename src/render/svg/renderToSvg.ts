import type { QRMatrix } from '../../types';
import { createQRError } from '../../types';

export type SvgRenderOptions = {
  /** Output width/height in CSS pixels. Default 256. Ignored if `pixelsPerModule` is set. */
  size?: number;
  /** Exact pixels per module (including quiet zone). Overrides `size` when set. */
  pixelsPerModule?: number;
  /** Dark module fill. Default `#000000`. */
  color?: string;
  /**
   * Light fill behind modules. Default `#ffffff`.
   * Use `transparent` to omit the background rect.
   */
  backgroundColor?: string;
};

const DEFAULT_SIZE = 256;
const DEFAULT_COLOR = '#000000';
const DEFAULT_BACKGROUND = '#ffffff';

function assertFinitePositive(name: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw createQRError(
      'configuration-error',
      `${name} must be a finite number > 0 (received ${String(value)})`,
    );
  }
}

/**
 * Minimal CSS color check for deterministic SVG attributes.
 * Accepts `#rgb`, `#rrggbb`, `#rrggbbaa`, `transparent`, and simple named/rgb() values.
 */
export function assertSvgColor(name: string, value: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw createQRError('configuration-error', `${name} must be a non-empty color string`);
  }
  if (trimmed.toLowerCase() === 'transparent') {
    return 'transparent';
  }
  const ok =
    /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(trimmed) ||
    /^rgb(a)?\(/i.test(trimmed) ||
    /^[a-zA-Z]+$/.test(trimmed);
  if (!ok) {
    throw createQRError(
      'configuration-error',
      `${name} must be a CSS color (#hex, rgb/rgba, named, or transparent)`,
    );
  }
  return trimmed;
}

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function resolvePixelsPerModule(
  matrix: QRMatrix,
  options: SvgRenderOptions,
): { pixelsPerModule: number; totalModules: number; outputSize: number } {
  const totalModules = matrix.size + matrix.quietZone * 2;
  if (options.pixelsPerModule !== undefined) {
    assertFinitePositive('pixelsPerModule', options.pixelsPerModule);
    const pixelsPerModule = options.pixelsPerModule;
    return {
      pixelsPerModule,
      totalModules,
      outputSize: totalModules * pixelsPerModule,
    };
  }
  const size = options.size ?? DEFAULT_SIZE;
  assertFinitePositive('size', size);
  const pixelsPerModule = size / totalModules;
  return { pixelsPerModule, totalModules, outputSize: size };
}

/**
 * Render an encoded matrix to a deterministic SVG document string.
 * Quiet zone is drawn as part of the background (light modules stay empty).
 */
export function renderToSvg(matrix: QRMatrix, options: SvgRenderOptions = {}): string {
  const color = escapeXmlAttr(assertSvgColor('color', options.color ?? DEFAULT_COLOR));
  const backgroundColor = assertSvgColor(
    'backgroundColor',
    options.backgroundColor ?? DEFAULT_BACKGROUND,
  );
  const { totalModules, outputSize } = resolvePixelsPerModule(matrix, options);
  const qz = matrix.quietZone;

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalModules} ${totalModules}" width="${outputSize}" height="${outputSize}" shape-rendering="crispEdges">`,
  );

  if (backgroundColor.toLowerCase() !== 'transparent') {
    parts.push(
      `<rect width="100%" height="100%" fill="${escapeXmlAttr(backgroundColor)}"/>`,
    );
  }

  // One path with absolute rects keeps output compact and order-stable (row-major).
  const dark: string[] = [];
  for (let row = 0; row < matrix.size; row += 1) {
    for (let col = 0; col < matrix.size; col += 1) {
      if (matrix.get(row, col)) {
        dark.push(`M${qz + col} ${qz + row}h1v1h-1z`);
      }
    }
  }
  if (dark.length > 0) {
    parts.push(`<path fill="${color}" d="${dark.join('')}"/>`);
  }

  parts.push('</svg>');
  return parts.join('');
}

/** Encode SVG as a `data:image/svg+xml` URI suitable for RN `Image` / web `<img>`. */
export function renderToDataUri(matrix: QRMatrix, options: SvgRenderOptions = {}): string {
  const svg = renderToSvg(matrix, options);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
