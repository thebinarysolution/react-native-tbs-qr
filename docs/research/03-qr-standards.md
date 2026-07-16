# QR Standards Research and Implementation Recommendations

**Project:** `react-native-qr`  
**Scope:** Standards and product recommendations only; no implementation  
**Baseline:** QR Code Model 2 as specified by ISO/IEC 18004, with ISO/IEC 18004:2024 treated as the current edition

## Executive recommendation

Version 1 should implement ordinary QR Code Model 2 generation and camera decoding extremely well before adding less interoperable variants. The safest baseline is:

- Model 2, Versions 1–40, with automatic smallest-version selection.
- Error correction levels L, M, Q, and H; default M for unstyled symbols and H when a logo is present.
- Numeric, alphanumeric, byte, and Kanji segments, including mixed-mode optimization where supported.
- Explicit text-versus-bytes APIs. Text is encoded as UTF-8; raw bytes must round-trip without accidental string conversion.
- Standards-compliant finder, separator, timing, alignment, format/version, masking, and four-module quiet-zone behavior.
- Still-image and live-camera decoding that returns both raw bytes and interpreted text/metadata.
- Conservative styling validation, with protected function patterns and warnings or errors for unsafe combinations.

Structured Append, ECI controls, Micro QR, animated multipart transports, and advanced payment helpers are valuable later features, but should not delay a reliable Model 2 core.

## Standards baseline and terminology

QR Code is a matrix symbology. A **module** is one grid cell, normally rendered dark or light. A **version** determines the module dimensions and capacity. The encoded symbol consists of data and Reed–Solomon error-correction codewords plus fixed **function patterns** used for location, geometry, and interpretation.

DENSO WAVE made the standardized QR Code specification publicly usable and states that it has waived enforcement of its relevant patent rights for standardized QR Codes. QR Code is standardized by ISO/IEC 18004; the precise normative requirements should ultimately be checked against a licensed copy of the edition the project claims to support.

Important distinction: QR Code itself only transports data. A scanner deciding that text is a URL, Wi-Fi credential, contact, or payment request is an application-layer behavior outside ISO/IEC 18004.

## QR Code Model 2 versions 1–40

Model 2 has 40 versions:

- Version 1 is 21 × 21 modules.
- Each next version adds four modules per side.
- Version `v` has side length `21 + 4 × (v - 1)`.
- Version 40 is 177 × 177 modules.
- The four-module quiet zone is outside these dimensions.

Capacity depends jointly on version, error-correction level, mode, segment boundaries, and headers. At Version 40-L, the published single-mode maxima are 7,089 numeric characters, 4,296 alphanumeric characters, 2,953 bytes, or 1,817 Kanji characters. At Version 1-L they are 41 numeric, 25 alphanumeric, 17 bytes, or 10 Kanji.

Implementation guidance:

- Default to the smallest version that fits the selected segments and ECC.
- Allow an exact version override from 1 through 40, but reject data that does not fit.
- Never silently lower ECC or truncate payloads to satisfy a forced version.
- Expose the chosen version and matrix dimensions in encoder metadata.
- Optimize segments before selecting a version because switching Numeric/Alphanumeric/Byte modes can materially reduce the required version.
- Treat a higher version at the same rendered pixel size as lower reliability: modules become physically smaller and harder for a camera to resolve.

## Error correction: L, M, Q, and H

QR Code uses Reed–Solomon error correction. The four selectable levels are conventionally summarized as:

- **L:** approximately 7% codeword restoration.
- **M:** approximately 15%.
- **Q:** approximately 25%.
- **H:** approximately 30%.

These percentages are approximate codeword restoration capability, not permission to cover the same percentage of the symbol's visual area. Damage distribution, interleaving, function-pattern damage, blur, and geometric distortion all affect recovery. A 30%-area logo on an H symbol is not therefore safe.

Recommended policy:

- Default **M** for ordinary, high-contrast QR codes.
- Permit **L** only when capacity/density matters and the environment is controlled.
- Recommend **Q** for small styling changes or demanding physical environments.
- Require **H** for any opaque embedded logo or deliberate module removal.
- Return an overflow error when the selected ECC cannot hold the payload; do not downgrade automatically.
- Explain in API docs that stronger ECC often increases version, reducing module size at a fixed output dimension. H can therefore be worse than M if the final display is too small.

