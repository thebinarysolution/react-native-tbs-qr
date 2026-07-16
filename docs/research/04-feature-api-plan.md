# Feature & Public API Plan — `react-native-qr`

> **Agent:** Agent 4 — Feature Planner
> **Date:** 2026-07-16
> **Scope:** Public API design only. **No implementation.** `src/` was not modified.
> **Inputs:** `01-market-research.md`, `02-architecture-2026.md`, `03-qr-standards.md`, `06-internet-research.md`, current stub (`src/index.ts`, `src/types.ts`).

---

## 0. TL;DR

- **Ship a unified, typed scan + generate package** that fills the market gap (no maintained RN lib does both well).
- **v1 scanning path = adapter-first** (VisionCamera V5 + Expo Camera + Web `BarcodeDetector`) behind a stable, provider-neutral API. **Owned Fabric/native scanner is deferred to v2** as an additive provider (`scan/native`), not a rewrite. Rationale in §3.
- **v1 generation path = pure-TS matrix core + dependency-free SVG string/data-URI default**, with optional `render/rn-svg` and `render/skia` subpaths.
- **QR-only, Model 2, ECC L/M/Q/H (default M)**, four-module quiet zone, conservative styling validation.
- **Publish name (approved):** `react-native-tbs-qr` (TBS ecosystem / thebinarysolution). Unscoped `react-native-qr` remains taken by an unrelated package.

---

## 1. Design principles

1. **One package, strong internal boundaries via subpath exports.** Root never imports a camera SDK, Skia, Expo, or `react-native-svg`.
2. **Provider-neutral scan contract.** Apps write against `ScanResult` / hooks; the provider (VisionCamera, Expo, Web, later Native) is an explicit choice, never a hidden singleton.
3. **Zero-friction one-shot scan** — the durable niche `react-native-qrcode-scanner` vacated. "Mount → get one result → auto-pause" with no per-frame ref hacks.
4. **Normalized cross-platform result shape** (formats, corner points, coordinate space) so consumers stop branching on OS.
5. **Standards-correct, safe-by-default generation.** Never silently downgrade ECC, never shrink quiet zone, never advertise a logo as guaranteed scannable.
6. **New-Architecture-first**, RN 0.79+ floor. No legacy bridge.
7. **Optional peers are truly optional** — enforced by the export map, not just `peerDependenciesMeta`.
8. **Secrets are untrusted, never auto-acted-on.** Helpers serialize; they do not open URLs, join Wi-Fi, or confirm payments.

---

## 2. Publish name

Unscoped `react-native-qr` is occupied (MIT generator, v2.0.1, Jul 2025) and semantically ambiguous. The public API and subpaths are **name-agnostic** (docs use `react-native-qr` as a placeholder import alias).

**Recommendation (in order):**

1. **`@rnqr/react-native-qr`** — scoped, keeps the familiar name, unambiguous ownership. *Primary recommendation.*
2. `@rnqr/qr` — shorter, if the whole org is QR-focused.
3. Unscoped fallback to verify at publish time: `react-native-qr-kit`, `react-native-qrx`.

> **PM decision required:** confirm the npm org/scope to reserve. All code snippets below import from `react-native-qr` as a placeholder alias; swap for the final name.

---

## 3. RESOLVED CONFLICT — scanning architecture

**The disagreement:**

- **Architecture Agent (02):** adapter-only in v1 (VisionCamera / Expo Camera / Web). **No owned camera view**, no Fabric component, no TurboModule. Composition over providers.
- **Internet Research Agent (06):** owned Fabric scanner on AVFoundation (iOS) + CameraX/ML Kit (Android), with system-scanner escape hatches.

**Decision: adapter-first for v1; owned native provider is a v2 additive path.**

### v1 primary path — adapter-first (composition over providers)

The public scan API is a **provider-neutral orchestration layer** (state machine: lifecycle, one-shot, dedupe, cooldown, region policy, normalized results). Concrete camera work is delegated to installed providers via dedicated subpaths:

- `scan/vision-camera` → VisionCamera V5 + `react-native-vision-camera-barcode-scanner` (flagship, high performance, dev/bare builds).
- `scan/expo-camera` → `expo-camera` `CameraView` (Expo Go + Expo dev builds; beginner-friendly).
- `scan/web` → `getUserMedia` + `BarcodeDetector` with feature detection + optional injected fallback decoder.

