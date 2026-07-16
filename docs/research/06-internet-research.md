# Internet Research: React Native QR (2024–2026)

**Research date:** 2026-07-16  
**Scope:** React Native 0.79+, iOS and Android camera/barcode APIs, Expo, VisionCamera, compatibility risks, licensing, and npm naming.  
**Implementation:** None. This report is research only.

## Executive summary

The library should be designed as a **New Architecture-only or New Architecture-first camera component**, not as a legacy bridge module. React Native enabled the New Architecture by default in 0.76, froze the Legacy Architecture in 0.80, and made the New Architecture mandatory in 0.82. React Native 0.86 is current as of this research date. A camera preview belongs in a Fabric Native Component; imperative methods and non-view services can use Codegen/TurboModules.

For a custom scanner UI, the strongest native baseline is:

- **iOS:** `AVCaptureSession` + `AVCaptureMetadataOutput` for live QR recognition, with an optional Vision (`VNDetectBarcodesRequest`) path for still images or a defensive fallback.
- **Android:** CameraX `PreviewView`/`CameraController` + `ImageAnalysis`, preferably integrated through `MlKitAnalyzer` and ML Kit Barcode Scanning.
- **Simple Android flow without custom UI:** expose a separate Google Code Scanner mode. It delegates camera UI to Play services and needs no `CAMERA` permission.

The unscoped npm name **`react-native-qr` is not available**. It is occupied by an MIT-licensed native QR *generator*, version 2.0.1, published in July 2025. This project must use a distinct unscoped name or an organization scope.

## 1. React Native 0.79+ architecture and compatibility

### Architecture timeline