## Encoding modes

### Numeric

Numeric mode supports digits `0`–`9`, compacting three digits into 10 bits, two into 7 bits, and one into 4 bits. It is the most space-efficient mode.

### Alphanumeric

Alphanumeric mode supports exactly 45 characters: digits, uppercase `A`–`Z`, space, and `$ % * + - . / :`. Two characters are compacted into 11 bits and one into 6 bits. Lowercase letters are not supported in this mode.

### Byte / binary

Byte mode stores eight-bit values. It is the general mode for UTF-8 text and arbitrary binary data, but those two concepts must not be conflated:

- Text input should be converted to a documented byte encoding, normally UTF-8.
- Binary input should be accepted as `Uint8Array` or equivalent and preserved exactly.
- A decoded QR can contain bytes that are not valid UTF-8. The decoder must still return the raw bytes.
- The text result should indicate whether decoding was explicit via ECI, inferred, or invalid/lossy.

### Kanji

Kanji mode compactly encodes a defined subset of double-byte Shift JIS values derived from JIS X 0208, using 13 bits per character. It is not a generic Unicode Japanese mode. Characters outside the supported mapping require Byte mode, normally UTF-8.

Implementation guidance:

- Support Kanji only through a validated Shift JIS mapping.
- Never classify arbitrary two-byte sequences as Kanji merely because their numeric values fit the range.
- Mixed-mode optimization should compare Kanji segments with UTF-8 Byte segments and account for mode and character-count overhead.
- Test the mapping against known vectors, including characters that must fall back to Byte mode.

## Binary versus UTF-8 and ECI

The formal default interpretation for QR Byte mode in modern ISO/IEC 18004 editions is ECI assignment 000003, ISO/IEC 8859-1. UTF-8 is ECI assignment 000026. In practice, many mobile scanners interpret unlabelled Byte-mode data as UTF-8, while some older readers do not implement ECI consistently.

This creates two legitimate interoperability profiles:

1. **Standards-explicit UTF-8:** encode UTF-8 bytes preceded by ECI 26.
2. **Mobile-compatibility UTF-8:** encode UTF-8 bytes without ECI because common phone scanners infer UTF-8.

Recommendations:

- V1 text API: UTF-8 by definition, with a documented compatibility profile. Prefer no ECI by default only if cross-device tests show it has broader mobile-camera behavior.
- Later: expose `eci: "utf-8" | assignmentNumber | "none" | "auto"` rather than a vague `encoding` option.
- Decoder: honor ECI when present, return ECI metadata, and expose raw bytes regardless of text interpretation.
- Do not convert arbitrary binary to UTF-8 strings. If a rendering API needs textual transport, require the caller to choose Base64, Base45, Bytewords, hexadecimal, or another explicit application encoding.
- ECI changes interpretation; it does not encrypt, compress, or increase error correction.

## Structured Append

Structured Append divides one logical message across up to 16 Model 2 symbols. Each symbol carries:

- A four-bit symbol position.
- A four-bit total-symbol count representation.
- An eight-bit parity value shared by the set.

Symbols can be scanned in any order and reassembled by a capable reader. Structured Append is not available in Micro QR.

Reliability and product implications:

- Support in default iOS/Android camera experiences is poor; many readers simply return each fragment independently.
- The eight-bit parity is a grouping/check value, not a strong message identifier or cryptographic integrity check. Simultaneous sequences can collide.
- The library would need a collection session, deduplication, timeout, ordering, and conflict semantics in addition to QR decoding.
- It is useful for dedicated industrial/archive workflows, not a good general mobile UX.

Recommendation: decode and expose Structured Append metadata later; only add encoding/reassembly after interoperability tests. Do not present it as the basis of animated QR.

## ECI

Extended Channel Interpretation changes how subsequent byte values are interpreted, commonly to specify a character encoding. Its assignment number is encoded before affected data. ECI can coexist with mixed segments and Structured Append. Micro QR does not support ECI.

Recommendation for later support:

- Recognize and return ECI assignment transitions during decode.
- Support at least ISO-8859-1 (3), Shift JIS (20), and UTF-8 (26), while retaining unknown assignment numbers and raw bytes.
- Do not claim every ECI assignment can be converted to a JavaScript string.
- Preserve segment-level metadata because one symbol may change ECI.
- Test decoders that ignore, honor, or mishandle UTF-8 ECI; make the mobile-compatibility default evidence-based.

