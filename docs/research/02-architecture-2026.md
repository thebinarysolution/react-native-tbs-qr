# Architecture Recommendation 2026 — `react-native-qr`

> **Agent:** Agent 2 — Modern Architecture Research  
> **Date:** 2026-07-16  
> **Scope:** Production architecture for React Native 0.79+ across generation, scanning, Expo, web, and desktop.  
> **Status:** Research and recommendation only; no source code was modified.

---

## 1. Executive decision

Build `react-native-qr` as **one package with a zero-runtime-dependency TypeScript core and explicit adapter subpath exports**. Do not build or own a camera view in the first production architecture.

The recommended product is:

1. A standards-correct pure TypeScript QR encoder that produces an immutable module matrix.
2. A dependency-free SVG-string / data-URI renderer as the universal default.
3. Optional renderers for `react-native-svg` and React Native Skia, imported only from dedicated subpaths.
4. A small scanner orchestration layer that normalizes results, lifecycle, deduplication, one-shot behavior, regions, and errors.
5. Optional camera-provider adapters:
   - VisionCamera V5 + its first-party barcode scanner for high-performance bare/dev-build apps.
   - `expo-camera` for Expo-first apps and Expo Go.
   - Browser `BarcodeDetector` with feature detection, plus an explicitly optional fallback decoder.
6. No custom Fabric component, TurboModule, or direct JSI binding in v1. VisionCamera already owns the high-bandwidth JSI/native frame path; duplicating it would add substantial maintenance without improving the public API.

This is New-Architecture-first and compatible with React Native 0.79+, while avoiding a native ABI surface in the package's core. If native still-image decoding or native bitmap export later becomes a measured requirement, add a Codegen TurboModule behind a separate subpath; do not make it part of generation or camera scanning by default.

---

## 2. Why this is the right 2026 boundary

React Native's New Architecture has been the default since 0.76. It replaces the serialized bridge with JSI-based interop and introduces TurboModules and the Fabric renderer. React Native 0.79 specifically improved Swift-compatible native module registration through Codegen's `modulesProvider`. By Expo SDK 55 / React Native 0.83, Expo reports that New Architecture is mandatory; Expo also notes that React Native removed the disable option beginning with 0.82.

That direction does **not** mean every library should write C++ or expose JSI objects. A QR matrix is small, generation is not frame-rate-sensitive, and scan results are small event payloads. Native/JSI belongs where the large data lives: inside the camera and decoder pipeline. VisionCamera already implements that boundary.

The architecture should therefore optimize for:

- no frame buffers crossing into the React JS thread;
- no duplicate camera lifecycle implementation;
- no unconditional ML Kit, Skia, SVG, worklet, or Expo dependency;
- stable normalized APIs above replaceable providers;
- provider imports that cannot break consumers who did not install that provider;
- generation that works in React Native, Expo Go, web, Node-like tooling, and desktop.

---

## 3. Layer diagram

```mermaid
flowchart TB
  APP[Application UI]

  subgraph PKG["react-native-qr — one npm package / one repo"]
    API[Public typed contracts<br/>QR value, matrix, ScanResult, errors]
    ORCH[Scanner orchestration<br/>one-shot, dedupe, throttle, lifecycle]
    CORE[Pure TypeScript QR core<br/>encode, ECC, mask, matrix]
    SVG[Default renderer<br/>SVG string / data URI]
    RNSVG[Optional react-native-svg renderer]
    SKIA[Optional Skia renderer]
    VC[VisionCamera adapter]
    EXPO[expo-camera adapter]
    WEB[Web BarcodeDetector adapter]
  end

  subgraph PROVIDERS["Optional provider/runtime layer"]
    VCV5[VisionCamera V5 + barcode plugin<br/>Nitro/JSI native frame pipeline]
    EXPOCAM[Expo CameraView]
    BROWSER[Browser camera + BarcodeDetector]
    FALLBACK[Optional WASM/JS decoder fallback]
  end

  subgraph NATIVE["Provider-owned platform implementations"]
    APPLE[Apple scanning<br/>ML Kit / AVFoundation / Vision]
    ANDROID[Android scanning<br/>CameraX / ML Kit]
    SYSUI[Platform-managed scanner UI<br/>future optional adapter]
  end

  APP --> API
  APP --> ORCH
  APP --> CORE
  CORE --> SVG
  CORE -. optional .-> RNSVG
  CORE -. optional .-> SKIA
  ORCH -. provider .-> VC
  ORCH -. provider .-> EXPO
  ORCH -. provider .-> WEB
  VC --> VCV5
  EXPO --> EXPOCAM
  WEB --> BROWSER
  WEB -. unsupported browser .-> FALLBACK
  VCV5 --> APPLE
  VCV5 --> ANDROID
  EXPOCAM --> APPLE
  EXPOCAM --> ANDROID
  ORCH -. future .-> SYSUI
```

