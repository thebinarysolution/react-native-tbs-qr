import type { ECCLevel, QRMatrix, QRStyleOptions, QRStyleReport } from '../types';
import { createQRError } from '../types';

const SAFE_LOGO_SIDE_RATIO = 0.2;
const HARD_LOGO_SIDE_RATIO = 0.25;
const SAFE_OCCLUSION_RATIO = 0.08;
const MIN_CONTRAST = 4.5;
const SAFE_MODULE_RADIUS = 0.25;

function clamp01(n: number): number {
  return Math.min(1, Math.max(0, n));
}

/** Parse #rgb / #rrggbb / #rrggbbaa into sRGB 0..1 channels (alpha ignored for luminance). */
export function parseHexColor(color: string): { r: number; g: number; b: number } | null {
  const value = color.trim();
  const short = /^#([0-9a-fA-F]{3})$/.exec(value);
  if (short) {
    const h = short[1]!;
    return {
      r: parseInt(h[0]! + h[0]!, 16) / 255,
      g: parseInt(h[1]! + h[1]!, 16) / 255,
      b: parseInt(h[2]! + h[2]!, 16) / 255,
    };
  }
  const long = /^#([0-9a-fA-F]{6})([0-9a-fA-F]{2})?$/.exec(value);
  if (long) {
    const h = long[1]!;
    return {
      r: parseInt(h.slice(0, 2), 16) / 255,
      g: parseInt(h.slice(2, 4), 16) / 255,
      b: parseInt(h.slice(4, 6), 16) / 255,
    };
  }
  return null;
}