## Micro QR

Micro QR uses one finder pattern and a two-module quiet zone. It has four versions:

- M1: 11 × 11, numeric only, error detection rather than selectable correction.
- M2: 13 × 13, L or M; numeric and alphanumeric.
- M3: 15 × 15, L or M; adds Byte and Kanji.
- M4: 17 × 17, L, M, or Q; maximum 35 numeric, 21 alphanumeric, 15 bytes, or 9 Kanji at L.

Micro QR saves area for very short payloads, but consumer mobile-camera support is substantially less universal than Model 2. It lacks H, ECI, and Structured Append.

Recommendation: later, opt-in support only. Never automatically substitute Micro QR for Model 2 unless the caller explicitly requests it and accepts reduced scanner compatibility. Return the symbology (`qr_model2` versus `micro_qr`) in decode results.

## Model 1 versus Model 2

Model 1 is the original QR design and ends at Version 14 (73 × 73, up to 1,167 numeric characters). Model 2 adds alignment patterns and scales through Version 40. In ordinary contemporary usage, “QR Code” means Model 2.

Recommendation:

- Encode only Model 2 in the main API.
- Decoder may report Model 1 if the selected backend supports it.
- Model 1 encoding should be an explicit non-goal unless a documented legacy customer requirement appears.
- Do not expose a generic `model` option in V1 if only Model 2 is valid; that implies unsupported choices.

## Detection and function patterns

### Finder patterns and separators

Model 2 has three 7 × 7 finder patterns at the top-left, top-right, and bottom-left. Their nested dark/light structure and 1:1:3:1:1 run ratio let a detector locate orientation and estimate the grid. Each finder is isolated from adjacent encoded modules by a one-module light separator.

Function patterns are not ordinary data. Styling or logos must never modify finder patterns or separators.

### Alignment patterns

Versions 2–40 add alignment patterns at version-defined centers. They refine the perspective/nonlinear mapping, particularly for larger symbols and curved or distorted surfaces. Version 1 has none. Candidate centers that overlap finder regions are omitted.

Alignment patterns materially improve camera decoding of high-version symbols. A logo validator must reserve them even when visually small.

### Timing patterns

Alternating dark/light modules connect the finder regions horizontally and vertically. They establish module cadence and grid coordinates. Timing modules must remain square, high contrast, and unobstructed.

### Format and version information

Format information encodes ECC level and mask choice with BCH protection. Version 7 and above also carry version information. These duplicated regions are function modules and must be protected from logos and styling.

### Mobile frame-detection implications

Camera decoding requires more than decoding a clean bitmap:

- Locate finder-pattern candidates under rotation and perspective.
- Reject false finder-like graphics.
- estimate a homography/module grid and refine it with alignment patterns.
- Binarize under shadows, glare, screen moiré, motion blur, focus errors, and uneven illumination.
- Sample module centers and perform format, version, mask, and Reed–Solomon recovery.
- Track/deduplicate repeated results across video frames.

A production React Native scanner should run these operations natively or in optimized C++/platform code, not copy full camera frames through the JS bridge. Return normalized corner points and orientation so overlays can be drawn accurately.

## Masking

Model 2 defines eight data mask patterns, numbered 0–7. A mask flips selected data/error-correction modules; it does not alter function modules. The encoder evaluates all masks using penalty rules intended to avoid:

- Long same-color runs.
- Large same-color blocks.
- Finder-like 1:1:3:1:1 patterns in rows/columns.
- An excessive dark/light imbalance.

The lowest-penalty mask should normally be selected automatically, and its index is encoded in format information.

Recommendations:

- Always implement all eight masks and automatic penalty selection.
- Permit a fixed mask only in an advanced/testing API.
- Re-evaluate styling against the final rendered image; the mathematically best mask cannot compensate for a gradient or shape treatment that destroys contrast.
- Include mask conformance vectors and round-trip every mask in tests.

## Quiet zone

A Model 2 QR Code requires a clear border at least four modules wide on every side. Micro QR requires two modules. The quiet zone must have the same nominal reflectance as light modules and contain no border, text, logo, shadow, neighboring QR, or background pattern.

Recommendations:

