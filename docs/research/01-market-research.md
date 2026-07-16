# Market Research & Competitive Analysis — `react-native-qr`

> **Agent:** Agent 1 — Market Research
> **Date:** 2026-07-16
> **Scope:** Competitive landscape for QR generation & scanning in the React Native / JS ecosystem.
> **Status:** Research only. No source code was written or modified.

---

## 1. Executive Summary

The React Native QR space in 2026 is **bifurcated** into two nearly-disjoint camps:

- **Scanning** is dominated by **`react-native-vision-camera` (VisionCamera) + a barcode plugin** (either the first-party `react-native-vision-camera-barcode-scanner` on V5, or community `mgcrea/vision-camera-barcode-scanner` on V4). Both use **Google ML Kit** on Android and **Apple Vision / AVFoundation** on iOS. The old guard (`react-native-camera`, `react-native-qrcode-scanner`) is **archived/deprecated**. `expo-camera` covers Expo users; `react-native-camera-kit` covers lightweight needs.
- **Generation** is dominated by **`react-native-qrcode-svg`** (Expensify-maintained, SVG-based, ~700K weekly downloads) and the newer, more stylish **`react-native-qrcode-skia`** (Skia-based). Web/styling is owned by **`qr-code-styling`** and the core encoder **`qrcode` (node-qrcode)**.

**Key market gap:** No single, modern, New-Architecture-native RN library offers **both scanning and generation** with a unified, typed, ergonomic API. Scanning today requires stitching together VisionCamera + a plugin + Nitro modules + permissions boilerplate; generation requires a separate library. There is real DX friction around setup complexity, one-shot-scan flows, and consistent cross-platform behavior.

**Strategic recommendation:** Do **not** reinvent the camera pipeline or the barcode ML models — VisionCamera + ML Kit is excellent and battle-tested. Positioning options are analyzed in §7; the strongest is a **thin, ergonomic, opinionated wrapper + a best-in-class generator**, rather than a from-scratch camera stack.

---

## 2. Landscape at a Glance

| Library | Role | Stars | License | Last activity | Arch / status |
|---|---|---|---|---|---|
| `react-native-vision-camera` | Camera + scanning core | ~9.5k | MIT | Active (V5, Jun 2026) | New Arch / Nitro; **current standard** |
| `react-native-vision-camera-barcode-scanner` (1st-party) | Scan plugin (ML Kit) | (part of V5) | MIT | Active 2026 | Modular plugin, V5 |
| `mgcrea/vision-camera-barcode-scanner` | Scan plugin (community) | ~350+ | MIT | Tracks VC v4 | Frame-processor worklets |
| `react-native-camera-kit` | Lightweight camera + scan | ~2.5k | MIT | Maintained | ML Kit (Android) / AVFoundation (iOS) |
| `expo-camera` (CameraView) | Expo camera + scan | (Expo SDK) | MIT | Active (SDK 54+) | Replaces `expo-barcode-scanner` |
| `react-native-camera` | Legacy camera + scan | ~9.6k | — | **ARCHIVED** (deprecated branch) | Old bridge; dead |
| `react-native-qrcode-scanner` | Legacy scan wrapper | ~2k | MIT | **ARCHIVED** (2022) | Depends on dead RN-camera |
| `expo-barcode-scanner` | Legacy Expo scan | — | MIT | **REMOVED** (SDK 51/52) | Migrate to expo-camera |
| `react-native-qrcode-svg` | Generation (SVG) | ~1.2k | MIT | Active (6.3.21, Dec 2025) | JS + react-native-svg |
| `react-native-qrcode-skia` | Generation (Skia) | growing | MIT | Active 2025 | Skia path; modern styling |
| `qr-code-styling` | Web styled generation | ~2.9k | MIT | Active (re-revived 2024→2026) | Web/DOM & canvas, not RN |
| `qrcode` (node-qrcode) | Core encoder | ~8.1k | MIT | **Stale** (last push Aug 2024) | Feature-complete/"done" |
| `zxing-js/library` | JS barcode decode/encode | ~2.9k | Apache-2.0 | **Maintenance mode only** | Pure TS; DIY |
| `zxing-cpp` | C++ decode/encode core | active | Apache-2.0 | Active | Native core; WASM/bindings |
| ML Kit Barcode Scanning | Google native SDK | n/a | Proprietary (free) | Active (Google) | On-device; not OSS |
| AVFoundation / Vision | Apple native | n/a | Proprietary (OS) | Active (Apple) | iOS-only |

