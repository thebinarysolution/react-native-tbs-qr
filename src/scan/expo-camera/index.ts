/**
 * Expo Camera adapter (`react-native-tbs-qr/scan/expo-camera`).
 */
export type {
  QRScannerProps,
  ScanOptions,
  ScanResult,
  UseQRScannerOptions,
  UseQRScannerResult,
} from '../../types';

export {
  ExpoCameraQRScanner,
  QRScanner,
  registerExpoCameraPermissionDriver,
  type ExpoCameraQRScannerProps,
} from './ExpoCameraQRScanner';
