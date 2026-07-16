import type {
  BarcodeFormat,
  BoundingBox,
  CameraPosition,
  CoordinateSpace,
  Point,
  ProviderId,
} from './common';

/**
 * Discriminated payload kinds returned when a parser matches.
 * Parsers never auto-act on secrets (Wi-Fi join, payments, etc.).
 */
export type ParsedPayload =
  | { kind: 'url'; url: string }
  | { kind: 'email'; address: string; subject?: string; body?: string }
  | { kind: 'tel'; number: string }
  | { kind: 'sms'; number: string; body?: string }
  | { kind: 'geo'; latitude: number; longitude: number; altitude?: number }
  | {
      kind: 'wifi';
      ssid: string;
      password?: string;
      security?: string;
      hidden?: boolean;
    }
  | { kind: 'vcard'; raw: string }
  | {
      kind: 'otpauth';
      type: 'totp' | 'hotp' | string;
      label?: string;
      issuer?: string;
      secret?: string;
      raw: string;
    }
  | { kind: 'text'; text: string }
  | { kind: 'bytes'; byteLength: number };

export type ScanResult = {
  /** Decoded text (UTF-8 interpreted when valid). */
  value: string;
  /** Exact bytes when the provider exposes them. */
  rawBytes?: Uint8Array;
  format: BarcodeFormat;
  bounds?: BoundingBox;
  /** Preferred order: top-left, top-right, bottom-right, bottom-left. */
  cornerPoints?: readonly [Point, Point, Point, Point];
  coordinateSpace?: CoordinateSpace;
  timestamp: number;
  provider: ProviderId;
  /** Present only when a payload parser matched; never replaces `value`. */
  parsed?: ParsedPayload;
  /** Provider-specific extras, namespaced by the adapter. */
  native?: Readonly<Record<string, unknown>>;
};

/**
 * Back-compat alias matching the original scaffold shape.
 * Prefer `ScanResult` for new code.
 */
export type QRScanResult = {
  data: string;
  type?: string;
  value?: string;
} & Partial<Omit<ScanResult, 'value'>>;

export type ScanMode = 'one-shot' | 'continuous';

export type ScanOptions = {
  formats?: BarcodeFormat[];
  mode?: ScanMode;
  /** Dedupe window for continuous mode (ms). Default 1500. */
  cooldownMs?: number;
  dedupe?: boolean;
  /** Normalized 0..1 region of interest, or null for full frame. */
  region?: BoundingBox | null;
  torch?: boolean;
  camera?: CameraPosition;
  cameraId?: string;
  /** Pause/resume without unmounting. */
  isActive?: boolean;
};

export type QRScannerProps = {
  onScan: (result: ScanResult) => void;
  onError?: (error: Error) => void;
  paused?: boolean;
} & ScanOptions;

export type UseQRScannerOptions = ScanOptions & {
  onScan?: (result: ScanResult) => void;
  onError?: (error: Error) => void;
};

export type UseQRScannerResult = {
  lastResult: ScanResult | null;
  isScanning: boolean;
  isActive: boolean;
  start: () => void;
  stop: () => void;
  pause: () => void;
  resume: () => void;
};