### v2+ phased alternative — owned native provider (`scan/native`)

An additive provider implementing the **same public contract**:

- iOS: Swift `AVCaptureSession` + `AVCaptureMetadataOutput` (`.qr`), `rectOfInterest` for region, `RotationCoordinator` on iOS 17+.
- Android: Kotlin CameraX `ImageAnalysis` + `MlKitAnalyzer` + bundled ML Kit (QR-only default).
- Fabric Native Component for the preview; TurboModule for permissions/capabilities/still-image.
- Separate `scan/system` adapter for VisionKit `DataScannerViewController` (iOS 16+) and Google Code Scanner (Android/GMS) via `launchSystemScanner()`.

Because both are the same `ScanProvider` contract, adopting `scan/native` later is a **dependency swap for consumers, not an API migration**.

### Justification — DX vs maintenance

| Factor | Adapter-first (v1) | Owned native (v2 path) |
|---|---|---|
| Time-to-ship | Fast — no native ABI to author/maintain | Slow — Swift+Kotlin+Fabric+Codegen, device lab |
| Maintenance load | Low — providers own camera lifecycle, torch, orientation, ML Kit version policy, 16 KB pages | High — recreates VisionCamera; every RN/OS bump is our problem |
| DX payoff | High — unified scan+generate, one-shot, normalized results | Marginal over VisionCamera for most apps |
| Peer-dep weight | Consumer already picks a camera; we don't force one | Fewer peers, smaller tree, no GMS/Play-Services surprise |
| Risk | Coupled to VisionCamera/Expo release cadence | Full ownership but duplicated effort + crash/ABI risk |
| Non-GMS / FOSS | Web/ZXing fallback path | ML Kit proprietary; owned AVFoundation+ZXing-C++ could serve FOSS |

**Conclusion:** v1 wins on DX-per-maintenance-dollar by riding the ecosystem's best camera. The owned native provider is justified **only** when there is demonstrated demand for (a) a leaner QR-only backend without VisionCamera's peer weight, (b) genuine non-GMS/FOSS distribution, or (c) system-scanner UX. Building it as an additive provider preserves the v1 API and defers cost until it's warranted.

---

## 4. Subpath export map

```jsonc
{
  "exports": {
    ".":                 "./dist/index.js",            // core types, generate, universal SVG string/data-URI
    "./generate":        "./dist/generate/index.js",   // encoder-only API
    "./render/svg":      "./dist/render/svg/index.js",  // dependency-free SVG string / data URI
    "./render/rn-svg":   "./dist/render/rn-svg/index.js",   // peer: react-native-svg
    "./render/skia":     "./dist/render/skia/index.js",     // peer: @shopify/react-native-skia
    "./scan":            "./dist/scan/index.js",        // provider-neutral state, hooks, types (no camera peer)
    "./scan/vision-camera": "./dist/scan/vision-camera/index.js",
    "./scan/expo-camera":   "./dist/scan/expo-camera/index.js",
    "./scan/web":           "./dist/scan/web/index.js",
    "./scan/web-fallback":  "./dist/scan/web-fallback/index.js",  // opt-in JS/WASM decoder, disclosed license
    "./payloads":        "./dist/payloads/index.js",    // WiFi/vCard/OTPAuth/URL/geo/... serializers
    "./config":          "./app.plugin.js"              // Expo config plugin (permission strings)
    // v2+ : "./scan/native", "./scan/system", "./native-image"
  }
}
```

**Enforcement rules:** root (`.`) has zero runtime deps beyond `react`/`react-native`; each `scan/*` and `render/*` adapter imports its optional peer **only** inside its own module graph; CI includes a "install without optional peers → import root + generate + render/svg" test to catch accidental top-level leakage.

---

## 5. Types (contracts)

Provider-neutral, plain-serializable. Extends the current stub (`QRScanResult`, `QRGeneratorOptions`, `QRPermissionStatus`, `QRScannerProps`) without breaking them where reasonable.

