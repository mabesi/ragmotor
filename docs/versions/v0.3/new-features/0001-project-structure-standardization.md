# Feature 0001 — Align ragmotor with the standardized project structure

- **Version:** v0.3
- **Feature:** 0001
- **Status:** implemented
- **Legacy ID:** proposal 0001
- **Target version:** v0.3 (documentation/structure only; no npm release in this step)
- **Dependencies:** RM-004 and RM-005 completed; `ragmotor@0.2.0` published
- **Acceptance criteria:** section 12
- **Related block:** [../changes/0001-project-structure-standardization.md](../changes/0001-project-structure-standardization.md)

## Context

The current repository works, but its documentation structure is only partly
aligned with the owner's standardized project pattern. The canonical pattern
is the complete structure used by Inteligenda and described by
`docs/development/agent-docs-guide.md` in that project:

> Live, versioned, and navigable documentation; completed changes recorded in
> immutable blocks; new features registered before implementation.

RM-004 created a useful simplified layout (`docs/guide/`, `docs/requests/`,
`docs/changes/`, `docs/decisions/`). That is not the complete standard. This
proposal migrates ragmotor to the standard structure, adapted to a library/SDK
rather than copied mechanically from a SaaS application.

This is a documentation and repository-structure migration. It must not change
runtime behavior, public API, retrieval ranking, package version, or the
published `0.2.0` artifact.

## 1. Gaps to close

The migration must close all of these gaps:

1. No `docs/index.md` gateway and no detailed documentation index with
   reading order, folder tree, subject-location table, authoritative-source
   rule, next-steps link, and archive warning.
2. No `docs/product/` area: overview, product positioning, milestones and
   deliveries, canonical `next-steps.md`, and derived `project-status.md`.
3. No `docs/proposals/` lifecycle for unapproved proposals.
4. No `docs/versions/` structure with version README, frozen specifications,
   immutable numbered change blocks, and approved `new-features/`.
5. Approved implementation specifications currently live in `docs/requests/`,
   but in the standard that folder is for dated handoffs and external
   operations, not feature specifications.
6. Completed records currently live in top-level `docs/changes/` with `RM-`
   names instead of version-scoped immutable blocks `NNNN-*.md`.
7. The complete guide is in `docs/guide/`. For a library/SDK, the standard
   separates `docs/user-guide/`, `docs/api/`, and `docs/development/`, with
   architecture and contracts in their own areas.
8. No `docs/development/` home with `local-environment.md` and an adapted
   `agent-docs-guide.md`.
9. No `docs/architecture/`, `docs/contracts/`, or `docs/design/` areas.
10. No `docs/plans/` or `docs/archive/` separation for temporal/historical
    material.
11. `docs/requests/` has no README with handoff/external-operation rules and
    template.
12. `AGENTS.md` and `.assistant/README.md` point to the simplified layout and
    do not fully define read-first order, roles, claiming, handoffs, canonical
    next steps, project status, and external-operation approval.
13. Root README does not yet follow the standard gateway/visual rules:
    documentation table, two-click reachability, alternate-language link
    placement/label, balanced centered header rows, and justified prose.
14. No automated internal Markdown link checker in the repository/CI.
15. No runnable `examples/` area for a library consumer, separated from the
    specification and excluded from the npm tarball.

## 2. Target structure

Adopt this structure. Remove a folder only if this proposal explicitly says
it does not apply; do not invent a parallel tree.

