/**
 * VisionCamera V5 adapter (`react-native-tbs-qr/scan/vision-camera`).
 */
export type {
  QRScannerProps,
  ScanOptions,
  ScanResult,
  UseQRScannerOptions,
  UseQRScannerResult,
} from '../../types';

export {
  QRScanner,
  VisionCameraQRScanner,
  registerVisionCameraPermissionDriver,
  type VisionCameraQRScannerProps,
} from './VisionCameraQRScanner';