The dashed edges are optional and must be isolated by package subpath exports.

---

## 4. Package shape: one package, strong internal boundaries

Do **not** create `@scope/qr-core`, `@scope/qr-scan`, and `@scope/qr-generate` repositories now. The workspace's one-folder/one-repository rule and the small shared type surface make multiple repositories costly: synchronized releases, compatibility matrices, duplicated CI, and confusing installation outweigh independent versioning.

Use one package with subpath exports:

```text
react-native-qr
├── .                 # stable core types, generation, universal SVG output
├── ./generate        # generation-only API
├── ./render/svg      # dependency-free SVG string/data URI
├── ./render/rn-svg   # requires react-native-svg
├── ./render/skia     # requires @shopify/react-native-skia
├── ./scan            # provider-neutral scan state/orchestration
├── ./scan/vision-camera
├── ./scan/expo-camera
└── ./scan/web
```

Rules for these boundaries:

- The root entry must never import a camera package, Skia, Expo, or `react-native-svg`.
- Each adapter imports its optional peer only inside that adapter's module graph.
- Metro-compatible `exports`, `react-native`, browser, ESM, CJS (only while needed), and types conditions must be tested. Metro 0.82 in RN 0.79 made package exports stable, but consumers still have older tooling edge cases.
- Shared contracts live in provider-neutral modules and use plain serializable values.
- Avoid a service-locator singleton. Accept an adapter explicitly or expose provider-specific hooks/components from provider subpaths.
- If package size eventually becomes a real problem, split npm artifacts inside the same repository first. Separate repositories are not justified.

---

## 5. What runs where

### JavaScript / TypeScript

- QR payload normalization and validation.
- QR encoding: mode selection, error-correction codewords, masking, scoring, and module matrix construction.
- SVG path/string generation and data URI creation.
- Public hooks and provider-neutral scanner state machine.
- Result normalization into one stable `ScanResult` shape.
- One-shot scanning, duplicate suppression, cooldown, pause/resume policy, and app-facing callbacks.
- Capability detection and actionable setup errors.
- Web camera orchestration and `BarcodeDetector` feature detection.

### Native/provider runtime

- Camera permission prompts and camera session ownership.
- Frame acquisition, autofocus, exposure, torch, orientation, pixel formats, and frame disposal.
- Barcode detection and coordinate conversion.
- Apple decoding through provider-selected ML Kit, AVFoundation metadata output, or Vision.
- Android decoding through CameraX image analysis and ML Kit.
- Worklet/JSI/Nitro execution used by VisionCamera and its scanner plugin.

### React JS thread

Only normalized scan events should reach the normal React JS thread. Never send YUV/RGB frame buffers, per-pixel arrays, or every-frame intermediate detections through React state.

---

## 6. New Architecture, Fabric, TurboModules, and JSI

### New Architecture requirement

- Set the support floor to **React Native 0.79** as requested.
- Treat New Architecture as the supported production configuration.
- Do not invest in a legacy-bridge implementation. It has a shrinking lifetime and is already unavailable in newer React Native lines.
- CI should test the oldest supported RN minor and a current RN minor, both with Hermes and New Architecture enabled.
- Document that provider minimums may be stricter than the package core minimum. VisionCamera V5 and its barcode plugin must be version-matched and tested as a set.

### Fabric

Fabric is needed for custom native views. The recommendation intentionally has no custom native QR camera view, so **no package-owned Fabric component is needed**.

Generation can use ordinary React Native primitives, an SVG data URI rendered by `Image`, or optional third-party Fabric-compatible renderers. If a future native camera view is approved, it must be a Codegen Fabric component rather than a legacy view manager.

### TurboModules

No TurboModule is justified for v1:

- generation is appropriately fast in JS;
- camera providers already expose native scanning;
- scanner events are low-volume;
- adding native code harms Expo Go and desktop portability.

A future `./native-image` subpath may use a Codegen TurboModule for:

