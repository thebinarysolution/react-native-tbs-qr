import { Linking, PermissionsAndroid, Platform } from 'react-native';

import type { QRPermissionStatus } from '../types';
import { createQRError } from '../types';

import {
  getCameraPermissionDriver,
  type CameraPermissionDriver,
} from './driver';

function mapAndroidResult(
  result: string | typeof PermissionsAndroid.RESULTS.GRANTED,
): QRPermissionStatus {
  switch (result) {
    case PermissionsAndroid.RESULTS.GRANTED:
      return 'granted';
    case PermissionsAndroid.RESULTS.DENIED:
      return 'denied';
    case PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN:
      return 'blocked';
    default:
      return 'undetermined';
  }
}

const androidDriver: CameraPermissionDriver = {
  async getStatus() {
    if (Platform.OS !== 'android') {
      return 'unavailable';
    }
    const granted = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.CAMERA,
    );
    return granted ? 'granted' : 'denied';
  },
  async request() {
    if (Platform.OS !== 'android') {
      return 'unavailable';
    }
    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.CAMERA,
      {
        title: 'Camera permission',
        message: 'Allow camera access to scan QR codes.',
        buttonPositive: 'Allow',
        buttonNegative: 'Deny',
      },
    );
    return mapAndroidResult(result);
  },
};

function resolveDriver(): CameraPermissionDriver {
  const custom = getCameraPermissionDriver();
  if (custom) {
    return custom;
  }
  if (Platform.OS === 'android') {
    return androidDriver;
  }
  throw createQRError(
    'unsupported-provider',
    'Camera permission on this platform requires a provider driver. Import react-native-tbs-qr/scan/vision-camera or react-native-tbs-qr/scan/expo-camera (or call setCameraPermissionDriver).',
    { recoverable: true },
  );
}

/** Read current camera permission without prompting when possible. */
export async function getCameraPermissionStatus(): Promise<QRPermissionStatus> {
  if (Platform.OS === 'web') {
    return 'unavailable';
  }
  try {
    return await resolveDriver().getStatus();
  } catch (error) {
    if (
      error &&
      typeof error === 'object' &&
      'code' in error &&
      (error as { code: string }).code === 'unsupported-provider' &&
      Platform.OS === 'ios'
    ) {
      // No driver yet — honest undetermined rather than crashing status checks.
      return 'undetermined';
    }
    throw error;
  }
}

/** Request camera permission (may show a system prompt). */
export async function requestCameraPermission(): Promise<QRPermissionStatus> {
  if (Platform.OS === 'web') {
    return 'unavailable';
  }
  return resolveDriver().request();
}

/** Open the app settings page so the user can enable camera access. */
export async function openAppSettings(): Promise<void> {
  await Linking.openSettings();
}
