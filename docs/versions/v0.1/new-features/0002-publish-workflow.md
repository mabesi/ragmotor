# RM-002 — npm publish workflow via Trusted Publisher

- **Version:** v0.1
- **Feature:** 0002
- **Status:** implemented
- **Legacy ID:** RM-002
- **Related block:** [../changes/0002-publish-workflow.md](../changes/0002-publish-workflow.md)


## Objective

Create `.github/workflows/publish.yml` to publish the `ragmotor` package to npm using Trusted Publisher (OIDC), with no access token and no secret in the repository.

## Context

- Package: `ragmotor`, already published manually at version `0.0.0-stage` to reserve the name.
- Trusted Publisher already configured on npm: GitHub Actions provider, repository `mabesi/ragmotor`, workflow `publish.yml`, permissions "npm publish" and "npm stage publish".
- Status on npm: "Pending validation". It is necessary to publish once through the workflow until 25/12/2026, 01:05 UTC, to validate the configuration.
- Current version in `package.json`: `0.1.0`.

## Workflow specification

File: `.github/workflows/publish.yml`

- Workflow name: `Publish`
- Triggers:
  - `workflow_dispatch` (manual run from the Actions tab);
  - push of a tag matching `v*` (e.g. `v0.1.0`).
- Job permissions:
  - `contents: read`
  - `id-token: write` (required for Trusted Publisher OIDC)
- Runner: `ubuntu-latest`
- Steps, in this order:
  1. `actions/checkout@v4`
  2. `actions/setup-node@v4` with `node-version: 22` and `registry-url: https://registry.npmjs.org`
  3. `npm test` — if any test fails, the workflow stops and nothing is published.
  4. `npm publish --provenance --access public`
- No `NODE_AUTH_TOKEN`, no secret, no token: authentication is only via OIDC.
- Do not use `npm ci` (the package has no runtime dependencies and no guaranteed lockfile).

## Acceptance criteria

- Workflow valid and visible in the repository Actions tab.
- Manual execution publishes the `package.json` version to npm with provenance.
- No secret created or referenced.
- Record the step in `docs/changes/` with the execution result and the tests run.

## Out of scope

- Changing engine code, tests, or package version.
- Creating an npm or GitHub token.
- Publishing outside the workflow.
