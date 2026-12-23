# Release and Distribution

ragmotor is distributed as the npm package `ragmotor` and as source in the GitHub repository. Releases are owner-approved steps; documentation/structure migrations do not publish a new version by themselves.

## npm package

- Name: `ragmotor`
- Format: ESM (`"type": "module"`), Node.js `>=18`
- Runtime dependencies: none (`dependencies: {}`)
- Types: `src/index.d.ts` via `exports["."].types`
- Entry point: `src/index.js` via `exports["."].default`
- Current published version at this migration: `0.2.0`

## Consumer tarball contents

`npm pack --dry-run` must contain only consumer files:

- `src/` including `src/index.d.ts` and `src/retrieval/`, `src/model/`
- `README.md` and `README.pt-BR.md`
- `LICENSE`
- `docs/design/assets/logo.webp` and `docs/design/assets/banner.webp`
- `package.json`

Excluded: docs, examples, tests, fixtures, scripts, proposals, versions, plans, requests, archive, agent files, and workflows.

## npm README relative images and legacy asset paths

Relative image paths in a README published on npm are rendered as public URLs resolved against the GitHub repository's default branch, not against private repository layout. The published `ragmotor@0.2.0` README references `docs/assets/logo.webp` and `docs/assets/banner.webp`.

- Canonical design assets live under `docs/design/assets/`.
- `docs/assets/logo.webp` and `docs/assets/banner.webp` are preserved as byte-for-byte identical legacy compatibility copies while any published npm README depends on them.
- Removing the legacy copies requires a separate owner decision after verifying no published README still references them.
- Future README image paths must be checked against npm rendering behavior and the repository default branch before release; `npm run check:docs` enforces that both legacy copies exist and match the canonical files.

## Trusted Publisher / OIDC

Publication uses `.github/workflows/publish.yml`:

- triggers: `workflow_dispatch` and tag push `v*`;
- permissions: `contents: read`, `id-token: write`;
- runner: `ubuntu-latest`;
- Node.js 22 with `registry-url: https://registry.npmjs.org`;
- preparation step upgrades npm to `^11.5.1` and removes the placeholder `_authToken` line written by `setup-node@v4`;
- `npm test` runs before publish;
- `npm publish --provenance --access public` authenticates via Trusted Publisher/OIDC with no npm token or secret.

## Provenance

The workflow signs and publishes a provenance statement to the npm transparency log. Release verification records the workflow run URL, npm version, `latest` dist-tag, tarball URL, integrity hash, and provenance attestations.

## Tag release flow

1. Owner approves a release request/proposal and version.
2. Release preparation commit updates `package.json` version and version-specific docs.
3. Run `npm test`, `npm run evaluate`, `npm run check:docs`, `npm pack --dry-run`, and `git diff --check`.
4. Commit and push `main`.
5. Create annotated tag `vX.Y.Z` on the release commit and push only the tag.
6. Let the tag-triggered Publish workflow run; do not also run `workflow_dispatch`.
7. Verify on npm and with a clean consumer install smoke test.
8. Record the evidence in the version change block and update status.

If publication fails, do not move/recreate the tag, bump the version, or publish manually without a new owner decision.

## CI

`.github/workflows/ci.yml` runs on push and pull request with Node.js 18, 20, and 22: `npm test`, `npm run evaluate`, and `npm run check:docs`. It uses no secrets and publishes nothing.

## What the host must do

The host installs the package, supplies the base/terms/rules/key, renders output, stores unanswered questions if desired, rate-limits requests, and manages its model provider account.
