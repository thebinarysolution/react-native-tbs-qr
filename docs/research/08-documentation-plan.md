# Documentation Plan — `react-native-qr`

> **Agent:** Agent 8 — Documentation Architect
> **Date:** 2026-07-16
> **Scope:** Documentation structure and content outlines only. No implementation, no rewritten README.
> **Status:** Planning only. `src/` was not touched. The real `README.md` was not rewritten — this plan proposes its future structure and drafts section outlines for review.

---

## 0. Inputs consulted

- `01-market-research.md` — competitive landscape, positioning ("ergonomic meta-library" over VisionCamera + ML Kit), the plug-and-play gap left by dead `react-native-camera` / `react-native-qrcode-scanner`.
- `02-architecture-2026.md` — single package + subpath exports (`./generate`, `./render/svg`, `./render/rn-svg`, `./render/skia`, `./scan`, `./scan/vision-camera`, `./scan/expo-camera`, `./scan/web`), no owned camera view in v1, capability tiers table, dependency philosophy.
- `03-qr-standards.md` — ECC guidance (M default, H required for logos), quiet-zone/contrast/styling safe-preset rules, must-support V1 payload helpers, non-goals.
- `06-internet-research.md` — RN New Architecture timeline/mandates, platform permission/version specifics, **npm name `react-native-qr` is taken** (occupied by an unrelated native generator, v2.0.1, MIT, published Jul 2025), naming candidates.
- `00-orchestration-status.md` — open conflicts (scanner ownership Agent 2 vs Agent 6 — not yet resolved by consolidation) and milestone sequence (docs is milestone 9, after testing, before release).
- Current `README.md` — scaffold-stage stub (install snippet, planned API sketch, module status table).

Two unresolved upstream conflicts affect documentation and are flagged rather than silently resolved here (see §10):

1. **Scanner ownership** — Architecture research (Agent 2) recommends adapter-only (VisionCamera/Expo Camera, no owned camera view); Internet research (Agent 6) sketches a package-owned Fabric `QRScannerView` on AVFoundation/CameraX. Docs must not commit to one narrative until the Master Design resolves this.
2. **Publish name** — `react-native-qr` is unscoped-taken on npm. All docs must use a placeholder token, never the folder name, for anything user-facing (install commands, badges, links).

---

## 1. Documentation principles

- **Docs describe the approved API, not the aspiration.** Every code sample in shipped docs must correspond to an exported, tested symbol. Anything not yet implemented lives behind a "Planned" flag or in the roadmap, never presented as working.
- **One source of truth per fact.** Version/ECC/platform-minimum facts live in the API reference and are linked to, not restated with drift risk, from the README/guides.
- **Runnable over descriptive.** Prefer copy-pasteable snippets with realistic imports (`from '<pkg>/scan/vision-camera'`) over prose-only explanations.
- **Safety-first framing for styling/logos.** Per `03-qr-standards.md`, docs must never imply "H = 30% logo coverage is safe" — the safe-preset caps (20% bounding box, 8% occlusion, H required) must be stated everywhere styling is discussed, not just in one deep page.
- **Platform honesty.** Every capability claim carries an Expo Go / dev-build / web / bare RN qualifier, matching the capability-tier table in `02-architecture-2026.md`.

---

## 2. Publish-name placeholder decision

**Decision for all documentation drafting:** use the literal placeholder token **`<PACKAGE_NAME>`** in every code sample, install command, badge URL, and cross-link inside this plan and in any future doc outline/skeleton, until Wave 2 consolidation (or the Open Source Maintainer / PM) finalizes the real published name.

Rules:

- Never use `react-native-qr` as if it were the publishable name in docs — it is only the workspace folder name and is confirmed taken on npm (`06-internet-research.md` §10, current owner v2.0.1).
- Never guess a final name (e.g. do not silently write `@myorg/react-native-qr` into docs) — that is a product decision, not a docs decision.
- When the real README is eventually written, a single find-and-replace of `<PACKAGE_NAME>` (plus a documented org-scope decision) should be the only step needed to make install snippets correct. A short "search & replace before publish" checklist item will live in the Release Guide (§9) for exactly this reason.
- Track candidate names already surfaced by research (§10 of `06-internet-research.md`): `@<org>/react-native-qr`, `@<org>/qr-scanner`, `@<org>/react-native-code-scanner`, `react-native-qr-scan-kit`, `react-native-qr-scanner-next`. Do not adopt one in docs prose beyond citing them as candidates.

