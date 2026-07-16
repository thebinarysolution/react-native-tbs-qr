# Master Design — `react-native-tbs-qr`

**Status:** APPROVED  
**Date approved:** 2026-07-16  
**Orchestrator:** Technical Lead / Project Manager  
**Sources:** `docs/research/01`–`09`  
**Publish name:** `react-native-tbs-qr` (thebinarysolution npm org)  
**Workspace / repo folder:** `react-native-tbs-qr`

---

## 1. Product verdict

Build **one npm package** — `react-native-tbs-qr` — as the modern, New-Architecture-first replacement for the fragmented RN QR ecosystem:

| Gap today | Our answer |
|-----------|------------|
| Scan and generate are separate, aging libraries | Unified typed API |
| One-shot scan is painful everywhere | First-class one-shot / continuous / pause-resume |
| Camera stacks are reinvented poorly | **Do not own a camera in v1** — adapter over VisionCamera V5 + Expo Camera |
| Styling often breaks scannability | Standards-safe generation + hard validation |
| Unscoped `react-native-qr` npm name taken | Publish as **`react-native-tbs-qr`** (TBS ecosystem) |

### TBS ecosystem (reserved — do not implement/publish yet)

| Package | Intent |
|---------|--------|
| `react-native-tbs-qr` | This library (QR scan + generate + permissions) |
| `react-native-tbs-barcode` | Future general barcode |
| `react-native-tbs-camera` | Future camera primitives |
| `react-native-tbs-image` | Future image utilities |
| `react-native-tbs-vision` | Future vision / ML utilities |

---

## 2. Resolved conflicts

### 2.1 Scanner ownership — APPROVED

| Option | Verdict |
|--------|---------|
| **A — Adapter-first (v1)** | **APPROVED** |
| **B — Owned Fabric camera** | **DEFERRED to v2** as additive `./scan/native` |

### 2.2 npm package name — APPROVED (override)

**`react-native-tbs-qr`** — unscoped, TBS branding, published under thebinarysolution.

### 2.3 VisionCamera major — APPROVED

**v1 targets VisionCamera V5 + first-party barcode plugin.**

---

## 3. Architecture (frozen for v1) — APPROVED

```text
App
 └─ react-native-tbs-qr (one package)
     ├─ core/          Pure TS encode → immutable QRMatrix (zero runtime deps)
     ├─ render/svg     Default SVG string / data-URI (zero peers)
     ├─ render/rn-svg  Optional peer: react-native-svg
     ├─ render/skia    Optional peer: @shopify/react-native-skia
     ├─ scan/          Provider-neutral policy (one-shot, dedupe, errors)
     ├─ scan/vision-camera | expo-camera | web
     ├─ payloads/      Serialize-only helpers (no auto-actions)
     └─ config         Expo config plugin (permission strings)
```

**Hard rules**

- Root entry imports **no** camera, Skia, Expo, or `react-native-svg`.
- No package-owned Fabric view / TurboModule / JSI in v1.
- Frames never cross to JS; only normalized `ScanResult` objects.
- New Architecture only; RN **0.79+**; no Legacy Architecture support.
- Platform floor: **iOS 15.1**, **Android API 24**; VisionCamera path may require **iOS 15.5+**.

---

## 4. Public API (frozen shape) — APPROVED

See `docs/research/04-feature-api-plan.md` (imports use `react-native-tbs-qr`).

### Subpaths
`.` · `/generate` · `/render/svg` · `/render/rn-svg` · `/render/skia` · `/scan` · `/scan/vision-camera` · `/scan/expo-camera` · `/scan/web` · `/scan/web-fallback` · `/payloads` · `/config`

---

## 5–9. Standards, scanning, permissions, testing, docs — APPROVED

Unchanged from prior draft except package name. Details remain in research reports `03`, `05`–`09`.

**Encoder (locked Milestone 2):** `qr` (Paul Miller, MIT OR Apache-2.0) — sole generation engine dependency. Public API returns immutable `QRMatrix`; quiet zone is metadata (default 4), not baked into `rows`.

**Docs / release:** Changesets, Conventional Commits, GitHub Actions, npm publish as `react-native-tbs-qr` (OIDC preferred; `NPM_PARITY_BLUR_TOKEN` as transitional token fallback if needed).

---

## 10. Milestone plan — APPROVED (reordered)

Each milestone leaves the package releasable; no placeholder logic in completed work.

| # | Milestone | Exit criteria |
|---|-----------|---------------|
| 1 | Core types + package exports | Types compile; `exports` map live; name `react-native-tbs-qr` |
| 2 | QR encoder | Conformance tests green; encode API public |
| 3 | SVG renderer | Golden SVG tests; `QRCode` / data-URI API |
| 4 | Payload helpers | v1 helpers tested |
| 5 | Styling + validation | Style API + hard validators |
| 6 | Scanner abstraction | Policy unit tests; hooks without camera peers |
| 7 | Permissions | Check / request / open settings + hooks |
| 8 | VisionCamera adapter | Bare example scans on device |
| 9 | Expo Camera adapter | Expo Go / dev-client path + config plugin |
| 10 | Optional renderers | `react-native-svg` / Skia peers isolated |
| 11 | Examples | Bare + Expo examples + a11y |
| 12 | CI + full test suite | Release checklist from testing strategy |
| 13 | Documentation | README, guides, migration, FAQ |
| 14 | Release | Changeset, npm publish, GitHub release |

---

## 11. Approval record

| # | Decision | Result |
|---|----------|--------|
| 1 | Adapter-first architecture | ✅ Approved |
| 2 | Package name | ✅ **`react-native-tbs-qr`** (override) |
| 3 | VisionCamera flagship | ✅ Approved |
| 4 | SVG + optional rn-svg / Skia | ✅ Approved |
| 5 | QR-only v1 | ✅ Approved |
| 6 | New Architecture only | ✅ Approved |
| 7 | Styling with hard validators | ✅ Approved |
| 8 | Milestone order | ✅ Approved (reordered as §10) |

**Implementation unblocked** starting at Milestone 1.

---

## 12. Explicit non-goals (v1)

- Owning a camera stack  
- Micro QR / Model 1 / Structured Append  
- Auto-joining Wi-Fi or acting on payment QR payloads  
- Guaranteeing all styled/logo QR codes scan in every condition  
- Supporting RN &lt; 0.79 or Legacy Architecture  
- Publishing as unscoped `react-native-qr` or `@parity/react-native-qr`  
- Implementing reserved TBS packages (`tbs-barcode`, `tbs-camera`, `tbs-image`, `tbs-vision`)
