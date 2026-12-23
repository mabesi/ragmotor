# Agent Instructions

## Read-first order

1. `README.md` (and `README.pt-BR.md` when user-facing wording changes)
2. `docs/README.md`
3. `docs/product/next-steps.md`
4. `docs/versions/README.md`
5. current version `README.md` and `specification.md`
6. change blocks in order under `docs/versions/<version>/changes/`
7. pending approved features under `docs/versions/<version>/new-features/`
8. `docs/development/agent-docs-guide.md`
9. relevant user guide, API reference, architecture, and contracts

## Roles

- **Product/coordination (owner):** owns requests/proposals, scope, product decisions, acceptance criteria, and approval for releases and external operations.
- **Implementation:** executes approved work, claims items in `next-steps.md` when parallel work is possible, adds tests/evaluation, updates documentation, and records evidence.

## Lifecycle and claiming

- Proposal → approved feature → implementation → immutable change block.
- Unapproved proposals live in `docs/proposals/NNNN-name.md`. When implementation starts, move to `docs/versions/<version>/new-features/NNNN-name.md`, set status `in implementation`, and claim the matching `NS-XXX` item in `docs/product/next-steps.md` using `Owner`/`Claimed by`.
- On completion, set the feature status `implemented`, fill `Related block`, create the immutable block in `docs/versions/<version>/changes/NNNN-name.md`, and update version README, next-steps, project-status, docs index, and root README in the same final commit.
- `docs/product/next-steps.md` is the single canonical pending list. No README, milestone, plan, or guide may keep a parallel pending list. `docs/product/project-status.md` is derived only.
- Dated handoffs and external operations live in `docs/requests/YYYY-MM-DD-task-name.md` with the standard header and explicit approval state.

## Rules

- **Specification and approved decisions prevail** over informal instructions. Open product decisions belong to the owner.
- **No secrets or private data.** Never add tokens, API keys, passwords, private bases, customer questions, or personal data to code, tests, fixtures, docs, proposals, requests, versions, change blocks, or examples. The model key stays in memory only.
- **No release or external action without recorded owner approval.** Do not change package version, publish/unpublish/deprecate on npm, retag, enable GitHub Pages, or manage tokens without owner approval recorded in the repository. Publication uses Trusted Publisher/OIDC; never add an npm token.
- **Evidence before completion.** Nothing is done until tests, evaluation, doc-link check, example, package dry run, and `git diff --check` have actually run as applicable. Do not weaken tests or gates.
- **Language policy.** Folder/file structure and technical identifiers are English. English is canonical for documentation, agent-facing files, versions, proposals, plans, requests, and change blocks. `README.pt-BR.md` is the synchronized Portuguese user-facing README; do not create pt-BR variants for agent-facing files. Portuguese language data/examples remain Portuguese as product data.
- **Immutability.** Frozen specifications and completed change blocks are not edited after landing; corrections require a new block or version.
- **Link checking.** Every relative Markdown link/image must resolve; run `npm run check:docs`.
- **Package boundary.** Keep runtime dependencies empty and the npm tarball consumer-only (`src/` including types, both READMEs, `LICENSE`, design logo/banner, `package.json`). Examples, docs, tests, fixtures, scripts, proposals, versions, plans, requests, archive, agent files, and workflows stay out.
- **Pure engine.** No knowledge base, panel, conversation/unanswered storage, vector database, embeddings, third-party search runtime dependency, or intermediate LLM call for query expansion/intent/relevance judging.
