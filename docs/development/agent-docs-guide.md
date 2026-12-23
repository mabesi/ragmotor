# Agent Docs Guide

This guide adapts the owner's standardized documentation process to ragmotor as a library/SDK. It defines how documentation, versions, proposals, handoffs, and status are maintained. English is canonical for all agent-facing files.

## 1. Structure

Canonical areas:

- `docs/index.md` — short gateway.
- `docs/README.md` — detailed documentation index, reading order, folder tree, subject-location table, authoritative-source rule, next-steps/status links, archive warning.
- `docs/product/` — overview, product definition, milestones, canonical `next-steps.md`, derived `project-status.md`.
- `docs/proposals/` — proposals not yet approved for implementation.
- `docs/versions/` — version READMEs, frozen specifications, approved `new-features/`, immutable `changes/` blocks.
- `docs/user-guide/` — user-facing guide, two navigation levels maximum (home → page).
- `docs/api/` — public API overview and reference.
- `docs/development/` — local environment, evaluation/tuning, this guide.
- `docs/architecture/` — retrieval engine, security/privacy, release/distribution.
- `docs/contracts/` — host base and model provider contracts.
- `docs/design/` — visual identity and design assets.
- `docs/plans/` — temporal plans, never a parallel backlog.
- `docs/requests/` — dated handoffs and external operations.
- `docs/archive/` — historical ideas, proposals, requests, decisions; never current source.

Do not create parallel trees (`docs/guide/`, top-level `docs/changes/`, `docs/decisions/`, and `docs/assets/` are retired).

## 2. Naming

- Folder/file structure and technical identifiers: English.
- Proposals: `NNNN-short-english-slug.md`.
- Version features and change blocks: `NNNN-short-english-slug.md` inside `docs/versions/vX.Y/new-features/` or `changes/`.
- Plans: `YYYY-MM-DD-short-english-slug.md`.
- Requests: `YYYY-MM-DD-task-name.md`.
- Decisions archived: `YYYY-MM-DD-short-english-slug.md`.
- `README.pt-BR.md` is the only translated documentation file; do not create pt-BR variants for agent-facing files.

## 3. Immutability

- Frozen version specifications and completed change blocks are immutable after landing. Corrections create the next numbered block referencing the previous one, or a new version.
- Do not edit historical facts, metrics, test counts, workflow URLs, version numbers, or verification claims.
- Legacy IDs (for example `Legacy ID: RM-004`) preserve traceability for migrated material.

## 4. Lifecycle

1. **Proposal:** create `docs/proposals/NNNN-name.md` with status `proposal` or `under review`.
2. **Approval:** owner sets status `approved` and records scope/acceptance criteria.
3. **Implementation start:** move to `docs/versions/<version>/new-features/NNNN-name.md`, set status `in implementation`, and claim the corresponding `NS-XXX` item in `docs/product/next-steps.md` (`Owner`/`Claimed by`).
4. **Implementation:** implement, add tests/evaluation, update docs, run verification.
5. **Completion:** set feature status `implemented`, fill `Related block`, create `docs/versions/<version>/changes/NNNN-name.md` with evidence, update version README, next-steps, project-status, docs index, and root README in the same final commit.
6. **Rejected/archived:** move proposals to `docs/archive/proposals/`; completed handoffs to `docs/archive/requests/`.

## 5. Next steps and project status

- `docs/product/next-steps.md` is the single canonical pending list. Use stable `NS-XXX` IDs, status, priority, source/acceptance criteria, owner/claimed-by, and next action.
- `docs/product/project-status.md` is a derived snapshot only; it must link to canonical sources and never become a second source of truth.
- No README, milestone page, plan, or guide may maintain a parallel pending list.
- Update next-steps and project-status in the same commit when status changes.

## 6. Handoffs and external operations

- Dated handoffs/external operations go in `docs/requests/YYYY-MM-DD-task-name.md`.
- Include status, `NS-XXX` link, environment, target system/tool, exact action, preconditions, approval state, rollback/recovery, verification/evidence, and no-secret rule.
- Production, external, release, or npm publication actions require explicit recorded owner approval before execution. Never create/read/store/use an npm token for publication; use Trusted Publisher/OIDC.

## 7. Language policy

- English is canonical for documentation, requests, versions, proposals, plans, change blocks, agent files, code comments, and test descriptions.
- `README.pt-BR.md` stays synchronized with the English README as the Portuguese user-facing entry point.
- Portuguese language data and examples remain Portuguese where they are product data (stopwords, abbreviations, stemming examples, host-facing Portuguese answer text).

## 8. Link checking and package boundary

- Every relative Markdown link/image must resolve; run `npm run check:docs` and keep it green in CI.
- Before moving or renaming assets, survey published README/package references: relative paths in a published npm README are public URLs tied to the repository default branch. Keep documented compatibility copies (for example `docs/assets/` for published READMEs while canonical assets live under `docs/design/assets/`) byte-for-byte identical and guarded by `npm run check:docs` until an owner decision removes them.
- CI runs tests, evaluation, and doc-link check on Node.js 18, 20, and 22 with no secrets and no publication.
- The npm tarball is consumer-only: `src/` including `src/index.d.ts`, both READMEs, `LICENSE`, `docs/design/assets/logo.webp`, `docs/design/assets/banner.webp`, and `package.json`. Everything else (docs, examples, tests, fixtures, scripts, proposals, versions, plans, requests, archive, agent files, workflows) stays out.

## 9. Completion checklist

- [ ] Request/proposal/feature lifecycle status updated.
- [ ] Tests run and recorded (`npm test`).
- [ ] Evaluation run and gates recorded when relevant (`npm run evaluate`).
- [ ] Doc-link check passes (`npm run check:docs`).
- [ ] Example runs if changed (`node examples/basic-direct-answer.mjs`).
- [ ] Package dry run verified (`npm pack --dry-run`).
- [ ] `git diff --check` passes.
- [ ] Version specification/README, change block, next-steps, project-status, docs index, and root README updated in the same final commit when status changes.
- [ ] No secrets, tokens, private base content, or personal data added.
- [ ] Package version unchanged unless an owner-approved release step explicitly changes it.