- Default and minimum Model 2 margin: four modules.
- Reject margin below four in the normal API. If an unsafe expert override is ever offered, name it explicitly and emit a diagnostic.
- Include the quiet zone in requested output dimensions and metadata.
- Snap raster output to integer pixels per module wherever possible. Fractional raster scaling blurs both modules and quiet-zone boundaries.
- For SVG, preserve crisp grid alignment and a view box containing the full quiet zone.

## Styled QR limitations

Styling is not part of the symbology guarantee. A mathematically decodable module matrix can become unreadable after rendering.

### Rounded or shaped modules

Rounded modules remove dark area and enlarge light gaps. Small rounding can work at generous module sizes, but circles, diamonds, random shapes, and large insets weaken timing/finder ratios and become fragile under blur.

Policy:

- Keep all function patterns square by default.
- For data modules, cap corner radius at 25% of module width in the safe preset.
- Do not allow module inset/gap above 10% of module width in the safe preset.
- Disable irregular/random per-module shapes in V1.
- Treat these numbers as conservative product policy, not ISO guarantees; validate on real devices.

### Colors and gradients

The detector needs dark modules consistently darker than the background. Hue difference without luminance difference is insufficient. Gradients can cause one region to cross the binarization threshold; transparent modules inherit unpredictable backgrounds.

Policy:

- Require dark-on-light polarity in the safe preset.
- Compute relative luminance at the worst-case gradient endpoints and require at least 4.5:1 contrast as a conservative application threshold. This is not a substitute for ISO print-quality measurement.
- Reject alpha/transparency unless composited against a known solid background before validation.
- Reject gradients whose lightest dark-module color fails contrast anywhere.
- Do not place the QR directly over photography or texture.

### Finder styling

Decorative “eyes” are especially risky because finder geometry drives initial detection. Preserve the complete 7 × 7 pattern and separator, all ring thicknesses, and high contrast. Color changes may be allowed only if they pass the same worst-case contrast check. V1 should not support arbitrary finder-path replacement in its safe API.

## Logo embedding and ECC tradeoffs

An opaque logo intentionally creates erasures/errors. ECC helps only if enough codewords remain recoverable; errors may be spread non-uniformly across blocks, and covering a function pattern can prevent detection before ECC is reached.

Conservative validation rules:

- Require ECC H whenever a logo obscures modules.
- Center the logo and forbid intersection with finder, separator, timing, alignment, format, version, or dark-module function regions.
- Default maximum logo bounding-box width and height: 20% of the symbol side excluding quiet zone (about 4% rectangular area).
- Hard maximum in an explicit unsafe/custom mode: 25% of side (6.25% rectangular area), still subject to protected-region checks and testing.
- Count actual covered modules after padding around the logo; keep covered non-function modules at or below 8% of all data/ECC modules in the safe preset.
- Add at least one light-module-equivalent padding ring around the logo so its edges are not interpreted as modules.
- If the logo has an irregular or transparent shape, validate its composited opaque mask, not only image dimensions.
- Re-run capacity selection with H first; if H causes a denser version, require a larger rendered output.

These caps are intentionally below the headline H “30%” figure because that figure is codeword recovery, not safe visual occlusion. The library should never advertise a logo as guaranteed scannable.

## Animated QR

“Animated QR” is not one QR symbol type in ISO/IEC 18004. It is an application transport that displays a sequence of valid QR symbols over time.

Two approaches exist:

- **Fixed numbered chunks:** simple, but one missed frame blocks completion until that exact frame repeats.
- **Rateless/fountain-coded chunks:** the receiver can reconstruct after collecting enough distinct combinations. Blockchain Commons Multipart UR uses a hybrid fixed-rate and Luby-transform fountain approach and is established in hardware-wallet workflows.

Reliability constraints:

- Every frame must itself be a comfortably scannable QR; dense high-version frames reduce throughput by increasing decode failures.
- Camera exposure, rolling shutter, display refresh, PWM, autofocus, and motion make fast transitions unreliable.
- The frame should remain unchanged long enough for at least one focused camera exposure and decode; start conservatively around 3–5 frames/second and tune through testing rather than promising a universal rate.
- Include protocol/version, message identity, fragment metadata, checksum, and completion integrity. For sensitive data, use a cryptographic digest/authentication at the transport layer.
- Deduplicate frames and tolerate out-of-order, missed, and repeated fragments.
- Freeze or provide an initial calibration frame while the camera focuses.
- Keep version, physical size, quiet zone, colors, and orientation stable between frames to aid tracking.
- Structured Append is not an adequate animated protocol: it is limited to 16 symbols, has weak grouping parity, and poor camera-app reassembly support.