```ts
// ---- shared ----
export type ECCLevel = 'L' | 'M' | 'Q' | 'H';
export type BarcodeFormat = 'qr'; // v1 QR-only; union widens later
export type CameraPosition = 'back' | 'front';
export type ProviderId = 'vision-camera' | 'expo-camera' | 'web' | 'native' | 'system';

// ---- scan results ----
export interface Point { x: number; y: number; }

/** Which coordinate space cornerPoints/bounds are expressed in. */
export type CoordinateSpace = 'image' | 'view';

export interface ScanResult {
  value: string;                 // decoded text (UTF-8 interpreted)
  rawBytes?: Uint8Array;         // exact bytes when the provider exposes them
  format: BarcodeFormat;         // 'qr'
  bounds?: { x: number; y: number; width: number; height: number };
  cornerPoints?: [Point, Point, Point, Point]; // normalized TL,TR,BR,BL order
  coordinateSpace?: CoordinateSpace;
  timestamp: number;
  provider: ProviderId;
  /** Never replaces `value`. Present only if a payload parser matched. */
  parsed?: ParsedPayload;
  /** Provider-specific extras, explicitly namespaced. */
  native?: Record<string, unknown>;
}

// Back-compat alias for the existing stub name.
export type QRScanResult = Pick<ScanResult, 'value'> & { data: string; type?: string } & Partial<ScanResult>;

// ---- errors (discriminated) ----
export type QRErrorCode =
  | 'permission-denied'
  | 'permission-blocked'
  | 'no-camera'
  | 'camera-in-use'
  | 'unsupported-provider'
  | 'model-unavailable'
  | 'session-interrupted'
  | 'configuration-error'
  | 'decode-error'
  | 'capacity-overflow'       // generation
  | 'style-validation-error'; // generation

export interface QRError extends Error {
  code: QRErrorCode;
  provider?: ProviderId;
  recoverable: boolean;
}

// ---- permissions ----
export type QRPermissionStatus =
  | 'granted' | 'denied' | 'blocked' | 'unavailable' | 'undetermined';

// ---- generation ----
export interface QRMatrix {
  size: number;                  // module count per side (excl. quiet zone)
  version: number;               // 1..40
  ecc: ECCLevel;
  mask: number;                  // 0..7
  quietZone: number;             // modules (default 4)
  get(row: number, col: number): boolean; // dark = true
  rows: ReadonlyArray<ReadonlyArray<boolean>>;
}

export interface EncodeOptions {
  /** Text (UTF-8) OR raw bytes — mutually exclusive with `bytes`. */
  value?: string;
  bytes?: Uint8Array;
  ecc?: ECCLevel;                // default 'M' (H auto-required if logo present)
  version?: number | 'auto';     // 'auto' = smallest fit; explicit rejects on overflow
  quietZone?: number;            // default 4, min 4 in safe mode
  mask?: number | 'auto';        // default 'auto'
}
```

---

## 6. Configuration

### 6.1 Generation options (render layer)

```ts
export interface QRStyleOptions {
  size?: number;                 // output px (integer px/module enforced)
  pixelsPerModule?: number;      // alt to size; warns < 4
  color?: string;                // dark modules (default '#000')
  backgroundColor?: string;      // default '#fff' (transparent rejected in safe mode)
  margin?: number;               // quiet zone in modules, default 4
  moduleShape?: 'square' | 'rounded';   // rounded radius capped 25% in safe preset
  moduleRadiusRatio?: number;    // 0..0.25 safe cap
  eyeShape?: 'square' | 'rounded';       // finder geometry preserved; color/radius only
  logo?: {
    source: number | { uri: string };
    sizeRatio?: number;          // <= 0.20 safe, <= 0.25 hard cap; forces ECC H
    paddingModules?: number;     // >= 1
  };
  gradient?: {
    type: 'linear' | 'radial';
    colors: string[];
    // rejected if any dark endpoint fails 4.5:1 worst-case contrast
  };
  policy?: 'safe' | 'expert';    // 'expert' relaxes caps + emits diagnostics
}

export interface QRStyleReport {
  ok: boolean;
  version: number;
  moduleCount: number;
  pixelsPerModule: number;
  ecc: ECCLevel;
  minContrast: number;
  logoCoveredModules?: number;
  protectedRegionIntersections: string[];
  warnings: string[];
  errors: string[];
}
```

### 6.2 Scanner configuration

