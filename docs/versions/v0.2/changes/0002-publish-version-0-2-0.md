# RM-005 — Publish version 0.2.0

- **Version:** v0.2
- **Block:** 0002
- **Status:** done
- **Legacy ID:** RM-005
- **Immutability:** immutable after the v0.3 structural migration; corrections require a new block or version.


Date: 2026-12-23
Request: `docs/archive/requests/RM-005-publish-version-0-2-0.md`
Status: done

## Release summary

- Package: `ragmotor`
- Published version: `0.2.0`
- Release commit: `e771419b420abf5083c029aae396e7e5d9f1261a` (`chore: release ragmotor 0.2.0`)
- Tag: annotated `v0.2.0`, pointing to commit `e771419b420abf5083c029aae396e7e5d9f1261a`
- Publish workflow run: https://github.com/mabesi/ragmotor/actions/runs/51233381286 — **success** (`push` of tag `v0.2.0`, completed 2026-12-23T03:00:30Z)
- Publication path: `.github/workflows/publish.yml` with npm Trusted Publisher/OIDC and provenance; **no npm token created, read, stored, or used**; no local publication; no `workflow_dispatch` run for this release.

## Preconditions verified before changing anything

1. Working tree clean and branch `main`.
2. `package.json`: name `ragmotor`, version `0.1.1`.
3. npm: `latest` = `0.1.1`; `npm view ragmotor@0.2.0` returned `E404` (version did not exist).
4. No local tag and no remote tag `v0.2.0`.
5. RM-004 request status `done`; `docs/versions/v0.2/changes/0001-local-first-retrieval.md` present.
6. `.github/workflows/publish.yml` verified: triggers `workflow_dispatch` and tag push `v*`; job permissions `contents: read` and `id-token: write`; `actions/setup-node@v4` with `registry-url: https://registry.npmjs.org`; `npm test` before publish; `npm publish --provenance --access public`; no npm token or secret.
7. Before the version bump: `npm test` 44/44 passing, `npm run evaluate` gates PASS with 0 provider calls, `npm pack --dry-run` consumer-only tarball.

## Release preparation and deviation

Release-preparation commit `e771419` contained:

- `package.json`: `version` changed from `0.1.1` to `0.2.0`.
- `docs/user-guide/07-migration-and-versioning.md`: states `0.2.0` is the release containing RM-004, keeps `0.1.1` upgrade guidance, and removes the stale claim that `0.1.1` is the current published version.
- `docs/user-guide/README.md`: migration chapter description updated to mention upgrading to `0.2.0`.
- `tests/package.test.js`: **deviation from section 4 file list** — the test asserted the hardcoded version `0.1.1`; it was changed to validate a semantic version pattern so `npm test` remains valid for the `0.2.0` release. No behavior, API, retrieval, guide-content, or package-structure change was made.

No changelog file was added. README files had no stale version claims and were not changed.

## Verification before tagging

After the version bump and before tagging:

- `npm test`:

