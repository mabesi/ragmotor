# Post-release Changes

Change records in this folder cover owner-approved work that landed after the latest npm release, without changing the published package version. They are immutable after landing; frozen version specifications and version change blocks remain under `docs/versions/`.

## Rules

- Name records `RM-XXX-short-english-slug.md` using the request ID.
- Record scope, implementation, tests with totals, before/after evaluation on the same fixed dataset, documentation audit, verification commands, and boundaries.
- Do not publish, bump package versions, retag, or rewrite immutable historical blocks from these records.
- Active pending work still lives only in [next-steps.md](../product/next-steps.md).

## Records

- [RM-012 — Rejection diagnostics, typed relations, compound expressions, wider battery, documentation audit](RM-012-diagnostics-typed-relations-expressions.md)
- [RM-013 — Release ragmotor 0.6.0](RM-013-release-0-6-0.md)
- [RM-014 — npm README metadata fix and release 0.6.1](RM-014-npm-readme-fix.md)
