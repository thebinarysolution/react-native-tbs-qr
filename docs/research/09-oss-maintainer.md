# OSS Maintainer Plan — React Native QR

**Date:** 2026-07-16  
**Scope:** Repository layout, contribution governance, CI, releases, and publishing. This is a plan only; it does not add workflows or modify source code.

## Executive decisions

1. Keep this as **one repository and one npm package**. The package exports the dependency-free core plus optional renderer and scanner-provider subpaths; it must not become a multi-repository suite.
2. Retain **`react-native-qr`** as the GitHub repository name if desired, but **do not publish it as the npm package name**. npm already assigns that unscoped name to a different project at version 2.0.1.
3. **APPROVED publish name (2026-07-16):** **`react-native-tbs-qr`** (unscoped, TBS ecosystem, thebinarysolution org). Earlier `@parity/react-native-qr` recommendation is superseded. Token `NPM_PARITY_BLUR_TOKEN` may still be used as a transitional publish credential if it can publish this package.
4. Use **Changesets** for version intent, changelog generation, release PRs, and package versioning. It makes breaking API changes to the root and subpath exports explicit rather than inferring versions solely from commit messages.
5. Use **Conventional Commits** for readable history and PR automation, but do not derive versions from commits alone. Changeset frontmatter is authoritative for publication version bumps.
6. Publish through **npm trusted publishing with GitHub Actions OIDC** once the npm package/package scope is configured. Keep a narrowly scoped `NPM_PARITY_BLUR_TOKEN` repository secret only as a transitional fallback.

## Naming and identity

### Recommended names

| Priority | npm package name | GitHub repository | When to use |
|---|---|---|---|
| 1 | `@parity/react-native-qr` | `parity/react-native-qr` | Preferred if `@parity` is owned and available to the intended publisher. It preserves the familiar library name without colliding on npm. |
| 2 | `@parity/react-native-qr-scanner` | `parity/react-native-qr` or `parity/react-native-qr-scanner` | Use if scanning is the primary marketed capability and clearer search/discovery is desired. |
| 3 | `@parity/qr-kit` | `parity/react-native-qr` | Use only if the package will intentionally expand beyond React Native; otherwise it is less discoverable. |
| 4 | `react-native-qr-scan-kit` | `parity/react-native-qr-scan-kit` | Unscoped fallback only after checking availability at the moment of publication. |

Do not use `react-native-qr`, typo-like variants, or a name intended to look interchangeable with the occupied package. The current `package.json` name must change before any registry publication.

The source repository and npm package name do not need to match. `parity/react-native-qr` is a clear repository identity even when the published package is scoped. Configure the repository URL, bugs URL, homepage, and README install examples around the final scoped name before first release.

### Preconditions before enabling releases

- Confirm the organization scope and package name through the npm registry and the intended npm organization settings.
- Configure the package as public access (`npm publish --access public`) for a scoped open-source package.
- Add npm trusted publisher settings for this GitHub repository, workflow filename, and release environment.
- Verify that `NPM_PARITY_BLUR_TOKEN` belongs to the right npm owner and has only publish permission for the final package. Rename it to a package-specific secret, such as `NPM_PUBLISH_TOKEN`, when it is actually configured; never expose its value in logs or documentation.

## Proposed repository structure