Recommendation: animated display and multipart reassembly are later modules. Prefer interoperable Multipart UR for wallet/binary workflows rather than inventing a proprietary frame format. Never call a GIF that merely cycles unrelated QRs a reliable transfer protocol.

## Mobile-camera reliability requirements

The dominant real-world failures are often physical/rendering failures rather than Reed–Solomon failures:

- Too few pixels per module.
- High QR version rendered into a small view.
- Cropped/contaminated quiet zone.
- Low or inverted contrast.
- Defocus, motion blur, glare, screen moiré, or camera noise.
- Perspective distortion or curved surfaces.
- Logos covering function patterns.
- Premature duplicate callbacks or decoding stale frames.

V1 should:

- Require an integer raster scale and recommend at least 4 device pixels per module for on-screen output, with 6–10 preferable for camera-to-screen scanning.
- Expose minimum output size as `(moduleCount + 8) × pixelsPerModule`.
- Avoid JPEG for generated QR assets; use SVG or lossless PNG.
- Decode a luminance plane natively and avoid unnecessary RGB conversion.
- Support rotation and mirrored/front-camera input where the backend permits.
- Throttle/deduplicate scan callbacks using raw payload plus format, not interpreted display text alone.
- Return corner points, raw bytes, text, byte segments/ECI where available, version, ECC if available, and symbology.
- Test at oblique angles, low light, high brightness/glare, older cameras, and multiple screen densities.

No static validator can prove camera reliability. Release criteria must include a device/condition test matrix.

## Library recommendations

### JavaScript/TypeScript encoders

**Primary recommendation: Project Nayuki QR Code generator**

- TypeScript/JavaScript, dependency-free, MIT license.
- Supports Model 2 Versions 1–40, all four ECC levels, numeric/alphanumeric/byte segments, mask selection, and raw module output.
- Raw matrix output is a strong fit for React Native SVG/Skia/native rendering and styling validation.
- Small enough to audit and use as a conformance reference.
- Verify the exact port/API used for Kanji and ECI; do not assume every language port or high-level convenience function exposes both.

**Alternative: `qrcode` / node-qrcode**

- JavaScript, MIT license.
- Mature Model 2 encoder with segments, versions, ECC, and common renderers.
- Browser/Node rendering assumptions and optional Kanji mapping need adaptation for React Native.
- Less attractive when the project wants total control of the module matrix and no DOM/canvas dependency.

**Possible combined encode/decode option: `@paulmillr/qr`**

- TypeScript, dual MIT/Apache-2.0 according to its project metadata.
- Worth benchmarking for small bundle size and auditable JS.
- Require conformance, camera-image, maintenance, and React Native performance evaluation before selection.

The project should not implement Reed–Solomon, placement, or mask selection from scratch for V1 unless it commits to extensive ISO test vectors and differential testing.

### JavaScript decoders

**ZXing-JS**

- TypeScript/JavaScript, Apache-2.0.
- Broad format support and useful as a web/reference fallback.
- Full-resolution live-camera decoding in JS can be expensive in React Native and frame transfer across the bridge is undesirable.

**jsQR**

- Pure JavaScript QR decoder, Apache-2.0.
- Suitable for still images or fallback experiments.
- Narrower and generally less suitable than an optimized native backend for production live scanning.

JS decoders are best used for tests, web support, or still images—not as the default mobile-camera hot path.

### Native/cross-platform decoders

**Primary open-source recommendation: ZXing-C++**

- C++, Apache-2.0.
- Actively developed, supports QR Model 1 read, Model 2, Micro QR, and rMQR among many formats; includes iOS/Android wrappers.
- One core can reduce behavioral differences across platforms and expose raw bytes/metadata consistently.
- Tradeoffs: native build complexity, binary size, C++ bridge/JSI work, and the need to pin/audit upstream versions. Newer writer configurations may involve Zint; if used for writing, audit all transitive licenses and build options.

**Android-specific alternative: ZXing core**