```text
ℹ tests 44
ℹ suites 0
ℹ pass 44
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

- `npm run evaluate` (fixture `synthetic-nimbus-base`, 182 cases):

| Metric | Value | Gate |
| --- | ---: | --- |
| Recall@1 | 0.9806 | — |
| Recall@3 | 0.9871 | — |
| Recall@5 | 0.9935 | >= 0.95 |
| MRR | 0.9855 | >= 0.85 |
| Direct precision | 1.0000 | >= 0.95 |
| Direct recall | 0.9926 | — |
| False direct rate | 0.0000 | <= 0.02 |
| Local answer rate | 0.9226 | >= 0.70 |
| Model-call rate | 0.2143 | — |
| No-answer accuracy | 1.0000 | >= 0.90 |
| Provider calls | 0 | <= 0 |

Gates: **PASS**. Timings from that run: index build 21.56 ms, query latency p50 0.293 ms, p95 14.132 ms.

- `npm pack --dry-run`: `ragmotor@0.2.0`, **26 files**, consumer-only contents:
  `LICENSE`, `README.md`, `README.pt-BR.md`, `docs/design/assets/banner.webp`, `docs/design/assets/logo.webp`, `package.json`, `src/base.js`, `src/chunker.js`, `src/direct.js`, `src/engine.js`, `src/errors.js`, `src/index.d.ts`, `src/index.js`, `src/lexicon.js`, `src/model/adapters.js`, `src/model/prompt.js`, `src/no-answer.js`, `src/normalizer.js`, `src/retrieval/analyzer.js`, `src/retrieval/config.js`, `src/retrieval/index.js`, `src/retrieval/stemmer.js`, `src/sanitize.js`, `src/search.js`, `src/similarity.js`, `src/terms.js`.
  No tests, fixtures, scripts, requests, decisions, change records, agent files, workflow files, or `docs/guide/` files are included. Runtime dependencies remain empty (`dependencies: {}`).
- `git diff --check` → exit 0.
- Working tree contained only the intended release-preparation changes before commit and was clean after commit.

## Commit, tag, and workflow result

1. Committed release preparation to `main`: `e771419` (`chore: release ragmotor 0.2.0`).
2. Pushed `main` (`b455ed4..e771419`).
3. Created annotated tag `v0.2.0` pointing to `e771419`.
4. Pushed only tag `v0.2.0`; the tag push triggered the `Publish` workflow.
5. Did not run `workflow_dispatch`.

Workflow run `51233381286` — https://github.com/mabesi/ragmotor/actions/runs/51233381286:

- Event: `push`, branch/tag `v0.2.0`, head SHA `e771419b420abf5083c029aae396e7e5d9f1261a`
- Result: **success**
- Steps: Set up job ✓, Checkout ✓, Setup Node.js ✓, Prepare npm Trusted Publisher ✓, Run tests ✓ (44 tests, 44 pass, 0 fail), Publish to npm ✓ (`+ ragmotor@0.2.0`), post steps ✓.
- Provenance signed and published to transparency log: `https://search.sigstore.dev/?logIndex=4556866044`.
- No workflow failure or retry occurred.

## Post-publication verification on npm

Commands run after propagation:

```bash
npm view ragmotor version
npm view ragmotor dist-tags --json
npm view ragmotor@0.2.0 version dist.tarball dist.integrity --json
curl -s https://registry.npmjs.org/-/npm/v1/attestations/ragmotor@0.2.0
```

Results:

- `npm view ragmotor version` → `0.2.0`
- `npm view ragmotor dist-tags --json` → `{ "latest": "0.2.0" }`
- `npm view ragmotor@0.2.0 version dist.tarball dist.integrity --json`:

```json
{
  "version": "0.2.0",
  "dist.tarball": "https://registry.npmjs.org/ragmotor/-/ragmotor-0.2.0.tgz",
  "dist.integrity": "sha512-SQRBhPAPcNidJQ0Xve0vfv8CE+XnX2nnOgRhBaVT3lETGdH5pVH0lmmlixftCIkfT0mRHRkK4MS7lF6MD9R/WA=="
}
```

- Provenance attestations: 2 attestations present (`https://github.com/npm/attestation/tree/main/specs/publish/v0.1` and `https://slsa.dev/provenance/v1`).
- npm reported asynchronous processing; the version became visible after propagation and all final verification commands returned `0.2.0`.

## Clean consumer smoke test

In a temporary directory outside the repository (`/tmp/opencode/rm005-smoke`):

1. Initialized an empty ESM project (`"type": "module"`).
2. Installed `ragmotor@0.2.0` from npm.
3. Imported `createRagMotor` from `ragmotor`.
4. Created a motor with a small QA base using `aliases` and `keywords`, with no model configured.
5. Asked the alias/paraphrase `"how do i link my account?"` → `{ ok: true, source: "direct", match: "qa", semResposta: false, text: "Open Settings and click Connect account." }`.
6. Called `updateBase` with changed content (`cancel-plan` item) and asked the new alias `"how do i stop my subscription?"` → `{ ok: true, source: "direct", match: "qa", semResposta: false, text: "Open Settings, click Plan, and choose Cancel subscription." }`.
7. `getStats()` after `updateBase` returned `{ qaCount: 1, chunkCount: 0, topicCount: 1, modelConfigured: false, indexedRecordCount: 1, vocabularySize: 14, aliasCount: 1, keywordCount: 2 }`.
8. Deleted the temporary project after recording the result; nothing was committed from it.

Smoke test: **PASS**.

## Release boundary confirmation

- Published exactly `0.2.0`; no other version was published.
- Publication occurred only through the `Publish` workflow via Trusted Publisher/OIDC and provenance.
- No npm token was created or used.
- Nothing was unpublished, deprecated, manually dist-tagged, or retagged.
- Tag `v0.2.0` remains on release commit `e771419`; this change-record/status commit is a separate documentation commit after publication and is not part of the tag.