```text
react-native-qr/
├── src/
│   ├── core/                     # Pure QR encoding, matrix model, validation
│   ├── generate/                 # Generation-oriented public API
│   ├── render/
│   │   ├── svg/                  # Dependency-free SVG/data-URI renderer
│   │   ├── rn-svg/               # Optional react-native-svg adapter
│   │   └── skia/                 # Optional Skia adapter, if introduced
│   ├── scan/
│   │   ├── core/                 # Provider-neutral policies and normalized types
│   │   ├── vision-camera/        # Optional VisionCamera adapter
│   │   ├── expo-camera/          # Optional Expo Camera adapter
│   │   └── web/                  # BarcodeDetector and explicit fallback contract
│   ├── internal/                 # Non-exported helpers; no consumer imports
│   └── index.ts                  # Only root public entry point
├── example/
│   ├── bare/                     # RN CLI example; VisionCamera integration lane
│   ├── expo/                     # Expo Camera / Expo Go compatibility lane
│   └── web/                      # Optional focused web fixture, if needed
├── docs/
│   ├── guides/                   # Installation, provider setup, migration guides
│   ├── compatibility.md          # Supported RN/Expo/provider/platform matrix
│   ├── security.md               # Vulnerability reporting and threat boundaries
│   ├── contributing.md           # Local setup, tests, release contribution rules
│   └── research/                 # Decision records and research, including this plan
├── tests/
│   ├── unit/                     # Core, render, and scanner-policy tests
│   ├── integration/              # Adapter fixtures and missing-peer checks
│   ├── conformance/              # QR standards vectors / independent decoder cases
│   └── fixtures/                 # Small versioned QR inputs and expected outputs
├── .github/
│   ├── ISSUE_TEMPLATE/
│   │   ├── bug.yml
│   │   ├── feature.yml
│   │   ├── provider-compatibility.yml
│   │   └── config.yml
│   ├── workflows/
│   │   ├── ci.yml
│   │   ├── platform.yml
│   │   ├── changesets.yml
│   │   ├── release.yml
│   │   └── codeql.yml
│   ├── PULL_REQUEST_TEMPLATE.md
│   ├── CODEOWNERS
│   └── dependabot.yml
├── .changeset/                   # Version intent and generated release metadata
├── CODE_OF_CONDUCT.md
├── CONTRIBUTING.md                # May link to docs/contributing.md
├── GOVERNANCE.md                  # Maintainer/reviewer roles and decisions
├── SECURITY.md
├── LICENSE                         # MIT text
├── CHANGELOG.md                    # Generated by Changesets; no manual edits
└── package.json
```

The current source folders can migrate toward this layout incrementally. Do not move code simply to satisfy the diagram; first establish the public export map and test coverage. Every supported public module must be reachable from `src/index.ts` or an explicitly declared package subpath export. `src/internal` must never be exported.

The `example/` applications are compatibility fixtures, not a monorepo publish setup. Each should use the package by local workspace/file reference during development and test the intended adapter path. The package remains the sole published artifact.

## Contribution workflows

### Issue intake

GitHub issue forms should reduce incomplete camera and compatibility reports:

- **Bug report (`bug.yml`)**: library version, React Native/Expo version, architecture setting, platform/device/OS, provider and provider version, reproduction repository or minimal code, expected/actual result, logs, and permission state. Explicitly discourage credentials, QR payloads containing personal data, and full camera images.
- **Provider compatibility (`provider-compatibility.yml`)**: VisionCamera/Expo Camera/web capability, physical device details, configuration, and a reproduction. This separates provider/version breakage from core QR correctness bugs.
- **Feature request (`feature.yml`)**: problem, proposed public API, platforms/providers affected, alternatives, binary-size and peer-dependency implications.
- **Config (`config.yml`)**: route vulnerabilities to `SECURITY.md`; direct general questions to GitHub Discussions; enable blank issues only if maintainers want the additional triage load.

Apply consistent labels: `bug`, `feature`, `documentation`, `core`, `render`, `scan`, `provider:vision-camera`, `provider:expo`, `platform:ios`, `platform:android`, `platform:web`, `breaking-change`, `needs-reproduction`, `good first issue`, `help wanted`, and `security`.

### Pull requests

`PULL_REQUEST_TEMPLATE.md` should require:

- concise problem and solution;
- linked issue where one exists;
- affected root/subpath exports and backwards-compatibility assessment;
- test evidence, including the command(s) run;
- physical-device evidence for camera/provider changes (device/OS/provider version; no user data);
- documentation and compatibility-matrix updates when behavior/setup changes;
- a Changeset for publishable changes, or an explicit rationale for omitting one;
- confirmation that generated `CHANGELOG.md` was not hand-edited.

PR title validation should enforce Conventional Commits. PRs must not include publishing credentials, device media, or unredacted QR values that encode sensitive information.

### Review and ownership

Start with a small, explicit ownership model:

- `@parity/maintainers`: all repository-wide files, releases, security policy, package exports.
- `@parity/core-maintainers`: `src/core`, `src/generate`, `src/render`, conformance tests.
- `@parity/scanner-maintainers`: `src/scan`, native/provider integration examples, compatibility documentation.
- Add external people to `CODEOWNERS` only after they agree to the maintainer and security expectations.

