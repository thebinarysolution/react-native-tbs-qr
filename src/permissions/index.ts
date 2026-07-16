/**
 * Camera permission helpers (`react-native-tbs-qr/permissions`).
 */
export type { QRPermissionStatus, UseCameraPermissionResult } from '../types';

export type { CameraPermissionDriver } from './driver';
export { getCameraPermissionDriver, setCameraPermissionDriver } from './driver';

export {
  getCameraPermissionStatus,
  openAppSettings,
  requestCameraPermission,
} from './camera';

export { useCameraPermission } from '../hooks/useCameraPermission';