```ts
export interface ScanOptions {
  formats?: BarcodeFormat[];     // default ['qr']
  mode?: 'one-shot' | 'continuous'; // default 'one-shot'
  cooldownMs?: number;           // dedupe window for continuous, default 1500
  dedupe?: boolean;              // default true (key = rawBytes|value + format)
  region?: { x: number; y: number; width: number; height: number } | null; // normalized 0..1 ROI
  torch?: boolean;               // requires capability
  camera?: CameraPosition;       // default 'back'
  cameraId?: string;             // advanced device selection
  isActive?: boolean;            // pause/resume without unmount
}
```

---

## 7. Hooks

From `react-native-qr/scan` (provider-neutral) and provider subpaths.

```ts
// provider-neutral orchestration (state machine, dedupe, one-shot, cooldown)
export function useQRScanner(options?: ScanOptions & {
  onScan?: (result: ScanResult) => void;
  onError?: (error: QRError) => void;
}): {
  results: ScanResult[];
  lastResult: ScanResult | null;
  isScanning: boolean;
  isPaused: boolean;
  torchEnabled: boolean;
  pause(): void;
  resume(): void;
  reset(): void;             // clears one-shot latch, resumes
  toggleTorch(): void;
  switchCamera(): void;
  // props to spread onto the provider component:
  cameraProps: ProviderCameraProps;
};

// permissions (provider-specific behavior behind common shape)
export function useCameraPermission(): {
  status: QRPermissionStatus;
  request(): Promise<QRPermissionStatus>;
  open(): void; // open OS settings
};

// generation
export function useQRMatrix(opts: EncodeOptions): QRMatrix;              // memoized by normalized opts
export function useQRCodeDataURI(opts: EncodeOptions & QRStyleOptions): string;
```

Back-compat: the existing `useQRScanner` stub signature is superseded but its `onScan`/`onError`/`paused` semantics are preserved through the options object.

---

## 8. Components

```ts
// ---- generation (root / render subpaths) ----

// Universal default: renders an SVG data URI via <Image>. No native peer.
export function QRCode(props: EncodeOptions & QRStyleOptions & {
  onValidate?: (report: QRStyleReport) => void;
  accessibilityLabel?: string;
}): JSX.Element;

// from render/rn-svg — component-level styling, logo compositing
export function QRCodeSVG(props: /* same */): JSX.Element;

// from render/skia — animated/stylized
export function QRCodeSkia(props: /* same */): JSX.Element;

// ---- scanning ----

// from scan/vision-camera  (also scan/expo-camera, scan/web with same prop shape)
export function QRScanner(props: ScanOptions & {
  onScan: (result: ScanResult) => void;
  onError?: (error: QRError) => void;
  style?: ViewStyle;
  children?: React.ReactNode;   // app-owned overlay
  renderOverlay?: (state: { lastResult: ScanResult | null; torchEnabled: boolean }) => React.ReactNode;
}): JSX.Element;
```

`QRScanner` is a thin convenience wrapper composing `useQRScanner` + the provider's camera view. The current stub `QRScannerProps` (`onScan`/`onError`/`paused`) is a subset of the new props.

---

## 9. Events

Emitted via callbacks (not a bus; keeps frames native, results serializable):

| Event | Payload | Notes |
|---|---|---|
| `onScan` | `ScanResult` | one-shot: fires once then auto-pause; continuous: deduped + cooldown |
| `onError` | `QRError` | discriminated by `code`; `recoverable` hints retry |
| `onPermissionChange` | `QRPermissionStatus` | when status transitions |
| `onTorchChange` | `{ enabled: boolean }` | async; reports enable failure |
| `onValidate` (generate) | `QRStyleReport` | style/logo validation outcome |

Per the New-Arch guidance, no arbitrary JS callback runs per-frame natively; only normalized results cross into JS.

---

## 10. Utilities — payload helpers (`react-native-qr/payloads`)

Pure serializers → return plain text/bytes for the encoder. **Never** infer a payload from arbitrary text; never auto-act.

