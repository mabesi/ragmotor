# Proposals

`docs/proposals/` holds proposals that are not yet approved for implementation.

## Rules

- Naming: `NNNN-short-english-slug.md` (for example `0001-project-structure-standardization.md`).
- Status values: `proposal`, `under review`, `approved`, `rejected`.
- When implementation starts, move the file to `docs/versions/<version>/new-features/NNNN-short-english-slug.md`, set its status to `in implementation`, and claim the corresponding `NS-XXX` item in [next-steps.md](../product/next-steps.md).
- When complete and validated, set status `implemented`, fill `Related block`, and create the immutable change block under `docs/versions/<version>/changes/`.
- Rejected proposals move to `docs/archive/proposals/` and remain historical only.
- English is canonical. Do not put secrets, private base content, or personal data in proposals.

## Header template

```md
# Proposal NNNN — Title

- **Status:** proposal | under review | approved | rejected
- **Target version:** vX.Y (scope note)
- **Dependencies:** ...
- **Acceptance criteria:** section N
- **Related feature:** to be created as `docs/versions/<version>/new-features/NNNN-name.md` when implementation starts
```

Active proposals are listed in [project-status.md](../product/project-status.md); there is no separate pending list here.