---

## 3. Documentation tree (proposed)

```text
react-native-qr/
├── README.md                          # top-level entry point (outline in §4)
├── CONTRIBUTING.md                     # contribution guide (outline in §8)
├── CHANGELOG.md                        # generated via changesets/release-it (release guide, §9)
├── LICENSE
└── docs/
    ├── research/                       # existing — internal, not published to consumers
    │   └── 00–08 …
    ├── design/                         # existing — MASTER-DESIGN.md lands here post-consolidation
    ├── guide/                          # NEW — narrative/task-based docs (published, e.g. via a docs site or GitHub Pages)
    │   ├── installation.md             #   Expo + bare, per-provider peer setup
    │   ├── quick-start.md              #   generate one QR, scan one QR, <5 min
    │   ├── generating-qr-codes.md      #   API tour: value types, ECC, renderers
    │   ├── styling-and-logos.md        #   safe-preset rules, contrast, logo caps
    │   ├── scanning-qr-codes.md        #   provider concept, one-shot vs continuous
    │   ├── providers/
    │   │   ├── vision-camera.md
    │   │   ├── expo-camera.md
    │   │   └── web-barcode-detector.md
    │   ├── permissions.md              #   camera permission model per platform/provider
    │   ├── payload-helpers.md          #   URL, Wi-Fi, vCard, OTPAuth, geo, tel, sms, mailto
    │   ├── performance.md              #   outline in §7
    │   ├── troubleshooting.md          #   outline in §6
    │   ├── faq.md                      #   outline in §5
    │   └── migration/
    │       ├── from-qrcode-svg.md
    │       ├── from-qrcode-scanner.md
    │       └── from-expo-barcode-scanner.md
    ├── api/                            # NEW — generated reference (approach in §5 below numbering fixed in main body, see §5 "API docs approach")
    │   └── (typedoc output or hand-written per-subpath reference — decision pending, see §5)
    └── examples/                       # NEW — pointers into /example app(s), catalog in §6 numbering below (see §6 "Examples catalog")

example/  (or examples/basic, examples/expo, examples/vision-camera — see §6)
```

Numbering note: section numbers in this tree comment reference the content-outline sections below (§5 = API docs approach, §6 = Examples catalog, §7 = Performance, etc.) — the actual file tree above is the deliverable; ignore any apparent mismatch between file order and section order.

---

## 4. README structure (outline, not final copy)

Order matters — this is optimized for a developer scanning top-to-bottom on npm/GitHub before deciding to install.

1. **Title + one-line pitch.** E.g. "Typed QR generation and scanning for React Native — one API, VisionCamera/Expo/web underneath." Must not overclaim scanning ownership until §10 conflict resolves (use provider-neutral language: "scanning via VisionCamera or Expo Camera").
2. **Badges row.** npm version + downloads (once published under final name), CI status, TypeScript, license (MIT), bundle size (per-subpath, since root has zero deps), New Architecture badge. All badge URLs use `<PACKAGE_NAME>` placeholder.
3. **Screenshots / GIFs.** Minimum set:
   - Generated QR — plain, styled with logo, gradient (3-up static image).
   - Scan flow GIF — camera opens → QR detected → result callback (VisionCamera and Expo Camera, or whichever provider(s) ship in v1).
   - One "why" comparison GIF/diagram: setup lines-of-code vs. raw VisionCamera + ML Kit + permissions boilerplate.
   - Placeholder note: assets don't exist yet; README ships with an "assets pending — see #issue" comment until real screenshots are captured against a real build.
4. **Why this library** (3–5 bullets max, sourced from `01-market-research.md` §5 "Market Gaps" and §7 "Positioning"):
   - Unified generate + scan API where the ecosystem is split across libraries.
   - Zero-friction one-shot scanning (no per-frame ref gymnastics).
   - New-Architecture-first, zero required native peers for generation.
   - Normalized cross-platform result shape (no `cornerPoints` ordering surprises).
   - Safe-by-default styling that won't silently ship unscannable logos.
