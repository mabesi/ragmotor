# 0001 — Project Structure Standardization

- **Version:** v0.3
- **Block:** 0001
- **Status:** done
- **Legacy ID:** proposal 0001
- **Immutability:** immutable after landing; corrections require a new block or version.

## What landed

Migrated ragmotor from the simplified RM-004 layout to the standardized library/SDK documentation structure while keeping runtime behavior, public API, retrieval ranking, package version (`0.2.0`), and the published `0.2.0` artifact unchanged.

- Added documentation gateway and detailed index (`docs/index.md`, rewritten `docs/README.md`).
- Added product area with real content: overview, product definition, milestones/deliveries, canonical next-steps backlog, derived project status.
- Added versioned documentation: frozen v0.1 and v0.2 specifications, in-development v0.3 specification (copy of v0.2 with explicit no-new-runtime/API-scope note), version READMEs, approved `new-features/`, and immutable numbered `changes/` blocks.
- Added proposals, plans, requests, and archive rule/template documents and archived historical requests/decision.
- Split the complete guide into `docs/user-guide/`, `docs/api/`, `docs/development/`, `docs/architecture/`, and `docs/contracts/`, preserving all content and adding guide-home previous/next navigation.
- Added `docs/development/local-environment.md` and adapted `docs/development/agent-docs-guide.md`.
- Added `docs/architecture/release-and-distribution.md`, `docs/contracts/host-base-contract.md`, `docs/contracts/model-provider-contract.md`, `docs/design/visual-identity.md`.
- Moved design assets to `docs/design/assets/` and updated both READMEs, `package.json` `files`, and package tests.
- Rewrote `README.md` and `README.pt-BR.md` as gateways with balanced centered header rows, explicit alternate-language links, documentation tables, and justified prose wrappers; updated `AGENTS.md` and `.assistant/README.md` to canonical paths and the full lifecycle/claiming/handoff/approval rules.
- Added runnable `examples/basic-direct-answer.mjs` and `examples/README.md` (fictitious data, no key, aliases/keywords, direct answer, `updateBase`, stats).
- Added `scripts/check-doc-links.mjs`, `npm run check:docs`, and CI wiring; CI remains secret-free and publishes nothing; Publish workflow remains Trusted Publisher/OIDC with provenance and no token.
- Retired `docs/guide/`, top-level `docs/changes/`, `docs/decisions/`, and `docs/assets/`; no parallel trees remain.

## Survey and link map summary

Survey performed before moving files (using `git ls-files`/grep across docs, READMEs, `AGENTS.md`, `.assistant/`, `package.json`, code, tests, and workflows):

- Existing documentation before migration: `docs/README.md` (project-control index), `docs/guide/` (index + 12 chapters), `docs/requests/` (5 RM specifications), `docs/changes/` (5 RM records), `docs/decisions/` (1 decision), `docs/assets/` (logo + banner). No `docs/index.md`, product, versions, proposals, plans, archive, development, architecture, contracts, or design areas existed.
- References found: `README.md`/`README.pt-BR.md` → guide chapters and `docs/assets/`; `AGENTS.md`/`.assistant/README.md` → guide and old docs; `package.json` and `tests/package.test.js` → asset paths; moved guide/request/change/decision files → relative guide/request/change/decision links; code/tests had no documentation-path dependency beyond the package test asset assertions.
- Overlaps resolved: guide chapters were split by audience (user guide vs API reference vs development evaluation vs architecture retrieval/security) without duplicating specification prose; old requests/changes/decisions became versioned features/blocks and archive records; `docs/README.md` is now the detailed index while `docs/index.md` is the short gateway.
- Files not committed: no untracked private/secret files were present; `.env` patterns remain ignored by `.gitignore`.
- Documentation generator: none configured; no generator migration was needed.

## Historical migration mapping

| Previous location | Standard location | Legacy ID |
| --- | --- | --- |
| `docs/requests/RM-001-rag-engine.md` | `docs/versions/v0.1/new-features/0001-rag-engine.md` | RM-001 |
| `docs/requests/RM-002-publish-workflow.md` | `docs/versions/v0.1/new-features/0002-publish-workflow.md` | RM-002 |
| `docs/requests/RM-003-publish-version-0-1-1.md` | `docs/archive/requests/RM-003-publish-version-0-1-1.md` | RM-003 |
| `docs/requests/RM-004-local-first-retrieval.md` | `docs/versions/v0.2/new-features/0001-local-first-retrieval.md` | RM-004 |
| `docs/requests/RM-005-publish-version-0-2-0.md` | `docs/archive/requests/RM-005-publish-version-0-2-0.md` | RM-005 |
| `docs/changes/RM-001.md` | `docs/versions/v0.1/changes/0001-rag-engine.md` | RM-001 |
| `docs/changes/RM-002.md` | `docs/versions/v0.1/changes/0002-publish-workflow.md` | RM-002 |
| `docs/changes/RM-003.md` | `docs/versions/v0.1/changes/0003-publish-version-0-1-1.md` | RM-003 |
| `docs/changes/RM-004.md` | `docs/versions/v0.2/changes/0001-local-first-retrieval.md` | RM-004 |
| `docs/changes/RM-005.md` | `docs/versions/v0.2/changes/0002-publish-version-0-2-0.md` | RM-005 |
| `docs/decisions/2026-12-22-local-first-retrieval-and-english-docs.md` | `docs/archive/decisions/2026-12-22-local-first-retrieval-and-english-docs.md` | — |
| `docs/proposals/0001-project-structure-standardization.md` | `docs/versions/v0.3/new-features/0001-project-structure-standardization.md` | proposal 0001 |

