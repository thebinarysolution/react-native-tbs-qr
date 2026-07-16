/**
 * Provider-neutral scan orchestration (`react-native-tbs-qr/scan`).
 */
export type {
  ProviderId,
  QRError,
  QRErrorCode,
  QRScanResult,
  QRScannerProps,
  ScanOptions,
  ScanResult,
  UseQRScannerOptions,
  UseQRScannerResult,
} from '../types';
export { createQRError } from '../types';

export {
  createScannerPolicy,
  type ScannerPolicy,
  type ScannerPolicyConfig,
  type ScannerPolicyEvent,
  type ScannerPolicyState,
} from './policy';

export { useQRScanner } from '../hooks/useQRScanner';
