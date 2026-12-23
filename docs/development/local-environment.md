# Local Environment

This page describes how to set up a local development environment for ragmotor. No secrets or real model keys are needed.

## Clone and requirements

```bash
git clone https://github.com/mabesi/ragmotor.git
cd ragmotor
```

- Node.js `>=18` (CI runs Node.js 18, 20, and 22).
- npm available with the Node.js installation.
- No runtime dependencies are installed; `dependencies` is empty.

## Install

```bash
npm install
```

There is no lockfile guarantee; do not rely on `npm ci` for this package.

## Test

```bash
npm test
```

`npm test` runs the native Node.js test runner (`node --test`) and is the correctness gate.

## Evaluation

```bash
npm run evaluate
```

The retrieval evaluation uses a synthetic fixture and a mock model; it makes zero real provider calls and exits non-zero when a gate fails.

## Documentation link check

```bash
npm run check:docs
```

Scans Markdown files for relative links/images and exits non-zero if a target file is missing. CI runs this check with tests and evaluation.

## Package dry run

```bash
npm pack --dry-run
```

Verifies the consumer-only tarball contents: `src/` (including `src/index.d.ts`), both READMEs, `LICENSE`, `docs/design/assets/logo.webp`, `docs/design/assets/banner.webp`, and `package.json`. Docs, examples, tests, fixtures, scripts, proposals, versions, plans, requests, archive, and agent files must not be included.

## Run the example

```bash
node examples/basic-direct-answer.mjs
```

The example uses fictitious data, aliases/keywords, no model key, a direct answer, `updateBase`, and `getStats()`.

## Release boundary

- Do not change the package version or publish without a recorded owner-approved release proposal/request.
- Publication uses `.github/workflows/publish.yml` with npm Trusted Publisher/OIDC and provenance; never add an npm token.
- External operations (npm publish, unpublish, deprecation, token management, GitHub Pages) require explicit owner approval recorded in the repository.
- Keep runtime code, tests, evaluation, and documentation changes separated from release commits when practical.
