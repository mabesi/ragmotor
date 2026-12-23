# 0002 — Preserve Legacy npm README Asset Paths

- **Version:** v0.3
- **Block:** 0002
- **Status:** done
- **Legacy ID:** proposal 0002
- **Immutability:** immutable after landing; corrections require a new block or version.

## Cause

The published `ragmotor@0.2.0` README on npm references relative images `docs/assets/logo.webp` and `docs/assets/banner.webp`. npm renders relative README image paths as public URLs resolved against the GitHub repository default branch. Proposal 0001 moved the canonical design assets to `docs/design/assets/`, which made those published npm README images return 404 even though the published package itself did not change.

The legacy paths were restored in commit `0010cc37540b894729a56c51dc39d972abfd1c33` (`fix: restore legacy README asset paths for npm`), with both legacy files byte-for-byte identical to the canonical files under `docs/design/assets/`.

## Rule implemented

- Canonical assets remain `docs/design/assets/logo.webp` and `docs/design/assets/banner.webp`.
- `docs/assets/logo.webp` and `docs/assets/banner.webp` are a documented public-compatibility exception for already-published npm READMEs.
- Legacy copies must remain byte-for-byte identical to canonical files while any published npm README references them.
- Deleting, renaming, or drifting the legacy copies is forbidden during cleanup; removal requires a separate owner decision after verifying no published README depends on them.
- Future README image paths must be checked against npm rendering behavior (public URLs tied to the repository default branch).

## Identical-hash verification

`sha256sum` / `cmp -s` results:

| Asset | SHA-256 | Legacy vs canonical |
| --- | --- | --- |
| Logo | `1616364718c3c510d98fcb715d43c171d6783c6644c4e32eb48fd7d405de4e4b` | identical |
| Banner | `bccf7385a80188509b1719bfff352b6e9700bb4659d5cd66c97dd08482cda01e` | identical |

Raw GitHub URL checks on `main`:

- `https://raw.githubusercontent.com/mabesi/ragmotor/main/docs/assets/logo.webp` → HTTP `200`
- `https://raw.githubusercontent.com/mabesi/ragmotor/main/docs/assets/banner.webp` → HTTP `200`

## Documentation updates

- `docs/design/visual-identity.md`: canonical paths, legacy compatibility paths, identical-copy rule, removal condition, and automated guard.
- `docs/architecture/release-and-distribution.md`: npm README relative-image resolution against the default branch and the legacy-path requirement.
- `docs/development/agent-docs-guide.md`: asset moves must survey published README/package references before moving files.
- `docs/product/next-steps.md`: completed-items note pointing to this block; no active pending item added and no parallel pending list created.
- `docs/product/project-status.md`: updated counts and latest-block link (features 5, immutable blocks 7).
- `docs/product/milestones-and-deliveries.md`, `docs/versions/v0.3/README.md`, `docs/versions/v0.3/specification.md`: list feature and block 0002.
- Proposal 0002 moved to `docs/versions/v0.3/new-features/0002-legacy-npm-readme-assets.md` with status `implemented` and linked to this block.
- Immutable block 0001 was not edited.

## Automated guard

Extended `scripts/check-doc-links.mjs` (run by `npm run check:docs`, already wired into CI) to verify without network access:

- both legacy asset files exist (`docs/assets/logo.webp`, `docs/assets/banner.webp`);
- each legacy file is byte-for-byte identical to its canonical counterpart under `docs/design/assets/`;
- failures print the specific missing/differing pair and exit non-zero.

The guard runs in `npm run check:docs` alongside the Markdown link check; CI runs it on Node.js 18, 20, and 22 with no secrets.

## Verification results

Commands run from the repository root:

```bash
npm test
npm run evaluate
npm run check:docs
node examples/basic-direct-answer.mjs
npm pack --dry-run
git diff --check
```

Results:

- `npm test`: **44 tests, 44 pass, 0 fail**.
- `npm run evaluate`: **GATES: PASS** — Recall@5 `0.9935`, MRR `0.9855`, direct precision `1.0000`, direct recall `0.9926`, false direct rate `0.0000`, local answer rate `0.9226`, no-answer accuracy `1.0000`, provider calls `0`; index build `31.11 ms`, query latency p50 `0.291 ms`, p95 `10.918 ms`.
- `npm run check:docs`: **Documentation links OK (65 Markdown files checked); Legacy README asset copies OK (2 pairs byte-identical).**
- Guard drift test: temporarily appending one byte to `docs/assets/logo.webp` made `npm run check:docs` exit `1` with `legacy asset differs from canonical`; the file was restored and verified identical (`cmp -s`).
- `node examples/basic-direct-answer.mjs`: exit 0; local direct answer, `updateBase`, and stats all passed.
- `npm pack --dry-run`: `ragmotor@0.2.0`, **26 files**, consumer-only; includes `docs/design/assets/banner.webp` and `docs/design/assets/logo.webp`; no docs/README, examples, tests, scripts, proposals, versions, plans, requests, archive, agent files, or workflows. Runtime dependencies remain empty.
- `git diff --check`: exit 0.
- Package version remained `0.2.0`; nothing was published, unpublished, deprecated, or retagged. Runtime behavior and public API were unchanged.
- No secret, token, password, personal data, private base, or private question was added.

## Known limits

- The legacy paths are a compatibility exception, not a second canonical asset location; they remain only while a published npm README references them.
- The published `0.2.0` package was not republished or changed in this step.
- `NS-002`, `NS-003`, and `NS-004` remain active in `docs/product/next-steps.md`.

## Immutability note

This block is immutable after landing. Any correction must create the next numbered block under `docs/versions/v0.3/changes/` referencing this block, or a new version following `docs/versions/README.md`.
