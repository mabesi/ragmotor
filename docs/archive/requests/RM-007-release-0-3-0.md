# RM-007 — Release ragmotor 0.3.0

- **Status:** done (historical release request)
- **Legacy ID:** RM-007
- **Historical note:** Completed release request for `ragmotor@0.3.0`; current canonical record: [v0.3 block 0004](../../versions/v0.3/changes/0004-release-0-3-0.md).

## Context

RM-006 is implemented and verified: official `evidence`, clean visitor output, truncation protection, level-aware no-answer suggestions, model evidence/prompt refinements and real-battery evaluation. The owner approved publishing this as **0.3.0** before the AideBlog production release, so the blog can then consume the published package.

## Objective

Publish `ragmotor@0.3.0` to npm through the existing Trusted Publisher GitHub Actions workflow, with provenance, and verify the published package from a clean consumer install.

## Required steps

1. Confirm the working tree is clean and the current branch is `main`.
2. Run the full test suite and the retrieval evaluation. Both must pass before any release step.
3. Bump the package version from `0.2.0` to `0.3.0` in `package.json` and the lockfile, using the project's normal versioning flow.
4. Update the release documentation for v0.3: specification, product status, next steps and milestones must state that 0.3.0 is the released version and that RM-006 is included. Do not rewrite immutable change blocks.
5. Preserve the legacy `docs/assets/logo.webp` and `docs/assets/banner.webp` paths byte-identical to the canonical copies, because already published READMEs point there.
6. Commit the release, create the `v0.3.0` tag and push both, so the existing publish workflow runs.
7. Wait for the workflow to finish successfully. Do not publish manually and do not use a granular token; Trusted Publisher only.
8. Verify on npm that `ragmotor@0.3.0` exists, `latest` points to `0.3.0`, and provenance is present.
9. Verify from a clean temporary consumer project: install `ragmotor@0.3.0` from npm, import it, run one direct-answer question and confirm the result includes the official `evidence` field.
10. Record the release in the v0.3 change documentation with the workflow run link, npm verification and consumer test result.

## Out of scope

- No AideBlog changes.
- No production, VPS, DNS or server access.
- No API changes beyond what RM-006 already landed.
- Do not unpublish, deprecate or retag any existing version.

## Delivery

- Release commit and `v0.3.0` tag in `mabesi/ragmotor`.
- `ragmotor@0.3.0` published on npm as `latest`, with provenance.
- Release record with tests, evaluation, workflow and consumer verification results.
