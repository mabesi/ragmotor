# RM-009 — Release ragmotor 0.4.0

- **Status:** done (historical release request)
- **Legacy ID:** RM-009
- **Historical note:** Completed release request for `ragmotor@0.4.0`; current canonical record: [v0.4 block 0002](../../versions/v0.4/changes/0002-release-0-4-0.md).

## Decision

Approved by the owner on December 23, 2026: publish the RM-008 work
as ragmotor **0.4.0** on npm.

## Rules

1. Bump `package.json` version from 0.3.0 to **0.4.0**. No other
   version number.
2. Update changelog/release notes and README version references to
   0.4.0, describing RM-008: clean output gate, coherent composition,
   clarification on weak evidence, quota never exposed, no absolute
   promises from composition, level-aware answers.
3. Full test suite green before publishing, recording the total.
4. Publish through the existing GitHub Actions Trusted Publisher
   workflow (`publish.yml`). No npm token, no manual publish.
5. After publishing, verify on npm: `ragmotor@0.4.0` exists, `latest`
   points to 0.4.0 and provenance is present. Record the verification
   in the change record.
6. Keep the published README assets working: do not move or rename
   image paths referenced by published versions.

## Out of scope

- No code changes beyond the release.
- AideBlog adoption of 0.4.0 is a separate block after this release.

## Delivery

- Version bump, docs and change record in `mabesi/ragmotor`.
- npm package `ragmotor@0.4.0` published by the workflow.