- Java, Apache-2.0.
- Mature QR encoder/decoder and straightforward Android integration.
- Does not solve iOS parity by itself.

**Small native decoder: quirc**

- C, ISC license.
- Compact, QR-focused, and useful for constrained still-image decoding.
- Evaluate high-version, ECI/metadata, difficult perspective, and active-maintenance needs before choosing it over ZXing-C++.

**Platform frameworks**

- Apple Vision/AVFoundation barcode APIs and Google ML Kit barcode scanning can reduce integration work and are optimized for camera use.
- They are platform SDK/proprietary services rather than open-source dependencies; supported metadata and behavior differ by OS/version.
- ML Kit terms and binary distribution must be reviewed separately. Apple framework usage follows the Apple SDK agreement.
- If used, wrap them behind a backend-neutral result model and run parity tests. Do not claim identical raw-byte/ECI/Structured-Append behavior without evidence.

Recommended architecture: use a proven JS/TS encoder to produce a matrix and ZXing-C++ or platform-native scanning behind a common native interface. Keep rendering independent of encoding so correctness tests can inspect the unstyled matrix.

### License summary

- Project Nayuki QR Code generator: MIT.
- node-qrcode: MIT.
- ZXing and ZXing-C++: Apache License 2.0.
- ZXing-JS: Apache License 2.0.
- jsQR: Apache License 2.0.
- quirc: ISC.
- libqrencode: LGPL-2.1-or-later; capable Model 2 C encoder, but the copyleft/dynamic-linking obligations are less convenient for a React Native library than MIT/Apache alternatives.

License identifiers and notices must be verified against the exact pinned release before distribution.

## V1 styling validation contract

The default API should have a `safe` policy and return actionable errors/warnings. Recommended enforceable rules:

1. Model 2 quiet zone is at least four modules on all sides.
2. Dark-on-light rendering; worst-case relative-luminance contrast is at least 4.5:1.
3. No alpha unless validated after compositing against a fixed background.
4. Finder, separator, timing, alignment, format, version, and fixed-dark modules are immutable and unobstructed.
5. Data-module corner radius is at most 25% and inset/gap at most 10% of module width.
6. Gradients are accepted only if every sampled dark color meets contrast against every relevant background color; otherwise reject.
7. Any opaque logo requires H.
8. Safe logo bounding box is at most 20% of matrix side in each dimension; hard custom cap 25%.
9. Safe logo occlusion is at most 8% of non-function modules after padding and rasterization.
10. Logo has a light padding ring at least one module wide and cannot intersect protected regions.
11. Raster dimensions resolve to an integer number of pixels per module, including quiet zone; warn below four pixels/module.
12. Inverted polarity, background imagery, random module shapes, and altered finder geometry are outside the safe preset.

Validation should output calculated version, module count, pixels/module, ECC, contrast minimum, logo-covered module count, and protected-region intersections. “Pass” means it satisfies library policy, not a guarantee across all cameras.

## Payload helper formats

Helpers should only serialize established application payloads. They must return ordinary text/bytes to the encoder and must not invent scanner interpretation.

### Must support in V1

- **Plain text and raw bytes:** foundational, with explicit UTF-8 versus binary behavior.
- **HTTP/HTTPS URL:** validate/serialize with standard URL semantics; do not create a proprietary redirect.
- **Email:** `mailto:` per RFC 6068, percent-encoding address/header/body components correctly.
- **Telephone:** `tel:` per RFC 3966.
- **SMS:** `sms:` according to the applicable URI specification/platform-compatible subset; avoid undocumented `SMSTO:` as the only output.
- **Geolocation:** `geo:` per RFC 5870, with latitude/longitude and optional altitude/uncertainty.
- **Wi-Fi:** de facto ZXing/Android-style `WIFI:T:...;S:...;P:...;H:...;;`; escape backslash, semicolon, comma, colon, and quote as required. Document that it is a widely implemented convention, not an IETF standard, and that credentials are plaintext.
- **Contact:** vCard 3.0 for broad legacy interoperability and vCard 4.0 per RFC 6350; apply CRLF, property escaping, UTF-8, and line rules correctly. MECARD can be an optional compact profile.
- **OTPAuth:** `otpauth://totp/...` and `otpauth://hotp/...` following Google Authenticator's Key URI Format; Base32 secret, matching issuer label/parameter, required HOTP counter, and validated digits/period/algorithm. Mark the payload as secret-bearing.

