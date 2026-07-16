import type { ECCLevel } from './common';

export type ModuleShape = 'square' | 'rounded' | 'circle' | 'dot';
export type EyeShape = 'square' | 'rounded';
export type StylePolicy = 'safe' | 'expert';

export type QRLogoOptions = {
  source: number | { uri: string };
  /** Safe default cap 0.20; hard cap 0.25. Forces ECC H. */
  sizeRatio?: number;
  paddingModules?: number;
};

export type QRGradientOptions = {
  type: 'linear' | 'radial';
  colors: string[];
};

export type QRStyleOptions = {
  size?: number;
  pixelsPerModule?: number;
  color?: string;
  backgroundColor?: string;
  /** Quiet zone in modules (default 4). */
  margin?: number;
  moduleShape?: ModuleShape;
  /** 0..0.25 under safe policy. */
  moduleRadiusRatio?: number;
  eyeShape?: EyeShape;
  logo?: QRLogoOptions;
  gradient?: QRGradientOptions;
  policy?: StylePolicy;
};

export type QRStyleReport = {
  ok: boolean;
  version: number;
  moduleCount: number;
  pixelsPerModule: number;
  ecc: ECCLevel;
  minContrast: number;
  logoCoveredModules?: number;
  protectedRegionIntersections: string[];
  warnings: string[];
  errors: string[];
};

export type QRCodeProps = {
  value?: string;
  bytes?: Uint8Array;
  size?: number;
  color?: string;
  backgroundColor?: string;
  ecl?: ECCLevel;
  ecc?: ECCLevel;
  quietZone?: number;
  /** Advanced module styling (logo, shapes, gradients) — Milestone 5. */
  qrStyle?: QRStyleOptions;
  accessibilityLabel?: string;
};