5. **Install.**
   - Expo (managed) block: `npx expo install <PACKAGE_NAME>` + note on which providers work in Expo Go vs require a dev build (per `02-architecture-2026.md` §9 and `06-internet-research.md` §4).
   - Bare React Native block: `npm install <PACKAGE_NAME>` + explicit optional-peer install lines per subpath actually used (e.g. `react-native-vision-camera` + barcode plugin only if using `scan/vision-camera`; `react-native-svg` only if using `render/rn-svg`).
   - Minimum versions table: RN floor, iOS floor, Android API floor (values to be pulled from the approved Master Design, currently proposed RN 0.79+/iOS 15.1/API 24 per research — must be confirmed, not assumed, before publishing).
6. **60-second usage** — smallest possible generate example + smallest possible scan example, each ≤10 lines, matching whatever subpath API the Master Design finalizes.
7. **Feature matrix** — reuse/trim the capability-tier table from `02-architecture-2026.md` §17 (Matrix generation / SVG / RN-SVG / Skia / VisionCamera scan / Expo scan / Browser scan × RN iOS-Android / Expo Go / Expo dev build / Web / macOS-Windows). This single table answers "does it work for my setup" faster than prose.
8. **Benchmarks** (see also §7 Performance Notes below for the full doc):
   - Generation: encode time for representative payloads (short URL, vCard, near-capacity byte payload) at a few versions.
   - Scan: time-to-first-scan, dropped-frame rate — explicitly per provider, since these are provider-owned numbers, not library-owned.
   - Bundle size per subpath (root vs `+react-native-svg` vs `+skia` vs `+vision-camera`).
   - Must state measurement methodology + device/OS versions; refuse to publish unsourced numbers (mirrors `03-qr-standards.md` "no static validator can prove camera reliability" caution).
9. **Migration** — one-paragraph teaser per source library + link to the full guide (see §8 below): `qrcode-svg` (generation), `react-native-qrcode-scanner` (scanning, archived), `expo-barcode-scanner` (removed in SDK 51/52).
10. **FAQ teaser** — 3 highest-value questions inline (e.g. "Does this work in Expo Go?", "Why isn't my logo scanning?") with a link to the full FAQ page.
11. **Troubleshooting teaser** — link out; do not duplicate the full table in the README.
12. **Roadmap** — link to root `ROADMAP.md` plus a condensed "what's in v1 / what's later" list matching `03-qr-standards.md` "Must-support V1" vs "Should-support later" split, so README readers get standards-scoped honesty (e.g. no Structured Append, no Micro QR, no EMVCo payment QR in v1).
13. **Contributing** — one line + link to `CONTRIBUTING.md`.
14. **License** — MIT, short line, link to `LICENSE`.

Explicit non-goals for the README: no full API reference inline (link to `/docs/api`), no unverified scanning-reliability claims, no screenshots/badges referencing a name that isn't the final published name.

---

## 5. API docs approach: TypeDoc vs. hand-written

**Recommendation: hybrid, TypeDoc-generated reference + hand-written guides, not TypeDoc-only.**

Rationale, grounded in the architecture's subpath-export design (`02-architecture-2026.md` §4):

- The package exports multiple subpaths (`.`, `./generate`, `./render/svg`, `./render/rn-svg`, `./render/skia`, `./scan`, `./scan/vision-camera`, `./scan/expo-camera`, `./scan/web`) each with an independent, small public surface and independent optional peers. A single flat TypeDoc run across the whole `src/` risks mixing "always available" and "only if you installed X" symbols with no visual distinction.
- Hand-written prose is the only place safe-preset styling rules, ECC tradeoffs, and platform caveats (all narrative, not type-shaped) can live. TypeDoc from JSDoc comments can carry some of this but should not be the only home for policy explanations from `03-qr-standards.md`.

Proposed split:

| Layer | Tool | Content | Source of truth |
|---|---|---|---|
| Type/signature reference | TypeDoc (or `api-extractor` if stricter API-review gating is wanted later) | Every exported type, function, component prop, per subpath, auto-generated on release | JSDoc comments in `src/` — one TypeDoc entry point config per subpath so docs mirror the `exports` map |
| Conceptual guides | Hand-written Markdown (`docs/guide/`) | "How do I…" task docs: install, generate, scan, style, migrate, troubleshoot | This plan's outlines (§4–§9) |
| Cookbook/examples | Hand-written + linked runnable code | Copy-paste recipes tied to a real example app | `docs/examples/` + `example/` app(s) |

Concrete setup notes for implementation (not to be done by this agent):

- Configure TypeDoc with one `entryPoints` per subpath (matching `package.json#exports`), each emitting into `docs/api/<subpath>/`, so a reader browsing `docs/api/scan/vision-camera` never sees generation-only symbols.
- Enforce JSDoc coverage in CI (e.g. TypeDoc `--treatWarningsAsErrors` on missing comments for exported symbols) so the reference can't silently go stale — this is a Testing/CI concern to hand off, not something this plan implements.
- Every exported public symbol requires: a one-line summary, `@param`/`@returns` where non-trivial, and an `@example` for components/hooks/top-level functions. Enforcing `@example` presence is a nice-to-have lint, not a hard blocker initially.
- Do **not** hand-write a parallel "API reference" page that restates TypeDoc output — link to generated pages from guides instead, to avoid drift between two descriptions of the same function.
- Publishing target: static output committed to `docs/api/` and either served via GitHub Pages or linked from README "API Reference" section; decide hosting mechanism during the Release Guide milestone, not now.

---

## 6. Examples catalog (outline)

Goal: one runnable example app is not enough given the subpath/provider matrix — plan for a small catalog, prioritized by what a new user needs first.

| # | Example | Demonstrates | Provider/renderer | Priority |
|---|---|---|---|---|
| 1 | `examples/generate-basic` | Minimal `<QRCode value=.../>` with default SVG renderer | `render/svg` (dependency-free) | P0 — must exist before v1 ships |
| 2 | `examples/generate-styled` | Logo embedding, gradient, ECC-H enforcement, safe-preset validation errors surfaced in UI | `render/rn-svg` or `render/skia` (whichever ships) | P0 |
| 3 | `examples/scan-basic` | One-shot scan → result → pause, using the recommended default provider | `scan/vision-camera` or `scan/expo-camera` (pending §10 resolution) | P0 |
| 4 | `examples/scan-expo-go` | Scanning that works unmodified inside Expo Go | `scan/expo-camera` | P0 (this is the Expo Go compatibility proof point) |
| 5 | `examples/scan-region-of-interest` | Scan region / bounding box overlay, corner-point normalization | provider-agnostic overlay pattern | P1 |
| 6 | `examples/payload-helpers` | Wi-Fi, vCard, OTPAuth, geo, tel, sms, mailto helpers generating then round-tripped through the scan example | `generate` + helpers | P1 |
| 7 | `examples/web-barcode-detector` | Browser scanning via `BarcodeDetector` with feature-detection fallback messaging | `scan/web` | P1 (web is a secondary tier per capability table) |
| 8 | `examples/still-image-scan` | Decode a QR from a picked image instead of live camera | provider-dependent, deferred per architecture §18 step 8 | P2 — only once static-image decode ships |
| 9 | `examples/benchmark-harness` | Reproducible script/app screen used to produce the README benchmark numbers | n/a (perf harness, not a UI demo) | P1 — needed before publishing any benchmark claim |

Each example gets a short `README.md` inside its folder: what it shows, how to run (`npx expo start` vs bare RN run instructions), and which peer deps it needs installed. The top-level `docs/examples/` folder is an index page linking to each with a one-line description and a thumbnail/GIF once available.

---

## 7. Performance notes (outline)

Content sourced primarily from `02-architecture-2026.md` §15 and `03-qr-standards.md` "Mobile-camera reliability requirements":

