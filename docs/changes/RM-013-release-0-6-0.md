# RM-013 — Release ragmotor 0.6.0

- **Status:** done
- **Date:** 2026-12-27
- **Request:** [docs/archive/requests/RM-013-release-0-6-0.md](../archive/requests/RM-013-release-0-6-0.md)
- **Package:** `ragmotor`
- **Published version:** `0.6.0`
- **Immutability:** release record kept as written after landing; corrections require a new post-release record or an owner-approved version record.

## Release summary

- Release commit: `4f785a1fb040c38618370e247834981f742b2e81` (`chore: release ragmotor 0.6.0`)
- Annotated tag: `v0.6.0` (tag object `3fd51abcb3b399d90c2bce7c9512b8371ae3fe1a`) pointing to `4f785a1fb040c38618370e247834981f742b2e81`
- Publish workflow run: https://github.com/mabesi/ragmotor/actions/runs/52156057543 — **success** (`push` of tag `v0.6.0`, completed 2026-12-27T18:58:24Z)
- Publication path: `.github/workflows/publish.yml` with npm Trusted Publisher/OIDC and provenance; no npm token used; no manual publication; no `workflow_dispatch` for this release.
- Release content: promotes the completed post-0.5.0 RM-012 work to `0.6.0` — granular rejection diagnostics with real-flow reason codes, typed relations with confidence, compound-expression recognition, 290-case evaluation battery with before/after evidence, and closed documentation audit.
- Scope discipline: no functional code changes beyond version bump and version references; the only source files in the release commit are unchanged from RM-012 (`d8152da`).
- Package version and lockfile updated to `0.6.0` (`package.json`, `package-lock.json`); runtime dependencies remain empty.
- Documentation updated for the release: `CHANGELOG.md` 0.6.0 notes; root READMEs and product/version references updated to `0.6.0`; historical release records untouched.
- Legacy `docs/assets/logo.webp` and `docs/assets/banner.webp` preserved byte-identical to canonical `docs/design/assets/` copies; published README asset paths unchanged.

## Release commit

`git show --stat 4f785a1`:

```text
CHANGELOG.md                                   | 10 ++++++++++
README.md                                      |  2 +-
README.pt-BR.md                                |  2 +-
docs/product/milestones-and-deliveries.md      |  6 +++---
docs/product/next-steps.md                     |  8 ++++----
docs/product/overview.md                       |  6 ++----
docs/product/project-status.md                 | 12 ++++++------
docs/user-guide/07-migration-and-versioning.md |  8 +++++---
package-lock.json                              |  4 ++--
package.json                                   |  2 +-
10 files changed, 35 insertions(+), 25 deletions(-)
```

Pre-release checks run before tagging:

- `npm test`: **80 tests, 80 pass, 0 fail**.
- `npm run evaluate`: **GATES: PASS** on the 290-case fixture (Recall@5 `0.9919`, MRR `0.9620`, direct precision `1.0000`, direct recall `0.9952`, false direct `0.0000`, local answer rate `0.8826`, false no-answer with strong evidence `5 < 6`, false no-answer rate `0.0202`, no-answer accuracy `1.0000`, leaked internal `0`, backstage origin leaks `0`, encoded/raw link leaks `0`, repeated suggestion leaks `0`, total leaks `0`, truncated `0`, missing evidence `0`, level accuracy `1.0000`, provider calls `0`; index build `36.93 ms`, p50 `0.939 ms`, p95 `26.097 ms`).
- `npm run check:docs`: Markdown links OK (`86 Markdown files checked`); 2 legacy README asset pairs byte-identical.
- `npm pack --dry-run`: `ragmotor@0.6.0`, **32 consumer-only files**; runtime dependencies empty.
- `node examples/basic-direct-answer.mjs`: exit 0.
- `git diff --check`: exit 0.
- Legacy asset hashes:
  - logo `1616364718c3c510d98fcb715d43c171d6783c6644c4e32eb48fd7d405de4e4b` (legacy and canonical identical)
  - banner `bccf7385a80188509b1719bfff352b6e9700bb4659d5cd66c97dd08482cda01e` (legacy and canonical identical)

## Workflow result

Run `52156057543` — https://github.com/mabesi/ragmotor/actions/runs/52156057543

- Event: `push`, tag `v0.6.0`, head SHA `4f785a1fb040c38618370e247834981f742b2e81`
- Result: **success**
- Steps: Set up job ✓, Checkout ✓, Setup Node.js ✓, Prepare npm Trusted Publisher ✓, Run tests ✓ (80 tests, 80 pass, 0 fail), Publish to npm ✓ (`+ ragmotor@0.6.0`), post steps ✓.
- Provenance signed and published to transparency log: `https://search.sigstore.dev/?logIndex=4601401075`.

