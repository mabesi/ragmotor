# Next Steps

- **Last reviewed:** 2026-12-27
- **Target version/scope:** `0.6.1` released (README metadata fix on top of RM-012 `0.6.0`); no next product version scope approved yet.
- **Canonical backlog:** this file is the single canonical pending list. No README, milestone page, plan, or guide may maintain a parallel pending list.

## Status legend

- `open` — not started; available for claiming.
- `claimed` — someone is actively working; see `Claimed by`.
- `pending validation` — waiting on evidence or an external check.
- `blocked` — waiting on a dependency or decision.
- `done` — completed; removed from the active table and recorded in a version change block.

## Active items

| ID | Status | Priority | Item | Source / acceptance criteria | Owner | Claimed by | Next action |
| --- | --- | --- | --- | --- | --- | --- | --- |
| NS-002 | open | high | Decide scope of the next product version after the `0.6.1` release | Owner decision; record the approved scope in a new proposal or version specification before implementation | Owner | — | Owner reviews open product options and records a decision |
| NS-003 | open | medium | Decide whether to revoke the unused npm granular token created during initial setup | Owner account action; never name, expose, or commit any secret value; record the decision without secret material | Owner | — | Owner reviews the npm account token list and records the decision |
| NS-004 | pending validation | medium | Evaluate retrieval with a host-owned real question set before tuning thresholds further | Pending validation; acceptance requires metrics/gates on a host-owned fixture without committing private data | Implementation | — | Host prepares an anonymized question set; run the evaluation and record results before any threshold change |

## Completed items

Completed work is recorded in immutable version change blocks. The v0.3 structure-standardization item (NS-001) was claimed during the migration and removed when [v0.3 block 0001](../versions/v0.3/changes/0001-project-structure-standardization.md) landed. The legacy npm README asset-path correction is recorded in [v0.3 block 0002](../versions/v0.3/changes/0002-legacy-npm-readme-assets.md), RM-006 official evidence/clean output is recorded in [v0.3 block 0003](../versions/v0.3/changes/0003-official-evidence-clean-output.md), the `0.3.0` release is recorded in [v0.3 block 0004](../versions/v0.3/changes/0004-release-0-3-0.md), RM-008 is recorded in [v0.4 block 0001](../versions/v0.4/changes/0001-clean-output-coherence.md), the `0.4.0` release is recorded in [v0.4 block 0002](../versions/v0.4/changes/0002-release-0-4-0.md), RM-010 is recorded in [v0.5 block 0001](../versions/v0.5/changes/0001-zero-backstage-context.md), the `0.5.0` release is recorded in [v0.5 block 0002](../versions/v0.5/changes/0002-release-0-5-0.md), RM-012 is recorded in [docs/changes/RM-012](../changes/RM-012-diagnostics-typed-relations-expressions.md), the `0.6.0` release is recorded in [docs/changes/RM-013-release-0-6-0.md](../changes/RM-013-release-0-6-0.md), and the `0.6.1` release is recorded in [docs/changes/RM-014-npm-readme-fix.md](../changes/RM-014-npm-readme-fix.md); none is an active pending item.

## External dependencies and blockers

- **NS-004:** blocked on a host-owned, non-private evaluation set; do not commit private questions or customer data to this repository.
- No other external dependency or blocker is recorded.

## Open owner decisions

- **NS-002:** next product version scope after the `0.6.1` release.
- **NS-003:** whether to revoke the unused npm granular token from initial setup (no secret value may be recorded).

## Maintenance rules

1. Keep this file as the only active pending list.
2. Use stable `NS-XXX` IDs; never reuse a retired ID for a different item.
3. Claim work by setting `Owner`/`Claimed by` and status `claimed` when parallel work is possible.
4. Every item must state source/acceptance criteria, owner, and next action.
5. When work completes, remove the item from the active table and record the result in the appropriate version change block.
6. Update [project-status.md](project-status.md) counts and links in the same commit when status changes.
7. Never put secrets, tokens, passwords, private bases, or personal data in this file.
