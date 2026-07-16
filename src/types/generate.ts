import type { ECCLevel } from './common';

/**
 * Immutable QR module matrix (Model 2).
 * `get` / `rows` describe modules excluding the quiet zone.
 */
export type QRMatrix = {
  /** Modules per side excluding quiet zone. */
  readonly size: number;
  /** Version 1..40. */
  readonly version: number;
  readonly ecc: ECCLevel;
  /** Mask pattern 0..7. */
  readonly mask: number;
  /** Quiet zone width in modules (default 4). */
  readonly quietZone: number;
  /** `true` = dark module. */
  get(row: number, col: number): boolean;
  readonly rows: ReadonlyArray<ReadonlyArray<boolean>>;
};

export type EncodeOptions = {
  /** UTF-8 text. Mutually exclusive with `bytes`. */
  value?: string;
  /** Raw bytes; round-trip without string conversion. */
  bytes?: Uint8Array;
  /** Default `'M'`. Logo styling forces `'H'` at the style layer. */
  ecc?: ECCLevel;
  /** `'auto'` = smallest fitting version; explicit rejects on overflow. */
  version?: number | 'auto';
  /** Default 4; safe mode never allows below 4. */
  quietZone?: number;
  mask?: number | 'auto';
};

/** Back-compat alias for the scaffold generator options. */
export type QRGeneratorOptions = {
  value: string;
  size?: number;
  backgroundColor?: string;
  color?: string;
  ecl?: ECCLevel;
};
