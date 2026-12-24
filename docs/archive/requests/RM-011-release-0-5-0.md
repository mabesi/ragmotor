# RM-011 — Release ragmotor 0.5.0

- **Status:** done (historical release request)
- **Legacy ID:** RM-011
- **Historical note:** Completed release request for `ragmotor@0.5.0`; current canonical record: [v0.5 block 0002](../../versions/v0.5/changes/0002-release-0-5-0.md).

Owner approved publishing 0.5.0 on December 23, 2026, after RM-010
(zero backstage gate and pure context contract, 74 tests green).

## Steps

1. Bump `package.json` and lockfile to 0.5.0.
2. Update version references in README and docs, keeping the
   published-README asset paths working.
3. Run the full test suite and the evaluation; record totals and
   the leak count, target zero.
4. Commit as the release and publish through the existing GitHub
   Actions Trusted Publisher workflow. No token publishing.
5. Record the release in the change log with the npm result.

## Out of scope

- No behaviour change beyond RM-010.
- AideBlog adoption is AB-037.