- decoding a still image without a camera provider;
- native PNG/PDF export at very large sizes;
- platform-managed scan UI invocation.

Such a module should have typed Codegen specs, async methods for decoding/export, explicit cancellation, and Swift/Kotlin implementations. It must not be imported by the root entry.

### JSI

Do not write a direct custom JSI binding. JSI is an implementation mechanism, not a product feature. VisionCamera/Nitro already uses native references and worklet runtimes where frames are large. A second JSI layer in `react-native-qr` would introduce ownership, lifetime, threading, crash, and ABI risks with no measured benefit.

---

## 7. Swift, Kotlin, and native platform choices

### iOS

For a hypothetical package-owned live scanner, the native baseline would be Swift with:

- `AVCaptureSession` and `AVCaptureVideoPreviewLayer` for preview;
- `AVCaptureMetadataOutput` restricted to `.qr` for lightweight system decoding;
- `rectOfInterest` to reduce work when a scan region is supplied;
- session work off the main thread and UI/layer updates on the main thread.

AVFoundation's `AVCaptureMetadataOutput` is mature, on-device, and has no model download. Apple Vision's `VNDetectBarcodesRequest` is more suitable for still images or a custom image-analysis path. ML Kit can provide closer result parity with Android but adds binary size and minimum deployment constraints. VisionCamera V5's first-party barcode plugin currently advertises ML Kit-based cross-platform scanning and requires iOS 15.5 through its ML Kit dependency.

Decision: **do not directly implement these in v1**. Let VisionCamera and Expo Camera own the Apple pipeline. If a future lightweight native provider is approved, prefer AVFoundation for live QR-only scanning and Vision for still images; choose ML Kit on iOS only when cross-platform detector parity is more valuable than app size and deployment floor.

### Android

For a hypothetical package-owned live scanner, use Kotlin with:

- CameraX `PreviewView` + lifecycle-bound camera;
- `ImageAnalysis` with backpressure that keeps only the latest frame;
- `MlKitAnalyzer` for coordinate transformation into preview coordinates;
- ML Kit configured for QR only by default;
- analyzer closure and `ImageProxy.close()` guaranteed on every path.

ML Kit offers:

- **bundled model:** approximately 2.4 MB increase, immediately available;
- **Google Play Services model:** approximately 200 KB increase, but the first scan can return no result until download completes.

For a scanner whose primary promise is immediate QR capture, bundled ML Kit is the safer production default. The unbundled model should be an explicit size-optimized choice with a model-readiness state.

Decision: **do not own CameraX in v1**. The VisionCamera/Expo adapters use their established pipeline. A future package-owned provider should use CameraX + bundled ML Kit rather than Camera2 or a handwritten analyzer stack.

### Platform-managed scanner UI

Android's Google Code Scanner and Apple's higher-level scanner UIs can avoid owning a preview and, in some cases, camera permission handling. Their UI, availability, and platform behavior differ, so they should be a future `scan/system` adapter with a deliberately different "launch scanner" API—not silently substituted behind a composable camera component.

---

## 8. VisionCamera: optional peer, not a built-in camera

VisionCamera should be the recommended high-performance provider but remain optional.

As of 2026, VisionCamera V5 moved barcode support into the first-party `react-native-vision-camera-barcode-scanner` package. It supports a simple scanner view, camera outputs, frame-processor use, and still-image scanning. It also keeps ML Kit dependencies out of apps that do not scan.

Recommended adapter behavior:

- Depend on VisionCamera packages through optional peer dependencies, not runtime dependencies.
- Wrap the first-party scanner rather than a V4-only community plugin.
- Expose a simple `QRScanner` convenience component and lower-level hooks.
- Normalize provider result types, corner coordinates, orientation, and error codes.
- Default to QR only; broader barcode formats must be explicit.
- Pause immediately after a one-shot result and suppress duplicate callbacks.
- Keep camera activation tied to screen focus/app state.
- Permit consumers to compose overlays as normal React children.
- Never copy frames to the React JS thread.

### Frame Processors versus scanner output/view

Use the provider's simple scanner view or scanner output for normal QR scanning. Frame Processors / Frame Output should be an advanced opt-in only when an app needs custom per-frame composition, multiple detectors, or GPU overlays.

Current VisionCamera guidance says its Frame Output uses a parallel worklet runtime, GPU-backed frames must be explicitly disposed, YUV is substantially cheaper than RGB, and heavy work should use an async runner that drops frames while busy. Those constraints are too sharp to expose as the default QR API.

