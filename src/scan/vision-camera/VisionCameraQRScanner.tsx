import { useEffect, type ComponentType, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useQRScanner } from '../../hooks/useQRScanner';
import { setCameraPermissionDriver } from '../../permissions/driver';
import type { QRPermissionStatus, QRScannerProps, ScanResult } from '../../types';
import { createQRError } from '../../types';

import { loadOptionalPeer, mapVisionPermissionStatus } from '../loadPeer';
import { normalizeVisionBarcode } from '../normalize';

type VisionCameraModule = {
  VisionCamera: {
    cameraPermissionStatus: string;
    requestCameraPermission: () => Promise<boolean>;
  };
};

type BarcodeScannerModule = {
  CodeScanner: ComponentType<{
    isActive: boolean;
    style?: StyleProp<ViewStyle>;
    barcodeFormats?: string[];
    onBarcodeScanned?: (barcodes: Array<Record<string, unknown>>) => void;
    onError?: (error: Error) => void;
  }>;
};

function ensureVisionCameraPermissionDriver(): void {
  const { VisionCamera } = loadOptionalPeer<VisionCameraModule>('react-native-vision-camera');
  setCameraPermissionDriver({
    getStatus: async () =>
      mapVisionPermissionStatus(VisionCamera.cameraPermissionStatus) as QRPermissionStatus,
    request: async () => {
      const granted = await VisionCamera.requestCameraPermission();
      return granted
        ? 'granted'
        : mapVisionPermissionStatus(VisionCamera.cameraPermissionStatus);
    },
  });
}

export type VisionCameraQRScannerProps = QRScannerProps & {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

/**
 * VisionCamera V5 + first-party barcode plugin scanner.
 * Requires peers: `react-native-vision-camera`, `react-native-vision-camera-barcode-scanner`
 * (and their Nitro dependencies).
 */
export function VisionCameraQRScanner(props: VisionCameraQRScannerProps) {
  const {
    onScan,
    onError,
    paused,
    mode = 'one-shot',
    cooldownMs,
    dedupe,
    isActive: isActiveProp,
    style,
    children,
  } = props;

  useEffect(() => {
    try {
      ensureVisionCameraPermissionDriver();
    } catch (error) {
      onError?.(error instanceof Error ? error : new Error(String(error)));
    }
  }, [onError]);

  const { isScanning, ingest } = useQRScanner({
    mode,
    cooldownMs,
    dedupe,
    isActive: isActiveProp ?? !paused,
    onScan,
  });

  let CodeScanner: BarcodeScannerModule['CodeScanner'];
  try {
    CodeScanner = loadOptionalPeer<BarcodeScannerModule>(
      'react-native-vision-camera-barcode-scanner',
    ).CodeScanner;
  } catch (error) {
    throw createQRError(
      'unsupported-provider',
      'VisionCamera QR scanner requires react-native-vision-camera-barcode-scanner',
      { provider: 'vision-camera', cause: error },
    );
  }

  const active = (isActiveProp ?? !paused) && isScanning;

  return (
    <View style={[styles.fill, style]}>
      <CodeScanner
        style={StyleSheet.absoluteFill}
        isActive={active}
        barcodeFormats={['qr-code']}
        onBarcodeScanned={(barcodes) => {
          for (const barcode of barcodes) {
            const normalized = normalizeVisionBarcode(
              barcode as {
                format: string;
                displayValue?: string;
                rawValue?: string;
                rawBytes?: ArrayBuffer;
                boundingBox?: { x: number; y: number; width: number; height: number };
                cornerPoints?: Array<{ x: number; y: number }>;
              },
            );
            if (normalized) {
              ingest(normalized);
            }
          }
        }}
        onError={(error) => {
          onError?.(error);
        }}
      />
      {children}
    </View>
  );
}

/** @deprecated Prefer VisionCameraQRScanner — alias for API plan naming. */
export const QRScanner = VisionCameraQRScanner;

export function registerVisionCameraPermissionDriver(): void {
  ensureVisionCameraPermissionDriver();
}

export type { ScanResult };

const styles = StyleSheet.create({
  fill: { flex: 1, overflow: 'hidden' },
});
