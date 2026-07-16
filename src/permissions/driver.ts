import type { QRPermissionStatus } from '../types';

/**
 * Pluggable camera permission backend.
 * VisionCamera / Expo adapters register a driver so iOS (and advanced flows) work
 * without this package owning native permission code.
 */
export type CameraPermissionDriver = {
  getStatus: () => Promise<QRPermissionStatus>;
  request: () => Promise<QRPermissionStatus>;
};

let customDriver: CameraPermissionDriver | null = null;

export function setCameraPermissionDriver(driver: CameraPermissionDriver | null): void {
  customDriver = driver;
}

export function getCameraPermissionDriver(): CameraPermissionDriver | null {
  return customDriver;
}