```text
.
├── .assistant/
│   └── README.md
├── .github/
│   └── workflows/
│       ├── ci.yml
│       └── publish.yml
├── .gitignore
├── AGENTS.md
├── LICENSE
├── README.md
├── README.pt-BR.md
├── docs/
│   ├── index.md
│   ├── README.md
│   ├── product/
│   │   ├── overview.md
│   │   ├── product.md
│   │   ├── milestones-and-deliveries.md
│   │   ├── next-steps.md
│   │   └── project-status.md
│   ├── proposals/
│   │   └── README.md
│   ├── versions/
│   │   ├── README.md
│   │   ├── v0.1/
│   │   │   ├── README.md
│   │   │   ├── specification.md
│   │   │   ├── changes/
│   │   │   │   ├── 0001-rag-engine.md
│   │   │   │   ├── 0002-publish-workflow.md
│   │   │   │   └── 0003-publish-version-0-1-1.md
│   │   │   └── new-features/
│   │   │       ├── 0001-rag-engine.md
│   │   │       └── 0002-publish-workflow.md
│   │   ├── v0.2/
│   │   │   ├── README.md
│   │   │   ├── specification.md
│   │   │   ├── changes/
│   │   │   │   ├── 0001-local-first-retrieval.md
│   │   │   │   └── 0002-publish-version-0-2-0.md
│   │   │   └── new-features/
│   │   │       └── 0001-local-first-retrieval.md
│   │   └── v0.3/
│   │       ├── README.md
│   │       ├── specification.md
│   │       ├── changes/
│   │       │   └── 0001-project-structure-standardization.md
│   │       └── new-features/
│   │           └── 0001-project-structure-standardization.md
│   ├── user-guide/
│   │   ├── README.md
│   │   ├── 01-getting-started.md
│   │   ├── 02-knowledge-base.md
│   │   ├── 03-direct-answers-and-decisions.md
│   │   ├── 04-model-providers.md
│   │   ├── 05-host-integration.md
│   │   ├── 06-errors-and-troubleshooting.md
│   │   ├── 07-migration-and-versioning.md
│   │   └── 08-faq.md
│   ├── api/
│   │   ├── README.md
│   │   └── reference.md
│   ├── development/
│   │   ├── README.md
│   │   ├── local-environment.md
│   │   ├── evaluation-and-tuning.md
│   │   └── agent-docs-guide.md
│   ├── architecture/
│   │   ├── README.md
│   │   ├── retrieval-engine.md
│   │   ├── security-and-privacy.md
│   │   └── release-and-distribution.md
│   ├── contracts/
│   │   ├── README.md
│   │   ├── host-base-contract.md
│   │   └── model-provider-contract.md
│   ├── design/
│   │   ├── README.md
│   │   ├── visual-identity.md
│   │   └── assets/
│   │       ├── banner.webp
│   │       └── logo.webp
│   ├── plans/
│   │   └── README.md
│   ├── requests/
│   │   └── README.md
│   └── archive/
│       ├── README.md
│       ├── decisions/
│       │   └── 2026-12-22-local-first-retrieval-and-english-docs.md
│       ├── ideas/
│       │   └── README.md
│       ├── proposals/
│       │   └── README.md
│       └── requests/
│           ├── RM-003-publish-version-0-1-1.md
│           └── RM-005-publish-version-0-2-0.md
├── examples/
│   ├── README.md
│   └── basic-direct-answer.mjs
├── package.json
├── scripts/
│   ├── check-doc-links.mjs
│   └── evaluate-retrieval.mjs
├── src/
└── tests/
```

Notes:

- `docs/guide/`, top-level `docs/changes/`, and `docs/decisions/` must not
  remain as parallel trees after migration.
- `docs/design/assets/` moves to `docs/design/assets/`. Update both READMEs,
  `package.json` `files`, package tests, and every internal reference.
- A SaaS demo folder is not required for this library. `examples/` is the
  adapted equivalent: fictitious data, runnable locally, separated from the
  specification, excluded from the npm tarball.
- GitHub Pages is not enabled by this proposal. `docs/index.md` is still the
  short documentation gateway; enabling Pages is an external operation that
  needs separate owner approval.

## 3. Survey before moving files

Before moving anything, record a link/reference map in the working notes for
the change block:

- every current documentation file and its real purpose;
- references from `README.md`, `README.pt-BR.md`, `AGENTS.md`,
  `.assistant/README.md`, docs among themselves, code/test comments, and
  `package.json`;
- duplicate or overlapping documents;
- files that must not be committed;
- whether any documentation generator is already configured.

Do not bulk-move before this survey. Use `git mv` for moved files so history
is preserved.

## 4. Versioned specification and immutable blocks

### 4.1 Versions

- `docs/versions/v0.1/specification.md`: frozen specification of the first
  published line, ending at `0.1.1`.
- `docs/versions/v0.2/specification.md`: frozen specification of the
  `0.2.0` release, including RM-004 behavior.
- `docs/versions/v0.3/specification.md`: copy of the v0.2 specification,
  status `in development`, with an explicit note that v0.3 currently contains
  documentation/structure standardization only and no approved runtime/API
  change. Do not invent a v0.3 product scope or release date.
- Each specification uses the standard header: status, frozen date or `—`,
  supersedes.