Historical facts, dates, metrics, test counts, workflow URLs, version numbers, and verification claims were preserved. Standard headers and `Legacy ID` lines were added; internal path references were updated. The archived decision was incorporated into the v0.2 specification.

## Guide split mapping

| Previous guide chapter | Standard location |
| --- | --- |
| `docs/guide/README.md` | `docs/user-guide/README.md` |
| `01-getting-started.md` | `docs/user-guide/01-getting-started.md` |
| `02-knowledge-base.md` | `docs/user-guide/02-knowledge-base.md` |
| `04-direct-answers-and-decisions.md` | `docs/user-guide/03-direct-answers-and-decisions.md` |
| `05-model-providers.md` | `docs/user-guide/04-model-providers.md` |
| `06-host-integration.md` | `docs/user-guide/05-host-integration.md` |
| `09-errors-and-troubleshooting.md` | `docs/user-guide/06-errors-and-troubleshooting.md` |
| `11-migration-and-versioning.md` | `docs/user-guide/07-migration-and-versioning.md` |
| `12-faq.md` | `docs/user-guide/08-faq.md` |
| `08-api-reference.md` | `docs/api/reference.md` |
| `07-evaluation-and-tuning.md` | `docs/development/evaluation-and-tuning.md` |
| `03-recognition-and-retrieval.md` | `docs/architecture/retrieval-engine.md` |
| `10-security-and-privacy.md` | `docs/architecture/security-and-privacy.md` |

## Files moved/created

Moved with `git mv` (history preserved):

- Historical features, change blocks, archived requests/decision, design assets, guide chapters (mapping above).

Created:

- `docs/index.md`, rewritten `docs/README.md`.
- `docs/product/overview.md`, `product.md`, `milestones-and-deliveries.md`, `next-steps.md`, `project-status.md`.
- `docs/versions/README.md`, `v0.1/README.md`, `v0.1/specification.md`, `v0.2/README.md`, `v0.2/specification.md`, `v0.3/README.md`, `v0.3/specification.md`, `v0.3/changes/0001-project-structure-standardization.md`.
- `docs/proposals/README.md`, `docs/plans/README.md`, `docs/requests/README.md`, `docs/archive/README.md`, `docs/archive/ideas/README.md`, `docs/archive/proposals/README.md`, `docs/archive/requests/README.md`.
- `docs/api/README.md`, `docs/development/README.md`, `docs/development/local-environment.md`, `docs/development/agent-docs-guide.md`, `docs/architecture/README.md`, `docs/architecture/release-and-distribution.md`, `docs/contracts/README.md`, `docs/contracts/host-base-contract.md`, `docs/contracts/model-provider-contract.md`, `docs/design/README.md`, `docs/design/visual-identity.md`.
- `examples/README.md`, `examples/basic-direct-answer.mjs`, `scripts/check-doc-links.mjs`.
- Rewritten `README.md`, `README.pt-BR.md`, `AGENTS.md`, `.assistant/README.md`; updated `package.json`, `.github/workflows/ci.yml`, `tests/package.test.js`.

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
- `npm run evaluate`: **GATES: PASS** — Recall@5 `0.9935`, MRR `0.9855`, direct precision `1.0000`, direct recall `0.9926`, false direct rate `0.0000`, local answer rate `0.9226`, no-answer accuracy `1.0000`, provider calls `0`; index build `21.28 ms`, query latency p50 `0.412 ms`, p95 `13.206 ms`.
- `npm run check:docs`: **Documentation links OK (63 Markdown files checked).**
- `node examples/basic-direct-answer.mjs`: exit 0; direct answer `source: "direct"`, `match: "qa"`, `semResposta: false`; after `updateBase`, new answer returned directly and stats reported `qaCount: 1`, `indexedRecordCount: 1`, `aliasCount: 1`, `keywordCount: 2`.
- `npm pack --dry-run`: `ragmotor@0.2.0`, **26 files**, consumer-only: `LICENSE`, `README.md`, `README.pt-BR.md`, `docs/design/assets/banner.webp`, `docs/design/assets/logo.webp`, `package.json`, and `src/` including `src/index.d.ts` and `src/retrieval/`, `src/model/`. No docs (including `docs/guide/`, proposals, versions, plans, requests, archive), examples, tests, fixtures, scripts, agent files, or workflows are included. Runtime dependencies remain empty.
- `git diff --check`: exit 0.
- CI workflow valid and secret-free: Node.js 18/20/22 run `npm test`, `npm run evaluate`, and `npm run check:docs`; publishes nothing. Publish workflow unchanged (Trusted Publisher/OIDC, provenance, no npm token).
- README image paths resolve to `docs/design/assets/logo.webp` and `docs/design/assets/banner.webp`; both READMEs follow gateway/visual/language rules and reach guide, specification, changes, and features in at most two clicks.
- No runtime code, public API, retrieval behavior, package version (`0.2.0`), or published artifact was changed; nothing was published, unpublished, deprecated, or retagged.

## Known limits

- v0.3 is documentation/structure only and has no npm release in this step; the published `0.2.0` tarball keeps its old internal asset paths until a future owner-approved release picks up the new design asset paths.
- The user guide remains English-only; `README.pt-BR.md` is the only translated user-facing document.
- GitHub Pages is not enabled; `docs/index.md` is the repository gateway.
- NS-002, NS-003, and NS-004 remain active in `docs/product/next-steps.md`; NS-001 was claimed during this migration and removed when this block landed.
- No secrets, tokens, passwords, personal data, private base, or private questions were added.

## Immutability note

This block is immutable after landing. Any correction to the migration must create the next numbered block under `docs/versions/v0.3/changes/` referencing this block, or a new version following `docs/versions/README.md`.