```ts
// v1 (must-support)
export function text(value: string): string;
export function bytes(value: Uint8Array): Uint8Array;
export function url(u: string | URL): string;                          // RFC 3986
export function email(o: { to: string; subject?: string; body?: string; cc?: string; bcc?: string }): string; // mailto RFC 6068
export function tel(number: string): string;                           // tel RFC 3966
export function sms(o: { to: string; body?: string }): string;         // sms: URI
export function geo(o: { lat: number; lng: number; alt?: number; uncertainty?: number }): string; // geo RFC 5870
export function wifi(o: {
  ssid: string; password?: string;
  security?: 'WPA' | 'WEP' | 'nopass'; hidden?: boolean;
}): string;                                                            // WIFI:...;; (escaped) — plaintext creds noted
export function vcard(o: VCardInput, version?: '3.0' | '4.0'): string; // RFC 6350 / 3.0
export function otpauth(o: {
  type: 'totp' | 'hotp'; label: string; secret: string;               // Base32
  issuer?: string; algorithm?: 'SHA1' | 'SHA256' | 'SHA512';
  digits?: 6 | 8; period?: number; counter?: number;                  // counter required for hotp
}): string;                                                            // secret-bearing; never logged

// later (should-support) — separately versioned, documented
export function icalEvent(o: VEventInput): string;                     // RFC 5545
export function bitcoin(o: { address: string; amount?: string; label?: string }): string; // BIP 21
export function ethereum(o: { address: string; chainId?: number; value?: string }): string; // ERC-681
export function upi(o: { pa: string; pn?: string; am?: string; cu?: string; tn?: string; tr?: string }): string; // NPCI upi://pay
// EMVCo, GS1 Digital Link, MECARD, crypto/Multipart-UR: later, spec-gated
```

Optional convenience: a matching **parser** set exposed on `ScanResult.parsed` (best-effort, additive, never replaces `value`).

Security contract (all helpers): never log secrets (OTP, Wi-Fi pw, keys); return decoded content as untrusted; host app confirms all actions.

---

## 11. Developer ergonomics

| Need | API |
|---|---|
| One-shot scan | `mode: 'one-shot'` (default) → `onScan` fires once, auto-pause; `reset()` to scan again |
| Continuous scan | `mode: 'continuous'` + `cooldownMs` + `dedupe` |
| Pause / resume | `isActive` prop, or `pause()`/`resume()` from hook (camera stays mounted) |
| Torch | `torch` prop / `toggleTorch()`; capability-gated, async failure reported |
| Camera switch | `camera: 'back' \| 'front'` / `switchCamera()` |
| Device selection | `cameraId` (advanced) |
| Scan region | `region` normalized 0..1 rect → mapped to provider ROI (`rectOfInterest` / ML Kit) |
| Overlay | `children` or `renderOverlay` — app-owned React nodes; corner points normalized for drawing |
| Permissions | `useCameraPermission()` — explicit `request()`, never on import/mount |
| Still image | `scanImage(uri)` (provider-dependent; v1 where provider supports it, else v2 `native-image`) |
| System scanner | `launchSystemScanner()` (v2 `scan/system`) |

---

## 12. Usage examples (snippets only)

### Generate (universal, zero native peer)

```tsx
import { QRCode } from 'react-native-qr';

<QRCode value="https://example.com" size={240} ecc="M" />
```

### Generate with logo (forces ECC H, validated)

```tsx
import { QRCodeSVG } from 'react-native-qr/render/rn-svg';

<QRCodeSVG
  value="https://example.com"
  size={280}
  logo={{ source: require('./logo.png'), sizeRatio: 0.18 }}
  onValidate={(r) => { if (!r.ok) console.warn(r.errors); }}
/>
```

### Scan — one-shot with VisionCamera

```tsx
import { QRScanner } from 'react-native-qr/scan/vision-camera';

<QRScanner onScan={(r) => navigate('Result', { value: r.value })} />
```

### Scan — continuous with hook + custom overlay (Expo)

```tsx
import { CameraView } from 'expo-camera';
import { useQRScanner, useCameraPermission } from 'react-native-qr/scan/expo-camera';

function Scanner() {
  const { request, status } = useCameraPermission();
  const { cameraProps, lastResult, toggleTorch } = useQRScanner({
    mode: 'continuous',
    cooldownMs: 2000,
    region: { x: 0.1, y: 0.3, width: 0.8, height: 0.4 },
    onScan: (r) => console.log(r.value),
  });
  if (status !== 'granted') return <Button title="Allow camera" onPress={request} />;
  return <CameraView {...cameraProps} style={{ flex: 1 }} />;
}
```

### Payload helpers

