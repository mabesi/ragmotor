# Feature 0002 — Preserve legacy npm README asset paths

- **Version:** v0.3
- **Feature:** 0002
- **Status:** implemented
- **Legacy ID:** proposal 0002
- **Target version:** v0.3 (documentation/structure only; no npm release)
- **Dependencies:** proposal 0001 implemented; legacy images restored in commit `0010cc37540b894729a56c51dc39d972abfd1c33`
- **Acceptance criteria:** section 5
- **Related block:** [../changes/0002-legacy-npm-readme-assets.md](../changes/0002-legacy-npm-readme-assets.md)

## Context

The `ragmotor@0.2.0` README published on npm references
`docs/assets/logo.webp` and `docs/assets/banner.webp`. npm resolves those
relative image paths against the GitHub repository's default branch. The
structure standardization moved the canonical assets to
`docs/design/assets/`, which made the npm README images return 404 even though
the published package itself did not change.

The images were restored at the legacy paths in commit
`0010cc37540b894729a56c51dc39d972abfd1c33`. Both legacy files are byte-for-byte
identical to the canonical files under `docs/design/assets/`.

## 1. Rule

- `docs/design/assets/logo.webp` and `docs/design/assets/banner.webp` remain
  the canonical design assets.
- `docs/assets/logo.webp` and `docs/assets/banner.webp` are a documented
  public-compatibility exception for already-published npm READMEs.
- The legacy copies must remain byte-for-byte identical to the canonical
  assets while any published npm README references the legacy paths.
- Do not delete, rename, or let the legacy copies drift during documentation
  cleanup. Removing them requires a separate owner decision after verifying
  that no published README still depends on them.
- Future README image paths must be checked against npm rendering behavior:
  relative paths in a published README are public URLs tied to the repository
  default branch, not private repository layout.

## 2. Documentation updates

Update, in English:

- `docs/design/visual-identity.md`: canonical paths, legacy compatibility
  paths, identical-copy rule, and removal condition.
- `docs/architecture/release-and-distribution.md`: npm README relative-image
  resolution and the legacy-path requirement.
- `docs/development/agent-docs-guide.md`: asset moves must survey published
  README/package references before moving files.
- `docs/product/next-steps.md` and `docs/product/project-status.md`: reflect
  this correction while it is active, then remove/update it when the change
  block lands. No parallel pending list.
- `docs/versions/v0.3/README.md`: list feature/block 0002 when implemented.

Do not edit immutable block
`docs/versions/v0.3/changes/0001-project-structure-standardization.md`.
This correction is recorded as the next block.

## 3. Automated guard

Extend the documentation/package verification so drift fails loudly:

- Add a check that both legacy asset files exist.
- Add a check that each legacy file is byte-for-byte identical to its
  canonical counterpart under `docs/design/assets/`.
- Wire the check into `npm run check:docs` or the existing package test,
  whichever fits the current structure without duplicating logic.
- CI must run the guard. No network access is required for the guard.

## 4. Change record

When implemented and validated, create
`docs/versions/v0.3/changes/0002-legacy-npm-readme-assets.md` recording:

- cause: published npm README relative paths versus moved canonical assets;
- restoration commit `0010cc37540b894729a56c51dc39d972abfd1c33`;
- identical-hash verification for logo and banner;
- documentation and automated guard added;
- tests, evaluation, doc-link/asset check, example, and package dry-run
  results;
- confirmation that package version remained `0.2.0` and nothing was
  published, unpublished, deprecated, or retagged;
- immutability note.

Mark the corresponding new-feature file `implemented` and link the block.

## 5. Acceptance criteria

- Legacy and canonical logo/banner files exist and are byte-for-byte
  identical.
- Raw GitHub URLs for `docs/assets/logo.webp` and
  `docs/assets/banner.webp` on `main` return HTTP 200.
- Documentation states the compatibility exception and removal condition.
- Automated guard fails if a legacy file is missing or differs.
- `npm test`, `npm run evaluate`, `npm run check:docs`,
  `node examples/basic-direct-answer.mjs`, `npm pack --dry-run`, and
  `git diff --check` pass.
- Runtime behavior, public API, and package version are unchanged.
- No npm publication occurs in this step.

## 6. Out of scope

- Republishing or changing the `0.2.0` package.
- Redesigning the logo or banner.
- Removing the legacy paths.
- Changing the canonical design-asset location.