Do not make `react-native-worklets`, VisionCamera worklets, Skia, or a frame-processor plugin required peers for ordinary scanning.

---

## 9. Expo strategy

Expo support has two distinct tiers.

### Expo Go

- Generation and the dependency-free renderer should work in Expo Go.
- The `expo-camera` adapter should work in Expo Go because Expo Camera is part of the Expo SDK and supports `CameraView`, `barcodeScannerSettings`, and `onBarcodeScanned` on Android, iOS, and web.
- The VisionCamera adapter should be documented as **not an Expo Go path**. Expo Go contains only a curated native runtime; arbitrary native libraries require a development build.
- Importing the root package must not evaluate any missing VisionCamera native module.

### Expo development builds / CNG

- VisionCamera support is valid through a development build and prebuild.
- Ship a config plugin only if `react-native-qr` itself needs native configuration. A thin wrapper around peers should not duplicate the peers' config plugins.
- If a convenience plugin is later added, keep it idempotent and limited to permission strings and documented provider configuration.
- Do not edit generated `ios/` or `android/` files directly; Expo's guidance is to express native changes through config plugins during prebuild.

### Expo Modules API

Do not rewrite the whole library using Expo Modules API merely to claim Expo support. Expo Modules provides excellent Swift/Kotlin ergonomics, New Architecture support, and comparable JSI performance, but it adds an `expo` package dependency for bare RN consumers.

If a future native-only feature is implemented:

- prefer a React Native Codegen TurboModule when it must remain Expo-independent or may use C++;
- prefer Expo Modules when Expo-first developer experience outweighs the extra peer and the feature can remain Swift/Kotlin-only.

The public provider contracts should make either implementation replaceable.

---

## 10. Web strategy

### Generation

Pure TS matrix generation and SVG strings are naturally portable to React Native Web and browsers. The default output should avoid Node-only APIs and use standards-based UTF-8 handling.

### Scanning

Use:

1. `navigator.mediaDevices.getUserMedia()` for camera capture;
2. feature detection for `globalThis.BarcodeDetector`;
3. `BarcodeDetector.getSupportedFormats()` to confirm `qr_code`;
4. throttled detection in a worker where practical;
5. an optional fallback decoder loaded only on unsupported browsers.

The MDN Barcode Detection API is experimental, secure-context-only, and not Baseline because major browsers still lack support. Therefore it cannot be the only production web decoder.

Do not place a WASM/JS decoder in the default bundle. Offer an adapter hook that accepts a fallback decoder, or a separate `scan/web-fallback` subpath with a clearly disclosed dependency and license. Image upload scanning should reuse the same detector contract.

---

## 11. macOS and Windows possibilities

### Generation

Generation should work immediately on React Native macOS and Windows because the core is pure TypeScript and the default renderer emits an SVG data URI. Renderer compatibility must still be tested; the matrix/string API is the guaranteed portable surface.

### Scanning

- **macOS:** React Native macOS is an out-of-tree Microsoft platform built on AppKit. Native modules can share Apple code with conditional compilation, and AVFoundation is available. A future adapter could share most capture/metadata logic, but camera permissions, preview surfaces, and AppKit integration require dedicated testing.
- **Windows:** a native scanner would need a Windows camera/media implementation and barcode decoder, plus RN Windows-specific native registration. It should not be implied by iOS/Android Codegen output. A web-camera path may work in some desktop/webview scenarios but is not equivalent to a native RN Windows camera.

Decision: promise **generation-only** support on macOS/Windows in the initial architecture. Mark scanning as experimental/adapter-contributed until there are dedicated maintainers, example apps, and CI devices. Do not let desktop delay the mobile scanner.

---

## 12. Generation architecture

### Chosen path: pure TS matrix + SVG default

The encoder returns a matrix and metadata:

- module matrix / packed bit rows;
- version;
- error correction level;
- mask pattern;
- quiet-zone recommendation.

Renderers consume that model.

Why this wins:

- Pure JS/TS: universal, deterministic, testable against ISO test vectors, and no native build.
- SVG string/data URI: crisp at any display density, compact for QR geometry, web-friendly, and no required renderer dependency.
- `react-native-svg`: excellent component-level styling and logo composition, but should be optional.
- Skia: excellent for animated/stylized QR and GPU-heavy composition, but far too large as a required dependency.
- Native bitmap: useful only for very large export/share workflows; unnecessary for ordinary display.