- Frozen specifications and completed blocks are not edited after this
  one-time structural migration. Corrections require a new block or a new
  version, following `docs/versions/README.md`.

### 4.2 Historical migration mapping

Move and rename exactly:

| Current file | Standard location |
| --- | --- |
| `docs/versions/v0.1/new-features/0001-rag-engine.md` | `docs/versions/v0.1/new-features/0001-rag-engine.md` |
| `docs/versions/v0.1/new-features/0002-publish-workflow.md` | `docs/versions/v0.1/new-features/0002-publish-workflow.md` |
| `docs/archive/requests/RM-003-publish-version-0-1-1.md` | `docs/archive/requests/RM-003-publish-version-0-1-1.md` |
| `docs/versions/v0.2/new-features/0001-local-first-retrieval.md` | `docs/versions/v0.2/new-features/0001-local-first-retrieval.md` |
| `docs/archive/requests/RM-005-publish-version-0-2-0.md` | `docs/archive/requests/RM-005-publish-version-0-2-0.md` |
| `docs/versions/v0.1/changes/0001-rag-engine.md` | `docs/versions/v0.1/changes/0001-rag-engine.md` |
| `docs/versions/v0.1/changes/0002-publish-workflow.md` | `docs/versions/v0.1/changes/0002-publish-workflow.md` |
| `docs/versions/v0.1/changes/0003-publish-version-0-1-1.md` | `docs/versions/v0.1/changes/0003-publish-version-0-1-1.md` |
| `docs/versions/v0.2/changes/0001-local-first-retrieval.md` | `docs/versions/v0.2/changes/0001-local-first-retrieval.md` |
| `docs/versions/v0.2/changes/0002-publish-version-0-2-0.md` | `docs/versions/v0.2/changes/0002-publish-version-0-2-0.md` |
| `docs/archive/decisions/2026-12-22-local-first-retrieval-and-english-docs.md` | `docs/archive/decisions/2026-12-22-local-first-retrieval-and-english-docs.md` |

Migration rules for historical files:

- Preserve facts, dates, metrics, test counts, workflow URLs, version numbers,
  and verification claims.
- Add only the standard block/feature header fields and a `Legacy ID: RM-00X`
  line where needed for traceability. Update internal path references.
- Incorporate the archived decision into the v0.2 specification so the
  specification remains authoritative without a top-level decisions tree.
- After migration, blocks are immutable. A correction creates the next block
  and references the previous one.
- Each version `README.md` lists its specification status, features, blocks,
  release tag/version, and links. No parallel pending list.

### 4.3 This proposal lifecycle

- This file starts in `docs/proposals/0001-project-structure-standardization.md`
  with status `approved`.
- When implementation starts, move it to
  `docs/versions/v0.3/new-features/0001-project-structure-standardization.md`,
  set status `in implementation`, and claim the corresponding next-steps item.
- When complete and validated, set status `implemented`, fill `Related block`,
  create `docs/versions/v0.3/changes/0001-project-structure-standardization.md`,
  and update version README, next steps, project status, docs index, and root
  README in the same final commit.

## 5. Product, next steps, and project status

Create real content, not stubs:

- `docs/product/overview.md`: what ragmotor is, who it serves, boundaries,
  current released version, and links to guide/specification.
- `docs/product/product.md`: positioning, principles, non-goals, host versus
  motor responsibilities, local-first decision summary.
- `docs/product/milestones-and-deliveries.md`: delivered milestones for
  `0.1.1`, `0.2.0`, and the structure standardization, linking to version
  blocks. No parallel pending list; link to `next-steps.md`.
- `docs/product/next-steps.md`: the single canonical backlog. Required:
  last-reviewed date, target version/scope, status legend, stable `NS-XXX`
  IDs, status, priority, source/acceptance criteria, owner/claimed-by, and
  next action. Separate external dependencies/blockers and open owner
  decisions. Maintenance rules included.
  Initial items must be factual and must not invent commitments. At minimum:
  - structure standardization item, claimed during this work and removed when
    the change block lands;
  - open owner decision: scope of the next product version after v0.3
    documentation work;
  - open owner decision: whether to revoke the unused npm granular token
    created during initial setup, without naming or exposing any secret value;
  - pending validation: evaluate retrieval with a host-owned real question
    set before tuning thresholds further, without committing private data.
