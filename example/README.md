# Example apps

Minimal usage recipes for `react-native-tbs-qr`. Full Expo / bare scaffold apps can be added under `example/expo` and `example/bare` when validating on devices.

## Generate

```tsx
import { QRCode, wifi } from 'react-native-tbs-qr';

export function GenerateScreen() {
  const value = wifi({ ssid: 'Home', password: 'secret', security: 'WPA' });
  return <QRCode value={value} size={220} accessibilityLabel="Wi-Fi QR code" />;
}
```

## Scan with VisionCamera (bare / dev client)

```tsx
import { useCameraPermission } from 'react-native-tbs-qr';
import { VisionCameraQRScanner } from 'react-native-tbs-qr/scan/vision-camera';

export function ScanScreen() {
  const { status, request } = useCameraPermission();
  if (status !== 'granted') {
    return <Button title="Allow camera" onPress={() => void request()} />;
  }
  return (
    <VisionCameraQRScanner
      mode="one-shot"
      onScan={(result) => console.log(result.value)}
      style={{ flex: 1 }}
    />
  );
}
```

## Scan with Expo Camera

```tsx
import { ExpoCameraQRScanner } from 'react-native-tbs-qr/scan/expo-camera';

// app.json plugins: ["react-native-tbs-qr/config"]
<ExpoCameraQRScanner mode="continuous" onScan={(r) => console.log(r.value)} />
```

Peers to install for scanning:

- VisionCamera path: `react-native-vision-camera`, `react-native-vision-camera-barcode-scanner`, `react-native-nitro-modules`, `react-native-nitro-image`
- Expo path: `expo-camera`