- React Native 0.76 enabled the New Architecture by default. It includes Fabric, TurboModules, JSI, and an interop layer for many legacy libraries. The same release raised platform minimums from iOS 13.4 to **iOS 15.1** and Android API 23 to **API 24 (Android 7)**.  
  Sources: [RN 0.76 release](https://reactnative.dev/blog/2024/10/23/release-0.76-new-architecture), [New Architecture overview](https://reactnative.dev/blog/2024/10/23/the-new-architecture-is-here.md)
- React Native 0.79 removed Chrome remote JS debugging and warned consumers to import only public APIs from the root `react-native` package rather than deep-importing internals. Expo SDK 53 paired with RN 0.79.  
  Source: [RN 0.79 release](https://reactnative.dev/blog/2025/04/08/react-native-0.79)
- React Native 0.80 froze the Legacy Architecture; it stopped receiving new features and routine fixes.  
  Source: [RN 0.80 release](https://reactnative.dev/blog/2025/06/12/react-native-0.80)
- React Native 0.81 targeted Android 16 / API 36 by default, required Node 20.19.4+ and Xcode 16.1+, and was the last RN release that could run the Legacy Architecture.  
  Source: [RN 0.81 release](https://reactnative.dev/blog/2025/08/12/react-native-0.81)
- React Native 0.82 became **New Architecture-only**. `newArchEnabled=false` and `RCT_NEW_ARCH_ENABLED=0` are ignored.  
  Source: [RN 0.82 release](https://reactnative.dev/blog/2025/10/08/react-native-0.82)
- RN 0.84 made Hermes V1 the default, removed more Legacy Architecture code, used precompiled iOS binaries by default, and required Node 22.11+. RN 0.85 continued removal of internal/legacy native classes. RN 0.86 is the current stable release and has no user-facing breaking changes.  
  Sources: [RN 0.84](https://reactnative.dev/blog/2026/02/11/react-native-0.84), [RN 0.85](https://reactnative.dev/blog/2026/04/07/react-native-0.85), [RN 0.86](https://reactnative.dev/blog/2026/06/11/react-native-0.86)

### Consequences for `react-native-qr`

1. Do not build a new package around `RCTBridgeModule`, legacy view managers, `UIManager` type checks, or internal React Native headers/classes.
2. Model the live preview as a **Fabric Native Component**. Camera ownership, lifecycle, scanner settings, torch state, and events naturally belong to the mounted native view.
3. Use Codegen/TurboModule APIs only for non-view functions such as authorization status, permission requests, capability queries, and still-image scanning.
4. Keep the JavaScript API declarative and Codegen-compatible: primitive props, typed enums, readonly result objects, and direct events. Avoid passing arbitrary JS callbacks into per-frame native work.
5. Avoid sending camera frames over the React Native boundary. Decode natively and emit only normalized scan results.
6. Test against a support matrix, not just RN 0.79. A practical initial matrix is RN 0.79/0.81 for older consumers, RN 0.82 for the architecture cutoff, and RN 0.85/0.86 for current compatibility.
7. If supporting RN 0.79–0.81, explicitly decide whether the package supports apps that have disabled the New Architecture. New development should not depend on that path, because it cannot exist on RN 0.82+.

## 2. iOS

### Recommended live scanning API

`AVCaptureMetadataOutput` remains the lowest-dependency native API for detecting machine-readable codes in a live `AVCaptureSession`. Configure only the requested metadata types (for example, QR), set a delegate queue, and use `rectOfInterest` when a scan region is required. Results arrive as `AVMetadataMachineReadableCodeObject`, including `stringValue` and corner points.

Sources:

- [AVCaptureMetadataOutput](https://developer.apple.com/documentation/avfoundation/avcapturemetadataoutput)
- [AVMetadataMachineReadableCodeObject](https://developer.apple.com/documentation/avfoundation/avmetadatamachinereadablecodeobject)
- [Apple forum explanation: AVFoundation live streams vs Vision still images](https://developer.apple.com/forums/thread/650660)

### Vision and VisionKit choices

- **Vision (`VNDetectBarcodesRequest`)** is appropriate for still-image scanning and for a custom frame-analysis fallback. It supports 1D and 2D barcodes, configurable symbologies, and multiple observations. Query `supportedSymbologies` sparingly because Apple documents it as potentially expensive.  
  Sources: [supportedSymbologies](https://developer.apple.com/documentation/vision/vndetectbarcodesrequest/supportedsymbologies), [Vision barcode revisions](https://developer.apple.com/videos/play/wwdc2022/10024/)
- **VisionKit `DataScannerViewController`** (iOS 16+) provides a complete Apple UI with preview, guidance, highlighting, tap-to-focus, pinch-to-zoom, region-of-interest, and multi-item recognition. It is not a universal replacement for an embeddable React Native scanner view. Check both `isSupported` and `isAvailable`; 2018-and-newer iPhone/iPad devices with an Apple Neural Engine are the stated hardware baseline.  
  Sources: [DataScannerViewController](https://developer.apple.com/documentation/visionkit/datascannerviewcontroller), [WWDC22 Data Scanner](https://developer.apple.com/videos/play/wwdc2022/10025/)

**Recommendation:** use AVFoundation as the default custom-view backend. Consider a separately exposed “system scanner” API backed by DataScanner on supported iOS devices, similar in concept to Android’s Google Code Scanner. Use Vision for image-file scanning or fallback, not in addition to metadata output on every frame without a demonstrated need.

### Permission and privacy requirements

- An app that opens the camera must include a clear `NSCameraUsageDescription`. Attempting to start capture or request access without it raises an exception. Permission is requested through `AVCaptureDevice.requestAccess(for: .video)` and can later be changed in Settings.  
  Source: [AVCaptureDevice requestAccess](https://developer.apple.com/documentation/avfoundation/avcapturedevice/requestaccess(for:completionhandler:))
- A QR-only scanner does **not** need microphone permission. Do not add `NSMicrophoneUsageDescription` unless audio capture is genuinely supported.
- Apple’s privacy manifest regime took effect for required-reason APIs and listed common third-party SDKs in May 2024. Camera access itself is controlled by the usage-description key; it should not be inaccurately described as automatically requiring a Required Reason API declaration. The library must audit its own code and transitive SDKs and ship an accurate `PrivacyInfo.xcprivacy` where applicable.  
  Sources: [Apple May 1 privacy reminder](https://developer.apple.com/news/?id=pvszzano), [Required reason API announcement](https://developer.apple.com/news/?id=z6fu1dcu)
- If ML Kit is used on iOS, its terms state that processing occurs on-device but the SDK can contact Google for fixes/models/accelerator data and sends performance/utilization metrics. Consumers may need corresponding privacy disclosures.  
  Source: [ML Kit Terms & Privacy](https://developers.google.com/ml-kit/terms)

### iOS deployment target

React Native’s baseline has been iOS 15.1 since RN 0.76. Expo SDK 56 raises its own minimum to iOS 16.4, but a standalone library does not have to inherit Expo’s higher minimum unless it directly depends on Expo SDK 56 APIs. Keep the pod deployment target at **iOS 15.1** if the desired support starts at RN 0.79, and gate DataScanner to iOS 16+.

Sources: [RN 0.76 minimums](https://reactnative.dev/blog/2024/10/23/release-0.76-new-architecture), [Expo SDK 56 upgrade](https://expo.dev/blog/upgrading-to-sdk-56)

### Orientation and overlay coordinates

`AVCaptureVideoOrientation` and APIs using it were deprecated in iOS 17. Apple’s replacement is `AVCaptureDevice.RotationCoordinator`, which supplies horizon-level preview and capture rotation angles. This matters for external cameras on iPad and for avoiding incorrect assumptions that camera orientation always follows device orientation.

Sources:

- [WWDC23 external camera/orientation guidance](https://developer.apple.com/videos/play/wwdc2023/10106/)
- [Rotation coordinator preview angle](https://developer.apple.com/documentation/avfoundation/avcapturedevice/rotationcoordinator/videorotationangleforhorizonlevelpreview)
- [Deprecated videoOrientation reference](https://developer.apple.com/documentation/avfoundation/avcaptureconnection/videoorientation)

Coordinate conversion must account for preview gravity/cropping, rotation, mirroring, and the scan region. Return both normalized image coordinates and view-relative coordinates only if their semantics are explicit. Do not expose raw AVFoundation corner points as if they were React Native layout coordinates.

### Known iOS issues and edge cases

- iOS Simulator has no camera hardware; camera scanning must be tested on physical devices.  
  Source: [Expo iOS Simulator limitations](https://docs.expo.dev/workflow/ios-simulator/)
- `DataScannerViewController` is not supported on every device; use `isSupported`/`isAvailable`, not only an iOS version check.
- iPadOS 17.4 caused `AVCaptureMetadataOutput` callbacks to stop on some older iPads. Reports indicate QR detection improved in 17.4.1 and other barcode behavior in later updates. A Vision/video-data-output fallback is a useful defensive option, but it should not double-process every frame by default.  
  Source: [Apple Developer Forums report](https://developer.apple.com/forums/thread/748092)
- iOS 18 users reported torch strobing/ambient-light anomalies. Even ordinary scanner torch behavior should be treated as capability- and device-dependent rather than guaranteed.  
  Source: [Apple Developer Forums torch report](https://developer.apple.com/forums/thread/768639)
- Multi-camera and external-camera configurations add orientation and resource constraints. A QR library should select one camera by default and expose device selection as an advanced capability, not silently bind multiple cameras.
- Configure `AVCaptureSession` off the main thread, serialize configuration, respond to interruptions/runtime errors, and stop the session when the React view is inactive or unmounted.

## 3. Android

### Recommended camera stack

Android recommends CameraX for new camera applications and migration away from deprecated Camera1. For a scanner, use:

- `PreviewView` or `CameraController` for preview/lifecycle integration.
- `ImageAnalysis` with a non-blocking newest-frame strategy.
- `MlKitAnalyzer` when using ML Kit; it handles transformations into the target coordinate system, reducing overlay errors.

Sources:

- [Android camera getting started](https://developer.android.com/media/camera/get-started-with-camera)
- [CameraX architecture](https://developer.android.com/media/camera/camerax/architecture)
- [ML Kit Analyzer](https://developer.android.com/media/camera/camerax/mlkitanalyzer)
- [CameraX releases](https://developer.android.com/jetpack/androidx/releases/camera)

CameraX stable is 1.6.1 at the research date. Avoid pinning an alpha solely to claim newest support unless it fixes a required device issue.

### ML Kit deployment options

ML Kit Barcode Scanning offers two Android artifacts:

- **Bundled model:** approximately 2.4 MB app-size increase; immediately available.
- **Google Play services model:** approximately 200 KB app-size increase; may need a first-use or install-time model download. Requests made before download completion can produce no results.

Source: [ML Kit Barcode Scanning for Android](https://developers.google.com/ml-kit/vision/barcode-scanning/android)

For a reusable scanner library, bundled ML Kit gives deterministic offline first scan but increases every consumer’s binary. The Play-services model saves size but adds availability/download behavior and excludes devices without suitable Google Play services. This should be an explicit build option or clearly documented policy.

Recent ML Kit barcode APIs include:

- `enableAllPotentialBarcodes()` for finding potential but undecoded barcodes.
- Auto-zoom callbacks/recommendations in bundled 17.2.0+ and unbundled 18.3.0+.
- Format restriction for better speed; request QR only when the caller requests QR only.

### Google Code Scanner alternative

Google Code Scanner provides a complete Android-only UI through Google Play services. It requires API 23+, needs no app `CAMERA` permission, processes images on-device, and returns only results to the app. Version 16.1.0 includes optional auto-zoom.

Sources:

- [Google Code Scanner](https://developers.google.com/ml-kit/vision/barcode-scanning/code-scanner)
- [Android permission minimization guidance](https://developer.android.com/privacy-and-security/minimize-permission-requests)

This is valuable as a separately named API such as `launchSystemScanner()`. It is not a replacement for a custom-branded embedded scanner and is not suitable as the only backend on non-GMS devices.

### Permissions on Android 13–15+

- A custom CameraX scanner still declares and runtime-requests `android.permission.CAMERA`. Android 13 did not split or replace this permission.
- Android 11+ can auto-reset permissions for unused apps; callers must re-check authorization when entering the scanner.
- Android 12+ shows camera privacy indicators and provides a global camera toggle. A granted app permission therefore does not guarantee frames are available.
- A normal foreground Activity scanner does not need a camera foreground service.
- If a consumer deliberately scans from a foreground service, Android 14/API 34 requires a declared `camera` service type plus `FOREGROUND_SERVICE_CAMERA`, and while-in-use restrictions generally prevent creating such a camera service from the background.

Sources:

- [Android sensitive permissions and indicators](https://developer.android.com/training/permissions/explaining-access)
- [Foreground service declaration](https://developer.android.com/develop/background-work/services/fgs/declare)
- [Android 14 foreground-service types](https://developer.android.com/about/versions/14/changes/fgs-types-required)
- [Background start restrictions](https://developer.android.com/develop/background-work/services/fgs/restrictions-bg-start)

**API implication:** represent `denied`, `restricted/unavailable`, and `granted-but-no-frames` as distinguishable states where native APIs permit it. Do not continuously re-prompt after denial.

### minSdk, target SDK, and 16 KB pages

- RN 0.79 inherits the RN 0.76 Android minimum of **API 24**, even though ML Kit itself supports API 23. A library targeting RN 0.79+ can safely set minSdk 24 unless it intentionally supports older RN releases.
- RN 0.81 defaults to target API 36 / Android 16.
- Android 15 introduced 16 KB page-size devices. Google Play requires new apps and updates targeting Android 15+ to support 16 KB pages on 64-bit devices from November 1, 2025.
- RN itself has supported 16 KB pages since RN 0.77, but every transitive native `.so` must also be compatible. CameraX and Java/Kotlin-only code are not the main risk; bundled native decoder, JSI, Nitro, or C++ libraries are.

Sources:

- [RN 0.77 16 KB support](https://reactnative.dev/blog/2025/01/21/version-0.77)
- [Android 16 KB page-size guidance](https://developer.android.com/guide/practices/page-sizes)
- [RN 0.81 target API 36](https://reactnative.dev/blog/2025/08/12/react-native-0.81)

### Orientation, torch, multi-camera, and lifecycle issues

- `ImageProxy.imageInfo.rotationDegrees` describes rotation needed to match the target orientation. Update `ImageAnalysis.targetRotation` when orientation changes, including 180° rotation and large-screen/multi-window cases where the Activity may not recreate.  
  Sources: [CameraX rotations](https://developer.android.com/media/camera/camerax/orientation-rotation), [CameraX configuration](https://developer.android.com/media/camera/camerax/configuration)
- Use CameraX’s coordinate-transform facilities or `MlKitAnalyzer` for overlays. Manual sensor-to-view matrices are easy to get wrong with crop, scale, and front-camera mirroring.
- Check `CameraInfo.hasFlashUnit()` before enabling torch. `enableTorch()` fails on devices without a flash unit. Torch and still-image flash are separate controls.
- CameraX can bind concurrent cameras from 1.3 onward, but actual combinations are hardware-specific. A scanner should not promise simultaneous front/back or multiple physical lenses.
- Bind to lifecycle, close every `ImageProxy`, close the ML Kit scanner when disposed, and throttle/deduplicate repeated QR events. A leaked image stalls analysis.
- Device and vendor testing remains essential. Reported VisionCamera issues include white previews with torch on some Android devices and frame-processor orientation problems; V5 claims fixes, but these reports illustrate why capability checks and physical-device coverage matter.  
  Sources: [VisionCamera torch issue](https://github.com/mrousavy/react-native-vision-camera/issues/3483), [VisionCamera orientation issue](https://github.com/mrousavy/react-native-vision-camera/issues/3526)

## 4. Expo SDK and `expo-camera`

### Current API direction

The old `expo-barcode-scanner` package was deprecated in SDK 50 and removed by SDK 52. Barcode scanning now lives in `expo-camera` through `CameraView`, `onBarcodeScanned`, and `barcodeScannerSettings`. The legacy Expo camera API was also removed in SDK 52.

Sources:

- [Expo SDK 52 release](https://expo.dev/changelog/2024-11-12-sdk-52)
- [Expo Camera SDK 56 docs](https://docs.expo.dev/versions/v56.0.0/sdk/camera/)

The `expo-camera` config plugin sets native values that require a rebuilt binary:

- `cameraPermission` for `NSCameraUsageDescription`
- `microphonePermission`
- `recordAudioAndroid`
- `barcodeScannerEnabled` in recent SDKs

`barcodeScannerEnabled` can be disabled to reduce native app size. A QR-only package should follow the same principle and avoid pulling scanner engines into apps that use only generation or unrelated camera features.

### New Architecture and SDK baselines

- Expo SDK 53 enabled the New Architecture by default.
- SDK 54 was the last Expo release that could use the Legacy Architecture.
- SDK 55+ is New Architecture-only; SDK 55 uses RN 0.83.
- SDK 56 uses RN 0.85, supports Android API 36 and Xcode 26.4+, and sets minimum OS versions to Android 7+ and iOS 16.4+.

Sources:

- [Expo New Architecture guide](https://docs.expo.dev/guides/new-architecture)
- [Expo SDK 55 release](https://expo.dev/changelog/sdk-55)
- [Expo SDK 56 upgrade](https://expo.dev/blog/upgrading-to-sdk-56)

### Expo Go and config-plugin implications

- `expo-camera` is included in Expo Go. A third-party native module such as this proposed package is **not automatically available in Expo Go**.
- The package should ship an Expo config plugin for permission strings and any Android/iOS build flags, but consumers must create a development build or production native build after adding it.
- Config plugin changes do not appear after a JavaScript-only reload. Documentation must explicitly say “rebuild the native app.”
- Physical devices are required for reliable camera scanning. Expo’s iOS Simulator documentation says camera hardware is unavailable.
- A reported SDK 55 issue shows barcode scanning disabled on iOS despite `barcodeScannerEnabled: true`, particularly around static frameworks/pod configuration. Treat this as a current integration risk to verify, not as a workaround the new library should copy blindly.  
  Source: [Expo issue #44491](https://github.com/expo/expo/issues/44491)

### Competitive implication

For basic Expo users, `expo-camera` already supplies QR scanning with Expo Go support. A new library needs a sharper value proposition: normalized cross-platform results, scan-region geometry, robust deduplication, still-image scanning, lower-level controls, a smaller QR-only backend, better New Architecture integration, or a consistent system-scanner/custom-scanner API.

## 5. VisionCamera status

VisionCamera is active and has moved to a V5 architecture:

- AVFoundation on iOS and CameraX on Android.
- Nitro Modules for native objects and frame/output infrastructure.
- Barcode functionality separated into `react-native-vision-camera-barcode-scanner`.
- The barcode package uses ML Kit on both iOS and Android and offers a simple `CodeScanner`, a camera output, a frame processor plugin, and still-image scanning.

Sources:

- [VisionCamera getting started](https://visioncamera.margelo.com/docs)
- [VisionCamera barcode scanner](https://visioncamera.margelo.com/docs/barcode-scanner)
- [V5 barcode source documentation](https://github.com/mrousavy/react-native-vision-camera/blob/v5.0.11/docs/content/docs/barcode-scanner.mdx)

### Frame processors

Frame processors are appropriate when consumers need custom native processing, but they carry cost and complexity:

- Frames are large native buffers and should be processed by native plugins rather than copied into JS.
- V5 requires explicit disposal in low-level frame-output examples.
- Frame orientation is metadata by default. Physical buffer rotation is available but costs work; V5 exposes `enablePhysicalBufferRotation` for plugins that require upright, unmirrored buffers.  
  Source: [VisionCamera V5 frame documentation](https://github.com/mrousavy/react-native-vision-camera/blob/v5.0.9/docs/content/docs/a-frame.mdx)

### Decision for this library

Do not require VisionCamera unless the intended product is specifically an adapter/plugin for its ecosystem. A standalone scanner built directly on AVFoundation and CameraX has fewer transitive dependencies and owns its API. Conversely, if advanced frame processing is a core requirement, building an adapter for VisionCamera V5 may be more maintainable than creating a competing frame pipeline.

VisionCamera requires native compilation and therefore a custom Expo development client/EAS/native build rather than stock Expo Go. The same limitation will apply to this package.

## 6. Breaking changes and deprecations checklist

| Area | Change | Effect on QR library |
|---|---|---|
| React Native | New Architecture default in 0.76; mandatory in 0.82 | Fabric/Codegen support is mandatory for current RN |
| React Native 0.79 | Chrome remote JS debugging removed; deep imports discouraged | Test through RN DevTools; use public RN APIs only |
| React Native 0.84+ | Legacy native code removed progressively; Node 22.11+ | Do not rely on bridge/internal native classes |
| iOS | `AVCaptureVideoOrientation` deprecated in iOS 17 | Use `AVCaptureDevice.RotationCoordinator` with guarded fallback |
| Apple submissions | Privacy manifests/required reasons enforced from May 2024 | Audit native code and dependencies; supply accurate manifest metadata |
| Android | Camera1 deprecated | Build on CameraX |
| Android 14 | Camera foreground-service type/permission enforcement | Avoid background scanning; document service rules if exposed |
| Android 15 / Play | 16 KB native page-size requirement | Audit all native binaries and transitive SDKs |
| Expo SDK 52 | `expo-barcode-scanner` and `expo-camera/legacy` removed | Integrate/compare against modern `expo-camera` |
| Expo SDK 55+ | New Architecture-only | Third-party package must work without legacy fallback |
| VisionCamera V5 | Barcode scanner moved to separate package/Nitro APIs | Do not design against older built-in scanner assumptions |

## 7. Proposed public API characteristics

This is not an implementation specification, but research supports these API decisions:

1. `QRScannerView` as a Fabric component with typed props for `isActive`, camera position/device ID, torch, scan region, formats, and scan interval.
2. Emit a normalized result containing raw string, optional raw bytes/base64, format, timestamp, normalized corner points, and bounding box. Keep platform-specific fields in an explicitly named optional object.
3. Separate one-shot and continuous scanning behavior. Default to deduplicating repeated frames and let callers reset/resume.
4. Expose `requestCameraPermission()` and `getCameraPermissionStatus()` separately; never request on import or mount without caller intent.
5. Offer optional `scanImage(uri)` using Vision on iOS and ML Kit on Android.
6. Consider `launchSystemScanner()` backed by DataScanner (iOS 16+, supported devices) and Google Code Scanner (Android with Play services), with capability checks and clear fallback errors.
7. Expose torch only after capability discovery and report asynchronous enable failure.
8. Keep QR-only as the default detector configuration. Additional barcode formats can be opt-in.
9. Add an Expo config plugin but state that Expo Go cannot load the module.
10. Define explicit errors for permission denied, no camera, camera in use, unsupported scanner, model unavailable/downloading, session interrupted, and configuration failure.

## 8. Testing requirements derived from known issues

Minimum physical-device matrix:

- iPhone/iPad on iOS 15.x (AVFoundation path), iOS 16.x (DataScanner gating), iOS 17.x (rotation API transition), and current iOS.
- At least one older iPad and one current iPad, including landscape/multi-window tests.
- Android API 24 baseline, Android 13, 14, 15, and 16.
- GMS and non-GMS Android device/emulator behavior if using Play-services ML Kit.
- A 16 KB page-size Android 15+ environment.
- Front/back cameras, devices with and without torch, 90° and 180° rotations, app background/foreground, navigation mount/unmount, permission denial and Settings changes.
- QR codes at distance, low light, rotated, mirrored/front-camera, dense payloads, damaged codes, multiple codes, repeated same code, and scan-region boundaries.
- Expo development build with the config plugin; do not count Expo Go as package compatibility.

Performance criteria:

- Never queue stale frames indefinitely.
- Never emit full frame buffers to JavaScript.
- Close/release every frame and scanner object.
- Stop camera work when inactive.
- Measure startup-to-first-frame and first-decode latency on low-end devices.
- Avoid native camera resolution when lower analysis resolution is sufficient. Google’s iOS ML Kit guidance recommends specific practical resolutions such as 1280×720 and warns that 10+ MP frames add latency without accuracy benefit.  
  Source: [ML Kit Barcode Scanning for iOS](https://developers.google.com/ml-kit/vision/barcode-scanning/ios)

## 9. Licensing and distribution

### ZXing

ZXing is Apache License 2.0. Commercial use and redistribution are allowed, but redistribution must include the license and preserve applicable notices; modified files need prominent change notices. The license does not grant trademark rights.

Sources:

- [ZXing LICENSE](https://github.com/zxing/zxing/blob/master/LICENSE)
- [ZXing license FAQ](https://github.com/zxing/zxing/wiki/License-Questions)

If bundling or vendoring ZXing:

- Include its license/NOTICE obligations in the npm package and generated app notices as applicable.
- State whether the dependency is source, Maven/CocoaPods, or prebuilt binary.
- Do not present ZXing branding or clone the Barcode Scanner app UI in a confusing way.
- Audit the exact port. “ZXing” ports can have different maintenance state and packaging from the upstream Java project.

### ML Kit

ML Kit is not an Apache/MIT component. Its APIs are governed by Google’s ML Kit Terms and incorporated Google API terms. Models may not be reverse-engineered or extracted. Processing is on-device, but the SDK can contact Google and sends performance/utilization metrics; application publishers are responsible for legally required user disclosures.

Source: [ML Kit Terms & Privacy, modified May 14, 2025](https://developers.google.com/ml-kit/terms)

Key distribution implications:

- A permissively licensed React Native wrapper can call ML Kit, but must not imply that the ML Kit binary/model is open source.
- F-Droid/FOSS-only distribution and non-GMS Android support may be incompatible with the Play-services variant and can be problematic even with bundled proprietary ML Kit.
- A ZXing or other open-source backend may be needed for a genuinely fully open-source distribution path.
- Do not vendor or redistribute ML Kit artifacts outside Google’s supported dependency mechanisms without legal review.

This report is technical research, not legal advice.

## 10. npm naming conflict

The name **`react-native-qr` is taken**.

Registry result as of 2026-07-16:

- Package: [`react-native-qr`](https://www.npmjs.com/package/react-native-qr)
- Registry metadata: [registry.npmjs.org/react-native-qr](https://registry.npmjs.org/react-native-qr)
- Current version observed: **2.0.1**
- Published: 2025-07-21
- Purpose: native QR **generation**, not a camera scanner
- License: MIT
- Repository: [orkunkarakus/react-native-qr](https://github.com/orkunkarakus/react-native-qr)

The package’s existence means this project cannot publish under that unscoped name unless ownership is legitimately transferred. Similar names also create user confusion with established packages such as `react-native-qrcode-svg`, `rn-qr-generator`, and `react-native-qr-generator`.

Recommended naming approach:

1. Prefer an organization scope, for example `@<org>/react-native-qr`, `@<org>/qr-scanner`, or `@<org>/react-native-qr-scanner`.
2. If an unscoped package is important, choose a distinct descriptive name and verify it directly against the npm registry immediately before publication.
3. Include “scanner” if scanning is the primary capability; the occupied package is a generator, so `react-native-qr` is also semantically ambiguous.
4. Do not choose punctuation-only or typo-like variants. npm advises names to be unique, descriptive, and not confusingly similar; scopes are the standard namespace solution.

Sources:

- [npm package name guidelines](https://docs.npmjs.com/package-name-guidelines/)
- [npm scopes](https://docs.npmjs.com/about-scopes/)

Candidate directions to check at publication time:

- `@<org>/react-native-qr`
- `@<org>/qr-scanner`
- `@<org>/react-native-code-scanner`
- `react-native-qr-scan-kit`
- `react-native-qr-scanner-next`

No candidate above is claimed available; registry availability can change at any moment.

## 11. Top actionable architecture/API findings

1. Build the preview as a Fabric Native Component; treat TurboModules as supporting services, not as the camera-frame transport.
2. Support New Architecture natively from day one. RN 0.82+ and Expo SDK 55+ cannot disable it.
3. Use AVFoundation metadata output on iOS and CameraX + ML Kit Analyzer on Android for a custom scanner.
4. Add optional system-scanner APIs: VisionKit DataScanner and Google Code Scanner, guarded by runtime capability.
5. Keep frames entirely native and emit normalized results only.
6. Use iOS 15.1 and Android API 24 as the RN 0.79+ library floor; availability-gate newer APIs.
7. Use `AVCaptureDevice.RotationCoordinator` on iOS 17+ and CameraX target-rotation updates/coordinate transforms on Android.
8. Make scanner engines/build weight optional where possible and document ML Kit bundled vs Play-services tradeoffs.
9. Ship an Expo config plugin, but require a development/native build; stock Expo Go cannot include this third-party module.
10. Choose a new npm name or scope because `react-native-qr` is occupied.

## Agent Status

**Status:** Complete  
**Date:** 2026-07-16

Completed current web research across official React Native, Apple, Android, Google ML Kit, Expo, VisionCamera, npm, and relevant issue trackers. The decisive findings are that current React Native and Expo are New Architecture-only, the native custom-scanner baseline should be AVFoundation plus CameraX/ML Kit, 16 KB Android compatibility and modern iOS rotation handling are release blockers, ML Kit has proprietary terms/privacy-disclosure implications, physical-device testing is mandatory, and the intended npm name is already occupied.