---

## 3. Per-Library Deep Dive

### 3.1 react-native-vision-camera (VisionCamera) — the scanning standard

- **Strengths:** ~9.5k stars, MIT, actively maintained by Marc Rousavy (@mrousavy). V5 (Apr–Jun 2026) is built on **Nitro Modules** (JSI/codegen, New-Architecture friendly), high performance (30–240 FPS), frame processors as JS worklets, GPU-accelerated resizer (Metal/Vulkan). Barcode scanning is now a **modular plugin** so you only pull ML Kit's native deps when needed (smaller app size otherwise). Supports live-frame **and** static-image scanning (`scanCodesInImageAsync`). Best-in-class documentation. Powers many production apps.
- **Weaknesses / DX pain:** Setup is heavy — V5 requires `react-native-nitro-modules` + `react-native-nitro-image` + the barcode plugin. Permissions, device selection (`useCameraDevices`), and lifecycle (`isActive`) are all manual. `onBarcodeScanned` fires **every frame**, not once — "scan once then close" requires manual ref/`isActive` gymnastics. Some real-world scanning struggles in low light / reflective / inverted codes (noted by Scanbot). iOS-only `useObjectOutput`/`useBarcodeScannerOutput` adds cross-platform branching.
- **Maintenance:** Excellent. V4 archived to `margelo/react-native-vision-camera-v4-snapshot`; all energy on V5+.
- **Architecture:** Modern; New Arch / Nitro. This is the reference.
- **License:** MIT.
- **Opportunity:** A wrapper that hides setup + gives a clean one-shot scan API.

### 3.2 Barcode-scanner plugins (first-party vs mgcrea)

- **`react-native-vision-camera-barcode-scanner` (first-party, V5):** ML Kit on both platforms, consistent formats, modern API, `CodeScanner` view (~10-line QR scanner), frame-processor + `CameraOutput` modes, still-image scanning. **Strength:** official, tracks core. **Weakness:** requires Nitro Image; tied to V5.
- **`mgcrea/vision-camera-barcode-scanner` (community):** MLKit (Android) + Apple Vision `VNDetectBarcodesRequest` (iOS), worklet-based `useBarcodeScanner`, `CameraHighlights` overlay. **Weakness:** explicitly pinned to **VisionCamera v4 only** (0.11+ works with VC 4.0.0) — a maintenance/version-lock risk as the ecosystem moves to V5.
- **Legacy `vision-camera-code-scanner` (rodgomesc):** the old recommendation from the archived RN-camera README; effectively superseded.

### 3.3 react-native-camera — ARCHIVED / deprecated

- **Status:** Officially deprecated; default branch is literally `deprecation-note`. README points users to VisionCamera. ~9.6k stars but dead.
- **Weaknesses:** Old bridge architecture, huge/complex native code (C/C++/ObjC/Java), unmaintained. Uses removed RN APIs (e.g. `ViewPropTypes`), breaking modern RN builds. Requires `patch-package` hacks.
- **Takeaway:** Pure legacy. Only relevant as migration source.

### 3.4 react-native-qrcode-scanner — ARCHIVED

- **Status:** Archived (last real release 1.5.5, Feb 2022; ~2k stars, MIT). Was a plug-and-play wrapper over `react-native-camera`.
- **Weaknesses:** Dies with its dependency (RN-camera). Known `ViewPropTypes` breakage on RN ≥ 0.69. Maintainer explicitly recommends VisionCamera.
- **Takeaway:** Dead; strong evidence that "plug-and-play simplicity" is a durable user desire the ecosystem lost.

