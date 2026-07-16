# Native Platform Implementation Plan — `react-native-qr`

> **Agent:** Agent 5 — Native Platform Expert  
> **Date:** 2026-07-16  
> **Scope:** iOS and Android scanning architecture; implementation plan only  
> **Code changes:** None. No files under `src/` were modified.

## Executive decision

Choose **Option A: adapter-only for v1**:

- VisionCamera V5 plus its first-party barcode-scanner package for high-performance bare React Native and Expo development builds.
- `expo-camera` for Expo Go and Expo-first applications.
- A provider-neutral TypeScript layer for normalized results, permission state, one-shot/continuous policy, duplicate suppression, errors, and lifecycle intent.

Do not own a camera preview, capture session, native frame pipeline, Fabric component, or ML Kit dependency in v1. VisionCamera and Expo already solve the difficult camera/device matrix; recreating it would turn a QR library into a second camera library. The v1 product advantage should be a coherent scan-and-generate API and reliable one-shot behavior, not a new camera implementation.

Option B remains technically viable when one of these conditions is demonstrated:

1. Provider limitations prevent a required scan-region, geometry, still-image, binary-result, or GMS-less feature.
2. Provider version coupling or binary size is materially worse than an owned QR-only implementation.
3. The project has maintainers and a physical-device lab sufficient to own camera lifecycle, orientation, overlays, and vendor failures for years.

The options are not equivalent in scope. Option A is a QR orchestration product; Option B is a camera product plus a QR product.

## Architecture options

### Option A — adapter-only

Package-owned responsibilities:

- Public provider-neutral scan contracts.
- Explicit adapter subpaths so optional peers never load from the root entry.
- Result normalization, including declared coordinate spaces.
- One-shot/continuous policy, cooldown, deduplication, and callback throttling.
- Mapping provider errors into stable library errors without discarding the original cause.
- Capability reporting for torch, device selection, still-image decode, regions, and geometry.
- Screen-focus and app-state intent supplied to the provider.
- Setup diagnostics for missing or incompatible peers.

Provider-owned responsibilities:

- Native permission APIs and manifests configured by the application/provider.
- Camera device discovery and session ownership.
- Preview, focus, exposure, frame acquisition, orientation, and torch.
- Native decode pipeline, frame disposal, and memory pressure.
- Native-to-preview coordinate transforms where the provider supports them.

The VisionCamera and Expo adapters must normalize only semantics that can be made truthful. Features absent from a provider return `unsupported`; they must not be simulated with misleading behavior.

### Option B — owned Fabric scanner

This option would add:

- A Codegen Fabric native component for the preview and scanner props/events.
- Swift AVFoundation implementation on iOS.
- Kotlin CameraX plus ML Kit implementation on Android.
- A Codegen TurboModule for permission queries/requests and still-image decode.
- Native build configuration, CocoaPods/Gradle dependency policy, privacy metadata, and an Expo config plugin.
- A permanent device-compatibility and regression-testing obligation.

It gives tighter control over QR-only tuning and dependency policy, but duplicates provider infrastructure and cannot run in stock Expo Go.

## Recommended v1 package boundary

Suggested conceptual entries:

```text
react-native-qr
├── ./scan                  provider-neutral state and result contracts
├── ./scan/vision-camera    optional VisionCamera V5 adapter
└── ./scan/expo-camera      optional expo-camera adapter
```

The root entry must not import either camera provider. Both camera packages should be optional peers, tested in separate integration applications. Pin and publish a tested VisionCamera/barcode-plugin/Nitro compatibility matrix; semver ranges alone are not enough for native peers.

Only small immutable result objects cross to the React JS thread. No camera frames, luminance planes, images, or per-frame intermediate detections cross the React Native boundary.

## iOS plan

### Recommended Option A implementation

#### VisionCamera adapter

- Target VisionCamera V5 and the first-party `react-native-vision-camera-barcode-scanner`; do not support V4-only community plugin APIs under the same adapter.
- Use the provider's simple code-scanner view/output for ordinary live scanning. Frame processors are an advanced opt-in, not the default.
- Configure QR only by default.
- Drive provider activation from all three conditions: component mounted, navigation screen focused, and app state active.
- Map provider code objects to normalized values, bounds, corner points, timestamp, and provider identifier. Declare whether coordinates are normalized image coordinates or preview-view points.
- Preserve provider-native data in a namespaced optional field only when it cannot be normalized safely.
- Prefer provider still-image scanning when its first-party scanner exposes it. Keep it in the VisionCamera adapter subpath because it requires native peers.