- `docs/product/project-status.md`: derived snapshot only. Last-reviewed
  date, version/scope, maintainer role, links to canonical sources, counts
  for versions/proposals/features/blocks/active next steps, blockers/risks,
  and open decisions. It must not become a second source of truth.

No README, milestone page, plan, or guide may maintain a parallel pending
list. They summarize and link to `next-steps.md`.

## 6. Guide, API, development, architecture, contracts, design

Move the complete guide content without losing chapters. The guide remains
complete; it is separated by audience as the library standard requires.

### 6.1 User guide

`docs/user-guide/README.md` is the guide home: logo, short introduction,
recommended path, shortcuts by profile, index of all pages, conventions, and
links to API/development/architecture/contracts. Maximum two navigation
levels: guide home → page.

Move/renumber:

| Current chapter | New location |
| --- | --- |
| `01-getting-started.md` | `docs/user-guide/01-getting-started.md` |
| `02-knowledge-base.md` | `docs/user-guide/02-knowledge-base.md` |
| `04-direct-answers-and-decisions.md` | `docs/user-guide/03-direct-answers-and-decisions.md` |
| `05-model-providers.md` | `docs/user-guide/04-model-providers.md` |
| `06-host-integration.md` | `docs/user-guide/05-host-integration.md` |
| `09-errors-and-troubleshooting.md` | `docs/user-guide/06-errors-and-troubleshooting.md` |
| `11-migration-and-versioning.md` | `docs/user-guide/07-migration-and-versioning.md` |
| `12-faq.md` | `docs/user-guide/08-faq.md` |

Every user-guide page ends with Previous on the left and Next on the right.
First page Previous points to guide home; last page Next points to guide home.

### 6.2 API

- Move `08-api-reference.md` to `docs/api/reference.md`.
- `docs/api/README.md` explains the public API surface, stability expectation,
  TypeScript declarations, and links to reference/user guide/contracts.
- API reference must match `src/index.js` and `src/index.d.ts` exactly.

### 6.3 Development

- `docs/development/README.md`: technical-guide home with logo, introduction,
  recommended path, and index; clearly separated from the user guide.
- `docs/development/local-environment.md`: clone, Node.js versions, install,
  test, evaluation, doc-link check, package dry-run, example run, and release
  boundary. No secrets or real keys.
- Move `07-evaluation-and-tuning.md` to
  `docs/development/evaluation-and-tuning.md`.
- Create `docs/development/agent-docs-guide.md` adapted to ragmotor from the
  standardized pattern. Do not copy the Inteligenda file verbatim and do not
  import SaaS-only requirements. It must define structure, naming,
  immutability, proposal/feature lifecycle, next-steps/status maintenance,
  handoffs/external operations, language policy, link checking, and the
  completion checklist for this library.

### 6.4 Architecture

- `docs/architecture/README.md`: architecture index and reading path.
- Move `03-recognition-and-retrieval.md` content to
  `docs/architecture/retrieval-engine.md`, keeping user-facing concepts linked
  from the user guide instead of duplicated.
- Move `10-security-and-privacy.md` to
  `docs/architecture/security-and-privacy.md`.
- Create `docs/architecture/release-and-distribution.md`: npm package,
  Trusted Publisher/OIDC, provenance, tag release flow, tarball contents, and
  what is excluded.

### 6.5 Contracts

- `docs/contracts/README.md`: contract index and stability rules.
- `docs/contracts/host-base-contract.md`: QA/document/chunk shapes, aliases,
  keywords, links, ids, caps, update semantics, and host responsibilities.
  Extract the contract facts from the knowledge-base/API material without
  duplicating the full guide prose; link back to the guide.
- `docs/contracts/model-provider-contract.md`: provider configuration,
  evidence sent to the model, writing-rule boundary, typed errors, key
  handling, and no-intermediate-LLM rule.

### 6.6 Design

- `docs/design/README.md`: design index.
- `docs/design/visual-identity.md`: logo/banner usage, violet palette,
  clear-space/legibility rules, and asset paths.
- Move logo/banner to `docs/design/assets/` and update every reference,
  including `package.json` `files` and package tests.

## 7. Proposals, plans, requests, archive

- `docs/proposals/README.md`: proposal rules, naming `NNNN-name.md`, status
  values `proposal`, `under review`, `approved`, `rejected`, header template,
  and lifecycle into `versions/<version>/new-features/`.
- `docs/plans/README.md`: temporal plans use `YYYY-MM-DD-name.md`; plans are
  not canonical backlog and must link to `next-steps.md`.