### Should support later

- **Calendar event:** iCalendar (`VEVENT`) per RFC 5545, with correct escaping and UTC/time-zone handling.
- **Bitcoin:** BIP 21 `bitcoin:` payment URIs, with decimal amount rules and UTF-8 percent-encoding.
- **Ethereum/EVM:** ERC-681 `ethereum:` transaction requests, chain ID, native value, and typed contract parameters. Avoid floating-point amount construction.
- **UPI:** NPCI `upi://pay` linking payloads (`pa`, `pn`, `tr`, `tn`, `am`, `cu`, etc.), using generic UPI intent semantics. Merchant parameters and compliance evolve, so version/document this helper and never treat QR creation as payment confirmation.
- **EMVCo merchant-presented payment QR:** only against the licensed/current EMVCo and regional profile specifications, with TLV and CRC validation. Do not synthesize this from a generic key-value builder.
- **GS1 Digital Link / GS1 QR:** only with GS1 syntax and FNC1 requirements implemented correctly.
- **MECARD:** compact legacy contacts where payload size matters.
- **Wi-Fi enterprise extensions:** only after testing EAP field conventions across target devices.
- **Blockchain Commons UR / Multipart UR:** application transport for binary and animated wallet workflows, as a separate package/module.
- Other ecosystem-specific payment URIs only when their governing specification and validation rules are identified.

Security behavior for all helpers:

- Never log OTP secrets, Wi-Fi passwords, private keys, payment tokens, or full sensitive payloads.
- Do not auto-open or auto-execute decoded URIs.
- Return decoded content as untrusted input. The host application must confirm actions and validate schemes, hosts, addresses, and amounts.
- Do not infer a payment/contact/Wi-Fi payload from arbitrary text during encoding. The helper selected by the caller determines serialization.

## Must-support for V1

1. QR Code Model 2 Versions 1–40 with smallest-fit auto-selection and exact-version override.
2. ECC L/M/Q/H, default M, with no silent downgrade.
3. Numeric, alphanumeric, byte, and Kanji segments; mixed-segment optimization where the encoder supports it.
4. UTF-8 text and exact raw-binary APIs with raw-byte decode results.
5. All eight masks with standards-based automatic selection.
6. Correct finder/separator/timing/alignment/format/version/function-module protection.
7. Four-module quiet zone enforced by default.
8. Lossless SVG/PNG or native matrix rendering with integer module scaling.
9. Still-image and live-camera decode through a proven native backend, with deduplication and corner metadata.
10. Conservative style validation and H-required logo rules.
11. Plain text/raw bytes, URL, mailto, tel, sms, geo, Wi-Fi, vCard, and OTPAuth helpers.
12. Conformance vectors, encoder/decoder differential tests, and a physical device reliability matrix.

## Should-support later

- Explicit ECI encoding controls and segment-level decode metadata.
- Structured Append metadata decode, then opt-in encode/reassembly.
- Micro QR M1–M4 behind an explicit compatibility warning.
- Model 1 decode reporting if provided by the backend.
- Multipart UR/fountain-based animated QR transport.
- iCalendar, BIP 21, ERC-681, UPI, GS1, and properly specified regional payment helpers.
- Expert styling profiles, calibrated gradient checks, and automated rendered-image decode tests.
- Web/WASM scanning backend.
- rMQR only as a separately researched symbology; it should not be implied by “QR versions 1–40.”

## Explicit non-goals

- Model 1 encoding in V1.
- Micro QR, rMQR, FrameQR, SQRC, or proprietary “QR-like” symbols in V1.
- Guaranteed scanning of arbitrary styled, damaged, tiny, inverted, low-contrast, or logo-heavy symbols.
- Treating ECC percentage as a safe logo-area percentage.
- Reducing the Model 2 quiet zone below four modules in the safe API.
- Inventing a proprietary animated QR protocol or payload URI scheme.
- Assuming Structured Append works in stock phone camera apps.
- Treating UTF-8 strings and arbitrary bytes as interchangeable.
- Executing decoded links, joining Wi-Fi, importing contacts, or initiating payments inside the low-level decoder.
- Payment validation, transaction status, wallet custody, or generation of private keys.
- Claiming ISO conformance solely because round-trip tests pass with the same library.

