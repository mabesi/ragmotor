# RM-005 — Publish version 0.2.0

- **Status:** archived (historical)
- **Legacy ID:** RM-005
- **Historical note:** This request is historical and not an active specification. Current canonical record: [../../versions/v0.2/changes/0002-publish-version-0-2-0.md](../../versions/v0.2/changes/0002-publish-version-0-2-0.md).


Status: done
Owner decision date: 2026-12-22
Target package: `ragmotor`
Current published version: `0.1.1`
Release version: `0.2.0`

## 1. Objective

Publish the completed RM-004 work as `ragmotor@0.2.0` on npm through the
existing GitHub Actions Publish workflow and npm Trusted Publisher/OIDC.

Version `0.2.0` is a minor pre-1.0 release because RM-004 adds public API and
behavior: aliases, keywords, `updateBase`, retrieval configuration, optional
diagnostics, TypeScript declarations, BM25F-style local retrieval, light
Portuguese stemming, and margin-based direct-answer decisions. It is not a
patch-only release.

## 2. Release boundary

- Publish exactly `0.2.0`. Do not publish `0.1.2`, `0.2.1`, a prerelease, or
  any other version in this step.
- Publish only through `.github/workflows/publish.yml` using npm Trusted
  Publisher/OIDC and provenance.
- Do not create, read, store, or use an npm token.
- Do not publish from a local machine.
- Do not change retrieval behavior, public API, guide content, or package
  structure in this step, except the version-specific documentation updates
  listed below.
- Do not unpublish, deprecate, move dist-tags manually, or delete/recreate a
  tag if publication fails. Stop and report the exact failure.
- A version that reaches npm is immutable. If `0.2.0` is published, do not
  attempt to publish it again.

## 3. Preconditions to verify before changing anything

Confirm and record in the change record:

1. Working tree is clean and branch is `main`.
2. `package.json` name is `ragmotor` and version is still `0.1.1`.
3. npm `latest` is still `0.1.1` and `0.2.0` does not exist yet.
4. No local or remote tag `v0.2.0` exists.
5. RM-004 status is `done` and `docs/changes/RM-004.md` is present.
6. Publish workflow still has:
   - triggers `workflow_dispatch` and tag push `v*`;
   - permissions `contents: read` and `id-token: write`;
   - Node.js setup with the npm registry;
   - tests before publish;
   - `npm publish --provenance --access public`;
   - no npm token or secret.
7. `npm test`, `npm run evaluate`, and `npm pack --dry-run` pass before the
   version bump.

If any precondition fails, stop before bumping or tagging and report which
one failed, with the observed value.

## 4. Version and documentation updates

Make one release-preparation commit containing only:

- `package.json`: change `version` from `0.1.1` to `0.2.0`.
- `docs/guide/11-migration-and-versioning.md`:
  - state that `0.2.0` is the release containing RM-004;
  - keep the upgrade guidance from `0.1.1` accurate;
  - remove any sentence saying the current published version is `0.1.1` or
    that RM-004 is unpublished;
  - do not promise a future version or date.
- `docs/guide/README.md`: update the migration chapter description only if
  needed to mention upgrading to `0.2.0`.
- README files only if they contain a stale version claim. Do not rewrite
  marketing copy in the release step.

Do not add a changelog file in this step unless one already exists by the
time of execution. The request/change records are the release paper trail.

## 5. Verification before tagging

After the version bump, run and record:

```bash
npm test
npm run evaluate
npm pack --dry-run
git diff --check
```

Required results:

- All tests pass.
- Evaluation gates pass with zero provider calls.
- Dry-run tarball is `ragmotor@0.2.0` and contains only the consumer files
  defined in RM-004: source including `src/index.d.ts`, both READMEs,
  `LICENSE`, logo, banner, and `package.json`.
- No tests, fixtures, scripts, requests, decisions, change records, agent
  files, workflow files, or `docs/guide/` files are in the tarball.
