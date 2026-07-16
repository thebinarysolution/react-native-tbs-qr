# Testing Strategy — `react-native-qr`

> **Agent:** Agent 7 — Testing Strategy
> **Date:** 2026-07-16
> **Scope:** Complete test strategy design for generation, scanning orchestration, renderers, provider adapters, native glue, examples, and CI. No implementation, no `src/` changes.
> **Inputs:** `02-architecture-2026.md`, `03-qr-standards.md`, `06-internet-research.md`, `01-market-research.md`.

---

## 1. Architectural assumptions this strategy is built on

Per Agent 2's executive decision (the current architecture baseline), this package:

- Has a **zero-runtime-dependency pure TypeScript** encoder core (matrix, ECC, masking).
- Ships a **dependency-free SVG string/data-URI renderer** as the universal default, with optional `render/rn-svg` and `render/skia` subpaths.
- Does **not** own a camera view or native Fabric component in v1. Scanning is a **provider-neutral orchestration layer** (`./scan`) over optional adapters: `scan/vision-camera`, `scan/expo-camera`, `scan/web`.
- Has **no package-owned TurboModule/JSI** in v1.
- Targets **React Native 0.79+, New Architecture only** (per `06-internet-research.md`, 0.82+ cannot disable New Architecture; 0.80 froze Legacy; 0.81 is the last release that *can* run Legacy).

This has one direct consequence for test design that must be stated up front:

> **Open architecture conflict (see `00-orchestration-status.md`):** Agent 2 recommends adapter-only scanning (no owned camera view); Agent 6 recommends a package-owned Fabric scanner component on AVFoundation/CameraX. This document is written primarily for the **adapter-only** path (Agent 2), because it is labeled the executive decision, but every native-test section below also states what changes if the Feature Planner / Native Expert instead approve a package-owned Fabric scanner. Do not delete the native-test section if that pivot happens — expand it.

Given adapter-only scanning, the bulk of this package's *own* logic is:

1. Pure TS QR encoding (matrix/ECC/masking/segments).
2. Pure TS payload helpers (URL, mailto, tel, sms, geo, Wi-Fi, vCard, OTPAuth).
3. Pure TS styling/logo validation.
4. Pure TS/renderer-agnostic SVG string generation.
5. Pure TS scanner **policy** (one-shot, dedupe, cooldown, lifecycle) — provider-neutral, no native code.
6. Thin **adapters** that translate each provider's result shape into the package's normalized `ScanResult`.
7. Packaging/export-graph correctness (subpath isolation, optional peers, Metro resolution, Expo Go safety).

That means most of this package is testable with **fast, deterministic JS unit/integration tests**, and native/device testing is concentrated on *adapter integration correctness* and *packaging*, not on owning a camera pipeline. This is a favorable position and the strategy should exploit it: keep the pure-TS core near 100% branch coverage with fast tests, and reserve expensive device/CI time for the smaller adapter/native surface.

---

## 2. Test pyramid mapped to package layers

```mermaid
flowchart TB
  L5[Device farm / manual exploratory<br/>real cameras, real QR prints, real lighting]
  L4[Example-app E2E<br/>Detox/Maestro on simulators+physical devices]
  L3[Native adapter tests<br/>XCTest + Android instrumented, contract-level]
  L2[Integration tests<br/>Jest + RN Testing Library, mocked providers]
  L1[Unit tests<br/>Jest, pure functions, property-based, conformance vectors]

  L1 --> L2 --> L3 --> L4 --> L5
```

Cost and flake risk increase going up. Coverage volume should decrease going up. Target rough proportions:

| Layer | Approx. share of test count | Runs on every PR? |
|---|---:|---|
| L1 Unit | ~65% | Yes, every push |
| L2 Integration | ~20% | Yes, every push |
| L3 Native adapter | ~8% | Yes (CI simulators/emulators), nightly on real devices |
| L4 Example E2E | ~5% | On PR touching examples/adapters; nightly full run |
| L5 Device farm / manual | ~2% (but release-gating) | Pre-release only, plus scheduled regression sweeps |

---

## 3. Unit tests (Layer 1)

Framework: **Jest** with `ts-jest`/`swc` transform, run under Node (no RN runtime needed for pure-TS modules). Add **`fast-check`** for property-based tests where standards-shaped invariants exist (e.g., "encode→decode round-trips for all valid byte arrays," "quiet zone is always ≥4 modules").

### 3.1 Encoder matrix (core correctness — highest priority)

This is the module where silent bugs are most damaging (a wrong bit is a QR that a camera cannot read, and the failure mode looks fine in developer testing).