## Verification plan

Before release:

- Use published/independent vectors for all versions, ECC levels, masks, and segment modes.
- Differentially compare generated matrices or decoded payloads with at least two independent mature implementations.
- Test exact capacity boundaries and one-byte/character overflow for representative versions.
- Round-trip random byte arrays including NUL and invalid UTF-8.
- Test UTF-8 with and without ECI on iOS Camera/Vision, Android camera/ML Kit, ZXing-C++, and selected older devices.
- Verify Kanji against Shift JIS vectors.
- Test every function-pattern protection mask used by styling/logo validation.
- Render SVG and PNG at multiple integer and fractional requested sizes; fractional requests should be normalized or rejected.
- Test printed and screen-displayed symbols at several versions, ECC levels, lighting conditions, angles, focus distances, and device generations.
- Measure first-decode latency and repeated-frame deduplication for live scanning.
- Maintain a “known scanner compatibility” document for ECI, Structured Append, Micro QR, and animated transports.

## Sources

Authoritative and primary sources:

- ISO, **ISO/IEC 18004:2024 — QR code bar code symbology specification** (current edition overview/sample): https://www.iso.org/standard/83389.html and https://cdn.standards.iteh.ai/samples/83389/dee29007cb62437f9767323e6af02f90/ISO-IEC-18004-2024.pdf
- Publicly available text of **ISO/IEC 18004:2015** used for detailed cross-checking: https://nuintun.github.io/qrcode/spec/ISO-IEC-18004-2015.pdf
- DENSO WAVE QRcode.com, **Standardization**: https://www.qrcode.com/en/about/standards.html
- DENSO WAVE QRcode.com, **Versions and capacities**: https://www.qrcode.com/en/about/version.html
- DENSO WAVE QRcode.com, **Error correction**: https://www.qrcode.com/en/about/error_correction.html
- DENSO WAVE QRcode.com, **Types of QR Code / Model 1 and Model 2**: https://www.qrcode.com/en/codes/
- DENSO WAVE QRcode.com, **Micro QR Code**: https://www.qrcode.com/en/codes/microqr.html

Established implementation references:

- Project Nayuki QR Code generator: https://github.com/nayuki/QR-Code-generator and https://www.nayuki.io/page/qr-code-generator-library
- ZXing encoder and mask implementation: https://github.com/zxing/zxing/tree/master/core/src/main/java/com/google/zxing/qrcode
- ZXing-C++ features/license: https://github.com/zxing-cpp/zxing-cpp
- ZXing-JS: https://github.com/zxing-js/library
- quirc: https://github.com/dlbeer/quirc
- libqrencode: https://fukuchi.org/works/qrencode/
- Blockchain Commons Multipart UR: https://github.com/BlockchainCommons/Research/blob/master/papers/bcr-2024-001-multipart-ur.md
- Blockchain Commons animated QR resources: https://developer.blockchaincommons.com/animated-qrs/

Payload specifications:

- RFC 3986, URI syntax: https://www.rfc-editor.org/rfc/rfc3986
- RFC 6068, `mailto:`: https://www.rfc-editor.org/rfc/rfc6068
- RFC 3966, `tel:`: https://www.rfc-editor.org/rfc/rfc3966
- RFC 5870, `geo:`: https://www.rfc-editor.org/rfc/rfc5870
- RFC 6350, vCard 4.0: https://www.rfc-editor.org/rfc/rfc6350
- RFC 5545, iCalendar: https://www.rfc-editor.org/rfc/rfc5545
- Google Authenticator Key URI Format: https://github.com/google/google-authenticator/wiki/Key-Uri-Format
- BIP 21: https://bips.dev/21/
- ERC-681: https://eips.ethereum.org/EIPS/eip-681
- Google Pay India generic UPI URI guidance referencing NPCI Linking Specification: https://developers.google.com/pay/india/api/android/in-app-payments

## Agent Status

**Complete.** Research covered Model 2 Versions 1–40, ECC, all principal modes, binary/UTF-8 and ECI, Structured Append, Micro QR, Model 1 versus Model 2, detection/function patterns, masking, quiet zones, animated transport, styling/logo constraints, mobile-camera reliability, library/license options, payload helpers, phased scope, non-goals, and validation policy. No source files were modified.