### Rejected defaults

- **Skia as default:** large peer, native build surface, and unnecessary GPU cost for a mostly static grid.
- **`react-native-svg` as required:** common but still an avoidable native peer.
- **hundreds/thousands of React Native `View`s:** excessive reconciliation/layout work.
- **native bitmap generation:** platform duplication, scaling concerns, binary export APIs, and weaker web/desktop portability.

### Correctness and safety requirements

- Test QR versions, ECC levels, masks, numeric/alphanumeric/byte modes, Unicode, empty input, and maximum capacities against independent decoders.
- Enforce quiet zone defaults and contrast warnings.
- Bound input size and fail predictably before expensive allocation.
- Memoize by normalized options, but use bounded caches or caller-owned memoization.
- Build SVG paths by combining runs/modules rather than one React element per cell.
- Treat logos and stylized modules as opt-in because they reduce decoding margin.
- Provide deterministic output for snapshots and server-generated assets.

---

## 13. Scanning architecture

### Chosen path: composition over providers

The scanner API should separate:

1. **Provider:** obtains detections from VisionCamera, Expo Camera, or web.
2. **Normalizer:** maps provider formats and coordinates into stable types.
3. **Policy:** one-shot/continuous behavior, dedupe, cooldown, and filtering.
4. **Presentation:** application-owned overlay and feedback.

Suggested normalized result fields:

- `value`, `rawBytes?`, `format: 'qr'`;
- `bounds?`, `cornerPoints?`, and declared coordinate space;
- `timestamp`;
- `provider`;
- optional parsed metadata, never replacing the raw value.

Keep permission APIs provider-specific behind a small common state shape. Camera permission behavior differs across web, Expo, iOS, and Android; a universal function that hides all differences will become misleading.

### Own camera view: rejected

Owning a camera view would require:

- Fabric preview components;
- Swift AVFoundation and Kotlin CameraX session implementations;
- permissions and lifecycle correctness;
- device/format/zoom/torch/focus/orientation handling;
- ML Kit dependency/version policy;
- coordinate transforms and overlays;
- conflict resolution with apps already using a camera;
- substantial device lab coverage.

That is a camera-library product, not a QR-library feature. It would recreate VisionCamera and make `react-native-qr` less reliable.

---

## 14. Dependency philosophy

### Required

- `react`
- `react-native`

The QR core itself should have no runtime dependencies.

### Optional peers by subpath

- VisionCamera core and its first-party barcode scanner package for `scan/vision-camera`.
- The exact Nitro/image/worklet peers required by the tested VisionCamera release; do not duplicate them in the root dependency graph.
- `expo-camera` for `scan/expo-camera`.
- `react-native-svg` for `render/rn-svg`.
- `@shopify/react-native-skia` for `render/skia`.
- A selected web fallback decoder only for an explicit fallback subpath.

Use `peerDependenciesMeta.optional: true`, but also enforce isolation through exports. Optional peer metadata alone does not prevent Metro from evaluating an accidental top-level import.

### Avoid

- General utility libraries for functions easily implemented locally.
- A second permissions package when camera providers already expose permissions.
- Required Skia/SVG/worklet dependencies.
- Bundling both VisionCamera and Expo Camera.
- Direct ML Kit dependencies in the package unless a package-owned native adapter is explicitly approved.

---

## 15. Performance strategy

### Generation

- Generate the QR matrix once per payload/options change.
- Use packed rows/typed arrays internally if profiling shows benefit.
- Emit one/few SVG paths, not a React node per module.
- Memoize at component boundaries.
- Keep rendering resolution-independent; rasterize only for export.
- Benchmark representative versions (small URL, payment payload, near-capacity code).

### Scanning

- Decode QR only unless the caller requests additional formats. ML Kit explicitly recommends restricting formats for speed.
- Keep native buffers in native/provider memory.
- Apply region of interest at the provider/native layer when supported.
- Use latest-frame backpressure; never queue an unbounded series of frames.
- Deduplicate before React state updates.
- Stop/pause provider work when unfocused, backgrounded, or after a one-shot success.
- Avoid RGB conversion; VisionCamera notes YUV uses substantially less bandwidth.
- Frame Processor advanced mode must dispose every frame and drop work when its async runner is busy.
- Measure time-to-first-scan, dropped frames, CPU, thermal behavior, and memory on low-end Android—not only callback latency.

