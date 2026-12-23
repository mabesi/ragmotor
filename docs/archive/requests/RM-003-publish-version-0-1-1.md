# RM-003 — Publish version 0.1.1 through the workflow

- **Status:** archived (historical)
- **Legacy ID:** RM-003
- **Historical note:** This request is historical and not an active specification. Current canonical record: [../../versions/v0.1/changes/0003-publish-version-0-1-1.md](../../versions/v0.1/changes/0003-publish-version-0-1-1.md).


## Objective

Bump the package version to `0.1.1` and publish through the Publish workflow, validating Trusted Publisher and closing the pending criterion from RM-002.

## Context

- Version `0.1.0` was published outside the workflow and then removed with `npm unpublish ragmotor@0.1.0`.
- Re-running Publish with `0.1.0` failed: npm refuses to republish a version that was already published, even after removal ("Cannot publish over previously published version").
- Trusted Publisher configured: GitHub Actions, `mabesi/ragmotor`, workflow `publish.yml`, status awaiting validation until 25/12/2026, 01:05 UTC.

## Specification

- Change `version` in `package.json` from `0.1.0` to `0.1.1`. No other code, test, or documentation change, except the step record.
- Run the Publish workflow manually on branch `main` (or push tag `v0.1.1`).
- Confirm on npm: `ragmotor@0.1.1` published with provenance and Trusted Publisher validated.
- Update `docs/changes/RM-002.md` closing the pending criterion, or record in `docs/changes/RM-003.md` referencing RM-002.

## Acceptance criteria

- Publish workflow green, including tests.
- `npm view ragmotor version` returns `0.1.1`.
- No token created or used; authentication only via OIDC.
- Step recorded in `docs/changes/` with the execution result.

## Out of scope

- Changing engine code or tests.
- Publishing outside the workflow.
