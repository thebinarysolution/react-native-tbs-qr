import { useEffect, type ComponentType, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useQRScanner } from '../../hooks/useQRScanner';
import { setCameraPermissionDriver } from '../../permissions/driver';
import type { QRPermissionStatus, QRScannerProps } from '../../types';
import { createQRError } from '../../types';

import { loadOptionalPeer, mapExpoPermissionStatus } from '../loadPeer';
import { normalizeExpoBarcode } from '../normalize';

type ExpoCameraModule = {
  CameraView: ComponentType<{
    style?: StyleProp<ViewStyle>;
    facing?: 'front' | 'back';
    enableTorch?: boolean;
    barcodeScannerSettings?: { barcodeTypes: string[] };
    onBarcodeScanned?: (result: {
      type: string;
      data: string;
      bounds?: { origin: { x: number; y: number }; size: { width: number; height: number } };
      cornerPoints?: Array<{ x: number; y: number }>;
    }) => void;
  }>;
  getCameraPermissionsAsync: () => Promise<{ status: string; canAskAgain?: boolean }>;
  requestCameraPermissionsAsync: () => Promise<{ status: string; canAskAgain?: boolean }>;
};

function ensureExpoPermissionDriver(): void {
  const expoCamera = loadOptionalPeer<ExpoCameraModule>('expo-camera');
  setCameraPermissionDriver({
    getStatus: async () => {
      const response = await expoCamera.getCameraPermissionsAsync();
      return mapExpoPermissionStatus(
        response.status,
        response.canAskAgain,
      ) as QRPermissionStatus;
    },
    request: async () => {
      const response = await expoCamera.requestCameraPermissionsAsync();
      return mapExpoPermissionStatus(
        response.status,
        response.canAskAgain,
      ) as QRPermissionStatus;
    },
  });
}

export type ExpoCameraQRScannerProps = QRScannerProps & {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

/**
 * Expo Camera adapter. Works in Expo Go and development builds.
 * Requires peer: `expo-camera`.
 */
export function ExpoCameraQRScanner(props: ExpoCameraQRScannerProps) {
  const {
    onScan,
    onError,
    paused,
    mode = 'one-shot',
    cooldownMs,
    dedupe,
    isActive: isActiveProp,
    torch,
    camera = 'back',
    style,
    children,
  } = props;

  useEffect(() => {
    try {
      ensureExpoPermissionDriver();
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

  let CameraView: ExpoCameraModule['CameraView'];
  try {
    CameraView = loadOptionalPeer<ExpoCameraModule>('expo-camera').CameraView;
  } catch (error) {
    throw createQRError(
      'unsupported-provider',
      'Expo QR scanner requires expo-camera',
      { provider: 'expo-camera', cause: error },
    );
  }

  const active = (isActiveProp ?? !paused) && isScanning;

  return (
    <View style={[styles.fill, style]}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing={camera}
        enableTorch={torch === true}
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={
          active
            ? (result) => {
                const normalized = normalizeExpoBarcode(result);
                if (normalized) {
                  ingest(normalized);
                }
              }
            : undefined
        }
      />
      {children}
    </View>
  );
}

export const QRScanner = ExpoCameraQRScanner;

export function registerExpoCameraPermissionDriver(): void {
  ensureExpoPermissionDriver();
}

const styles = StyleSheet.create({
  fill: { flex: 1, overflow: 'hidden' },
});
