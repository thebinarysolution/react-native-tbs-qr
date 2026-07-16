/**
 * Public root entry for `react-native-tbs-qr`.
 *
 * Milestone 1: public types + package export map.
 * Milestone 2: `encode` / QRMatrix generation.
 * Milestone 3: SVG renderer + `QRCode` / data-URI helpers.
 */
export type {
  BarcodeFormat,
  BoundingBox,
  CameraPosition,
  CoordinateSpace,
  ECCLevel,
  EncodeOptions,
  EyeShape,
  ModuleShape,
  ParsedPayload,
  Point,
  ProviderId,
  QRCodeProps,
  QRError,
  QRErrorCode,
  QRGeneratorOptions,
  QRGradientOptions,
  QRLogoOptions,
  QRMatrix,
  QRPermissionStatus,
  QRScanResult,
  QRScannerProps,
  QRStyleOptions,
  QRStyleReport,
  ScanMode,
  ScanOptions,
  ScanResult,
  StylePolicy,
  UseCameraPermissionResult,
  UseQRScannerOptions,
  UseQRScannerResult,
} from './types';

export { createQRError } from './types';
export { encode } from './core/encode';

export type { SvgRenderOptions, EncodeSvgOptions, StyledSvgOptions, EncodeStyledOptions, EncodeStyledResult, ValidateStyleInput } from './render/svg';
export {
  assertSvgColor,
  encodeToDataUri,
  encodeToSvg,
  renderToDataUri,
  renderToSvg,
  renderStyledSvg,
  renderStyledDataUri,
  encodeStyled,
  validateStyle,
  assertStyleSafe,
  contrastRatio,
  resolveEccForStyle,
} from './render/svg';

export type { QRCodeComponentProps } from './components/QRCode';
export { QRCode } from './components/QRCode';

export type { UseQRCodeDataURIOptions } from './hooks/useQRCodeDataURI';
export { useQRCodeDataURI } from './hooks/useQRCodeDataURI';

export { useQRScanner } from './hooks/useQRScanner';
export { useCameraPermission } from './hooks/useCameraPermission';
export {
  createScannerPolicy,
  type ScannerPolicy,
  type ScannerPolicyConfig,
  type ScannerPolicyState,
} from './scan/policy';

export {
  getCameraPermissionStatus,
  requestCameraPermission,
  openAppSettings,
  setCameraPermissionDriver,
  getCameraPermissionDriver,
  type CameraPermissionDriver,
} from './permissions';

export {
  text,
  bytes,
  url,
  email,
  tel,
  sms,
  geo,
  wifi,
  vcard,
  otpauth,
} from './payloads';
export type {
  EmailPayload,
  SmsPayload,
  GeoPayload,
  WifiPayload,
  WifiSecurity,
  VCardInput,
  OtpAuthPayload,
} from './payloads';