#### Expo Camera adapter

- Render modern `CameraView`, use `barcodeScannerSettings` restricted to QR, and consume `onBarcodeScanned`.
- Work in Expo Go without introducing package-owned native code.
- Normalize Expo's platform-dependent corner ordering and coordinate shape only after tests establish a stable transform. If bounds semantics cannot be established for a platform/SDK, omit them rather than guess.
- Use current `expo-camera` still-image scanning APIs only where documented and tested. Report capability by platform/SDK; do not promise identical live and still-image metadata.
- Let Expo's own config plugin own camera and barcode-scanner build flags.

#### Permissions

- Never request permission on package import.
- Expose adapter-level `getPermissionStatus` and `requestPermission`, returning a common coarse state plus the provider's original state.
- Normalize at least `notDetermined`, `granted`, `denied`, `restricted`, and `unavailable`; retain whether the user can be prompted again.
- Require the host application to provide a meaningful `NSCameraUsageDescription`. QR scanning does not require microphone access, so the package must not add microphone permission.
- After denial, return an actionable Settings path/intent signal; do not repeatedly prompt.
- Re-check on foreground because authorization can change in Settings.

#### Lifecycle and backgrounding

- Set the camera inactive before or as the app enters background and when navigation focus is lost.
- Pause scanning immediately after one-shot success while the camera UI is being dismissed.
- On foreground, re-check permission and device availability before reactivation.
- Surface interruptions and runtime/session failures where providers expose them. A background transition is a normal state change, not an error.
- Avoid rapid mount/unmount loops; keep the provider view mounted and toggle activation when navigation patterns make this practical.

#### Orientation and coordinates

For Option A, provider native code owns sensor/preview orientation. The adapter must not apply an independent JS rotation to provider points unless the provider contract explicitly requires it. Test portrait, both landscapes, 180-degree rotation, iPad multi-window, front-camera mirroring, and external-camera cases.

For any future owned implementation:

- On iOS 17+, create `AVCaptureDevice.RotationCoordinator` for the selected device and preview layer.
- Observe `videoRotationAngleForHorizonLevelPreview` and apply the corresponding supported rotation angle to the preview connection; use the capture angle for analyzed output when needed.
- Do not build new orientation logic around deprecated `AVCaptureVideoOrientation`.
- Supporting the RN 0.79 floor (iOS 15.1) still requires a guarded pre-iOS-17 compatibility implementation because `RotationCoordinator` does not exist there. Keep that implementation private and remove it when the deployment floor reaches iOS 17; do not expose legacy orientation enums in the public API.
- Convert metadata coordinates through `AVCaptureVideoPreviewLayer` conversion APIs after accounting for aspect-fill cropping, mirroring, and region of interest. Return an explicit coordinate-space tag.

#### Torch and cameras

- Expose `torchAvailable` independently from requested torch state.
- Treat enablement as asynchronous and fallible. A requested `on` state can fail after a device/session change.
- Turn torch off when inactive, backgrounded, permission is lost, or the active device changes.
- Default to one back camera selected by the provider. Expose provider device ID/position as an advanced escape hatch.
- Do not advertise simultaneous cameras. Multi-cam support is hardware- and provider-specific and competes for capture resources.

#### Regions, bounds, and multiple codes

- Define scan region in normalized preview coordinates (`x`, `y`, `width`, `height`, each 0–1), independent of density.
- A provider region that only clips callbacks is not a performance region of interest; capability metadata must distinguish `nativeAnalysisRegion` from `resultFilterOnly`.
- Normalize corners into deterministic clockwise order with a documented origin only after provider/platform validation.
- Return all QR detections from a frame when the provider supports them, then apply policy in the orchestration layer. One-shot mode deterministically chooses the highest-confidence/most central result only if such data exists; otherwise preserve provider order and document it.
- Never infer absent corners from a bounding rectangle. Bounds may be derived from valid corners, with that fact declared.

### Option B iOS implementation

#### Native view and session

