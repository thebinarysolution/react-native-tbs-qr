/**
 * Expo config plugin for `react-native-tbs-qr/config`.
 * Injects iOS camera usage description and Android CAMERA permission.
 *
 * @param {object} config Expo app config
 * @param {object} [props]
 * @param {string} [props.cameraPermission] iOS NSCameraUsageDescription
 * @returns {object} modified config
 */
function withReactNativeTbsQr(config, props = {}) {
  const cameraPermission =
    props.cameraPermission ??
    'Allow $(PRODUCT_NAME) to access your camera to scan QR codes.';

  config.ios = config.ios ?? {};
  config.ios.infoPlist = {
    ...(config.ios.infoPlist ?? {}),
    NSCameraUsageDescription:
      config.ios.infoPlist?.NSCameraUsageDescription ?? cameraPermission,
  };

  config.android = config.android ?? {};
  const permissions = new Set([
    ...((config.android.permissions ?? [])),
    'android.permission.CAMERA',
  ]);
  config.android.permissions = Array.from(permissions);

  return config;
}

module.exports = withReactNativeTbsQr;