- Runtime dependencies remain empty.
- Working tree contains only the intended release-preparation changes before
  commit, and is clean after commit.

## 6. Commit, tag, and publication sequence

Use exactly this sequence to avoid double publication:

1. Commit the release preparation to `main` with a message equivalent to:
   `chore: release ragmotor 0.2.0`.
2. Push `main`.
3. Create an annotated tag `v0.2.0` pointing to that release commit.
4. Push only tag `v0.2.0`.
5. Let the tag push trigger the Publish workflow.
6. Do not also run `workflow_dispatch` for this release.
7. Wait for the workflow to finish. Record the workflow run URL and result.

If the workflow fails before npm accepts the package:

- Do not move or recreate the tag.
- Do not bump to another version.
- Do not publish manually.
- Report the failing step, exact error, workflow URL, and whether npm shows
  any `0.2.0` artifact.
- A retry requires a new owner decision after diagnosis, because the tag and
  version state must be understood first.

If the workflow succeeds but a later verification step fails, do not
unpublish. Report the published state and the failed verification separately.

## 7. Post-publication verification

After the workflow succeeds, verify from outside the repository:

```bash
npm view ragmotor version
npm view ragmotor dist-tags --json
npm view ragmotor@0.2.0 version dist.tarball dist.integrity --json
```

Required results:

- `npm view ragmotor version` returns `0.2.0`.
- `latest` dist-tag points to `0.2.0`.
- The `0.2.0` tarball and integrity values are present. Record them in the
  change record; they are public package metadata, not secrets.
- The npm package page shows `0.2.0` and provenance from GitHub Actions.

Then run a clean consumer smoke test in a temporary directory outside the
repository:

1. Initialize an empty ESM project.
2. Install `ragmotor@0.2.0` from npm.
3. Import `createRagMotor`.
4. Create a motor with a small QA base using `aliases` and `keywords`, with
   no model configured.
5. Ask an alias/paraphrase question and confirm a local direct answer with
   `source: 'direct'` and `semResposta: false`.
6. Call `updateBase` with changed content and confirm the new answer is used.
7. Confirm `getStats()` returns the new index statistics.
8. Delete the temporary project after recording the result. Do not commit it.

## 8. Change record and proposal status

After publication and verification:

- Create `docs/changes/RM-005.md` in English recording:
  - release commit SHA;
  - tag `v0.2.0` and the commit it points to;
  - Publish workflow run URL and result;
  - npm version, `latest` dist-tag, tarball URL, and integrity;
  - test count and result;
  - evaluation metrics/gates result;
  - `npm pack --dry-run` file count and consumer-only contents summary;
  - clean consumer smoke-test result;
  - confirmation that no npm token was created or used;
  - any failure, retry, or deviation, stated exactly.
- Update this proposal status to `done` only after npm verification and the
  consumer smoke test pass.
- Commit the change record/status update to `main` after publication. This
  documentation commit is not part of the `v0.2.0` tag and must not trigger
  another publication.

## 9. Acceptance criteria

This proposal is done only when all of the following are true:

- `ragmotor@0.2.0` exists on npm and `latest` points to `0.2.0`.
- Publication happened through the Publish workflow with Trusted
  Publisher/OIDC and provenance; no npm token was used.
- Tag `v0.2.0` points to the release commit whose `package.json` version is
  `0.2.0`.
- Tests, evaluation gates, and package dry-run passed before tagging.
- Clean consumer smoke test from npm passes for import, alias direct answer,
  `updateBase`, and stats.
- Guide migration documentation no longer claims `0.1.1` is current or that
  RM-004 is unpublished.
- `docs/changes/RM-005.md` records the evidence above.
- No other version was published, unpublished, deprecated, or retagged.

## 10. Out of scope

- Any code or ranking change.
- Any new feature, guide chapter, or package-structure change beyond the
  version-specific documentation updates in section 4.
- Publishing to any registry other than npm.
- Announcing the release outside the repository.
- Revoking or managing npm tokens. Token management is an owner account
  action outside this release step.