## npm verification

Commands run after workflow propagation:

```bash
npm view ragmotor version
npm view ragmotor dist-tags --json
npm view ragmotor@0.6.0 version gitHead dist.tarball dist.integrity --json
curl -fsSL https://registry.npmjs.org/-/npm/v1/attestations/ragmotor@0.6.0
```

Results:

- `npm view ragmotor version` → `0.6.0`
- `npm view ragmotor dist-tags --json` → `{ "latest": "0.6.0" }`
- `npm view ragmotor@0.6.0`:

```json
{
  "version": "0.6.0",
  "gitHead": "4f785a1fb040c38618370e247834981f742b2e81",
  "dist.tarball": "https://registry.npmjs.org/ragmotor/-/ragmotor-0.6.0.tgz",
  "dist.integrity": "sha512-lmppUKw9otnwL+Qy0QyB9nTiM+4q7FztovohorLy4syZG0zr/9IKR/G7OS28acRPBlIMucQCM9i1hmunl3KRBw=="
}
```

- Provenance attestations: **2** present (`https://github.com/npm/attestation/tree/main/specs/publish/v0.1` and `https://slsa.dev/provenance/v1`).
- The registry processed the new version after propagation; final verification returned `0.6.0`, `latest` `0.6.0`, and both attestations.

## Published package and README verification

Downloaded the registry tarball `https://registry.npmjs.org/ragmotor/-/ragmotor-0.6.0.tgz` and inspected it outside the repository:

- Exact consumer file count: **32 files**:
  - `package.json`, `LICENSE`, `README.md`, `README.pt-BR.md`;
  - `docs/design/assets/logo.webp`, `docs/design/assets/banner.webp`;
  - `src/` files (`base.js`, `chunker.js`, `context.js`, `direct.js`, `engine.js`, `errors.js`, `expressions.js`, `index.d.ts`, `index.js`, `lexicon.js`, `message.js`, `model/adapters.js`, `model/prompt.js`, `no-answer.js`, `normalizer.js`, `reasons.js`, `relations.js`, `retrieval/analyzer.js`, `retrieval/config.js`, `retrieval/evidence.js`, `retrieval/index.js`, `retrieval/stemmer.js`, `sanitize.js`, `search.js`, `similarity.js`, `terms.js`).
- Consumer-only boundary confirmed: no `tests/`, `scripts/`, `examples/`, docs pages, `docs/assets/` legacy copies, or `package-lock.json` in the tarball; runtime dependencies empty.
- README image rendering check:
  - `README.md` references `docs/design/assets/logo.webp` (line 2) and `docs/design/assets/banner.webp` (line 22); `README.pt-BR.md` references the same two paths (lines 2 and 22).
  - Both image files are present inside the tarball at those paths with the expected hashes (`logo` `161636...4e4b`, `banner` `bccf...cda01e`).
  - Public CDN resolution from the published tarball: `https://unpkg.com/ragmotor@0.6.0/docs/design/assets/logo.webp` → HTTP `200`, `image/webp`, `131238` bytes; `https://unpkg.com/ragmotor@0.6.0/docs/design/assets/banner.webp` → HTTP `200`, `image/webp`, `411218` bytes.

## Clean consumer installation test

In a temporary project outside the repository (`/tmp/opencode/rm013-consumer`):

1. Initialized an empty ESM project.
2. `npm install ragmotor@0.6.0` from npm.
3. Imported `createRagMotor` from `ragmotor` and read the installed package version.
4. Asked `"how do i link my account?"` against a small QA base with an alias and no model.
5. Confirmed installed version `0.6.0` and local direct answer with `evidence`, `level`, and `parts`:

```json
{
  "version": "0.6.0",
  "ok": true,
  "source": "direct",
  "text": "Open Settings and click Connect account.",
  "level": "simples",
  "parts": ["Open Settings and click Connect account."],
  "evidence": {
    "hasEvidence": true,
    "strength": "strong",
    "candidateCount": 1,
    "weightedCoverage": 1
  }
}
```

6. Consumer assertions passed; temporary project deleted after recording; nothing committed from it.

## Boundary confirmations

- No functional changes beyond the version bump and release documentation.
- No AideBlog or AideHandle changes or dependency updates; consumers adopt `0.6.0` in their own blocks.
- No production/VPS/DNS/server access.
- No existing version was unpublished, deprecated, or retagged. Only `ragmotor@0.6.0` was published (as `latest`), via Trusted Publisher/OIDC with provenance and no npm token.
- Published README asset paths remain unchanged (`docs/design/assets/...`); legacy `docs/assets/` copies remain byte-identical.
- Tag `v0.6.0` remains on release commit `4f785a1`; this change-record/documentation commit is after publication and is not part of the tag.