### 3.5 react-native-camera-kit

- **Strengths:** Lightweight, simple `scanBarcode`/`onReadCode` props, built-in scan frame + laser overlay, camera controls (torch, zoom, focus, switch), works in iOS simulator preview. Uses ML Kit (Android) / AVFoundation (iOS). MIT.
- **Weaknesses:** Fewer supported barcode formats, less flexible than VisionCamera, **no region-of-interest**, only live-stream scanning (no static image), fewer advanced features.
- **Position:** Good "simple use case" middle ground — validates demand for a low-setup API.

### 3.6 expo-camera (CameraView) & expo-barcode-scanner

- **expo-barcode-scanner:** Deprecated in SDK 50, **removed in SDK 51/52**. Migrate to `expo-camera`.
- **expo-camera `CameraView`:** Barcode scanning built in via `barcodeScannerSettings={{ barcodeTypes: ['qr'] }}` + `onBarcodeScanned`. Config plugin `barcodeScannerEnabled` toggles native deps (app-size control). On iOS 16+ can use `DataScannerViewController`. MIT, actively maintained.
- **Weaknesses:** Expo-centric; cross-platform `cornerPoints` ordering differs between iOS/Android/Web (DX inconsistency). Tied to Expo release cadence.

### 3.7 react-native-qrcode-svg — generation standard