Require one approving review from a relevant code owner for normal changes; require two maintainer approvals for package export changes, release configuration, native/platform changes, security-sensitive changes, and changes to governance or CI permissions.

## Versioning and compatibility policy

Use Semantic Versioning from the first public release:

- **Patch (`x.y.Z`)**: bug fixes with no API, type, peer-range, support-floor, or output-contract break.
- **Minor (`x.Y.0`)**: backwards-compatible APIs, subpath exports, optional provider support, documentation, and new capabilities.
- **Major (`X.0.0`)**: removing/renaming exports, changing required peer ranges or supported React Native/Expo/platform floors, changing normalized result semantics, changing generated QR output in a way consumers could depend on, or making an optional dependency required.

Until `1.0.0`, use `0.y.z` deliberately:

- patch releases correct defects;
- minor releases may contain intentional breaking changes, but they still require migration notes, a clearly marked Changeset, and maintainer review;
- do not use pre-1.0 status to silently break integration contracts.

Use prerelease tags for high-risk provider changes: `next` for active integration validation and `beta`/`rc` for release candidates. Stable releases use npm `latest`. Never promote a prerelease to `latest` without the normal CI and release approval.

The support policy must distinguish:

- core generation/render APIs (portable and broadly supported);
- optional adapters (provider-specific peer ranges and platform support);
- runtime platform guarantees (iOS/Android versus generation-only desktop support).

Document the supported React Native floor, current tested range, Node version, Expo SDK range, and each optional peer matrix in `docs/compatibility.md`. A package release may drop an end-of-life React Native or provider range only in a major release, except during the documented `0.y` period.

## Conventional Commits

Use commitlint with the following allowed types:

```text
feat, fix, docs, refactor, perf, test, build, ci, chore, revert
```

Scope is optional but encouraged: `core`, `generate`, `render`, `scan`, `vision-camera`, `expo-camera`, `web`, `example`, `docs`, `ci`, `release`.

Examples:

```text
feat(scan): add QR-only Expo Camera adapter
fix(core): reject payloads above byte-mode capacity
docs: clarify Expo Go support boundary
feat!: remove deprecated scanner callback
```

Breaking commits must include `!` in the type/scope or a `BREAKING CHANGE:` footer. Commitlint applies to pull-request titles and local commits if hooks are later adopted. Changeset bump type, not the commit parser, remains the release authority.

## GitHub Actions plan

All workflow actions must be pinned to full commit SHAs (with version comments) before they are introduced. Default workflow permissions should be `contents: read`; grant a job only the permission it needs.

### `ci.yml` — required pull-request and main validation

Run on pull requests and pushes to `main`:

1. deterministic dependency install with the lockfile (`npm ci` or the selected package manager's immutable mode);
2. formatting verification;
3. lint;
4. TypeScript typecheck;
5. unit and conformance tests with coverage;
6. package build;
7. packed-artifact smoke test (`npm pack --dry-run` and/or install the tarball in a clean fixture);
8. export-map and optional-peer isolation test: importing the root/core path must not resolve camera, Expo, Skia, or SVG peers;
9. package metadata validation: scoped name, files allowlist, license, repository URL, and no credential-bearing files.

Run these in separate, clearly named jobs where caching and failure isolation are useful. Require the aggregate CI check in branch protection rather than allowing a skipped matrix leg to accidentally satisfy the rule.

### `platform.yml` — integration compatibility

This workflow is intentionally separate because native builds are slower and can require runner-specific setup.

| Job | Runner | Purpose | Trigger |
|---|---|---|---|
| JS/Core matrix | Ubuntu | Oldest supported RN tooling and current tooling; core/build/export tests | PRs, `main`, nightly |
| Android bare example | Ubuntu | Assemble/test the bare example and VisionCamera adapter compilation | PRs touching adapter/native/dependency config; `main` |
| Android Expo example | Ubuntu | Prebuild/compile Expo Camera path | PRs touching Expo/example config; `main` |
| iOS bare example | macOS | Pod install and build/test the bare example | PRs touching iOS/provider/native config; `main` |
| iOS Expo example | macOS | Prebuild/compile Expo configuration | PRs touching Expo/example config; `main` |
| Web example | Ubuntu | Build browser entry and BarcodeDetector fallback contract tests | PRs touching web/core/render; `main` |

Use path filters only to avoid unnecessarily expensive platform builds; changes to package exports, peer dependencies, build configuration, lockfile, or workflow code must always trigger relevant platform jobs. Jobs prove build/config compatibility, not real-camera functionality. Physical-device testing remains a release gate for changes affecting camera scanning, permissions, orientation, torch, or platform result geometry.

Run a scheduled weekly compatibility workflow against the newest supported React Native/Expo/provider combinations to detect ecosystem breakage before a contributor reports it. Keep scheduled failures non-blocking until triaged, then create an issue with the exact failing matrix.

### Quality and security workflows

- **`changesets.yml`**: on pull requests, verify that source/package/docs changes that need a release include a valid Changeset; permit `no-release` labels for internal-only changes after maintainer review.
- **`codeql.yml`**: JavaScript/TypeScript analysis on pull requests, `main`, and a weekly schedule. Add Swift/Kotlin only if package-owned native code is added.
- **Dependency review**: run on pull requests that modify dependency files. It should flag licenses and known vulnerabilities, but a maintainer must decide whether optional peer updates are acceptable.
- **Scorecard (optional after public launch)**: scheduled OpenSSF Scorecard reporting can help discover repository-hardening regressions; do not treat its score as a release gate initially.

## Release, changelog, and npm publication

### Chosen toolchain: Changesets

Use `@changesets/cli` with the package's final scoped name. The repository is still one package, but Changesets is preferred over release-please because:

- each API or peer-compatibility change carries explicit maintainer-reviewed version intent;
- subpath exports and optional provider changes have meaningful semver impact that is unsafe to infer entirely from a commit prefix;
- it generates both the version change and curated changelog entries;
- it remains suitable if this repository later adds multiple published artifacts without becoming a multi-repository system.

Release cadence should be merge-driven, not calendar-mandated. Batch compatible changes into a release PR, while issuing an expedited patch for correctness, security, or broad ecosystem breakage.

### Release sequence

1. Contributor adds a Changeset with `patch`, `minor`, or `major` and a user-facing summary.
2. CI validates the Changeset and all relevant package/platform jobs.
3. The Changesets GitHub Action opens or updates a **Version Packages** release PR on `main`.
4. Maintainers review generated version, `CHANGELOG.md`, migration guidance, supported-peer changes, and physical-device evidence where needed.
5. Merging the release PR creates the version commit and tag, then triggers `release.yml`.
6. `release.yml` rebuilds from that protected tag/commit, runs the full release gate, creates a GitHub Release from the generated changelog, and publishes the exact packed artifact to npm.
7. Confirm registry metadata, tarball contents, provenance, installability in a clean React Native fixture, and package documentation links. Announce only after verification.

The changelog is generated by Changesets and committed through the release PR. Human release notes may add concise upgrade context, but `CHANGELOG.md` must not be manually edited after generation.

### Trusted publishing and fallback

Create a protected GitHub environment named `npm-publish`:

- only `main`/approved release tags can deploy;
- require one maintainer approval at least until the release process is established;
- restrict the environment to the release workflow;
- configure npm trusted publishing for the exact repository, workflow file, and environment, using GitHub OIDC and npm provenance;
- use `id-token: write` only in the publishing job; do not grant it to CI jobs.

OIDC is preferred because no long-lived npm credential is exposed to the workflow. The fallback action may use `NPM_PARITY_BLUR_TOKEN` only if npm trusted publishing is unavailable or during initial migration:

- store it only as an environment/repository secret, never in `.npmrc`, committed config, logs, or an example;
- use a granular automation token limited to publishing the final package;
- set an expiry and rotate it after enabling OIDC;
- run the fallback only from the protected publishing environment, never from arbitrary pull requests or forks;
- never give `pull_request_target` workflows access to the secret.

`npm publish --provenance --access public` is the intended publish command. Validate current npm trusted-publisher requirements during implementation because npm configuration details can change.

## Dependency-update policy

Use **Dependabot**, not Renovate, for the initial public repository.

Dependabot is GitHub-native, needs no hosted app/token or self-hosted worker, supports grouped GitHub Actions and npm updates, and is sufficient for one TypeScript package plus example applications. Configure:

- weekly grouped updates for GitHub Actions;
- weekly grouped patch/minor development dependency updates;
- separate PRs for React Native, Expo, React, VisionCamera, and scanner peers because they need compatibility validation;
- monthly updates for example-only dependencies where safe;
- a small open-PR limit to prevent update backlog.

Reconsider Renovate only when package-manager diversity, extensive custom grouping, automatic rebasing, or organization-wide dependency policy materially exceeds Dependabot's configuration. Do not operate both bots simultaneously.

## Branch protection and repository settings

Protect `main` before inviting external contributions:

- no direct pushes, force pushes, or branch deletion;
- pull request required with one approval; two approvals for protected areas described above;
- dismiss stale approvals when new commits are pushed;
- require review from CODEOWNERS;
- require all required CI checks, including full platform checks for release PRs;
- require conversation resolution;
- require branches to be up to date before merge;
- allow squash merge by default; disable merge commits unless a release/tool workflow needs them;
- restrict who can bypass protections to a minimal maintainer group;
- require signed commits if the organization can enforce it consistently;
- enable secret scanning, push protection, private vulnerability reporting, and dependency graph alerts.

Use GitHub environments for releases rather than relying solely on branch protection. Restrict workflow modifications, package publishing configuration, and `CODEOWNERS` changes through code owner review.

## Security, licensing, and governance

### Security

Add `SECURITY.md` with:

- private reporting path (GitHub private vulnerability reporting or a monitored maintainer email);
- supported-version policy;
- expected acknowledgement and remediation targets;
- explicit instruction not to attach camera images, QR payloads containing credentials, access tokens, or private reproduction apps to public issues;
- scope statement: core QR correctness, package supply chain, provider adapter behavior, and disclosure boundaries; third-party camera/provider vulnerabilities should also be reported upstream when appropriate.

Treat the following as release blockers: arbitrary code execution, credential/secret exposure, malicious publish/install behavior, data leakage, unsafe permission behavior, and standards/correctness defects that cause valid QR output to fail or corrupt data.

### License and notices

Add a standard **MIT `LICENSE`** file and set package metadata to the SPDX value `MIT`. Retain copyright headers/notices required by any vendored material.

Do not claim optional dependencies inherit the library's MIT license. In particular, document the distinct terms/privacy implications of camera/scanning providers such as ML Kit. If ZXing or another Apache-2.0 implementation is copied or vendored later, preserve its license and NOTICE obligations in both source and published package artifacts. Run license review before adding any decoder, WASM fallback, native binary, or model.

### Governance

Publish lightweight `GOVERNANCE.md`:

- maintainers decide roadmap, releases, and security matters by consensus where possible;
- a designated release maintainer can make urgent patch decisions, with a post-release record;
- breaking changes require an issue/RFC or explicit maintainer decision, migration notes, and a major/intentional `0.y` minor bump;
- inactivity or conflict resolution does not grant unilateral publishing rights outside the protected release workflow.

Adopt a Contributor Covenant-based `CODE_OF_CONDUCT.md` with a private reporting contact before opening broad community contribution.

## Delivery order

1. Decide and reserve the final scoped npm name; change package metadata before publication.
2. Add repository governance documents, MIT license, CODEOWNERS, issue forms, PR template, and compatibility documentation.
3. Introduce the tests/fixtures and example layout needed to make CI meaningful.
4. Add lint/typecheck/test/build/pack CI and branch protection.
5. Add platform build lanes and establish physical-device release evidence.
6. Add Changesets, automated release PRs, generated changelog, and GitHub Releases.
7. Configure npm OIDC trusted publishing and provenance; retain the token fallback only under a protected environment.
8. Enable Dependabot, CodeQL, dependency review, secret scanning, and scheduled compatibility checks.

## Agent Status

**Complete.** Recommended package identity is `@parity/react-native-qr` if the Parity npm scope is confirmed, with `parity/react-native-qr` as the repository name. The planned release toolchain is Changesets with GitHub Actions OIDC trusted publishing, generated changelogs, Dependabot, protected `main`, and a token fallback limited to the protected publishing environment.