### Binary size

- Keep scanner providers optional.
- For a future Android native adapter, default to bundled ML Kit for reliable first scan but disclose its roughly 2.4 MB impact; offer the roughly 200 KB Play Services variant only as an explicit tradeoff.
- Do not pull ML Kit into generation-only apps.

---

## 16. Risk and tradeoff matrix

| Decision / risk | Benefit | Cost or failure mode | Mitigation | Recommendation |
|---|---|---|---|---|
| VisionCamera as recommended provider | Best camera control and native performance | Version/Nitro/plugin coupling; heavier setup | Tested peer matrix, isolated adapter, actionable setup checks | Adopt as optional high-performance provider |
| Expo Camera adapter | Expo Go and low-friction Expo support | Different result/feature surface from VisionCamera | Normalize only common semantics; expose provider escape hatch | Adopt |
| No owned camera view | Much lower native maintenance and camera conflict risk | Less control over provider roadmaps | Stable adapter contract; allow additional providers | Strongly adopt |
| Pure TS encoder | Portable and dependency-free | Standards implementation/correctness burden | Independent vectors, cross-decoder fixtures, fuzz/property tests | Adopt |
| SVG string default | Sharp, universal, no required peer | Data URI/platform quirks; limited interactive styling | Keep matrix API; optional RN SVG renderer | Adopt |
| Optional Skia renderer | Advanced styling and animation | Large native peer and compatibility surface | Separate subpath and CI lane | Offer later/optional |
| New-Architecture-only native additions | Future-aligned, less compatibility code | Excludes old-arch apps | Core stays JS; document RN 0.79+ floor | Adopt |
| No package-owned TurboModule in v1 | Better Expo/desktop portability | No built-in static native decode/export | Use provider APIs; add measured feature later | Adopt |
| Web `BarcodeDetector` | Native speed and zero decoder bundle when supported | Experimental, not Baseline, HTTPS only | Feature detect and lazy optional fallback | Adopt with fallback contract |
| Bundled Android ML Kit | Immediate offline scan | About 2.4 MB app size | Provider choice/configuration and disclosure | Prefer for future native provider |
| Unbundled Android ML Kit | About 200 KB app impact | First-use model download/no results before ready | Readiness state and install-time request | Opt-in only |
| VisionCamera frame processing | Custom high-performance analysis | Worklet deps, threading, disposal/drop hazards | Advanced API only; default to scanner view/output | Optional advanced path |
| Single npm package with subpaths | One release and coherent API | Accidental optional-peer leakage | Strict import graph and missing-peer CI tests | Adopt |
| Desktop generation-only promise | Broad useful support at low cost | No desktop camera API | Explicit capability table | Adopt initially |
| ML Kit on iOS for provider parity | Similar detection behavior across mobile | Binary size and iOS 15.5 floor in current VC plugin | Let provider own it; document minimums | Accept through provider, not core |

---

## 17. Public capability tiers

| Capability | RN iOS/Android | Expo Go | Expo dev build | Web | macOS/Windows |
|---|---:|---:|---:|---:|---:|
| Matrix generation | Required | Yes | Yes | Yes | Yes |
| SVG string/data URI | Required | Yes | Yes | Yes | Yes, test renderer |
| RN SVG renderer | Optional peer | If peer is included | Yes | Yes | Provider-dependent |
| Skia renderer | Optional peer | No assumption | Yes | Skia-dependent | Skia-dependent |
| VisionCamera scanning | Optional peer | No | Yes | No | No initial promise |
| Expo Camera scanning | Optional peer | Yes | Yes | Yes | No initial promise |
| Browser scanning | N/A | Via Expo adapter if applicable | Via Expo adapter if applicable | Feature-detected | Web-context only |
| Native still-image decode | Provider-dependent | Provider-dependent | Provider-dependent | Detector/fallback | Not initial |

---

## 18. Delivery sequence

1. Stabilize shared types and the matrix encoder with conformance tests.
2. Ship dependency-free SVG output and a minimal React Native display component.
3. Build provider-neutral scanner policy and result normalization.
4. Add VisionCamera V5 adapter and integration example.
5. Add Expo Camera adapter and verify in both Expo Go and a development build.
6. Add web `BarcodeDetector` adapter and fallback injection contract.
7. Add optional RN SVG renderer; add Skia only when styling requirements justify it.
8. Defer any package-owned native module until static-image decode/export has benchmarks and product demand.
9. Treat macOS/Windows scanner support as a separate maintained milestone.

