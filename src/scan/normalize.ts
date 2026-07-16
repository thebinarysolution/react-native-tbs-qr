import type { Point, ScanResult } from '../types';

type VisionBarcode = {
  format: string;
  displayValue?: string;
  rawValue?: string;
  rawBytes?: ArrayBuffer;
  boundingBox?: { x: number; y: number; width: number; height: number };
  cornerPoints?: Array<{ x: number; y: number }>;
};

function arrayBufferToUint8Array(buffer: ArrayBuffer | undefined): Uint8Array | undefined {
  if (!buffer) {
    return undefined;
  }
  return new Uint8Array(buffer.slice(0));
}

function normalizeCorners(
  points: Array<{ x: number; y: number }> | undefined,
): ScanResult['cornerPoints'] {
  if (!points || points.length < 4) {
    return undefined;
  }
  const mapped = points.slice(0, 4).map((p) => ({ x: p.x, y: p.y })) as [
    Point,
    Point,
    Point,
    Point,
  ];
  return mapped;
}

export function normalizeVisionBarcode(barcode: VisionBarcode): ScanResult | null {
  if (barcode.format !== 'qr-code' && barcode.format !== 'qr') {
    return null;
  }
  const value = barcode.rawValue ?? barcode.displayValue;
  if (!value) {
    return null;
  }
  return {
    value,
    rawBytes: arrayBufferToUint8Array(barcode.rawBytes),
    format: 'qr',
    bounds: barcode.boundingBox,
    cornerPoints: normalizeCorners(barcode.cornerPoints),
    coordinateSpace: 'image',
    timestamp: Date.now(),
    provider: 'vision-camera',
    native: { format: barcode.format },
  };
}

export function normalizeExpoBarcode(result: {
  type: string;
  data: string;
  bounds?: { origin: { x: number; y: number }; size: { width: number; height: number } };
  cornerPoints?: Array<{ x: number; y: number }>;
}): ScanResult | null {
  const type = result.type.toLowerCase();
  if (type !== 'qr' && type !== 'org.iso.qrcode' && !type.includes('qr')) {
    return null;
  }
  return {
    value: result.data,
    format: 'qr',
    bounds: result.bounds
      ? {
          x: result.bounds.origin.x,
          y: result.bounds.origin.y,
          width: result.bounds.size.width,
          height: result.bounds.size.height,
        }
      : undefined,
    cornerPoints: normalizeCorners(result.cornerPoints),
    coordinateSpace: 'view',
    timestamp: Date.now(),
    provider: 'expo-camera',
    native: { type: result.type },
  };
}
