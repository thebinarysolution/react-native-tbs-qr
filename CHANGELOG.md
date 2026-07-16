# Changelog

## 0.1.0

### Added

- Core types and package export map
- `encode()` → immutable `QRMatrix` (via `qr`)
- SVG renderer: `renderToSvg`, `encodeToSvg`, `QRCode`, data URIs
- Payload helpers: text/bytes/url/email/tel/sms/geo/wifi/vcard/otpauth
- Style validation + styled SVG (`validateStyle`, `encodeStyled`)
- Scanner policy + `useQRScanner`
- Permissions driver + Android PermissionsAndroid + hooks
- Adapters: VisionCamera, Expo Camera, Web BarcodeDetector
- Optional renderers: `react-native-svg`, Skia
- Expo config plugin (`react-native-tbs-qr/config`)