- **Version selection:** for every version 1–40 and each ECC level, assert exact published capacity boundaries from `03-qr-standards.md` (e.g., V1-L: 41 numeric / 25 alphanumeric / 17 bytes / 10 Kanji; V40-L: 7,089 / 4,296 / 2,953 / 1,817). Test the boundary exactly and boundary+1 (must overflow to next version or throw on forced version).
- **Mode selection / segmentation:** numeric-only, alphanumeric-only, byte-only, Kanji-only, and mixed-mode inputs; assert the encoder chooses the smaller total bit cost when segment-mode switching helps (per §"Encoding modes" guidance). Include adversarial strings that look numeric but contain one non-digit character at various positions.
- **Bit-level construction:** verify mode indicator, character-count indicator width (which varies by version range), and terminator/padding bytes against hand-computed or independently-generated expected bitstreams for a curated set of small vectors.
- **Reed–Solomon / ECC codewords:** generate codewords for known small vectors (e.g., the classic "01234567" V1-M example commonly used in QR tutorials, and ISO Annex worked examples where obtainable) and assert exact codeword bytes.
- **Codeword interleaving/block structure:** for versions with multiple blocks (mid-to-high versions), assert correct block group sizes and RS interleaving order.
- **Masking:** implement and test all eight mask patterns (0–7) independently against the mask-formula truth table; assert penalty-rule scoring (long runs, 2×2 blocks, finder-like 1:1:3:1:1 patterns, dark/light imbalance) on constructed matrices designed to trigger each penalty rule in isolation; assert automatic mask selection picks the minimum-penalty mask; assert a fixed-mask override (advanced API) bypasses scoring.
- **Function pattern placement:** for every version, assert finder patterns (3× at fixed corners), separators, timing patterns, and alignment-pattern centers (versions 2–40) are placed at the exact standard coordinates and are never overwritten by data placement. This test should render the raw boolean function-pattern mask and diff it against a table of expected reserved coordinates, not just "spot check."
- **Format/version information:** assert correct BCH-encoded format info (ECC level + mask) for all 32 combinations, and version information for versions 7–40.
- **Quiet zone metadata:** assert the encoder/metadata always reports a ≥4-module recommendation and that requested output dimensions include it.
- **Text vs. bytes API:** UTF-8 string in → correct byte-mode segment; `Uint8Array` in → byte-for-byte preserved, never round-tripped through a lossy string conversion. Include NUL bytes and invalid-UTF-8 byte sequences in the binary path (must not throw, must not silently mutate bytes).
- **Kanji mode:** validated Shift JIS mapping table test — assert every character in the supported subset encodes to the documented 13-bit value, and assert characters *outside* the mapping are rejected/fallback to Byte mode rather than being silently misencoded. Do not just test "some" Kanji characters; iterate the full supported table.
- **ECI (later milestone, but tests should exist as soon as the option ships):** `eci: "utf-8" | number | "none" | "auto"` produces the documented byte sequence with/without an ECI header; unknown assignment numbers preserved, not rejected.
- **Error/overflow behavior:** forced-version + oversized payload → explicit overflow error, never silent truncation or ECC downgrade (this is an explicit non-goal in `03-qr-standards.md` and must have a dedicated negative test).
- **Determinism:** encoding the same input+options twice yields byte-identical matrices (required for snapshot/golden tests downstream and for server-side asset generation use cases).
- **Property-based tests (fast-check):**
  - For random byte arrays of length 0..N, `decode(encode(x)) === x` using an independent reference decoder (see §11 fixture strategy) as the oracle, not the same encoder.
  - For random valid inputs, quiet zone ≥ 4 modules always holds.
  - For random inputs, exactly one mask (0–7) is selected and it is within the valid penalty-minimizing set (allow ties, assert the selected mask's penalty is the minimum across all eight computed penalties).
  - Encoding is pure/side-effect-free: same input twice never mutates a shared internal buffer visible to the caller (guards against a bug class where callers holding two matrices see one mutate the other).

### 3.2 ECC / conformance vectors (independent of the matrix unit tests above)

Treat this as its own suite because it is the standards-conformance gate, not implementation-detail testing:

- Maintain a versioned **conformance fixture set** (see §11) sourced from at least two independent implementations (e.g., Project Nayuki QR Code generator output and `node-qrcode`/ZXing output) for every (version, ECC level, mode) combination that is feasible to enumerate, plus documented ISO worked examples where legally obtainable.
- Differential test: this package's matrix output must byte-for-byte equal at least one independent encoder's *module matrix* for a representative sample across all 40 versions × 4 ECC levels (160 combinations minimum, more for mixed-mode segment cases). Do not compare rendered images — compare the boolean matrix directly to avoid renderer-introduced noise.
- Round-trip every mask 0–7 explicitly (fixed-mask advanced API) through an independent decoder to prove decodability, not just penalty-score correctness.
- Maintain a CHANGELOG-style fixture version file; any change to conformance fixtures requires explicit review sign-off (these are the vectors that guarantee interoperability, not implementation preference).

### 3.3 Payload helpers

Each helper gets its own suite, validated against its governing spec, not against "looks plausible":

| Helper | Spec | Key test cases |
|---|---|---|
| Plain text/bytes | — | UTF-8 passthrough, binary passthrough, empty string, max length boundary |
| URL | RFC 3986 | valid/invalid schemes, percent-encoding of reserved chars, IDN hosts, no proprietary redirect wrapping |
| `mailto:` | RFC 6068 | address + subject/body/cc percent-encoding, multiple recipients, missing address error |
| `tel:` | RFC 3966 | valid E.164-like numbers, extension params, invalid-character rejection |
| `sms:` | applicable URI spec / documented platform subset | body param encoding, explicitly reject/flag undocumented `SMSTO:`-only output as non-default |
| `geo:` | RFC 5870 | lat/long range validation, optional altitude/uncertainty, malformed coordinate rejection |
| Wi-Fi | de facto ZXing/Android convention | escaping of `\ ; , : "`, WPA/WEP/open/hidden combinations, explicit doc-test that credentials are plaintext (no accidental "looks encrypted" claim) |
| vCard 3.0 / 4.0 | RFC 6350 (v4) | CRLF line endings, property escaping, UTF-8 names, folding of long lines, MECARD compact profile if implemented |
| OTPAuth | Google Authenticator Key URI Format | Base32 secret validation, TOTP vs HOTP required-field differences (HOTP counter required), digits/period/algorithm validation, **must not log secret** — add a test that asserts no helper function calls `console.*` with the secret present |

Cross-cutting helper tests:

- **Security invariants as unit tests, not just docs:** assert helpers never auto-execute/auto-open URIs, never mutate global state, and (via a lint-style test that scans helper source or intercepts `console`/`fetch`) never transmit or log sensitive fields (OTP secret, Wi-Fi password, vCard data marked sensitive).
- **No cross-inference:** assert that passing arbitrary text through the plain-text helper never gets reclassified as Wi-Fi/vCard/etc. — only the explicitly selected helper produces that payload shape.
- **Round-trip where a parser counterpart exists:** if the package also parses these URI schemes back into structured data (decode-side), round-trip helper→parser→original struct for representative and edge-case inputs.

### 3.4 Styling validators

Directly test the "V1 styling validation contract" checklist in `03-qr-standards.md` as enumerated assertions, one test per numbered rule:

1. Quiet zone rejection below 4 modules in the safe API (with an explicit unsafe/expert override test path if that override exists).
2. Contrast: construct dark/light color pairs at exactly 4.5:1, just above, and just below relative luminance contrast; assert pass/reject boundary.
3. Alpha/transparency rejected unless a composited-background validation path is exercised; test that compositing math (alpha over a given background) is correct via known color-blend fixtures.
4. Protected-region intersection: construct synthetic "logo boxes" and "gradient regions" that touch finder/separator/timing/alignment/format/version modules at every version's alignment-pattern coordinates (this must reuse the exact placement tables from §3.1, not a re-derived copy, to avoid drift between the two suites) and assert rejection.
5. Corner radius ≤25%, inset/gap ≤10% of module width — boundary and over-boundary tests.
6. Gradient sampling: multiple stops, assert the worst-case (lightest dark-module) stop is the one checked against contrast, not just the average or first stop.
7. Opaque logo requires ECC H — assert automatic upgrade-or-reject behavior (per policy: never silently downgrade, so if H causes overflow the API must surface an explicit error, not fall back to a lower ECC).
8. Logo bounding box ≤20% safe / ≤25% hard-custom-cap of matrix side.
9. Logo occlusion ≤8% of non-function modules after padding — test with logos of varying aspect ratio and off-center placement attempts (must be rejected or re-centered per policy, whichever the API contract says).
10. Logo padding ring ≥1 module, and must not intersect protected regions even after padding is added (padding can push a logo's *effective* footprint into a protected region — this is an easy off-by-one bug and needs a dedicated test).
11. Integer pixels-per-module enforcement; warn (not silently round) below 4 px/module.
12. Confirm inverted polarity, background imagery, random module shapes, and altered finder geometry are all rejected or explicitly out-of-scope-for-safe-preset with a clear error/warning code, not a silent pass.

Additional validator tests:

- Validator output must include calculated version, module count, px/module, ECC, computed contrast minimum, logo-covered module count, and protected-region intersection list — assert the shape of this diagnostic object, since downstream tooling/docs will depend on it.
- Validator "pass" must never be conflated with "guaranteed scannable" — add a doc-comment/type-level test (e.g., a lint rule or a snapshot of public API doc strings) ensuring the pass result type/naming does not imply a scan guarantee.

### 3.5 Scanner policy / orchestration (provider-neutral, pure JS)

This is unit-testable without any camera because it only consumes synthetic provider events:

- **One-shot behavior:** feed a sequence of identical detections; assert only one `onScan` fires and the policy transitions to a paused/stopped state.
- **Continuous mode + dedupe:** feed repeated identical detections at varying intervals; assert cooldown window suppresses duplicates and that changing the payload immediately breaks dedupe (a new distinct value should never be suppressed by a previous value's cooldown).
- **Dedupe key correctness:** assert dedupe uses raw payload + format (per `03-qr-standards.md` guidance to dedupe on raw payload+format, not interpreted display text).
- **Pause/resume:** assert no callbacks fire while paused, and resuming does not replay a stale buffered detection.
- **Lifecycle-driven stop:** simulate "screen unfocused"/"app backgrounded" events and assert the policy stops requesting/consuming provider frames (test the *contract* the adapters must honor — that policy emits a stop/pause instruction — even though the actual camera stop is native).
- **Multiple simultaneous codes:** feed a multi-detection frame payload; assert the policy's documented behavior (first-match, all-matches, or explicit multi-result callback) rather than an undefined merge.
- **Error propagation:** simulate provider error events (permission denied, camera unavailable, model downloading) and assert each maps to a distinct, documented error code/type — never a generic `Error`.
- **Result normalization:** feed provider-shaped raw results (VisionCamera shape, Expo Camera shape, Web `BarcodeDetector` shape — using literal fixture objects copied from each provider's documented/observed output) through each adapter's normalizer and assert the output always matches the single stable `ScanResult` contract (`value`, `rawBytes?`, `format`, `bounds?`, `cornerPoints?`, coordinate-space tag, `timestamp`, `provider`). This is the single most valuable integration-shaped unit test in the whole suite, because cross-platform `cornerPoints` ordering is a documented real-world inconsistency (`06-internet-research.md` §4, Expo docs) — pin exact fixture-to-output mappings per provider so any future provider SDK change that reorders corner points is caught immediately.

### 3.6 Renderer unit tests (SVG string / data URI)

- SVG path/string builder: given a known small matrix, assert exact SVG output string (this doubles as the seed for golden tests in §12, but should also have fast unit-level exactness checks for a handful of hand-verified small matrices, independent of the golden-file mechanism).
- Assert one/few `<path>` elements are emitted per color, not one element per module (performance requirement from `02-architecture-2026.md` §12 — this is a correctness-of-intent test, not just output-shape).
- Data URI encoding correctness (proper `%`-escaping vs. base64 mode, if both are offered) and round-trip decodability of the URI back to the original SVG string.
- View box includes the full quiet zone; verify computed dimensions equal `(moduleCount + 8) × pixelsPerModule` per the documented formula.
- Determinism: same matrix+options → byte-identical SVG string every time (required for golden tests to be stable).

---

## 4. Integration tests (Layer 2)

Framework: **Jest + `@testing-library/react-native`**, running against a React Native runtime (Jest's RN preset / `react-native` test environment), with provider native modules **mocked**, not real.

### 4.1 Component integration

- `<QRCode />` (or equivalent default-renderer component): mount with representative option sets (small URL, near-capacity payload, logo present, RTL layout) and assert it renders without throwing and produces the expected image/SVG source.
- Re-render behavior: changing `value`/options triggers exactly one re-encode (assert via a spy/mock on the encoder module) — guards against the "memoize by normalized options" performance requirement regressing into re-encoding on every render.
- Memoization correctness: identical options object recreated on every render (new reference, same values) must **not** cause re-encoding; a genuinely different value must.

### 4.2 Provider adapter integration (mocked providers)

For each adapter (`scan/vision-camera`, `scan/expo-camera`, `scan/web`):

- Mock the peer package's public surface (e.g., mock `react-native-vision-camera-barcode-scanner`'s `CodeScanner`/hooks, mock `expo-camera`'s `CameraView`/`onBarcodeScanned`, mock `globalThis.BarcodeDetector`) and assert the adapter:
  - Requests only QR format by default, and only requests additional formats when explicitly configured (performance/behavior contract from `02-architecture-2026.md` §15).
  - Normalizes results into the stable `ScanResult` shape (reuses fixtures from §3.5's normalization tests, but here exercised through the real adapter code path rather than a hand-called normalizer function).
  - Surfaces permission states (`granted`/`denied`/`blocked`/`unavailable`/`undetermined`) distinctly and never auto-re-prompts after a denial.
  - Ties camera activation to a focus/active prop and calls the provider's stop/pause path when that prop flips off.
  - Never receives or stores a frame buffer in adapter-owned JS state (assert by inspecting the mock call arguments — the adapter should only ever touch already-decoded event payloads, never a raw frame object; if a frame reference is passed for advanced APIs, assert it's forwarded opaquely and disposed, never introspected).

### 4.3 Import-graph / subpath isolation tests

This category is unusually important for this specific architecture (`02-architecture-2026.md` §4, §14) and is easy to skip because it doesn't look like "normal" testing:

- **Root-import purity test:** in a clean test file that imports only the package root, assert (via `jest.mock` throwing on any attempt to `require`/`import` `react-native-vision-camera*`, `expo-camera`, `react-native-svg`, or `@shopify/react-native-skia`) that none of those modules are evaluated. This directly encodes the rule "the root entry must never import a camera package, Skia, Expo, or `react-native-svg`."
- **Per-subpath isolation test:** for each optional subpath (`render/rn-svg`, `render/skia`, `scan/vision-camera`, `scan/expo-camera`, `scan/web`), assert importing that subpath alone does **not** transitively import the *other* optional peers (e.g., importing `scan/expo-camera` must not touch VisionCamera or Skia modules).
- **Missing-peer behavior:** simulate the optional peer package not being installed (module resolution failure) and assert the adapter throws a clear, actionable setup error at first *use* (not at package import time) rather than crashing the whole app at startup — this directly implements the "optional peer metadata alone does not prevent Metro from evaluating an accidental import" risk called out in the architecture doc.
- **Exports map / Metro compatibility:** add a small fixture project (or reuse the example apps, §9) that resolves each subpath through Metro's `exports` field resolution (and, if CJS/ESM dual output is kept, through plain Node `require`/`import`) and asserts the resolved file matches expectations for each `browser`/`react-native`/`types`/`module`/`import`/`require` condition actually declared in `package.json`.

### 4.4 Expo Go vs. dev-build safety

- Assert that importing the package root and the `render/svg` + `scan/expo-camera` subpaths does not throw inside an Expo Go-like module environment (simulate by mocking the modules Expo Go does *not* ship, i.e., anything VisionCamera-related, as unresolved).
- Assert that importing `scan/vision-camera` in that same simulated Expo-Go-like environment produces the documented "requires a development build" error rather than an opaque native-module-not-found crash.

---

## 5. Native tests (Layer 3)

### 5.1 What "native" means under the adapter-only architecture (primary path)

Because v1 has **no package-owned native module, Fabric component, or TurboModule** (per Agent 2), there is intentionally little package-owned native *code* to unit test with XCTest/Espresso. Native testing responsibility shifts to **contract and integration correctness** rather than algorithm correctness:

- **Podspec / Gradle module resolution:** CI job that runs `pod install` (iOS) and a Gradle sync (Android) against a fresh RN app with the package + each optional peer combination (none, VisionCamera only, Expo Camera only, both) and asserts a clean build. This catches native dependency conflicts (e.g., duplicate ML Kit pods, Nitro module version mismatches) before they reach consumers.
- **Expo config plugin (if shipped):** a native-build-level test (via `expo prebuild` in CI) that the config plugin correctly injects `NSCameraUsageDescription`/`android.permission.CAMERA`/any documented manifest entries into generated `ios/`/`android/` projects, and is idempotent across repeated `prebuild` runs.
- **16 KB Android page-size compatibility:** since the package itself should have no native `.so`, this is mostly a *verification* test — assert (via a CI job or a documented manual check against Google's page-size compatibility tooling) that the package ships zero native binaries, and run a smoke instrumented test on a 16 KB-page-size Android 15+ emulator image to confirm the app still boots/scans with each optional native peer installed.
- **XCTest — thin adapter contract tests only:** if any Swift glue is ever added later (e.g., a permission-status bridging helper), XCTest coverage should assert only the translation contract (native enum → JS-facing string union), not camera behavior, since camera behavior belongs to the provider.
- **Android instrumented tests (AndroidX Test / Espresso) — same scoping principle:** any Kotlin glue is tested for correct enum/error translation and lifecycle forwarding, not for CameraX/ML Kit correctness (that is VisionCamera's and Expo's testing responsibility, not this package's).

### 5.2 Contingency: if a package-owned Fabric scanner view is approved (Agent 6's path)

If the Feature Planner / Native Expert resolve the open conflict in favor of a package-owned scanner (Fabric + AVFoundation/CameraX per `06-internet-research.md`), this section must expand substantially before that milestone ships:

- **iOS XCTest suite** covering, at minimum:
  - `AVCaptureSession` configuration correctness (only requested metadata types enabled; QR-only by default).
  - `rectOfInterest` coordinate math for a supplied scan region, tested against known input/output coordinate pairs.
  - Corner-point/coordinate normalization from `AVMetadataMachineReadableCodeObject` into the package's normalized coordinate space, across at least three preview-gravity/orientation combinations.
  - `AVCaptureDevice.RotationCoordinator` usage on iOS 17+, with a guarded fallback path tested for iOS 15.1–16.x.
  - Session lifecycle: interruption (e.g., phone call) and resume, backgrounding, and view unmount all correctly stop/release the session (assert via session state inspection, not just "no crash").
  - Permission-flow unit tests using an injectable/mocked `AVCaptureDevice` authorization status.
- **Android instrumented test suite (AndroidX Test + Espresso + CameraX's test utilities)** covering:
  - CameraX `ImageAnalysis` backpressure strategy (latest-frame-only, no unbounded queueing) under synthetic rapid-frame injection.
  - `MlKitAnalyzer` coordinate transform correctness across device rotation states (0/90/180/270).
  - Guaranteed `ImageProxy.close()` on every code path, including exception paths — this should be asserted with an instrumented counter/mock that fails the test if any analyzed frame is never closed.
  - Torch capability gating (`hasFlashUnit()` check before `enableTorch()`), tested against a fake `CameraInfo` reporting no flash unit.
  - Lifecycle binding: `Activity`/`Fragment` destroy correctly unbinds the camera and closes the ML Kit scanner (no leaked native scanner instances — verify via a leak-detection assertion, e.g. LeakCanary-style hook or explicit disposal-call count).
  - 16 KB page-size compatibility becomes load-bearing at this point (this package would now ship real native `.so` transitively via CameraX/ML Kit), and needs its own dedicated CI lane on a 16 KB emulator image.
- Both suites should additionally cover the **Google Code Scanner** / **VisionKit DataScanner** "system scanner" convenience APIs if implemented, with explicit `isSupported`/`isAvailable` capability-gating tests (never a bare OS-version check, per `06-internet-research.md` §2).

Until that pivot is approved, keep §5.1 as the active plan and treat §5.2 as a pre-written spec ready to activate.

---

## 6. Performance benchmarks

### 6.1 Generation latency

- Tooling: a dedicated benchmark script (Node-runnable, since the encoder core has no RN dependency) using a micro-benchmark harness (e.g., `tinybench` or a hand-rolled warmup+median-of-N harness — avoid relying on wall-clock single runs, which are noisy).
- Representative payload set (must match `02-architecture-2026.md` §15's stated benchmark intent): a short URL (~25 chars), a medium payload (vCard, ~200 chars), a payment-style payload (~500 chars), and a near-capacity payload for a mid version (~V20) and for V40 at each ECC level.
- Metrics per payload: p50/p95/p99 encode time, matrix construction time, and SVG string generation time, measured separately so regressions can be attributed to the encoder vs. the renderer.
- Regression gate: fail CI (or flag for manual review, see §6.4) if p95 for any tracked payload regresses beyond a defined threshold (e.g., 20%) versus the committed baseline in the repo.
- Also benchmark inside an actual RN environment (not just Node) for at least the default component mount+render path, since JS-engine (Hermes) behavior can differ from Node/V8 for the same code.

### 6.2 Scan FPS / time-to-first-scan / dropped frames

Because scanning is provider-owned, this package cannot benchmark camera FPS directly — it can only benchmark **its own overhead** on top of the provider, and must separately document/collect provider-level numbers:

- **Adapter overhead benchmark:** measure the JS-thread time consumed by the adapter's normalization + policy (dedupe/cooldown) code per simulated detection event, using synthetic high-frequency mock events (e.g., simulate VisionCamera's `onCodeScanned` firing at 30–60 Hz) to ensure the policy layer never becomes the bottleneck (target: sub-millisecond p95 per event on a mid-tier device profile).
- **Time-to-first-scan (TTFS):** an example-app-level, device-measured metric (not a pure unit benchmark) — measure wall-clock time from camera-mount to first successful decode callback, on both a recommended high-performance provider (VisionCamera) and the Expo Camera path, on a curated low/mid/high-end device set (§10). Track this over time; it is more product-relevant than raw camera FPS.
- **Dropped-frame / backpressure verification:** for the VisionCamera adapter, confirm (via the adapter's configuration, not by re-testing VisionCamera itself) that it requests/relies on latest-frame backpressure and never accumulates a queue; verify with a synthetic burst of simulated frames that the adapter's own state never grows unbounded (a memory/array-length assertion suffices — this is a stress test, see §7).

### 6.3 Memory

- **Generation memory:** heap-snapshot diffing (Node `--expose-gc` + manual snapshots, or a wrapper like `memwatch`-style sampling) across repeated encode calls for the largest supported payload (V40-H) to confirm no growing retained-size trend across N=1000 iterations (guards against accidental caching/memoization without bounds).
- **Scanner policy memory:** same repeated-iteration heap check for the dedupe/cooldown state across thousands of synthetic detection events, confirming the internal recent-results buffer is bounded (a fixed-size ring buffer or TTL-evicted map, not an ever-growing array/Set).
- **Adapter memory (device-level, example app):** track native-side memory via platform profilers (Xcode Instruments / Android Studio Profiler + `adb shell dumpsys meminfo`) during a long scanning session in the example apps — this is where a leaked `ImageProxy` or un-disposed native scanner would actually show up, and it belongs to Layer 4/5 rather than a Jest test, but must be scheduled (see §10).

### 6.4 Benchmark CI integration

- Run generation-latency and policy-overhead benchmarks on every PR touching `src/` core/scan directories, but treat them as **advisory** (report a comment/annotation with delta vs. baseline) rather than hard-failing on noisy CI runners, unless the regression exceeds a large, clearly-noise-exceeding threshold.
- Run the fuller device-level TTFS/memory benchmarks (§6.2 TTFS, §6.3 device-level) on a **nightly** schedule against the example apps on real/farm devices, not on every PR, because they are slow and device-availability constrained.

---

## 7. Stress tests / memory tests

Distinct from performance benchmarks (which measure "how fast/how much"), stress tests target **robustness under adverse or extreme conditions** — the goal is "does it break," not "how fast is it."

- **Encoder fuzzing:** feed the encoder random byte arrays (including 0-length, 1-byte, max-capacity, and max-capacity+1), random Unicode strings (including combining characters, emoji, RTL text, and lone surrogates), and assert it never throws an *unhandled/uncategorized* exception — every failure path must resolve to a documented, typed error.
- **Repeated rapid re-encode:** call the encoder thousands of times in a tight loop with varying options to catch any shared-mutable-state bug (a class of bug that single-call unit tests cannot catch).
- **Scanner policy stress:** feed thousands of detection events per second (far beyond any real camera's frame rate) into the dedupe/cooldown policy to confirm no unbounded growth and no callback storm (assert the policy still respects cooldown timing even under an unrealistic input rate).
- **Rapid mount/unmount:** in an integration test (Layer 2, RN Testing Library), mount and immediately unmount the scanner-consuming component hundreds of times in a loop, asserting the mocked provider's "stop/dispose" path is called exactly once per mount with no leaked listeners/timers (use Jest's fake timers and a listener-count assertion on the mock event emitter).
- **Malformed provider payloads:** feed each adapter's normalizer deliberately malformed/partial provider result objects (missing fields, wrong types, null corner points) and assert graceful degradation (normalize what's available, mark unavailable fields as absent) rather than a thrown exception that would crash a consumer's scan screen.
- **Long-running device session (Layer 4/5):** in the example apps, run an extended (e.g., 30–60 minute) scanning session on a physical device with periodic memory sampling to catch slow native leaks that only manifest over time — schedule this as a nightly/pre-release job, not a per-PR job, given its duration.
- **Large logo / extreme styling stress:** validator stress tests with pathological styling inputs (logo exactly at every boundary percentage simultaneously with maximum corner radius and a borderline-contrast gradient) to confirm the validator's checks compose correctly rather than only being tested in isolation.

---

## 8. CI matrix

### 8.1 React Native versions

Per the required matrix (0.79, 0.81, 0.82, 0.85/0.86) and the architecture timeline in `06-internet-research.md`:

| RN version | Architecture under test | Notes |
|---|---|---|
| 0.79 | New Arch (primary); Legacy (secondary, best-effort) | Floor version. Legacy still possible here — see §8.4. |
| 0.81 | New Arch (primary); Legacy (secondary, best-effort) | Last RN release able to run Legacy Architecture at all. |
| 0.82 | New Arch only | New-Architecture-only cutoff; Legacy flags are ignored by RN itself, so no Legacy lane is possible or meaningful here. |
| 0.85 or 0.86 (track whichever is current stable at CI-authoring time) | New Arch only | Current-stable compatibility lane; bump as RN ships new stables so the matrix doesn't silently go stale. |

Policy: **New Architecture is the required, always-green lane for every RN version.** Legacy Architecture lanes for 0.79/0.81 are **best-effort and non-blocking** (allowed to be marked `continue-on-error` in CI) — this matches Agent 2's explicit recommendation not to invest engineering effort in Legacy, while still giving early signal if something Legacy-incompatible sneaks in, in case a consumer genuinely needs the 0.79–0.81 + Legacy combination during their own migration window.

### 8.2 Android API levels

Minimum floor is **API 24** (RN's own floor since 0.76, inherited by an RN 0.79+-targeting library, per `06-internet-research.md` §3). Recommended matrix:

| API level | Android version | Why included |
|---|---|---|
| 24 | 7.0 | Package floor; oldest supported |
| 29 or 30 | 10 / 11 | Mid-range representative; scoped storage / background-permission era |
| 33 | 13 | Notification/permission model changes era |
| 34 | 14 | Foreground-service camera restrictions relevant if any adapter ever uses a foreground service |
| 35 | 15 | 16 KB page-size requirement era — dedicated lane, see §8.5 |
| 36 | 16 | RN 0.81's default target; current-target compatibility |

Both **emulator (CI)** and **physical-device farm (nightly/pre-release)** coverage are needed — emulators alone cannot validate camera behavior (see §10).

### 8.3 iOS versions

Minimum floor is **iOS 15.1** (RN's floor since 0.76). Recommended matrix:

| iOS version | Why included |
|---|---|
| 15.1 | Package floor; AVFoundation-only path, no DataScanner |
| 16.x | `VisionKit.DataScannerViewController` availability boundary |
| 17.x | `AVCaptureVideoOrientation` deprecation / `RotationCoordinator` transition |
| Current stable (track at CI-authoring time) | Ongoing compatibility |

Note the VisionCamera-barcode-plugin-specific floor of iOS 15.5 (its ML Kit dependency) called out in `02-architecture-2026.md` §7/§16 — CI must test the **package's own floor (15.1)** independently of the **VisionCamera adapter's stricter floor (15.5+)**, and the adapter's own tests/docs must surface that gap clearly rather than letting the package claim 15.1 support for a path that actually requires 15.5+.

### 8.4 Node.js versions

Match RN's own Node floor per version to avoid false-negative CI failures unrelated to the package (RN 0.81 needs Node 20.19.4+; RN 0.84+ needs Node 22.11+ per `06-internet-research.md`). Pin a Node version per RN-version CI job rather than using one global Node version for the whole matrix.

### 8.5 Additional required lanes

- **16 KB Android page-size lane:** a dedicated emulator/device image lane (Android 15+, 16 KB pages) run at minimum on every release-candidate build and nightly, verifying the package itself ships no incompatible native binaries and that installed optional native peers (VisionCamera, ML Kit) also function under 16 KB pages.
- **Optional-peer combinatorial lane:** build/import-graph tests (§4.3) run against combinations of {no peers, VisionCamera only, Expo Camera only, RN-SVG only, Skia only, all peers} to catch accidental cross-peer coupling. This does not need the full RN-version matrix — running it against the current-stable RN version is sufficient, since it's testing packaging, not RN runtime behavior.
- **Expo lane:** separately run against the Expo SDK version(s) that pair with the tested RN versions (e.g., Expo SDK 53↔RN 0.79-era, current Expo SDK↔current RN), covering both Expo Go (generation + Expo Camera only) and a development build (all adapters).
- **Fresh-install smoke test:** on every release candidate, scaffold a brand-new bare RN app and a brand-new Expo app from scratch, install the built package tarball (not a workspace symlink) via the public package manager flow, and confirm the app builds and the example scan/generate flow works — this catches publishing/packaging mistakes (wrong `files` field, missing `exports` entries) that workspace-linked CI can mask.

---

## 9. Example apps

Two example apps, versioned in-repo, serving triple duty as **documentation**, **integration-test harness**, and **manual QA target**:

### 9.1 Bare React Native example

- New Architecture enabled (matches the package's only supported mode).
- Demonstrates: default SVG generation, optional `render/rn-svg` and `render/skia` renderers (as togglable screens, so both are exercised without forcing every consumer to install both), VisionCamera adapter scanning, and each payload helper.
- Used as the target for **Detox** (or **Maestro**, evaluate both — Maestro's simpler YAML flows may be preferable for a small example app, Detox gives finer-grained native-level control) E2E flows: scan-a-known-QR-and-assert-result, generate-and-verify-visually-present, permission-denied flow, torch toggle where supported.
- CI target for the native build matrix in §8 (this is the app actually being built/run across RN versions, Android API levels, and iOS versions).

### 9.2 Expo example

- Two build targets from the same app: **Expo Go** (generation + Expo Camera adapter only, explicitly excluding VisionCamera) and a **development build via EAS/local prebuild** (all adapters).
- Explicit test asserting the Expo Go build never attempts to load VisionCamera-related native modules (this mirrors §4.4's mocked test, but here it's the real Expo Go runtime, giving stronger evidence).
- Config-plugin verification target for `expo prebuild` (§5.1).
- E2E flows mirrored from the bare RN app where feasible, run against both Expo Go and the dev build to compare provider-specific behavior differences (e.g., `cornerPoints` ordering differences called out as a known cross-platform inconsistency).

### 9.3 Shared E2E scenario checklist (run against both example apps where the provider exists)

1. Generate a QR, screenshot it, and feed that screenshot into the app's own scanner (or a second device) to close the loop end-to-end.
2. Scan a pre-printed physical QR fixture set (see §10) covering multiple ECC levels/versions.
3. Permission denial → Settings-redirect flow → re-grant → scanner recovers without app restart.
4. Backgrounding the app mid-scan and returning to foreground.
5. Rotating the device 90°/180° mid-scan.
6. Torch toggle on a device with and without a flash unit (assert graceful no-op/error on the no-flash device rather than a crash).
7. Rapid navigation away from and back to the scanner screen (mount/unmount stress, tying into §7).

---

## 10. Device farm / physical device requirements

### 10.1 Why simulators/emulators are insufficient

- **iOS Simulator has no camera hardware** (`06-internet-research.md` §2, Expo docs) — any scanning test on iOS Simulator can only exercise mocked-provider code paths (Layers 1–2), never real AVFoundation/VisionCamera/DataScanner behavior.
- **Android emulators** can provide a virtual camera (webcam passthrough or a static test pattern), but this does not reliably reproduce autofocus, real sensor noise, real ML Kit accuracy, or real-device thermal/performance behavior. Emulator camera testing is acceptable for Layer 3 contract tests (e.g., "does the analyzer callback fire at all, does `ImageProxy.close()` get called") but not for scan-reliability claims.
- Consequently, **any claim about scan reliability, accuracy, latency, or FPS must be backed by physical-device evidence**, not simulator/emulator results alone.

### 10.2 Physical device coverage

Minimum recommended physical set, informed by `06-internet-research.md` §8's "minimum physical-device matrix":

- **iOS:** one device on iOS 15.x (AVFoundation-only path, no DataScanner), one on iOS 16.x (DataScanner gating boundary), one on iOS 17.x+ (rotation-API transition), one current-stable iOS device; include at least one older iPad and one current iPad for landscape/multi-window/external-camera edge cases.
- **Android:** devices at API 24 (floor), one mid-tier (API 30–33), one at API 34+ with foreground-service-relevant testing if applicable, and at least one **16 KB page-size** Android 15+ device. Include at least one **non-GMS or GMS-degraded** device/profile if the Play-Services-unbundled ML Kit variant is ever offered, since that combination is explicitly called out as a failure mode.
- **Low-end representative device:** at least one deliberately low/mid-spec Android device for TTFS and thermal/CPU benchmarking (§6.2) — high-end flagship-only testing will systematically hide real-world latency problems.
- **Front and back camera** coverage on at least one device per platform, plus at least one device with **no flash/torch unit** to validate graceful capability gating.

### 10.3 Sourcing strategy

- **Owned device lab:** the minimum set above, kept for local/manual exploratory testing and for capturing new physical QR-print fixtures under real lighting.
- **Cloud device farm** (e.g., BrowserStack App Automate, Firebase Test Lab, AWS Device Farm, or Expo's EAS device cloud where applicable) for scaling the E2E scenario checklist (§9.3) across a broader device/OS matrix than the owned lab can hold, scheduled nightly and pre-release rather than per-PR (cost and queue-time constraints).
- **Manual exploratory pass** before every release: a human runs the full §9.3 checklist plus ad hoc real-world conditions (outdoor glare, dim room, printed-on-paper vs. screen-displayed QR, angled scanning) that are impractical to fully automate, and signs off explicitly in the release checklist (§13).

### 10.4 Environmental/condition coverage (physical testing, not just device models)

Per `03-qr-standards.md`'s mobile-camera reliability requirements and `06-internet-research.md` §8, physical testing must vary **conditions**, not only hardware:

- Distance (near/far, including "too close to focus" and "too far to resolve modules").
- Lighting: bright outdoor/glare, dim indoor, backlit.
- Angle: head-on, moderately oblique, near the practical detection limit.
- Motion: static, slow pan, deliberate slight motion blur.
- Surface: flat matte print, glossy print, curved surface, and screen-displayed (with moiré risk).
- Payload density: low-version/high-ECC (easy) through near-max-version (hard) codes at a fixed physical print size, to demonstrate the "higher version at same size = harder to scan" guidance concretely rather than only asserting it in docs.
- Styled/logo codes at each safe-preset boundary (§3.4) scanned physically, since no static validator can prove real-world scannability — this is the one place the validator's "pass" claim gets empirically checked against real cameras.

---

## 11. Fixture strategy for QR images / known vectors

### 11.1 Conformance vectors (encoder correctness oracle)

- Source vectors from **at least two independent, mature implementations** (per `03-qr-standards.md`'s explicit differential-testing recommendation) — e.g., Project Nayuki's QR Code generator and `node-qrcode`/ZXing — generated by a one-time, documented script, then committed as static fixture files (not regenerated at test time from a live dependency, to keep the oracle stable and auditable).
- Store fixtures as **matrix data** (boolean/bit grids + metadata: version, ECC, mask, mode) rather than rendered images, so comparisons in §3.2 are exact and rendering-independent.
- Include ISO worked examples where they can be legally reproduced or independently re-derived; where the standard itself cannot be redistributed, cite the source and reconstruct the vector's boolean matrix in the fixture rather than copying protected text.
- Version the fixture set explicitly (e.g., `fixtures/conformance/v1/`) so future additions/corrections are auditable via git history and any change requires review (this set is the interoperability guarantee, not a convenience cache).

### 11.2 Cross-decoder differential fixtures

- For a representative cross-section of generated QR codes (varying version, ECC, mode, mask), render to PNG at a controlled, documented pixel-per-module scale and run them through **at least one independent decoder** (ZXing-C++ bindings or ZXing-JS/jsQR for the JS-only path) as an automated CI step, asserting the decoded payload matches the original input exactly (including raw-byte fidelity for binary payloads).
- Maintain this as a **generate → render → decode → compare** pipeline fixture, distinct from the pure-matrix conformance fixtures in §11.1, because it also exercises the renderer (catching bugs the matrix-only comparison would miss, such as an off-by-one quiet-zone rendering bug that a matrix diff cannot see).

### 11.3 Physical/camera-captured image corpus

- Build and version-control (likely via Git LFS or an external asset bucket referenced by CI, given binary size) a corpus of **real camera-captured photos** of known QR codes, captured under the condition matrix in §10.4 (varying distance, angle, lighting, motion, surface, styling).
- Each corpus image is paired with its **known-ground-truth payload** and metadata (capture device, condition tags, expected-to-fail flag for deliberately-adverse cases).
- Use this corpus for: (a) native decoder regression testing when/if a package-owned decode path exists, (b) documentation of "known scanner compatibility" claims (explicitly called for in `03-qr-standards.md`'s verification plan), and (c) as seed material for any future automated visual-regression/ML-assisted scan-reliability tooling.
- Grow this corpus incrementally at every release rather than treating it as a one-time asset — real-world condition coverage compounds in value over time and is one of the strongest defenses against regressions that unit tests structurally cannot catch.

### 11.4 Malformed/adversarial image fixtures

- Deliberately damaged/occluded QR images (torn corner, covered finder pattern, low contrast, partial print) to test decode-side error handling (when a decode path exists) and to validate that the styling validator's rejections (§3.4) correspond to genuinely-difficult real images, not just theoretical rule violations.
- Multi-code images (two or more QR codes in frame) to test the scanner policy's multi-detection behavior (§3.5) against real captured images, not only synthetic multi-detection event objects.

---

## 12. Golden tests for SVG output

Golden/snapshot testing is the right tool here specifically because the encoder and SVG renderer are **required to be deterministic** (§3.1, §3.6) — any diff in committed golden output represents either an intentional change requiring explicit review, or a real regression.

### 12.1 What to snapshot

- Raw SVG string output for a curated matrix of (payload type × version × ECC × mask-forced-vs-auto × styling-off) combinations — enough to cover every code path in the renderer, not just "a few examples."
- Data URI output for the same set, to catch encoding-layer regressions independent of the underlying SVG string.
- Rendered PNG rasterization (if/when a raster export path exists) at a fixed pixel-per-module scale, compared via **pixel-diff with a small tolerance** (not byte-identical, since PNG encoders can be non-deterministic at the byte level even for identical pixels) using a tool such as `pixelmatch` or `odiff`.
- Styled/logo variants at the documented safe-preset boundaries (§3.4), so any accidental change to how styling composites into the final SVG is caught visually, not just via the numeric validator assertions.

### 12.2 Golden test hygiene

- Store golden files in-repo (SVG strings are small text; keep raster goldens minimal and only where pixel-diff is genuinely necessary, to avoid repo bloat).
- **Any golden-file change must be a reviewed, intentional diff in the PR** — configure the test runner to fail loudly (not auto-update) on mismatch in CI; provide a local `--update-golden` script for legitimate intentional changes, and require the PR description to explain *why* the visual/textual output changed.
- Golden tests must run against a **fixed, pinned encoder/renderer code path** with no dependency on system fonts, locale, or timezone (SVG/QR output has none of these dependencies if implemented correctly — a golden test that is flaky across CI runners is itself evidence of an unwanted hidden dependency and should be treated as a bug, not a flaky-test-retry situation).
- Periodically (e.g., quarterly or at major version bumps) audit golden coverage against the actual public API surface to ensure new options/styling features get golden coverage rather than silently relying only on the numeric validator tests.

---

## 13. Test tooling summary

| Concern | Tooling |
|---|---|
| Unit / integration test runner | Jest (`ts-jest` or `@swc/jest`) |
| RN component testing | `@testing-library/react-native` |
| Property-based testing | `fast-check` |
| iOS native tests | XCTest |
| Android native/instrumented tests | AndroidX Test + Espresso, run via Gradle in CI |
| E2E (example apps) | Detox and/or Maestro (evaluate both; pick one as primary, keep the other as a documented fallback option) |
| Visual/golden diffing | Built-in Jest snapshot for SVG strings; `pixelmatch`/`odiff` for raster goldens |
| Performance micro-benchmarks | `tinybench` (or equivalent) for Node-side encoder benchmarks; custom in-app timers for device-level TTFS/memory |
| Device farm | BrowserStack App Automate / Firebase Test Lab / AWS Device Farm / EAS device cloud (choose based on budget and existing org tooling) |
| Coverage reporting | Jest coverage + Codecov/Coveralls-style PR annotation |
| CI orchestration | GitHub Actions (matrix jobs per §8), with nightly/scheduled workflows for the slower device-farm, benchmark, and long-running stress jobs |

---

## 14. Coverage targets and quality gates

| Area | Target | Rationale |
|---|---|---|
| Encoder core (matrix/ECC/masking/segmentation) | ≥95% branch coverage, 100% of documented conformance vectors passing | Highest-consequence correctness surface; silent bugs are invisible until a real camera fails |
| Payload helpers | ≥90% branch coverage per helper, 100% of spec-derived edge cases enumerated in §3.3 | Each helper is small enough that gaps are avoidable |
| Styling validators | 100% of the 12 numbered contract rules in §3.4 individually tested | These are release-gating safety rules, not incidental features |
| Scanner policy | ≥90% branch coverage, all lifecycle/dedupe/error-mapping paths in §3.5 covered | Provider-neutral logic is fully unit-testable; no excuse for gaps |
| Adapters (per provider) | ≥80% branch coverage on adapter-owned code (excluding the mocked provider internals themselves) | Some paths only reach full coverage via real-device Layer 3/4 testing |
| Renderers | ≥90% branch coverage + full golden-set coverage per §12 | Deterministic output makes high coverage cheap to achieve |
| Import-graph/isolation tests | 100% of documented subpaths covered by an isolation test | This is a small, finite, enumerable set — no reason to leave gaps |

Release-blocking gates (see also §15):

- All Layer 1–2 tests green on the New Architecture lane for every RN version in the matrix.
- All conformance-vector and cross-decoder differential tests green.
- All 12 styling-validator contract rules individually green.
- Golden SVG tests green (or explicitly, intentionally updated with review sign-off).
- No open P0/P1 issue from the most recent nightly device-farm run.
- Manual exploratory pass (§10.3) signed off for the release candidate.

---

## 15. Release-gate checklist (summary for the parent orchestrator)

**Must-have test categories before any release, in priority order:**

1. **Encoder conformance** — full matrix/ECC/masking correctness against independent-implementation vectors (§3.1, §3.2, §11.1) and cross-decoder differential tests (§11.2). Non-negotiable; this is the standards-compliance foundation everything else sits on.
2. **Styling validator contract** — all 12 numbered safe-preset rules individually tested (§3.4), because these are the guardrails preventing the package from shipping "decodable in theory, unscannable in practice" output.
3. **Scanner policy unit tests** — one-shot/dedupe/lifecycle/error-mapping fully covered (§3.5), since this is the package's core value-add logic and is fully unit-testable with no excuse for gaps.
4. **Payload helper correctness + security invariants** — spec conformance plus the "never log secrets" tests (§3.3).
5. **Import-graph isolation tests** — root purity and per-subpath isolation (§4.3); a regression here breaks the entire optional-peer architecture promise silently.
6. **Golden SVG tests** — deterministic output locked in (§12).
7. **Provider adapter integration tests (mocked)** — normalization correctness per provider, especially `cornerPoints` consistency (§4.2, §3.5).
8. **New Architecture CI lane green across the full RN matrix** (0.79, 0.81, 0.82, 0.85/0.86) — required; Legacy lanes for 0.79/0.81 are best-effort only (§8.1).
9. **Example-app E2E smoke tests** (bare RN + Expo Go + Expo dev build) passing on at least emulator/simulator for JS-path coverage, plus real-device confirmation for camera paths (§9, §10).
10. **Physical-device scan reliability pass** — manual + device-farm exploratory sweep across the condition matrix (§10.4), since no unit/integration test can certify real-world scan reliability.
11. **Fresh-install smoke test** on a clean bare RN app and a clean Expo app using the actual publishable tarball (§8.5).
12. **16 KB Android page-size verification** if any native peer combination is expected to be common among consumers (§8.5, §10.2).

Everything else in this document (performance benchmarks, stress tests, broader device-farm sweeps, expanded native tests for a future owned scanner view) should run continuously and inform quality, but the twelve items above are the **release-blocking floor**.

---

## 16. Open items for the Feature Planner / Native Expert / Maintainer agents

1. Confirm the scanner-ownership decision (adapter-only vs. package-owned Fabric component). This document's native-test section (§5) is written for adapter-only as primary, with §5.2 as a ready-to-activate contingency — flag if the decision changes so §5 gets promoted before that milestone starts.
2. Confirm whether Detox or Maestro is the primary E2E tool for example apps (§9, §13) — both are viable; pick one to avoid maintaining two E2E frameworks.
3. Confirm the physical device lab budget/vendor (owned lab vs. cloud device farm vs. hybrid) so §10.3 can be finalized into concrete CI configuration.
4. Confirm whether Kanji-mode and ECI support ship in the same milestone as the core encoder or later — if later, the corresponding fixture/test sections in §3.1 should be split into a follow-up milestone's test plan rather than blocking the initial release gate.
5. Confirm the Legacy Architecture support promise for RN 0.79–0.81 (best-effort vs. explicitly unsupported) so §8.1's CI lane can be marked required or fully removed rather than left as a soft "best-effort" middle ground.

---

## Agent Status

**Complete.** Designed a full testing strategy spanning unit tests (encoder/ECC/masking conformance, payload helpers, styling validators, scanner policy), integration tests (component, adapter, import-graph isolation, Expo Go safety), native tests (adapter-contract-scoped for the adapter-only architecture, with a ready contingency plan for a future package-owned Fabric scanner), performance benchmarks (generation latency, scan overhead/TTFS, memory), stress/memory tests, a two-app example strategy (bare RN + Expo) doubling as E2E harnesses, a CI matrix covering RN 0.79/0.81/0.82/0.85-0.86 with New-Architecture-required and Legacy-best-effort lanes plus Android API levels/iOS versions/16 KB page-size/Node versions, a fixture strategy for conformance vectors and physical camera-captured corpora, physical device-farm requirements addressing simulator camera limitations, and a golden-test approach for deterministic SVG output. Section 15 gives the parent orchestrator a prioritized release-gate summary (encoder conformance and styling-validator contract tests are the top-priority must-haves), and Section 16 lists open decisions this strategy depends on from other Wave 2 agents. No files under `src/` were read for modification purposes beyond the single reference read of `src/types.ts` for context, and none were modified.