```ts
import { wifi, otpauth } from 'react-native-qr/payloads';
import { QRCode } from 'react-native-qr';

<QRCode value={wifi({ ssid: 'Cafe', password: 'hunter2', security: 'WPA' })} />
<QRCode value={otpauth({ type: 'totp', label: 'ACME:alice', secret: 'JBSWY3DPEHPK3PXP', issuer: 'ACME' })} />
```

### Matrix + custom rendering

```ts
import { useQRMatrix } from 'react-native-qr';
const m = useQRMatrix({ value: 'DATA', ecc: 'Q' });
// m.size, m.version, m.get(r,c) → feed any renderer
```

---

## 13. Migration paths

### From `react-native-qrcode-svg` (generation)

| Old | New |
|---|---|
| `<QRCode value size color backgroundColor />` | `<QRCode value size color backgroundColor />` (drop-in for common props) |
| `ecl="H"` | `ecc="H"` |
| `logo={{...}} logoSize` | `logo={{ source, sizeRatio }}` (auto-forces H, validated) |
| `getRef`/`toDataURL` | `useQRCodeDataURI(opts)` or `QRCode` over `render/svg` |
| requires `react-native-svg` always | default `QRCode` needs no peer; use `render/rn-svg` for parity |

### From `react-native-qrcode-scanner` (archived) / `react-native-camera`

| Old | New |
|---|---|
| `<QRCodeScanner onRead={e => e.data} />` | `<QRScanner onScan={r => r.value} />` (from `scan/vision-camera` or `scan/expo-camera`) |
| `reactivate()` / `reactivateTimeout` | `mode: 'continuous'` + `cooldownMs`, or `reset()` |
| `topContent`/`bottomContent` | `children` / `renderOverlay` |
| RN-camera permission flow | `useCameraPermission()` |
| dead RN-camera dependency | pick a maintained provider subpath |

### From `expo-barcode-scanner` (removed) / `expo-camera`

| Old | New |
|---|---|
| `BarCodeScanner` (removed) | `QRScanner` from `scan/expo-camera` |
| `onBarCodeScanned={({ data, type }) => ...}` | `onScan={(r) => r.value /* r.format */}` |
| `barCodeScannerSettings={{ barCodeTypes }}` | `formats={['qr']}` |
| manual dedupe with `scanned` state | built-in `dedupe` + `mode: 'one-shot'` |
| `cornerPoints` OS-inconsistent ordering | normalized `[TL,TR,BR,BL]` + `coordinateSpace` |

---

## 14. v1 vs later feature matrix

| Area | Capability | v1 | Later |
|---|---|:--:|:--:|
| **Scan** | Provider-neutral scan API + one-shot/continuous/dedupe/cooldown | ✅ | |
| | VisionCamera V5 adapter (`scan/vision-camera`) | ✅ | |
| | Expo Camera adapter (`scan/expo-camera`) | ✅ | |
| | Web `BarcodeDetector` adapter (`scan/web`) | ✅ | |
| | Torch, camera switch, region/ROI, pause/resume | ✅ | |
| | Normalized corner points / bounds / coordinate space | ✅ | |
| | Still-image scan (provider-supported) | ⚠️ where provider supports | full via `native-image` |
| | Owned Fabric/native provider (`scan/native`) | | ✅ v2 |
| | System scanner (`launchSystemScanner`, DataScanner/Code Scanner) | | ✅ v2 |
| | Web fallback JS/WASM decoder (`scan/web-fallback`) | opt-in | |
| | Multi-format (beyond QR) | | ✅ |
| **Generate** | Model 2 v1–40, auto-version, ECC L/M/Q/H (default M) | ✅ | |
| | Numeric/alphanumeric/byte + mixed optimization | ✅ | |
| | Kanji mode | ⚠️ if encoder supports | ✅ validated |
| | UTF-8 text + raw bytes APIs | ✅ | |
| | Explicit ECI controls + segment metadata | | ✅ |
| | Structured Append decode / encode-reassembly | | ✅ (decode first) |
| | Micro QR / Model 1 decode-report | | ✅ opt-in |
| | Animated / Multipart UR | | ✅ separate module |
| **Style** | Dependency-free SVG string/data-URI default | ✅ | |
| | `render/rn-svg` renderer | ✅ | |
| | `render/skia` renderer | optional | ✅ expand |
| | Safe styling validation + `QRStyleReport` | ✅ | |
| | Rounded modules/eyes (safe caps), logo (H-forced) | ✅ | |
| | Gradients (contrast-gated) | ✅ | |
| | Expert profiles, calibrated gradient/rendered-image decode checks | | ✅ |
| **Permissions** | `useCameraPermission` + granular states | ✅ | |
| | Expo config plugin (permission strings) | ✅ | |
| **Utilities** | text, bytes, url, email, tel, sms, geo, wifi, vcard, otpauth | ✅ | |
| | iCal, BIP21, ERC-681, UPI, EMVCo, GS1, MECARD | | ✅ spec-gated |
| | Payload parsers on `ScanResult.parsed` | best-effort | ✅ expand |