1. **What "fast" means here, precisely.** Separate generation performance (JS-thread, encode-time-bound) from scan performance (native-thread, frame-rate/latency-bound) — never present one number as representative of both.
2. **Generation performance guidance for consumers:**
   - Memoize by normalized options; don't regenerate on every render.
   - Expect one/few SVG paths, not per-module React nodes — if a fork/alternative renderer produces per-module views, flag it as a known perf cliff.
   - Reference near-capacity payload encode time as the worst-case number, not the typical short-URL case.
3. **Scanning performance guidance for consumers:**
   - Restrict formats to QR-only unless multi-format is explicitly needed (ML Kit format restriction is a real speed lever per `03-qr-standards.md`/`06-internet-research.md`).
   - Region-of-interest reduces native work when supported by the provider.
   - Explain one-shot pause/dedupe as both a UX feature and a perf feature (stops unnecessary decode work after success).
   - Document that frame buffers never cross into JS — so "my scan callback is slow" is almost always app-side state-update cost, not library decode cost; give a profiling tip for that distinction.
4. **Binary size guidance:** per-subpath size table (mirrors README benchmarks section, §4.8) with an explanation of why root import stays zero-dependency and how tree-shaking/subpath isolation prevents accidentally bundling VisionCamera/Skia into a generation-only app.
5. **Known limits / non-promises:** explicitly state what this doc does NOT promise — e.g. no guaranteed frame rate, no guaranteed low-light performance — matching `03-qr-standards.md`'s "no static validator can prove camera reliability" stance, and pointing to the device/condition test matrix as the actual evidence base once it exists.
6. **Benchmark reproducibility:** every number in this page and in the README must link back to the `examples/benchmark-harness` example (§6) and state device/OS/library-version — no number without a method.

---

## 8. Migration guides (outline)

Three guides, one per named legacy library from the required scope. Each follows the same template for scannability:

**Template (applies to all three):**

- **Why migrate** (1 paragraph: deprecated/archived status, or removed-from-SDK status, cited from research).
- **Compatibility table**: old API call → new API call, 1:1 where possible.
- **Step-by-step**: install, uninstall old peer deps, codemod-able changes called out explicitly, changes that require manual review called out explicitly.
- **Behavioral differences to double check** (e.g. result shape, permission flow, ECC/styling defaults).
- **Known gaps** — anything the old library did that this one does not (yet) do, so migrators aren't surprised mid-migration.

### 8.1 Migrating from `qrcode-svg` / `react-native-qrcode-svg` (generation)

