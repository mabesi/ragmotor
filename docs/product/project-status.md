# Project Status

- **Last reviewed:** 2026-12-27
- **Version / scope:** current released `0.5.0`; v0.5 includes RM-010. Post-release RM-012 in `main` adds granular rejection diagnostics, typed relations, compound expressions, 290-case battery, and documentation audit; unreleased, no version bump
- **Maintainer role:** owner/product coordination approves scope and releases; implementation maintains code, tests, evaluation, and documentation.

This is a derived snapshot only. Canonical sources:

- [Next steps](next-steps.md) — single canonical backlog.
- [Versions](../versions/README.md) — version specifications and immutable blocks.
- [Proposals](../proposals/README.md) — proposal lifecycle.
- [Documentation index](../README.md) — detailed documentation map.
- [Guide](../user-guide/README.md) — user-facing guide.
- [RM-012 post-release change record](../changes/RM-012-diagnostics-typed-relations-expressions.md) — diagnostics, typed relations, compound expressions, battery before/after, documentation audit.
- [v0.5 change block 0002](../versions/v0.5/changes/0002-release-0-5-0.md) — release `0.5.0`, workflow/npm/consumer verification evidence.
- [v0.5 change block 0001](../versions/v0.5/changes/0001-zero-backstage-context.md) — RM-010 zero backstage/context/leak-counter evidence.
- [v0.4 change block 0002](../versions/v0.4/changes/0002-release-0-4-0.md) — release `0.4.0`, workflow/npm/consumer verification evidence.
- [v0.4 change block 0001](../versions/v0.4/changes/0001-clean-output-coherence.md) — RM-008 clean output/coherence/level evidence.
- [v0.3 change block 0004](../versions/v0.3/changes/0004-release-0-3-0.md) — release `0.3.0`, workflow/npm/consumer verification evidence.
- [v0.3 change block 0003](../versions/v0.3/changes/0003-official-evidence-clean-output.md) — evidence/clean-output/real-battery evaluation evidence.
- [v0.3 change block 0002](../versions/v0.3/changes/0002-legacy-npm-readme-assets.md) — legacy README asset-path compatibility evidence.
- [v0.3 change block 0001](../versions/v0.3/changes/0001-project-structure-standardization.md) — structure standardization evidence.

## Counts

| Item | Count | Notes |
| --- | ---: | --- |
| Versions | 5 | v0.1, v0.2, v0.3, v0.4, v0.5 |
| Active proposals in `docs/proposals/` | 0 | Proposal 0001 moved to v0.3 feature 0001 and implemented |
| Approved features in `new-features/` | 8 | v0.1: 2, v0.2: 1, v0.3: 3, v0.4: 1, v0.5: 1 |
| Immutable change blocks | 13 | v0.1: 3, v0.2: 2, v0.3: 4, v0.4: 2, v0.5: 2 |
| Active next steps | 3 | NS-002, NS-003, NS-004 |
| Open owner decisions | 2 | NS-002, NS-003 |
| Pending validations | 1 | NS-004 |
| Blockers / risks | 1 | NS-004 needs a host-owned non-private evaluation set |

## Blockers and risks

- **NS-004:** threshold tuning beyond the synthetic fixture waits for a host-owned real question set that can be evaluated without committing private data.
- **v0.5 release status:** `ragmotor@0.5.0` is released on npm through the Trusted Publisher workflow (OIDC + provenance). Post-release RM-012 is implemented and validated in `main`; no version bump, npm publication, or release date is approved without a separate owner release step.

## Open decisions

- **NS-002:** release scope/version and timing for post-0.5.0 work (RM-012) after validation.
- **NS-003:** whether to revoke the unused npm granular token created during initial setup (no secret value recorded).

## Release status

- Published npm version: `0.5.0` (release tag `v0.5.0`; Trusted Publisher/OIDC with provenance).
- Previous published versions: `0.4.0` (tag `v0.4.0`), `0.3.0` (tag `v0.3.0`), `0.2.0` (tag `v0.2.0`), `0.1.1`.
- Release verification evidence is recorded in [v0.5 change block 0002](../versions/v0.5/changes/0002-release-0-5-0.md).