- `docs/requests/README.md`: dated handoff/external-operation rules and
  template: `YYYY-MM-DD-task-name.md`, status, `NS-XXX` link, environment,
  target system/tool, exact action, preconditions, approval state,
  rollback/recovery, verification/evidence, and no-secret rule. Production or
  external actions require explicit owner approval before execution.
- `docs/archive/README.md`: archive is historical, never current source;
  explain `ideas/`, `proposals/`, `requests/`, and `decisions/`.
- `docs/archive/ideas/README.md` and `docs/archive/proposals/README.md`:
  naming/status rules so the folders are real and usable, not empty
  placeholders.
- Historical documents must state they are historical and point to the
  current canonical document where applicable.

## 8. Index, README, AGENTS, and assistant pointer

### 8.1 Documentation index

- `docs/index.md`: short gateway with logo, one-paragraph introduction,
  reading paths, and links to user guide, API, development, product,
  versions, proposals, requests, and archive.
- `docs/README.md`: detailed index with recommended reading order, folder
  tree, “where each subject is located” table, authoritative specification
  rule, canonical next-steps link, project-status link, and archive warning.

### 8.2 Root README files

Update `README.md` and keep `README.pt-BR.md` in sync for user-facing content:

- logo/banner paths under `docs/design/assets/`;
- short overview, quickstart, stack/runtime, main commands, current status;
- documentation table linking user guide, API, development, specification,
  versions/changes/features, product/next steps, and docs index;
- any reader reaches user guide, specification, changes, and features in at
  most two clicks;
- alternate-language link after main header links and before the first
  content section, centered, explicit label
  `Leia a versão em Português (Brasil)` in English README and the mirrored
  explicit label in pt-BR;
- header links split into balanced centered rows, not one long line;
- prose paragraphs justified with `<div align="justify">` wrappers and blank
  lines, keeping headings, lists, tables, code, blockquotes, and centered
  HTML outside the wrapper;
- no duplicated detailed specification content; README is a gateway.

Language policy:

- Folder/file structure and technical identifiers are English.
- English is canonical for documentation.
- Agent-facing files are English only: `AGENTS.md`, `.assistant/`,
  `agent-docs-guide.md`, versions/proposals/plans/requests/change blocks.
- `README.pt-BR.md` remains the synchronized Portuguese user-facing README.
  Do not create pt-BR variants for agent-facing files. If a Portuguese
  user-facing guide variant is created in the future, it must use
  `<name>.pt-BR.md` and stay in sync; this migration does not require
  translating the whole guide.
- Portuguese language data and examples remain Portuguese where they are
  product data.

### 8.3 AGENTS and assistant pointer

Rewrite `AGENTS.md` for the standard:

- read-first order: root README, `docs/README.md`,
  `docs/product/next-steps.md`, `docs/versions/README.md`, current version
  README/specification, change blocks in order, pending new-features,
  `docs/development/agent-docs-guide.md`, then relevant guide/API/contracts;
- product/coordination and implementation roles;
- claim work through `Owner`/`Claimed by` in `next-steps.md` when parallel
  work is possible;
- proposal → approved feature → implementation → immutable block lifecycle;
- dated handoffs in `docs/requests/` for external operations;
- update next-steps/project-status/docs index/root README in the same commit
  when status changes;
- no secrets/personal data in the repository;
- production/external/release actions require recorded owner approval;
- specification/approved decisions prevail over informal instructions; open
  product decisions belong to the owner;
- nothing is done without running tests/evaluation/link check as applicable.

`.assistant/README.md` remains only a short pointer to canonical paths:
docs index, next steps, project status, versions, proposals, requests,
user guide, API, development guide, and `AGENTS.md`. No parallel inbox or
duplicate source of truth.

## 9. Examples and link checking

- Create `examples/README.md` and `examples/basic-direct-answer.mjs`.
  The example uses fictitious data, no model key, aliases/keywords, a direct
  answer, `updateBase`, and stats. It must run with `node examples/basic-direct-answer.mjs`.
- Examples are excluded from the npm tarball.
- Create `scripts/check-doc-links.mjs`: scan Markdown files, extract relative
  links/images, ignore `http(s)`, anchors, and absolute site links, verify
  target files exist, print broken links with source file, and exit non-zero
  on failure.