- Implement a Codegen Fabric component backed by a Swift `UIView`.
- Own one `AVCaptureSession`, `AVCaptureVideoPreviewLayer`, selected `AVCaptureDeviceInput`, and `AVCaptureMetadataOutput`.
- Restrict metadata types to `.qr`. Set `rectOfInterest` when a native scan region is supplied.
- Perform session discovery, configuration, `startRunning`, and `stopRunning` on a dedicated serial session queue. Keep view/layer mutation and Fabric prop application on the main thread.
- Serialize every `beginConfiguration`/`commitConfiguration` sequence. Do not modify inputs/outputs concurrently with session start/stop.
- Receive metadata callbacks on a dedicated serial delegate queue and emit only compact normalized events.
- Observe session interruption, interruption-ended, runtime-error, device-disconnect, and application lifecycle notifications. Recover only when the view is still active and authorized.

`AVCaptureMetadataOutput` is preferable for QR-only live scanning: it is built in, adds no model, and returns machine-readable code geometry. Do not run Vision on every frame in parallel. A measured device-specific fallback may switch to `AVCaptureVideoDataOutput` plus Vision, but must not double-process the stream by default.

#### Still-image decode

- Implement `scanImage(uri/options)` as an async TurboModule operation backed by `VNDetectBarcodesRequest` restricted to QR.
- Decode off the main thread, honor image EXIF orientation, bound decoded pixel dimensions, and downsample large images before Vision processing.
- Return all observations with raw payload/string and normalized image-space geometry available from Vision.
- Provide cancellation and a maximum input-size/pixel-count guard.
- Do not request camera permission for decoding an app-readable image URI. Photo-library permission is a host concern only when the library itself presents a picker, which v1 should not do.

#### Memory and performance

- Metadata-output live scanning avoids retaining full video frames and should be the default.
- Use autorelease pools around repeated native callback work where profiling shows temporary Objective-C allocation pressure.
- Never cache preview images or code objects beyond normalization.
- For Vision still images, release `CGImage`/`CIImage` intermediates promptly and cap concurrent decode operations.
- Deduplicate before dispatching to React and stop scanning after a one-shot result.

## Android plan

### Recommended Option A implementation

#### VisionCamera adapter

- Use VisionCamera V5 plus its first-party barcode scanner, configured for QR only.
- Prefer the simple scanner/output API. Use frame-processor APIs only for advanced composition and keep their worklet/image dependencies isolated.
- Never call frame-to-RGB or expose a frame buffer to React. Preserve YUV and provider-owned disposal behavior.
- If advanced low-level output is used, dispose each frame on every path and use async latest-work semantics that drop frames while busy.
- Delegate CameraX binding, image rotation, analyzer lifetime, and preview transform to VisionCamera.

#### Expo Camera adapter

- Use `CameraView`, QR-only barcode settings, and `onBarcodeScanned`.
- Treat corner and bounds metadata as SDK/platform capabilities, not guaranteed fields.
- Verify the Expo SDK's native scanner enablement in an actual Expo Go build and in a prebuilt development build.
- Use provider still-image decode only where current Expo APIs document support; capability-gate platform differences.

#### Permissions

- Custom camera scanning requires `android.permission.CAMERA` and a runtime request.
- Do not request permission on import or automatically on mount without caller intent.
- Re-check on every scanner entry and foreground transition because permissions can be auto-reset.
- Distinguish denied, denied-without-further-prompt, unavailable/no-camera, and granted-but-no-frames. The latter can result from Android's global camera privacy toggle or another app holding resources.
- A normal foreground Activity scanner needs no camera foreground service. The package must not add `FOREGROUND_SERVICE_CAMERA` or a service declaration.

#### Lifecycle and backgrounding

- Activate only while the view is mounted, the screen is focused, the React Native app is active, and permission is granted.
- Pause before `onHostPause`/background, release or unbind according to provider behavior, and reacquire on resume only after capability checks.
- Do not scan from background. Android while-in-use and foreground-service restrictions make this both risky and unnecessary for v1.
- Handle device disconnect, camera-in-use, service failure, privacy-toggle blocking, and Activity recreation as recoverable state transitions where possible.

#### Orientation and coordinates

- Trust the provider's CameraX transform for Option A; avoid a second JS sensor-rotation calculation.
- Verify 90°, 180°, and 270° rotations, foldables, tablets, split-screen, locked orientation, and front-camera mirroring.
- For an owned implementation, update `ImageAnalysis.targetRotation` when display rotation changes even if the Activity is not recreated.
- Use `ImageProxy.imageInfo.rotationDegrees` for analysis interpretation and `MlKitAnalyzer`/CameraX transforms into `PreviewView` coordinates. Do not hand-roll sensor-to-view matrices unless a missing CameraX capability is proven.