---

## 15. Platform capability summary

| Capability | RN iOS/Android | Expo Go | Expo dev build | Web | macOS/Win |
|---|:--:|:--:|:--:|:--:|:--:|
| Matrix generation | ✅ | ✅ | ✅ | ✅ | ✅ |
| SVG string/data URI | ✅ | ✅ | ✅ | ✅ | ✅* |
| RN SVG / Skia render | peer | if peer | ✅ | ✅ | peer |
| VisionCamera scan | peer | ❌ | ✅ | ❌ | ❌ |
| Expo Camera scan | peer | ✅ | ✅ | ✅ | ❌ |
| Web scan | — | via Expo | via Expo | ✅ feature-detected | web ctx |

\* test renderer.

---

## 16. Support floor & scope decisions (baked in)

- RN **0.79+**, New-Architecture-first; iOS 15.1 / Android API 24 floors; VisionCamera path may require iOS 15.5.
- **QR-only** public product in v1 (`BarcodeFormat` union widens later).
- No package-owned TurboModule/Fabric/JSI in v1 (deferred to `scan/native` / `native-image`).
- macOS/Windows: **generation-only** promise initially.

---

## 17. Unresolved PM decisions

1. **Publish name/scope** — confirm `@rnqr/react-native-qr` (or chosen org scope) to reserve.
2. **Flagship scan provider** — advertise VisionCamera as flagship while keeping Expo parity, or make Expo Camera the beginner default in docs?
3. **Launch renderer** — ship only dependency-free SVG/data-URI `QRCode` in v1, or also ship `render/rn-svg` `QRCodeSVG` at launch?
4. **Still-image decode in v1** — expose `scanImage` where providers support it, or defer entirely to v2 `native-image`?
5. **Web fallback decoder** — pick+maintain a bundled optional decoder (`scan/web-fallback`) or ship only the injection interface?
6. **Kanji in v1** — depend on an encoder that ships validated Shift-JIS Kanji, or mark Kanji "later"?
7. **Encoder dependency** — Project Nayuki (MIT, matrix-friendly) vs `node-qrcode` (stale) vs `@paulmillr/qr` — pick the v1 core encoder.
8. **VisionCamera plugin target** — first-party V5 `react-native-vision-camera-barcode-scanner` (recommended) confirmed over community V4-pinned plugin.
9. **`ScanResult.parsed` scope** — how many payload parsers ship in v1 vs later.
10. **ECI default** — evidence-based choice of no-ECI mobile-compat UTF-8 vs ECI-26 explicit (needs device tests before locking).

---

## Agent Status

**Complete.** Designed the full public API surface for `react-native-qr` (hooks, components, types, events, payload utilities, configuration, subpath export map, usage examples, migration paths, ergonomics, and a v1-vs-later feature matrix) with no changes to `src/`.

**Conflict resolved:** v1 is **adapter-first** (VisionCamera / Expo Camera / Web behind a provider-neutral contract); an **owned Fabric/native provider (`scan/native`) is the phased v2 alternative**, adoptable without an API migration. Justification favors DX-per-maintenance in v1 and defers native ownership until non-GMS/FOSS/system-scanner demand is proven.

**Publish name:** unscoped `react-native-qr` is taken; recommend scoped **`@rnqr/react-native-qr`**. API is name-agnostic.

**Open items:** 10 PM decisions above (name/scope, flagship provider, launch renderer, still-image, web fallback, Kanji, encoder choice, VC plugin, parser scope, ECI default).

*No source under `src/` was modified. Only this research/plan markdown was written.*
