# Contributing

## Setup

```sh
npm install
npm run typescript
npm test
```

## Conventions

- Conventional Commits (`feat:`, `fix:`, `docs:`, …)
- One library folder = one GitHub repo
- Do not import optional peers from the package root
- Keep milestones releasable (no placeholder logic in completed work)

## Pull requests

- Include tests for encoder / style / scan policy / payload changes
- Update `ROADMAP.md` (workspace) and package README when milestones advance

## Release

1. `npm run typescript && npm test && npm run build`
2. Bump version / Changeset
3. Publish `react-native-tbs-qr` to npm under thebinarysolution
4. Create GitHub release with changelog notes