- **Strengths:** Expensify-maintained, ~1.2k stars, MIT, **~700K weekly downloads**, active release cadence (6.3.21 Dec 2025). SVG-based (via `react-native-svg`) + `node-qrcode` encoder. Logo embedding, gradients, custom colors. Snyk maintenance = "Healthy".
- **Weaknesses:** Pulls `react-native-svg` (heavy peer dep). Historic `TextEncoder`/`text-encoding` peer-dep confusion (issue #233) on RN < 0.75. Styling is limited vs Skia/qr-code-styling. Not New-Arch-optimized (JS+SVG rendering).
- **License:** MIT. **Opportunity:** A faster, more stylable generator with fewer footguns.

### 3.8 react-native-qrcode-skia

- **Strengths:** Modern, "lightweight & high-performance", renders QR as a **Skia Path** → rich styling via children (SweepGradient, BlurMask, DashPathEffect), shape options (rounded/square/circle/diamond/triangle), eye-pattern shapes, logo area, error-correction levels. MIT, ~22K weekly downloads, growing. Author: Enzo Manuel Mangano (reactiive).
- **Weaknesses:** Requires `@shopify/react-native-skia` (large peer dep + Reanimated). Generation only (no scanning). Younger/smaller ecosystem than SVG option. Related `rn-barcode-renderer` also exists (Skia-based, adds barcodes + base64 export).
- **Position:** This is the design bar for **modern generation**.

### 3.9 qr-code-styling (kozakdenys)

- **Strengths:** ~2.9k stars, MIT, the de-facto **web** styled-QR library (dots, corners, gradients, logos). Re-revived by maintainer in late 2024 after a hiatus; latest v1.9.2 (Apr 2025), last push Feb 2026.
- **Weaknesses:** **Web/DOM & canvas only — not React Native.** Depends on `qrcode-generator` (e.g. numeric-input bug #271). Bus-factor: largely one maintainer. Active forks appearing (e.g. `linkbreakers-qr-code-styling`) signal unmet feature demand.
- **Relevance:** Design inspiration for styling API; not a direct RN competitor.

### 3.10 qrcode (node-qrcode / soldair)

- **Strengths:** The foundational JS encoder — ~8.1k stars, MIT, **~16.5M weekly downloads**, 5.5k dependents. Robust, spec-complete (encoding modes, ECL, GS1). Underpins many RN generators.
- **Weaknesses:** **Effectively stale** — last push Aug 2024, deps.dev "actively maintained" score **0/10** (no commits/issue activity in 90 days). Maintainer considers it "done." Old-style API, no ESM-first modern packaging.
- **Takeaway:** Reliable to **build on** for encoding; don't expect new features. A modern TS re-encoder is a possible differentiator but risky (don't reinvent lightly).

### 3.11 ZXing family (zxing-js, zxing-cpp, zxing-android)

- **`zxing-js/library`:** ~2.9k stars, **Apache-2.0** (note: package.json historically mislabeled MIT, corrected in v0.22.0). **Explicitly "maintenance mode only"** — DIY, patch-driven, "maintainer wanted." Recent community releases (v0.23.0 Apr 2026) but no roadmap. Pure TS, works in browser.
- **`zxing-cpp`:** Actively maintained C++ port, Apache-2.0, WASM + Python/.NET bindings. Solid native core option.
- **Weaknesses:** ZXing-JS performance in-browser is weaker than native ML Kit/Vision; no RN-native integration out of the box. Apache-2.0 (permissive but requires NOTICE handling).
- **Relevance:** Fallback decode engine for web/pure-JS contexts; not competitive with ML Kit on-device.

### 3.12 ML Kit Barcode Scanning (Google)

- **Strengths:** **Free, no per-scan fee, no commercial license**, on-device, high accuracy, wide format support, multi-barcode, official Android + iOS SDKs. `GmsBarcodeScanner` / Google code scanner (Android) needs no camera permission and ships full UI. Regular Google updates.
- **Weaknesses:** **Not open source** (proprietary, redistributable free). Unbundled variant needs **Google Play Services** (fails on Amazon Fire, GMS-less/enterprise/custom Android); bundled model adds ~2.4 MB APK. iOS via CocoaPods `GoogleMLKit/BarcodeScanning`. Can struggle in poor lighting / reflective / inverted codes. No official RN binding (community wrappers only).
- **Relevance:** The engine under VisionCamera/camera-kit/expo scanning. Licensing is fine for commercial use; the caveat is Play-Services dependence.

### 3.13 AVFoundation / Apple Vision (iOS)

- **Strengths:** Built into iOS (no third-party binary), `AVCaptureMetadataOutput` and `VNDetectBarcodesRequest`, iOS 16+ `DataScannerViewController` gives a full native scan UI. Zero added app size, privacy-friendly.
- **Weaknesses:** **iOS-only** — forces platform branching for cross-platform apps. VisionCamera's `CameraObjectOutput` uses it but is iOS-only.
- **Relevance:** Best iOS-native path; must be paired with ML Kit for Android parity.

---

## 4. Cross-Cutting Themes

- **Architecture divide:** Everything modern is New-Architecture / JSI / Nitro (VisionCamera V5) or native SDK-backed. Legacy bridge libraries (RN-camera, RN-qrcode-scanner) are dead. **Any new library must be New-Arch-first.**
- **Setup friction is the #1 DX complaint:** Multiple peer deps (Nitro, Skia, svg), permissions boilerplate, per-frame callbacks, manual device selection.
- **Cross-platform inconsistencies:** `cornerPoints` ordering differs (Expo docs confirm iOS vs Android vs Web), iOS-only outputs, format-name mismatches.
- **Generation ≠ scanning:** No mainstream RN library does both well under one API.
- **Licensing:** OSS options are overwhelmingly MIT/Apache-2.0 (permissive). ML Kit is proprietary-but-free; the practical constraints are Play-Services availability and APK size, not license cost.
- **Maintenance/bus-factor risk:** node-qrcode stale, qr-code-styling single-maintainer, mgcrea plugin pinned to VC v4, ZXing-JS in maintenance-only mode.

---

## 5. Market Gaps a New `react-native-qr` Should Fill

1. **Unified scan + generate API** in one typed, well-documented package.
2. **Zero-friction one-shot scanning** ("show camera → get QR → done") without per-frame ref hacks — the plug-and-play niche RN-qrcode-scanner vacated.
3. **New-Arch-first, ergonomic wrapper** over VisionCamera + ML Kit that hides Nitro/permission/device boilerplate.
4. **Consistent cross-platform result shape** (normalized `cornerPoints`, formats, bounds) so devs stop branching on OS.
5. **Modern, stylable generator** matching Skia's aesthetics but with sensible defaults and minimal peer-dep pain (logos, gradients, custom eyes).
6. **Great TypeScript DX & docs** — typed formats, discriminated unions for result types, first-class Expo support.
7. **Optional graceful fallback** (ZXing-JS/WASM) for GMS-less devices / web parity.

## 6. What NOT to Reinvent

- **The camera pipeline** — build on VisionCamera; don't write a native camera stack.
- **Barcode ML models** — use ML Kit (Android) + Apple Vision (iOS); do not train/ship custom detectors.
- **QR encoding math** — reuse `qrcode`/`qrcode-generator` or `zxing-cpp` rather than reimplementing Reed–Solomon/masking.
- **Skia rendering primitives** — leverage `@shopify/react-native-skia` for styled output.

## 7. Recommended Positioning

Three viable postures, in order of recommended preference:

- **Option A — "Ergonomic meta-library" (recommended):** A thin, opinionated New-Arch wrapper that composes VisionCamera + first-party barcode plugin for scanning **and** a Skia/SVG generator, exposing one cohesive, typed API (`<QRScanner onScan/>`, `<QRCode value/>`, one-shot helpers, normalized results). Lowest risk, highest DX payoff, rides the maintained stack. Risk: dependency on VisionCamera's release cadence and peer-dep weight.
- **Option B — "Best generator + scan adapter":** Own the **generation** experience outright (beat qrcode-svg on DX/styling, beat qrcode-skia on setup), and provide lightweight adapters/recipes for scanning rather than wrapping the whole camera. Smaller surface, clearer ownership.
- **Option C — "All-in-one native":** Full custom native modules (own ML Kit/Vision integration, own camera). Highest control and smallest peer-dep tree, but **directly competes with VisionCamera** — very high maintenance cost and duplicated effort. Not recommended unless the goal is explicitly a leaner, scanning-only native module (à la a modernized camera-kit).

**Positioning vs "VisionCamera + ML Kit" vs "all-in-one":** Don't fight VisionCamera on camera capability — you'll lose on breadth and lose maintenance leverage. Win on **developer experience, unified scan+generate, and one-shot simplicity**. Frame the library as *"the batteries-included QR layer on top of the ecosystem's best camera,"* not *"a new camera."*

---

## 8. Agent Status

**Researched (via WebSearch/WebFetch, current 2026 data):** VisionCamera V4/V5 + first-party & mgcrea barcode plugins; react-native-camera (archived); react-native-qrcode-scanner (archived); react-native-camera-kit; expo-camera & expo-barcode-scanner (removed); react-native-qrcode-svg; react-native-qrcode-skia (+ rn-barcode-renderer); qr-code-styling; qrcode/node-qrcode; ZXing (zxing-js maintenance-mode, zxing-cpp); Google ML Kit Barcode Scanning; AVFoundation/Apple Vision.

**Confidence:** High on maintenance status, licenses, stars, and architecture for the major players (corroborated by GitHub/npm/Snyk/deps.dev and vendor docs). Medium on fine-grained performance claims (accuracy in low-light/inverted codes is sourced from a vendor blog, Scanbot, which has commercial bias).

**Open questions / risks:**
- Exact download/star numbers drift daily; treat table figures as of Jul 2026.
- mgcrea plugin's V4 pinning vs first-party V5 plugin — confirm which the new library would target before committing.
- ML Kit's Google-Play-Services dependency and APK-size trade-off need real-device validation for the target markets (e.g. GMS-less regions).
- node-qrcode staleness: decide whether to depend on it, fork, or adopt `zxing-cpp`/`qrcode-generator` for encoding.
- Scanbot-sourced "real-world scanning struggles" claim should be independently benchmarked, not taken at face value (vendor conflict of interest).

*No source code under `src/` was modified. Only this research markdown was written.*
