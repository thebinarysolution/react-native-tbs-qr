/** Error correction level (ISO/IEC 18004). */
export type ECCLevel = 'L' | 'M' | 'Q' | 'H';

/** v1 is QR-only; widen in a future major when barcode suite ships. */
export type BarcodeFormat = 'qr';

export type CameraPosition = 'back' | 'front';

export type ProviderId =
  | 'vision-camera'
  | 'expo-camera'
  | 'web'
  | 'native'
  | 'system';

export type CoordinateSpace = 'image' | 'view';

export type Point = {
  x: number;
  y: number;
};

export type BoundingBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};
