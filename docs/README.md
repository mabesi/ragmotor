# Project Control

This repository uses a small, explicit project-control layout:

- `docs/guide/` — complete English guide for integrating, operating, and tuning ragmotor. Start at `docs/guide/README.md`.
- `docs/requests/` — requests written before work starts. Naming: `RM-NNN-short-english-slug.md` (for example `RM-004-local-first-retrieval.md`). Each request states its objective, specification, acceptance criteria, and out-of-scope items.
- `docs/changes/` — records written after work completes. Naming: `RM-NNN.md`, matching the request. A change record lists what landed, files changed, tests and evaluation actually run, results, and known limits.
- `docs/decisions/` — durable decisions with context, alternatives considered, and consequences. Naming: `YYYY-MM-DD-short-english-slug.md`.

## Request status values

Requests use an explicit `Status:` line with one of these values:

- `proposed` — written for review, not approved yet.
- `approved` — owner approved; implementation may start.
- `in-progress` — implementation started.
- `blocked` — waiting on an external decision, credential, or dependency.
- `done` — implementation, tests, evaluation, documentation, and change record are complete.
- `superseded` — replaced by a newer request or decision.

## Documentation language

Documentation, requests, decisions, change records, agent instructions, code comments, and test descriptions are written in English. `README.pt-BR.md` is the only translated documentation file.

Portuguese language data remains Portuguese where it is product data: stopwords, abbreviations, general Portuguese vocabulary, stemming rules, Portuguese examples, and host-facing Portuguese answer text. That data is not documentation prose and is not translated merely to standardize the repository.

## Roles and evidence

- Product/coordination writes requests and approves scope and releases.
- Implementation executes the approved request and records evidence after tests and evaluation actually run.
- Do not publish a new npm version or create a production release without recorded owner approval.
- Never put secrets, tokens, private base content, or personal data in the repository.
