# Agent Instructions

## Read-first order

Before changing anything, read in this order:

1. `AGENTS.md`
2. `docs/README.md`
3. `docs/requests/` for the active request
4. `docs/decisions/`
5. `docs/changes/` for related completed steps
6. `docs/guide/README.md` and the relevant guide chapters
7. the source and tests being changed

## Roles

- **Product and coordination:** owns the request, scope, owner decisions, acceptance criteria, and approval to release. Requests are written before implementation; change records are written after implementation.
- **Implementation:** implements the approved request, adds tests, runs the evaluation, updates the documentation and change record, and reports actual results without weakening gates.

## Working rules

- **Proposal before work.** A change starts from a request under `docs/requests/` with a clear objective, specification, acceptance criteria, and out-of-scope section.
- **Change record after work.** Every completed request gets a record under `docs/changes/` with what landed, files changed, tests actually run, evaluation results when relevant, and known limits.
- **Documentation language.** Requests, decisions, change records, agent instructions, code comments, and test descriptions are written in English. `README.pt-BR.md` is the only translated documentation file. Portuguese language data and Portuguese examples remain Portuguese because they are product data, not documentation prose.
- **No secrets.** Never add tokens, API keys, passwords, private base content, or personal data to code, tests, fixtures, documentation, or change records. The host owns the model key; the motor keeps it in memory only.
- **No release without recorded owner approval.** Do not change the package version, publish to npm, or create a production release without a recorded owner-approved request. Publication uses the Trusted Publisher workflow and OIDC; never add an npm token.
- **Evidence before completion.** Nothing is done until tests and evaluation have actually run. Record real command output and metrics; do not claim results that were not observed. Do not weaken or delete tests or evaluation gates to make a change pass.
- **Product constraints.** ragmotor is a pure engine: no knowledge base, no admin panel, no conversation or unanswered-question storage, no vector database, no embeddings, no third-party search runtime dependency, and no intermediate LLM call for query expansion or relevance judging.
- **Backward compatibility.** Preserve existing public behavior unless a request explicitly adds an optional field or method.
- **Documentation in English.** Keep this rule when adding files under `docs/`.