#### Torch and cameras

- Query capability through provider camera info before enabling torch.
- Report asynchronous torch failures and reset state when the camera changes or unbinds.
- Default to a rear-facing camera. Device ID/lens selection is an advanced provider option.
- Do not promise concurrent cameras. CameraX concurrent-camera combinations are hardware-specific and add no normal QR benefit.

### Option B Android implementation

#### Native view and camera

- Implement a Codegen Fabric component backed by a Kotlin view containing `PreviewView`.
- Bind CameraX `Preview` and `ImageAnalysis` to a lifecycle owner explicitly associated with the React host/view.
- Use `ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST`.
- Analyze on a bounded single-thread executor; ML Kit tasks complete asynchronously.
- Restrict `BarcodeScannerOptions` to `FORMAT_QR_CODE`.
- Prefer `MlKitAnalyzer` with `COORDINATE_SYSTEM_VIEW_REFERENCED` so output geometry is transformed for `PreviewView`.
- Guarantee `ImageProxy.close()` exactly once on success, empty result, cancellation, and failure. Close the ML Kit scanner and shut down owned executors on detach/invalidation.
- Unbind only this view's use cases; do not indiscriminately call global `unbindAll()` when the host may use other CameraX features.

#### ML Kit packaging policy

Two Android artifacts have materially different product behavior:

- **Bundled model:** roughly 2.4 MB app-size increase, available immediately and offline, independent of a first-use Play Services model download.
- **Unbundled Play Services model:** roughly 200 KB app impact, but model download/readiness can delay first scan and it requires suitable Google Play services.

For an owned Option B scanner, choose the **bundled model as the default** because a scanner's primary contract is immediate first use. Offer the unbundled artifact only as an explicit build-time flavor/config-plugin option with a `modelDownloading`/`modelUnavailable` state and install-time model request.

Neither Google Code Scanner nor unbundled ML Kit is a GMS-less solution. Bundled ML Kit avoids the Play Services download dependency but remains a proprietary Google SDK and may still be unsuitable for F-Droid/FOSS-only policies. If GMS-less/FOSS distribution is a v1 requirement, ML Kit is the wrong universal backend: evaluate a separately packaged ZXing-C++ or ZXing Java adapter, with its own accuracy, binary-size, license-notice, and 16 KB-page testing. Do not silently fall back between engines because result metadata and accuracy differ.

#### Still-image decode

- Implement `scanImage(uri/options)` in a TurboModule using `InputImage` plus the same QR-only scanner.
- Resolve only app-readable URI schemes through controlled React Native/Android content APIs; do not accept arbitrary filesystem paths as trusted.
- Read EXIF rotation, downsample large bitmaps, impose byte/pixel limits, and avoid materializing multiple full-resolution bitmap copies.
- Run decode off the main thread, cap concurrency, support cancellation, and close image streams in all paths.
- Camera permission is not required for app-readable still images. Media permission is the host's responsibility when selecting user media; the library should not present a picker.

#### Memory and performance

- Keep YUV frames native and avoid `Bitmap` conversion in live scanning.
- Limit analysis resolution to what QR reliability needs; begin around a 1280×720-class stream and benchmark dense/distant codes before increasing it.
- Keep only the latest frame and never queue ML Kit tasks without bounds. If an analysis is active, drop/close the incoming frame according to the chosen analyzer contract.
- Reuse one barcode scanner per active view/session and close it deterministically.
- Deduplicate native frame-level repeats before emitting to JS where practical; retain the TypeScript policy layer as the source of user-configurable cooldown behavior.
- Measure startup-to-first-frame, first-decode latency, analyzer duration, dropped frames, CPU, thermal behavior, and peak memory on low-end Android.

## Cross-platform result and policy contract

Recommended result shape:

```ts
type ScanResult = {
  value?: string;
  rawBytes?: Uint8Array;
  format: 'qr';
  bounds?: { x: number; y: number; width: number; height: number };
  cornerPoints?: ReadonlyArray<{ x: number; y: number }>;
  coordinateSpace?: 'normalizedImage' | 'previewPoints';
  timestamp: number;
  provider: 'vision-camera' | 'expo-camera' | 'native';
  native?: unknown;
};
```