---

## 19. Open decisions requiring PM approval

1. **Default scanning story:** advertise VisionCamera as the flagship provider while retaining Expo Camera parity, or make Expo Camera the beginner default.
2. **Generation renderer at launch:** dependency-free SVG/data URI only, or also ship the optional `react-native-svg` component in v1.
3. **Scope of formats:** QR-only public product versus a normalized multi-barcode API. QR-only is smaller, clearer, and faster.
4. **Minimum iOS target for VisionCamera path:** accept the current first-party plugin's iOS 15.5 requirement or retain a separate older-platform provider.
5. **Static-image decoding:** include it through VisionCamera's scanner/image packages at launch or defer it to avoid additional peers.
6. **Web fallback:** select and maintain an optional decoder dependency or expose only a fallback injection interface.
7. **Legacy architecture:** confirm no support promise below RN 0.79 / old architecture.
8. **Styling ambition:** basic standards-safe QR output or highly stylized/logo/gradient APIs, which require stronger scan-reliability guardrails.

---

## 20. Sources and currency notes

Research was checked on 2026-07-16. Version-specific provider behavior must still be pinned and verified during implementation.

- React Native, **About the New Architecture** — New Architecture default since 0.76; JSI and rendering model:  
  https://reactnative.dev/docs/the-new-architecture/landing-page
- React Native 0.79 release — Metro package exports and Swift-compatible native module registration:  
  https://reactnative.dev/blog/2025/04/08/react-native-0.79
- React Native 0.79, **Using Codegen** — module/component specs and generated glue:  
  https://reactnative.dev/docs/0.79/the-new-architecture/using-codegen
- Expo, **React Native's New Architecture** — SDK 53 default, Expo Go New Architecture only, SDK 55 mandatory:  
  https://docs.expo.dev/guides/new-architecture
- Expo, **Using libraries** — Expo Go curated runtime versus development builds:  
  https://docs.expo.dev/workflow/using-libraries
- Expo, **Config plugins** — Continuous Native Generation and prebuild modifications:  
  https://docs.expo.dev/config-plugins/introduction/
- Expo, **Modules API overview** — Swift/Kotlin, New Architecture, TurboModule comparison, and platform support:  
  https://docs.expo.dev/modules/overview/
- Expo Camera — `CameraView`, barcode settings, and scan callback on Android/iOS/web:  
  https://docs.expo.dev/versions/latest/sdk/camera/
- VisionCamera, **Barcode Scanner** — V5 first-party scanner package, live/output/frame/still-image modes:  
  https://visioncamera.margelo.com/docs/barcode-scanner
- VisionCamera, **Frame Output / Frame Processors** — worklet runtime, GPU-backed buffers, disposal, and pixel formats:  
  https://react-native-vision-camera.com/docs/guides/frame-processors
- VisionCamera, **Async Frame Processing** — busy-runner frame dropping and disposal:  
  https://react-native-vision-camera.com/docs/guides/frame-processors-tips
- Google ML Kit, **Barcode scanning on Android** — bundled/unbundled sizes, readiness, format restriction, and auto-zoom:  
  https://developers.google.com/ml-kit/vision/barcode-scanning/android
- Android Developers, **ML Kit Analyzer** — CameraX integration and coordinate transforms:  
  https://developer.android.com/media/camera/camerax/mlkitanalyzer
- Apple, **AVCaptureMetadataOutput** — metadata types, region of interest, and delegate processing:  
  https://developer.apple.com/documentation/avfoundation/avcapturemetadataoutput
- MDN, **Barcode Detection API** — experimental, secure-context, non-Baseline status:  
  https://developer.mozilla.org/en-US/docs/Web/API/Barcode_Detection_API
- React Native macOS, **Introduction / native development** — out-of-tree platform and Apple code-sharing guidance:  
  https://microsoft.github.io/react-native-macos/docs/intro  
  https://microsoft.github.io/react-native-macos/docs/guides/native-development

---

## Agent Status

**Complete.** The recommended architecture is a New-Architecture-first, single-package design with a dependency-free TypeScript generation core, optional renderer/provider subpaths, VisionCamera and Expo Camera adapters, and no package-owned native camera, Fabric component, TurboModule, or direct JSI binding in v1. Open product choices are listed in Section 19.