- Add `npm run check:docs` and run it in CI with tests/evaluation.
- CI remains secret-free and publishes nothing. Publish workflow remains
  Trusted Publisher/OIDC with provenance and no token.

## 10. Package boundary

- Do not change package `name`, `version`, runtime code, public API, or
  retrieval behavior.
- Update `package.json` `files` only for the moved design assets and keep the
  tarball consumer-only: source including types, both READMEs, `LICENSE`,
  logo, banner, and `package.json`.
- Add `check:docs` script. Keep runtime dependencies empty.
- Verify with `npm pack --dry-run` that docs, examples, tests, fixtures,
  scripts, proposals, versions, plans, requests, archive, and agent files are
  not in the tarball.
- Do not publish a new npm version in this step. The repository structure can
  move ahead of the published `0.2.0` tarball; the next approved release will
  pick up the new asset paths.

## 11. Implementation order

1. Survey files/references and record the link map.
2. Create product, proposals, versions, development, architecture, contracts,
   design, plans, requests, and archive skeletons with real index/rule files.
3. Move historical RM specifications/blocks/decision to the standard mapping.
4. Write frozen v0.1/v0.2 specifications and v0.3 in-development
   specification; write version READMEs and `docs/versions/README.md`.
5. Move/split the complete guide into user-guide/API/development/
   architecture/contracts; move design assets.
6. Write product overview/product/milestones/next-steps/project-status.
7. Rewrite docs index, root READMEs, `AGENTS.md`, and `.assistant/README.md`.
8. Add examples and doc-link checker; wire CI.
9. Update every internal reference; remove `docs/guide/`, top-level
   `docs/changes/`, `docs/decisions/`, and `docs/design/assets/` only after their
   content has a canonical new home.
10. Run full verification, update next-steps/project-status, create the v0.3
    immutable change block, and mark the feature implemented.

Commit in separate blocks by subject if practical: survey/product/versions,
guide split, indexes/agent rules, examples/link checker, final status/block.
Do not mix runtime code changes into the migration.

## 12. Verification and acceptance criteria

Run and record:

```bash
npm test
npm run evaluate
npm run check:docs
node examples/basic-direct-answer.mjs
npm pack --dry-run
git diff --check
```

This proposal is done only when all of the following are true:

- Target structure in section 2 exists; `docs/guide/`, top-level
  `docs/changes/`, `docs/decisions/`, and `docs/design/assets/` no longer exist.
- `docs/index.md` and `docs/README.md` satisfy section 8.1.
- Product overview/product/milestones/next-steps/project-status exist with
  real content; next-steps is the only active pending list and project-status
  is derived.
- Proposals, versions, plans, requests, and archive rules/templates exist.
- v0.1 and v0.2 specifications are frozen; v0.3 specification is in
  development and invents no product scope/release date.
- Historical RM-001 to RM-005 material is mapped exactly as section 4.2,
  facts preserved, legacy IDs traceable, blocks immutable after migration.
- Complete guide content is preserved across user-guide/API/development/
  architecture/contracts, with guide home, previous/next navigation, and no
  stub/placeholder/duplicated specification prose.
- `docs/development/agent-docs-guide.md` is adapted to ragmotor and defines
  the full maintenance process.
- Root READMEs follow gateway/visual/language rules and reach guide,
  specification, changes, and features in at most two clicks.
- `AGENTS.md` and `.assistant/README.md` point only to canonical standard
  paths and define roles, claiming, handoffs, approvals, and maintenance.
- Examples run locally with fictitious data and no key.
- Doc-link checker passes and is wired into CI; no broken internal links.
- Tests and evaluation gates still pass; runtime behavior/API unchanged.
- `npm pack --dry-run` remains consumer-only with new design asset paths.
- Package version remains `0.2.0`; nothing is published, unpublished,
  deprecated, or retagged.
- No secret, token, password, personal data, private base, or private question
  was added.
- v0.3 change block `0001-project-structure-standardization.md` records the
  survey/link map summary, mapping, files moved/created, verification results,
  known limits, and immutability note.

## 13. Out of scope

- Runtime/API/retrieval changes.
- Publishing a new npm version.
- Enabling GitHub Pages or any external service.
- Translating the whole user guide to pt-BR.
- Importing Inteligenda product content, SaaS demo/verification folders, or
  project-specific folders that do not apply to a library.
- Deleting historical facts to make the tree look clean.