- Source status: actively maintained (Expensify), not deprecated — so this is a "why switch," not a "you must move" guide. Be honest that staying on `qrcode-svg` is a legitimate choice; sell on DX/typing/bundle-size/styling-safety, not on "it's dead" (it isn't, per `01-market-research.md` §3.7).
- Map: `<QRCode value size backgroundColor color logo logoSize .../>` → this library's `<QRCode value=.../>` + explicit renderer/subpath import.
- Call out the historical `TextEncoder`/`text-encoding` peer-dep issue (#233) this library avoids by design (pure TS byte handling per `03-qr-standards.md`), as a concrete migration incentive.
- Note the required `react-native-svg` peer either goes away (if default SVG-string renderer is used) or stays (if `render/rn-svg` is chosen) — be explicit which.

### 8.2 Migrating from `react-native-qrcode-scanner` (scanning, archived)

- Source status: **archived**, last release Feb 2022, depends on dead `react-native-camera`, known `ViewPropTypes` breakage on RN ≥ 0.69 (`01-market-research.md` §3.4). This is a "you should move" guide, not optional.
- Map: `<QRCodeScanner onRead .../>` (RN-camera-backed) → this library's scan API (exact component name pending Master Design/§10 resolution — outline leaves a placeholder `<QRScanner onScan/>` per the current README sketch, to be corrected once approved).
- Call out permission-flow differences (RN-camera's implicit permission handling vs. this library's explicit `requestCameraPermission()`/provider-specific permission model per `02-architecture-2026.md` §13).
- Call out result-shape differences: raw `data`/`type` fields → normalized `ScanResult` (`value`, `format`, `bounds`, `cornerPoints`, `timestamp`, `provider`).

### 8.3 Migrating from `expo-barcode-scanner` (removed in SDK 51/52)

- Source status: **removed**, not just deprecated — this guide is effectively mandatory for anyone still on it (`01-market-research.md` §3.6, `06-internet-research.md` §4).
- Map: `BarCodeScanner.requestPermissionsAsync()` / `<BarCodeScanner onBarCodeScanned .../>` → `expo-camera`'s `CameraView` conventions as adopted by this library's `scan/expo-camera` adapter.
- Explicit note: this is really a two-step migration (Expo's own `expo-barcode-scanner` → `expo-camera`, then optionally → this library's normalized wrapper on top of `expo-camera`) — say so plainly rather than conflating the two moves.
- Call out `barcodeScannerEnabled` config-plugin flag and the "rebuild required, JS-only reload won't show it" gotcha from `06-internet-research.md` §4.

---

## 9. FAQ (outline — question list only, answers written when API is final)

Grouped, not alphabetical, so related concerns stay together:

**Setup & compatibility**
- Does this work in Expo Go? (Answer must differentiate generation — yes — from scanning-per-provider — depends.)
- What's the minimum React Native / iOS / Android version?
- Do I need to install VisionCamera or Skia even if I only generate QR codes? (No — subpath isolation.)
- Why is my bundle size larger than expected after adding scanning?

**Generation & styling**
- Why won't my QR code with a logo scan? (Direct pointer to safe-preset caps: H required, 20% bounding box, 8% occlusion, per `03-qr-standards.md`.)
- What error-correction level should I use? (M default; H only with logos; explain the "H can be worse than M at small sizes" nuance.)
- Can I use any colors/gradients I want? (Contrast-ratio requirement; dark-on-light default.)
- Does this support non-QR barcodes? (No — QR-only per current scope; link to roadmap for future formats.)
- Can I generate Micro QR / animated QR / payment QR codes? (Not in v1 — link to standards research non-goals.)

**Scanning**
- Why does my scan callback fire multiple times for the same code? (One-shot/dedupe policy explanation, and how to opt into continuous mode.)
- How do I scan a QR from an existing image instead of the live camera? (Status: planned/not yet, per architecture delivery sequence step 8.)
- Why do corner points look different between iOS and Android? (Normalization guarantee this library provides, contrasted with raw `expo-camera` inconsistency noted in research.)
- Does scanning work on web? (Feature-detected `BarcodeDetector`, not universal — explain fallback story.)
- My scanner isn't detecting anything in low light / at an angle — is that a bug? (Set expectations per the mobile-camera-reliability section of `03-qr-standards.md`; point to troubleshooting.)

**Package/publishing**
- Why is the package not called `react-native-qr` on npm? (Direct, honest answer: that name is taken by an unrelated package; link to the actual published name once decided.)
- Is this a fork/wrapper of VisionCamera or Expo Camera? (Clarify "wrapper/adapter," not a fork, per positioning research.)

---

## 10. Troubleshooting (outline)

Structured as a symptom → likely cause → fix table, not prose, for scan-ability. Seed list (to be expanded once real issues surface post-release):

| Symptom | Likely cause | Fix / doc link |
|---|---|---|
| "Cannot find native module" / crash on scan import in Expo Go | VisionCamera-backed provider used inside Expo Go, which can't load arbitrary native modules | Use `scan/expo-camera` in Expo Go, or move to a development build; link to Expo strategy guide |
| Generated QR won't scan at all | Below-minimum quiet zone, inverted polarity, or non-integer pixel-per-module raster | Link to styling-and-logos.md safe-preset checklist |
| Generated QR with logo intermittently fails to scan | Logo exceeds safe occlusion/bounding-box caps, or ECC below H | Link to styling-and-logos.md; suggest re-running with `policy: 'safe'` validation |
| Scan works on Android but not iOS (or vice versa) | Provider-specific coordinate/format differences not yet normalized for that field, or iOS permission string missing | Check `NSCameraUsageDescription`; check provider parity notes per-provider guide |
| Config plugin changes don't take effect | JS-only reload after adding/changing config plugin | Full rebuild required; link to Expo strategy notes (`06-internet-research.md` §4) |
| Torch/flash won't turn on | Device has no flash unit, or torch requested before capability check | Check `hasFlashUnit`/capability API before enabling; link to provider guide |
| App size jumped after adding scanning | Bundled ML Kit model pulled in via provider | Explain bundled (~2.4MB) vs Play-services (~200KB) tradeoff; link to performance.md |
| Scanning fails only on GMS-less / Amazon Fire devices | ML Kit unbundled model needs Play Services | Document as a known limitation; suggest ZXing/web fallback path if/when available |
| TypeScript can't find types for a subpath import | Missing/incorrect `exports`/`typesVersions` config, or peer not installed | Verify installed peer matches the subpath used; link to installation.md |
| Duplicate scan callbacks for the same code | Continuous mode without dedupe, or one-shot pause not respected by custom provider wiring | Link to scanning-qr-codes.md one-shot/dedupe section |

---

## 11. Contribution guide (outline for `CONTRIBUTING.md`)

1. **Before you start** — link to `ROADMAP.md` and `docs/design/MASTER-DESIGN.md` (once it exists) so contributors align with the approved architecture instead of proposing a competing camera stack.
2. **Repo conventions** — one library = one repo (workspace rule), subpath-export boundaries must be respected (no importing VisionCamera from the root entry), TypeScript-first, single `src/index.ts` + per-subpath entry files.
3. **Dev environment setup** — Node/npm versions, `example/` app bootstrap, how to run against a local `bob` build.
4. **Testing expectations** — link to (forthcoming) `07-testing-strategy.md`/testing docs; note conformance-vector and differential-decoder testing requirements from `03-qr-standards.md` for anything touching encoding.
5. **Adding a new provider/renderer** — checklist: new subpath, optional peer via `peerDependenciesMeta.optional`, root entry must not import it, capability-tier table update, example app, docs page.
6. **Styling/logo policy changes** — any change to safe-preset thresholds (contrast ratio, occlusion %, bounding box %) requires citing a source/test, not just aesthetic preference — these are safety defaults, not style choices.
7. **Commit/PR conventions** — conventional commits (if adopted for changesets-based releases, see §12), required checks, changelog entry expectations.
8. **Code of Conduct** — link out (standard CoC file, not drafted by this plan).
9. **Docs contributions** — where guide pages live, how TypeDoc comments map to generated reference, requirement to update the capability-tier table when adding/removing a capability.

---

## 12. Release guide (outline)

1. **Versioning policy** — SemVer; what counts as breaking (e.g. changing a subpath's export shape, raising a peer's minimum version, changing default ECC/policy behavior) vs. non-breaking (adding a new subpath/provider).
2. **Pre-release checklist**, including the docs-specific items this plan introduces:
   - [ ] Confirm final publish name; replace every `<PACKAGE_NAME>` placeholder across README, guides, and API docs (single grep-and-replace, tracked as a named step precisely because of the naming conflict in `06-internet-research.md` §10).
   - [ ] Regenerate TypeDoc output; diff for unexpectedly removed/added public symbols.
   - [ ] Re-run the benchmark harness (§6 example) on current library version; update README + performance.md numbers with fresh device/version metadata.
   - [ ] Verify capability-tier table still matches shipped subpaths.
   - [ ] Verify every migration guide's "compatibility table" still matches current API (these rot quickly).
   - [ ] Verify badges resolve (npm badge only works post-publish — sequence accordingly).
3. **Changelog generation** — tool choice (e.g. Changesets vs. conventional-changelog) is a maintainer decision deferred to Agent 9 (OSS Maintainer report); this plan only requires that CHANGELOG entries link back to relevant guide/API doc updates when behavior changes.
4. **Publishing steps** — npm publish (scoped vs unscoped per final naming decision), GitHub release notes, docs-site deploy (if `docs/api` + `docs/guide` are published via GitHub Pages or similar — hosting mechanism TBD, not decided by this plan).
5. **Post-release** — announce, update `ROADMAP.md` status, open follow-up issues for any "Known gaps" surfaced during the release checklist.

---

## 13. Styling reliability / ECC guidance placement

This is cross-cutting, not a single page — the standards research (`03-qr-standards.md`) content must be **distributed** to where developers will actually be looking, with one canonical deep page and short pointers everywhere else:

- **Canonical deep page:** `docs/guide/styling-and-logos.md` — full safe-preset contract (quiet zone ≥4 modules, dark-on-light default, 4.5:1 worst-case contrast, corner-radius ≤25%/inset ≤10% for data modules, function-pattern immutability, H-required-for-logos, 20% safe bounding box / 25% hard cap, 8% safe occlusion cap, padding-ring requirement). This page is effectively a developer-facing translation of `03-qr-standards.md`'s "V1 styling validation contract."
- **README:** one "why this library" bullet + one benchmark/feature-matrix mention that styling validation exists — no numeric caps repeated here (avoid drift; link only).
- **API reference (TypeDoc):** every styling-related prop/option JSDoc must include the specific numeric constraint and a link to the guide page — e.g. the `logo` prop's doc comment states the 20%/8% caps inline, not just "see docs."
- **FAQ:** "Why won't my logo scan" and "What ECC should I use" questions link to the same canonical page rather than re-explaining.
- **Troubleshooting:** symptom rows link to the same canonical page's specific subsection (e.g. anchor to "#logo-occlusion" vs "#contrast").
- **Migration guides:** `qrcode-svg` migration explicitly flags that this library enforces these caps by default where `qrcode-svg` does not, as a selling point — but must not claim `qrcode-svg` output is "unsafe," only that this library validates.
- **Non-goal callouts repeated verbatim wherever styling is discussed:** never imply H's ~30% codeword recovery equals a safe visual logo-area percentage — this specific myth-correction sentence from `03-qr-standards.md` should appear (in short form) in the guide page, the FAQ answer, and the relevant JSDoc, since it's the single most likely misconception.

---

## 14. Open items for Master Design / PM before docs can be finalized (not decided here)

1. Final scanner-ownership model (adapter-only vs. package-owned Fabric view) — determines every scanning code sample, the "Why this library" pitch, and example #3/#4 in the catalog.
2. Final publish name/scope — blocks every install snippet and badge from being real (tracked via `<PACKAGE_NAME>` placeholder, §2).
3. Which renderers ship in v1 (SVG-only, or also `react-native-svg`/Skia) — determines README's 60-second example and the styling guide's renderer-specific notes.
4. Which providers ship in v1 (VisionCamera, Expo Camera, both, web) — determines the provider guide subfolder contents and example priorities.
5. Actual RN/iOS/Android minimum versions approved for v1 (research proposes RN 0.79+/iOS 15.1/API 24, but this must be confirmed by the architecture consolidation, not assumed from research alone).
6. Docs hosting mechanism (GitHub Pages vs. embedded-only in repo) — affects the release-guide checklist and whether `docs/api` needs a deploy step.

Documentation work for guide pages and README rewrite should not fully proceed past drafting until items 1–4 are resolved, since they change code samples throughout. This plan is written so that resolving them mainly fills in placeholders/blanks rather than restructuring the doc tree.

---

## Agent Status

**Complete.** Delivered a full documentation architecture: doc tree (`docs/guide/`, `docs/api/`, `docs/examples/`), a section-by-section README outline (badges → screenshots → why → install(Expo+bare) → 60-second usage → feature matrix → benchmarks → migration → FAQ teaser → troubleshooting teaser → roadmap → contributing → license), a hybrid TypeDoc + hand-written API docs approach scoped to the package's subpath-export design, a 9-item examples catalog with priorities, a performance-notes outline, three fully templated migration guides (`qrcode-svg`, `react-native-qrcode-scanner`, `expo-barcode-scanner`), a grouped FAQ question list, a symptom-table troubleshooting outline, contribution and release guide outlines, and a distribution plan for styling/ECC reliability guidance across every surface (per `03-qr-standards.md`). The confirmed npm-name conflict (`react-native-qr` taken, per `06-internet-research.md`) is handled via a single `<PACKAGE_NAME>` placeholder convention with a release-checklist step to resolve it. Two unresolved upstream design conflicts (scanner ownership, final naming/provider/renderer scope) are explicitly flagged as blockers for filling in real code samples, not silently resolved by this agent. `src/` was not modified; the real `README.md` was not rewritten.