function channelLuminance(c: number): number {
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(color: string): number | null {
  const lower = color.trim().toLowerCase();
  if (lower === 'transparent') {
    return null;
  }
  if (lower === 'black') {
    return 0;
  }
  if (lower === 'white') {
    return 1;
  }
  const rgb = parseHexColor(color);
  if (!rgb) {
    return null;
  }
  return (
    0.2126 * channelLuminance(rgb.r) +
    0.7152 * channelLuminance(rgb.g) +
    0.0722 * channelLuminance(rgb.b)
  );
}

export function contrastRatio(foreground: string, background: string): number | null {
  const l1 = relativeLuminance(foreground);
  const l2 = relativeLuminance(background);
  if (l1 === null || l2 === null) {
    return null;
  }
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function isInFinder(row: number, col: number, size: number): boolean {
  const inTL = row < 8 && col < 8;
  const inTR = row < 8 && col >= size - 8;
  const inBL = row >= size - 8 && col < 8;
  return inTL || inTR || inBL;
}

function isTiming(row: number, col: number): boolean {
  return row === 6 || col === 6;
}

function alignmentCenters(version: number): number[] {
  if (version === 1) {
    return [];
  }
  // Standard alignment pattern positions (ISO tables abbreviated).
  const table: Record<number, number[]> = {
    2: [6, 18],
    3: [6, 22],
    4: [6, 26],
    5: [6, 30],
    6: [6, 34],
    7: [6, 22, 38],
    8: [6, 24, 42],
    9: [6, 26, 46],
    10: [6, 28, 50],
  };
  return table[version] ?? [6, Math.floor(versionFromFallback(version))];
}

function versionFromFallback(version: number): number {
  // Rough fallback center near the far side for higher versions.
  return 21 + 4 * (version - 1) - 7;
}

function isAlignment(row: number, col: number, version: number, size: number): boolean {
  const centers = alignmentCenters(version);
  for (const cy of centers) {
    for (const cx of centers) {
      // Skip overlapping finders.
      if ((cx < 9 && cy < 9) || (cx > size - 10 && cy < 9) || (cx < 9 && cy > size - 10)) {
        continue;
      }
      if (Math.abs(row - cy) <= 2 && Math.abs(col - cx) <= 2) {
        return true;
      }
    }
  }
  return false;
}

function isProtected(row: number, col: number, matrix: QRMatrix): boolean {
  return (
    isInFinder(row, col, matrix.size) ||
    isTiming(row, col) ||
    isAlignment(row, col, matrix.version, matrix.size)
  );
}

export type ValidateStyleInput = {
  matrix: QRMatrix;
  style?: QRStyleOptions;
  /** ECC that will be / was used for encoding. */
  ecc: ECCLevel;
};

/**
 * Validate styling against the safety contract from standards research.
 * `policy: 'safe'` (default) treats violations as errors; `expert` as warnings.
 */
export function validateStyle(input: ValidateStyleInput): QRStyleReport {
  const style = input.style ?? {};
  const policy = style.policy ?? 'safe';
  const errors: string[] = [];
  const warnings: string[] = [];
  const intersections: string[] = [];

  const quietZone = input.matrix.quietZone;
  if (quietZone < 4) {
    errors.push(`Quiet zone must be >= 4 modules (got ${quietZone})`);
  }
  if (style.margin !== undefined && style.margin < 4 && policy === 'safe') {
    errors.push(`style.margin quiet zone must be >= 4 in safe policy (got ${style.margin})`);
  }

  const color = style.color ?? '#000000';
  const backgroundColor = style.backgroundColor ?? '#ffffff';
  let minContrast = Infinity;

  if (backgroundColor.toLowerCase() === 'transparent') {
    warnings.push('Transparent background may fail contrast checks depending on host UI');
  } else {
    const contrast = contrastRatio(color, backgroundColor);
    if (contrast === null) {
      warnings.push(
        'Could not compute contrast for non-hex/named colors; prefer #rrggbb for validation',
      );
    } else {
      minContrast = contrast;
      if (contrast < MIN_CONTRAST) {
        const msg = `Contrast ${contrast.toFixed(2)}:1 is below ${MIN_CONTRAST}:1`;
        (policy === 'safe' ? errors : warnings).push(msg);
      }
    }
  }

  if (style.gradient) {
    for (const stop of style.gradient.colors) {
      const contrast = contrastRatio(stop, backgroundColor);
      if (contrast !== null) {
        minContrast = Math.min(minContrast, contrast);
        if (contrast < MIN_CONTRAST) {
          const msg = `Gradient stop ${stop} contrast ${contrast.toFixed(2)}:1 is below ${MIN_CONTRAST}:1`;
          (policy === 'safe' ? errors : warnings).push(msg);
        }
      }
    }
  }

  if (style.moduleRadiusRatio !== undefined) {
    if (style.moduleRadiusRatio < 0 || style.moduleRadiusRatio > SAFE_MODULE_RADIUS) {
      const msg = `moduleRadiusRatio must be within 0..${SAFE_MODULE_RADIUS} in safe styling`;
      (policy === 'safe' ? errors : warnings).push(msg);
    }
  }

  let logoCoveredModules: number | undefined;
  if (style.logo) {
    if (input.ecc !== 'H') {
      const msg = 'Opaque logo requires error correction level H';
      (policy === 'safe' ? errors : warnings).push(msg);
    }
    const sizeRatio = style.logo.sizeRatio ?? SAFE_LOGO_SIDE_RATIO;
    const cap = policy === 'safe' ? SAFE_LOGO_SIDE_RATIO : HARD_LOGO_SIDE_RATIO;
    if (sizeRatio > cap) {
      const msg = `Logo sizeRatio ${sizeRatio} exceeds ${cap} cap for ${policy} policy`;
      (policy === 'safe' ? errors : warnings).push(msg);
    }

    const side = Math.max(1, Math.floor(input.matrix.size * sizeRatio));
    const padding = style.logo.paddingModules ?? 1;
    const start = Math.floor((input.matrix.size - side) / 2);
    const end = start + side;
    let covered = 0;
    let protectedHits = 0;
    for (let row = start - padding; row < end + padding; row += 1) {
      for (let col = start - padding; col < end + padding; col += 1) {
        if (row < 0 || col < 0 || row >= input.matrix.size || col >= input.matrix.size) {
          continue;
        }
        covered += 1;
        if (isProtected(row, col, input.matrix)) {
          protectedHits += 1;
        }
      }
    }
    logoCoveredModules = covered;
    const occlusion = covered / (input.matrix.size * input.matrix.size);
    if (occlusion > SAFE_OCCLUSION_RATIO && policy === 'safe') {
      errors.push(
        `Logo occlusion ${(occlusion * 100).toFixed(1)}% exceeds safe ${SAFE_OCCLUSION_RATIO * 100}% of modules`,
      );
    }
    if (protectedHits > 0) {
      const msg = `Logo intersects ${protectedHits} protected function-pattern modules`;
      intersections.push('logo-function-patterns');
      (policy === 'safe' ? errors : warnings).push(msg);
    }
  }

  const totalModules = input.matrix.size + input.matrix.quietZone * 2;
  const outputSize = style.size ?? 256;
  const pixelsPerModule =
    style.pixelsPerModule ?? outputSize / totalModules;

  if (pixelsPerModule < 4) {
    warnings.push(
      `pixelsPerModule ${pixelsPerModule.toFixed(2)} is below 4; camera scanning reliability may suffer`,
    );
  }

  if (!Number.isFinite(minContrast) || minContrast === Infinity) {
    minContrast = 0;
  }

  return {
    ok: errors.length === 0,
    version: input.matrix.version,
    moduleCount: input.matrix.size,
    pixelsPerModule,
    ecc: input.ecc,
    minContrast,
    logoCoveredModules,
    protectedRegionIntersections: intersections,
    warnings,
    errors,
  };
}

export function assertStyleSafe(report: QRStyleReport): void {
  if (!report.ok) {
    throw createQRError(
      'style-validation-error',
      `Unsafe QR styling: ${report.errors.join('; ')}`,
    );
  }
}

export function resolveEccForStyle(
  requested: ECCLevel | undefined,
  style: QRStyleOptions | undefined,
): ECCLevel {
  if (style?.logo) {
    return 'H';
  }
  return requested ?? 'M';
}

export function clampRatio(value: number, max: number): number {
  return clamp01(Math.min(value, max));
}
