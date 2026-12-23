# v0.1 Specification

- **Status:** frozen
- **Frozen date:** 2026-12-22
- **Supersedes:** —

## Scope

First published line of `ragmotor`, ending at version `0.1.1`. The package is a pure Node.js ESM RAG engine with no runtime dependencies. It receives a base, product terms/synonyms, term context, writing rules, and a model configuration from the host; it does not ship a knowledge base, panel, conversation storage, or unanswered-question storage.

## Core behavior

- In-memory QA items and loose documents; loose documents are sliced into topical chunks with title and theme; pre-sliced chunks are handled the same way.
- Normalization with accent removal, abbreviation expansion, and stop-word removal.
- Meaning-based search with whole-question topic, base-question weighting above answer, order/proximity scoring, and previous-context disambiguation.
- Direct answers without a model: similar base question, complete chunk, or organized combination of two or three items.
- Model fallback only when local rules fail, with writing rules, term context, level adaptation, and bounded recent context; no server-side conversation storage.
- Recognition layers: owner synonyms; sound/letter similarity including swapped syllables; model as final layer. Near-ties return options without guessing a topic.
- No-answer result (`semResposta: true`) with similar-word options, known topics, nearby questions, and contact as last resort.
- Clean output text plus separate `{ name, address }` links; raw markup, loose routes, and raw URLs are removed; sentences end cleanly.
- Standardized provider errors: `quota` (with wait time when reported), `temporary`, and `configuration`; key redacted and kept in memory only.
- Provider adapters with one interface: `openai`, `opencode-go`, `anthropic`, `google`/`gemini`, `openrouter`, `groq`, `mistral`, plus custom adapter.
- npm publication through GitHub Actions Trusted Publisher/OIDC with provenance and no npm token.

## Delivered features

- [0001 — RAG engine](new-features/0001-rag-engine.md)
- [0002 — Publish workflow](new-features/0002-publish-workflow.md)

## Change blocks

- [0001 — RAG engine](changes/0001-rag-engine.md)
- [0002 — Publish workflow](changes/0002-publish-workflow.md)
- [0003 — Publish version 0.1.1](changes/0003-publish-version-0-1-1.md)

## Release

- Published version: `0.1.1`
- Publication: `Publish` workflow run `51218693801` via `workflow_dispatch` (no tag created for this line).
