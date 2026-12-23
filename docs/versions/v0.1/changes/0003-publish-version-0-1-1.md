# RM-003 — Publishing version 0.1.1 through the workflow

- **Version:** v0.1
- **Block:** 0003
- **Status:** done
- **Legacy ID:** RM-003
- **Immutability:** immutable after the v0.3 structural migration; corrections require a new block or version.


Date: 22/12/2026 (UTC execution on 23/12/2026)
Request: `docs/archive/requests/RM-003-publish-version-0-1-1.md`
Reference: `docs/versions/v0.1/changes/0002-publish-workflow.md`
Branch: `main`

## Delivered

- `package.json` updated from `version: 0.1.0` to `version: 0.1.1`; no other code, test, or documentation change beyond this record and closing the pending item in RM-002.
- `Publish` workflow run manually (`workflow_dispatch`) on branch `main`, with no token or secret, authenticating only through Trusted Publisher via OIDC.
- Version `0.1.1` published to npm with provenance.
- Pending RM-002 criterion closed.

## Execution

- Version commit: `1bfcd44` (`chore: bump version to 0.1.1`).
- Workflow run: `51218693801` — https://github.com/mabesi/ragmotor/actions/runs/51218693801
- Workflow result: `success` (all steps green).
- Steps executed on the runner:
  - `Checkout` ✓
  - `Setup Node.js` ✓
  - `Prepare npm Trusted Publisher` ✓
  - `Run tests` ✓ (25 tests, 25 passing)
  - `Publish to npm` ✓ (`+ ragmotor@0.1.1`)
- Provenance signed by npm in the workflow:
  - `Signed provenance statement with source and build information from GitHub Actions`
  - `Provenance statement published to transparency log: https://search.sigstore.dev/?logIndex=4555307232`
- npm reported asynchronous processing and the version became available in the registry at 23/12/2026 01:30:09 UTC.

## npm confirmation

Commands run:

```bash
npm view ragmotor version
npm view ragmotor@0.1.1 version repository --json
curl -s https://registry.npmjs.org/-/npm/v1/attestations/ragmotor@0.1.1
```

Results:

- `npm view ragmotor version` → `0.1.1`
- `npm view ragmotor@0.1.1 version` → `0.1.1`
- `repository.url` → `git+https://github.com/mabesi/ragmotor.git`
- `dist-tags.latest` → `0.1.1`
- Provenance attestations: 2 attestations present, including `https://slsa.dev/provenance/v1` and `https://github.com/npm/attestation/tree/main/specs/publish/v0.1`.
- `dist.provenance.predicateType` → `https://slsa.dev/provenance/v1`
- Tarball: `https://registry.npmjs.org/ragmotor/-/ragmotor-0.1.1.tgz` (shasum `506e40bb896b793502b6ede40992107d5982c18f`).

Trusted Publisher validated: publication happened through workflow `publish.yml` in `mabesi/ragmotor` using OIDC, with no token created or used.

## Tests run

Locally, after changing the version:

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

Also executed inside the `Publish` workflow (run `51218693801`), with the same result: `tests 25`, `pass 25`, `fail 0`.

## Files changed

- `package.json` (only `version`: `0.1.0` → `0.1.1`)
- `docs/versions/v0.1/changes/0003-publish-version-0-1-1.md`
- `docs/versions/v0.1/changes/0002-publish-workflow.md` (pending-item closure note)