This is conceptual, not a source-code instruction. `value` and `rawBytes` must remain distinct: decoded QR bytes are not guaranteed to be valid UTF-8. Provider APIs may not expose exact raw bytes, ECI, version, or ECC; fields must be optional rather than fabricated.

Policy requirements:

- QR-only by default.
- One-shot mode atomically accepts one result and deactivates analysis.
- Continuous mode deduplicates by raw bytes plus format when available, otherwise exact value plus format.
- Dedupe uses a bounded time/entry cache.
- Scan-region filtering occurs in the result's declared coordinate space.
- Decoded content is untrusted. Never auto-open a URL, join Wi-Fi, import a contact, or initiate payment.

## Errors and recovery

Use stable categories with provider/native causes attached:

- `permission_not_determined`
- `permission_denied`
- `permission_restricted`
- `camera_unavailable`
- `camera_in_use`
- `camera_disabled`
- `configuration_failed`
- `session_interrupted`
- `model_downloading`
- `model_unavailable`
- `unsupported_feature`
- `invalid_region`
- `image_unreadable`
- `image_too_large`
- `decode_failed`
- `provider_missing`
- `provider_incompatible`
- `unknown_native_error`

Rules:

- Permission denial and unsupported capability are not retry loops.
- Session interruption and transient camera-in-use failures may be retried only after lifecycle/resource state changes.
- Empty detection is normal and must not emit an error per frame.
- Preserve provider error code/message for diagnostics but keep public control flow based on stable categories.
- Do not include decoded payloads, image URIs, Wi-Fi credentials, OTP secrets, or payment data in logs.

## Expo implications

### Expo Go

- Pure generation and the `expo-camera` adapter can run in Expo Go.
- The VisionCamera adapter cannot run in Expo Go.
- An owned Option B Fabric/TurboModule implementation cannot run in Expo Go.
- Root imports must remain safe when optional native peers are absent.

### Development builds and production builds

- VisionCamera works through a native/development build with its peer setup and provider config.
- Option A should not ship a redundant config plugin merely to wrap provider plugins. Document the provider's required configuration and rebuild requirement.
- Option B requires an idempotent Expo config plugin for `NSCameraUsageDescription`, Android camera permission, optional ML Kit flavor, and native module integration. Users must run prebuild/rebuild; JavaScript reload is insufficient.
- Never directly edit generated Expo `ios/` or `android/` projects as the package's installation strategy.

## Privacy and store requirements

### Apple

- The host app must provide a purpose-specific `NSCameraUsageDescription`.
- Do not add microphone usage text or audio capture.
- Audit all package and transitive native SDK use against Apple's current privacy-manifest and required-reason API rules.
- Camera access is governed by the usage-description permission; it should not be falsely listed as a required-reason API merely because it is privacy-sensitive.
- If the package ships native code in Option B, include an accurate `PrivacyInfo.xcprivacy` for APIs/data actually used. An empty or copied manifest is worse than a reviewed declaration.
- For ML Kit through VisionCamera or an owned future iOS backend, document Google's on-device processing, possible service/model/metrics communication, and the app publisher's disclosure responsibility.

### Google Play

- Declare only `android.permission.CAMERA` for a foreground embedded scanner.
- Complete Play Console Data safety declarations based on actual app/provider behavior. The library cannot make declarations for the host app.
- Document ML Kit's proprietary terms and telemetry/network implications; do not describe it as open source.
- Target-SDK compliance follows the host app and current Play deadlines.
- Validate all transitive native libraries for Android 15+ 16 KB page-size support. Kotlin/CameraX code is low risk, but VisionCamera Nitro/C++ dependencies and any ZXing-C++ fallback require explicit verification.
- Do not add background camera or foreground-service permissions in v1.

## Platform minimums and test gates

Base package support:

- React Native **0.79+**, New Architecture as the supported native configuration.
- iOS **15.1+**, inherited from the RN 0.79-era platform baseline.
- Android **API 24+**, inherited from the RN 0.79-era platform baseline.

Provider constraints can be higher:

- The researched VisionCamera V5 first-party barcode path currently carries an approximately **iOS 15.5** minimum through its ML Kit dependency; pin and verify the exact release before publishing.
- Current Expo SDKs can impose higher app minimums (for example, Expo SDK 56 uses iOS 16.4). State Expo compatibility by tested SDK, not by the core package floor.
- Option B with AVFoundation/CameraX can retain iOS 15.1/API 24, while availability-gating iOS 17 `RotationCoordinator`.

Release-blocking physical-device tests:

- iOS 15.x baseline, iOS 17 rotation transition, current iOS, older/current iPad, landscape, multi-window, and front-camera mirroring.
- Android API 24 baseline and current Android, low-end device, tablet/foldable, 180-degree rotation, privacy camera toggle, with/without torch, and Activity recreation.
- GMS and GMS-less behavior for every claimed Android backend.
- Android 15+ 16 KB page-size environment for all native dependencies.
- Permission grant/deny/restricted/Settings change, background/foreground, navigation focus, mount/unmount, interruption, and camera-in-use.
- Small/dense, rotated, damaged, low-light, reflective, distant, multiple, repeated, and scan-region-edge QR codes.
- Expo Go for the Expo adapter; Expo development builds for Expo and VisionCamera paths.

## What changes if Option B is chosen

Compared with the recommended adapter path:

1. Add a Fabric scanner view and TurboModule; package installation now always requires a native build for native scanning.
2. Expo Go scanning through the package is lost unless the separate Expo adapter is retained alongside the owned scanner.
3. The package becomes responsible for permission manifests, native lifecycle, rotation, device selection, torch failures, geometry, and session recovery.
4. iOS live decode uses AVFoundation metadata output; still images use Vision.
5. Android uses CameraX latest-frame analysis plus ML Kit, with an explicit bundled/unbundled dependency policy.
6. The package must maintain an Expo config plugin and native compatibility across RN, Xcode/iOS, AGP/Kotlin/CameraX, ML Kit, and OEM devices.
7. Binary-size, privacy, ML Kit terms, Play Services readiness, GMS-less support, and 16 KB-page compatibility become package-owned release concerns.
8. The device test matrix becomes a hard release gate, not primarily a provider integration test.

If B is selected despite these costs, keep the Expo Camera and VisionCamera adapters as optional alternatives rather than pretending the native view can replace Expo Go or advanced VisionCamera use cases.

## Risks and mitigations

### Option A risks

- **Provider version coupling:** maintain a tested peer matrix and isolate adapters.
- **Uneven feature metadata:** capability-gate fields; never synthesize false parity.
- **VisionCamera dependency weight/setup:** keep it optional and provide Expo Camera as the low-friction path.
- **Provider regressions:** integration apps and physical-device CI/manual release gates.
- **Still-image inconsistency:** provider-specific capabilities now; consider a later isolated native-image module.
- **GMS-less/FOSS policy:** document the actual provider backend; evaluate an explicit ZXing adapter only when required.

### Option B risks

- **Camera lifecycle/OEM defects:** substantial device matrix, serialized ownership, deterministic teardown.
- **Coordinate/orientation errors:** platform transform APIs, RotationCoordinator, and golden overlay tests.
- **Frame leaks/stalls:** latest-frame backpressure and guaranteed image closure.
- **Binary/privacy burden:** explicit ML Kit build policy, manifests, notices, and dependency audits.
- **Maintenance capacity:** assign native owners and support windows before implementation.
- **Expo incompatibility:** retain the Expo adapter or accept no Expo Go support.

## Final recommendation

Ship **Option A in v1**. It aligns with the architecture and market research: VisionCamera V5 is the high-performance native path, Expo Camera supplies Expo Go, and `react-native-qr` should own the ergonomic QR policy and normalized API rather than duplicate camera infrastructure.

Revisit Option B only after shipping and measuring concrete provider blockers. Still-image parity, exact raw bytes/ECI metadata, true native region-of-interest behavior, and a required GMS-less backend are legitimate reasons to reconsider; generalized desire for “more control” is not sufficient.

## Agent Status

**Complete.** Both adapter-only and owned-Fabric designs were evaluated. The recommended v1 path is Option A with isolated VisionCamera V5 and Expo Camera adapters, provider-neutral lifecycle/result policy, no package-owned camera view, and no native code added. The alternative Swift AVFoundation and Kotlin CameraX/ML Kit implementation plan, platform constraints, privacy/store obligations, and release test gates are documented above.
