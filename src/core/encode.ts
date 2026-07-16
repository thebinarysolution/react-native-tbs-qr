import encodeQR, { _tests } from 'qr';

import type { ECCLevel, EncodeOptions, QRMatrix } from '../types';
import { createQRError } from '../types';

const ECC_TO_ENGINE = {
  L: 'low',
  M: 'medium',
  Q: 'quartile',
  H: 'high',
} as const;

type EngineEcc = (typeof ECC_TO_ENGINE)[ECCLevel];

function assertExclusiveValueOrBytes(options: EncodeOptions): void {
  const hasValue = options.value !== undefined;
  const hasBytes = options.bytes !== undefined;
  if (hasValue === hasBytes) {
    throw createQRError(
      'configuration-error',
      'encode() requires exactly one of `value` (UTF-8 text) or `bytes` (Uint8Array)',
    );
  }
}

function bytesToBinaryString(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += String.fromCharCode(bytes[i]!);
  }
  return out;
}

function resolveQuietZone(quietZone: number | undefined): number {
  const zone = quietZone ?? 4;
  if (!Number.isSafeInteger(zone) || zone < 4) {
    throw createQRError(
      'configuration-error',
      `quietZone must be an integer >= 4 (received ${String(quietZone)})`,
    );
  }
  return zone;
}

function resolveVersion(version: EncodeOptions['version']): number | undefined {
  if (version === undefined || version === 'auto') {
    return undefined;
  }
  if (!Number.isSafeInteger(version) || version < 1 || version > 40) {
    throw createQRError(
      'configuration-error',
      `version must be 1..40 or 'auto' (received ${String(version)})`,
    );
  }
  return version;
}

function resolveMask(mask: EncodeOptions['mask']): number | undefined {
  if (mask === undefined || mask === 'auto') {
    return undefined;
  }
  if (!Number.isSafeInteger(mask) || mask < 0 || mask > 7) {
    throw createQRError(
      'configuration-error',
      `mask must be 0..7 or 'auto' (received ${String(mask)})`,
    );
  }
  return mask;
}

function selectMask(
  version: number,
  ecc: EngineEcc,
  data: Uint8Array,
  forcedMask: number | undefined,
): number {
  if (forcedMask !== undefined) {
    return forcedMask;
  }
  let chosen: number | undefined;
  let bestScore = Infinity;
  for (let mask = 0; mask < 8; mask += 1) {
    const score = _tests.penalty(
      _tests.drawQR(version, ecc, data, mask as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7, true),
    );
    if (score < bestScore) {
      bestScore = score;
      chosen = mask;
    }
  }
  if (chosen === undefined) {
    throw createQRError('decode-error', 'Unable to select a QR mask pattern');
  }
  return chosen;
}

function versionFromModuleSize(size: number): number {
  if ((size - 21) % 4 !== 0) {
    throw createQRError(
      'decode-error',
      `Unexpected QR module size ${size}; expected 21 + 4k`,
    );
  }
  const version = (size - 21) / 4 + 1;
  if (version < 1 || version > 40) {
    throw createQRError('decode-error', `Derived version ${version} out of range`);
  }
  return version;
}

function createMatrix(
  rows: ReadonlyArray<ReadonlyArray<boolean>>,
  meta: {
    version: number;
    ecc: ECCLevel;
    mask: number;
    quietZone: number;
  },
): QRMatrix {
  const size = rows.length;
  const frozenRows = Object.freeze(
    rows.map((row) => Object.freeze([...row]) as ReadonlyArray<boolean>),
  );

  const matrix: QRMatrix = {
    size,
    version: meta.version,
    ecc: meta.ecc,
    mask: meta.mask,
    quietZone: meta.quietZone,
    get(row: number, col: number): boolean {
      const line = frozenRows[row];
      if (line === undefined || col < 0 || col >= line.length) {
        throw createQRError(
          'configuration-error',
          `Module out of bounds: (${row}, ${col}) for size ${size}`,
        );
      }
      return line[col] === true;
    },
    rows: frozenRows,
  };
  return Object.freeze(matrix);
}

/**
 * Encode a Model 2 QR Code into an immutable module matrix.
 *
 * Quiet zone is recorded on the matrix but **not** included in `rows` / `get`.
 * Renderers must apply `quietZone` modules of light padding when drawing.
 */
export function encode(options: EncodeOptions): QRMatrix {
  assertExclusiveValueOrBytes(options);

  const eccLevel: ECCLevel = options.ecc ?? 'M';
  const engineEcc = ECC_TO_ENGINE[eccLevel];
  const quietZone = resolveQuietZone(options.quietZone);
  const versionOpt = resolveVersion(options.version);
  const maskOpt = resolveMask(options.mask);

  const isBytes = options.bytes !== undefined;
  const text = isBytes ? bytesToBinaryString(options.bytes!) : options.value!;

  try {
    // Engine requires border >= 1. We draw with our quiet zone, then strip it
    // so `rows` / `get` expose only data modules (ISO quiet zone stays metadata).
    const raw = encodeQR(text, 'raw', {
      ecc: engineEcc,
      version: versionOpt,
      mask: maskOpt,
      border: quietZone,
      encoding: isBytes ? 'byte' : undefined,
    });

    const fullSize = raw.length;
    const size = fullSize - quietZone * 2;
    if (size < 21 || (size - 21) % 4 !== 0) {
      throw createQRError(
        'decode-error',
        `Unexpected module size ${size} after removing quiet zone ${quietZone}`,
      );
    }

    const rows: boolean[][] = [];
    for (let r = 0; r < size; r += 1) {
      const source = raw[r + quietZone];
      if (source === undefined) {
        throw createQRError('decode-error', `Missing QR row ${r + quietZone}`);
      }
      const line: boolean[] = [];
      for (let c = 0; c < size; c += 1) {
        line.push(source[c + quietZone] === true);
      }
      rows.push(line);
    }

    const version = versionOpt ?? versionFromModuleSize(size);

    const encoding = isBytes ? 'byte' : _tests.detectType(text);
    const data = _tests.encode(version, engineEcc, text, encoding);
    const mask = selectMask(version, engineEcc, data, maskOpt);

    return createMatrix(rows, {
      version,
      ecc: eccLevel,
      mask,
      quietZone,
    });
  } catch (cause) {
    if (
      cause &&
      typeof cause === 'object' &&
      'code' in cause &&
      typeof (cause as { code: unknown }).code === 'string' &&
      (cause as { name?: string }).name === 'QRError'
    ) {
      throw cause;
    }
    const message = cause instanceof Error ? cause.message : String(cause);
    if (/version|capacity|fit|overflow|too large|Invalid version|No version/i.test(message)) {
      throw createQRError('capacity-overflow', message, { cause });
    }
    throw createQRError('configuration-error', message, { cause });
  }
}
