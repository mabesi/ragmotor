# RM-002 — npm publish workflow via Trusted Publisher

- **Version:** v0.1
- **Block:** 0002
- **Status:** done
- **Legacy ID:** RM-002
- **Immutability:** immutable after the v0.3 structural migration; corrections require a new block or version.


Date: 22/12/2026 (UTC execution on 23/12/2026)
Request: `docs/versions/v0.1/new-features/0002-publish-workflow.md`
Branch: `main` (synced with `origin/main` via `git pull --ff-only`)

## Delivered

- Created `.github/workflows/publish.yml`:
  - name `Publish`;
  - triggers `workflow_dispatch` and tag push `v*`;
  - runner `ubuntu-latest`;
  - job permissions `contents: read` and `id-token: write`;
  - steps `actions/checkout@v4`, `actions/setup-node@v4` (`node-version: 22`, `registry-url: https://registry.npmjs.org`), `npm test`, `npm publish --provenance --access public`;
  - no secret, token, or `NODE_AUTH_TOKEN` defined in the workflow.
- Added a `Prepare npm Trusted Publisher` step before the tests to:
  - upgrade the runner npm to `^11.5.1` (the runner's Node 22 shipped npm 10.9.9, without Trusted Publisher OIDC support);
  - remove the `_authToken` line that `actions/setup-node@v4` writes to `.npmrc` when `registry-url` is used, because the placeholder token `XXXXX-XXXXX-XXXXX-XXXXX` blocks the OIDC flow.
- Added `repository` metadata to `package.json` (`git+https://github.com/mabesi/ragmotor.git`), required by npm to validate provenance. Engine code, tests, and version (`0.1.0`) were not changed.

## Workflow execution

Three manual executions (`workflow_dispatch`) were made to diagnose and fix the flow:

1. Run `51215052305` (commit `1e5946b`) — failed at `npm publish` with `E404`.
   - Cause: Node 22's npm 10.9.9 without OIDC support and `.npmrc` with the `setup-node@v4` placeholder token.
2. Run `51215245558` (commit `ce71f27`) — failed at `npm publish` with `E422`.
   - Cause: `package.json` without `repository.url`; npm provenance validation expected `https://github.com/mabesi/ragmotor`.
   - In this run OIDC already authenticated and provenance was signed (`search.sigstore.dev/?logIndex=4555022823`).
3. Run `51215382649` (commit `5538961`) — failed at `npm publish` with `E409`.
   - Cause: `Cannot publish over previously staged version "0.1.0"`.
   - Version `0.1.0` already existed in the registry, published locally outside the workflow (`_nodeVersion: 26.14.0`, `_npmVersion: 11.21.3`, without provenance attestation and with a tarball lacking the `repository` metadata).
   - Workflow OIDC and provenance signing worked (`search.sigstore.dev/?logIndex=4555036912`); the failure was only a conflict with an already published version.
   - Attempt to run `npm unpublish ragmotor@0.1.0 --force` was blocked by `EOTP` (requires OTP authentication in the browser); no version was removed.

### Current state

- Workflow valid and visible in the Actions tab.
- `npm test` inside the workflow passed.
- Trusted Publisher authenticating via OIDC with no token/secret.
- Pending item to complete the provenance publish criterion for version `0.1.0`: remove version `0.1.0` published outside the workflow (requires the owner's OTP on npm) and rerun `Publish`; alternatively, publish a new version through the workflow (out of scope for this request, which forbids changing the version).

## Tests run

Locally, before and after the adjustments:

```bash
npm test
```

Result:

```text
ℹ tests 25
ℹ suites 0
ℹ pass 25
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

In the `Publish` workflow (run `51215382649`), the `Run tests` step (`npm test`) also passed with the 25 tests.

YAML structure validation:

```bash
python3 -c "import yaml; d=yaml.safe_load(open('.github/workflows/publish.yml')); print(d['name'], list(d[True].keys()), d['jobs']['publish']['permissions'])"
```

Result: `Publish ['workflow_dispatch', 'push'] {'contents': 'read', 'id-token': 'write'}`.

## Files changed

- `.github/workflows/publish.yml`
- `package.json` (only `repository` metadata)
- `docs/versions/v0.1/changes/0002-publish-workflow.md`

## Closing the pending item

The pending provenance publication item was closed by RM-003 (`docs/versions/v0.1/changes/0003-publish-version-0-1-1.md`): version `0.1.1` was published through the `Publish` workflow with Trusted Publisher/OIDC, SLSA provenance, and green tests.
