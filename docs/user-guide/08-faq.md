# 08 — FAQ

**What you will accomplish:** get concise answers to common design and integration questions.

## Why no embeddings?

ragmotor is a pure, dependency-free lexical engine. Embeddings would require an embedding model or service, add runtime cost and latency before local answering, and conflict with the no-embeddings product constraint. BM25F with stemming, aliases, keywords, and recognition layers is deterministic and sufficient for the measured fixture.

## Why no vector database?

The base is supplied in memory by the host. A vector database would add native or large dependencies, persistence/operations, and a second retrieval system without improving the product constraints. The index is rebuilt in memory only on `createRagMotor` and `updateBase`.

## When is the model called?

Only after local rules fail: no exact question/alias, no safe direct QA, no safe direct chunk, no combined local answer. It receives capped, de-duplicated, rank-ordered evidence, never the whole base. There is no intermediate model call for query expansion or relevance judging.

## How do I raise the local answer rate safely?

- Improve base quality: clear questions, real aliases, discriminative keywords, concrete topics.
- Add aliases for paraphrases users actually ask.
- Provide the last 6–8 interactions plus a short summary with topic changes marked; the motor returns `result.contextSummary` for the host to send back.
- Measure with `npm run evaluate` and keep the margin rule; do not lower thresholds blindly.

## How do aliases differ from synonyms and keywords?

- **Owner synonyms** map alternative words to a product term globally (recognition layer, weight `0.98`).
- **Aliases** are alternative ways to ask a specific QA item or document/chunk, indexed as a high-weight question-like field.
- **Keywords** are discriminative terms for a specific item, indexed between question/aliases and answer/body; they are not prose and do not become answer text.

## How large can a base be?

The index is in memory and built from the host base. There is no fixed hard cap in code; practical size depends on host memory and the cost of `createRagMotor`/`updateBase`. Keep ids stable and refresh with `updateBase` when content changes.

## What must the host still build?

- content storage and publishing pipeline;
- UI rendering and link handling;
- unanswered-question storage and review workflow;
- rate limiting and visitor-safe error display;
- model key management and provider account;
- host-specific evaluation sets and privacy policy;
- release approval and npm publication workflow.

## Does the motor store conversations or questions?

No. The motor is pure and in-memory. Conversation context is supplied per call by the host (last 6–8 interactions plus a short summary); the motor returns an updated summary and stores nothing. Unanswered questions are returned to the host, which decides whether to store them.

## Can I use it without a model?

Yes. Omit `config.model`. Local direct/combined answers work, and unresolved questions return `semResposta: true` with evidence, meaningful suggestions, options, topics, nearby questions, and contact.

## How do I know whether a model no-answer had evidence in the base?

Read `result.evidence`: `hasEvidence` is a boolean, `strength` is `none`, `weak`, or `strong`, `candidateCount` is the retrieved candidate count, and `weightedCoverage` is the top candidate coverage. Use it for model fallback or rotation decisions without enabling `retrieval.debug`.

## How do typed relations prevent wrong direct answers?

Synonyms and aliases may carry `{ text, type, confidence }`. `equivalent`, `morphological`, `abbreviation`, and `spelling_variant` may sustain a direct answer when the remaining evidence suffices. `related`, `broader`, `narrower`, and `opposite` only retrieve candidates and never authorize direct answers on their own; `opposite` is never equivalence. Untyped strings keep legacy `equivalent` confidence `1` behavior. See [API reference](../api/reference.md#typed-relations).

## How are compound expressions handled?

Host-curated `expressions` (config, terms, or base) and conservative automatic candidates (multiword keywords, chunk titles/themes without stopwords, common cue patterns) are recognized as contiguous multiword units during indexing and querying, e.g. `segunda via`, `dar baixa`, `não consigo acessar`, `deixar de pagar`. The unit carries its own match/IDF signal; loose tokens remain available for typo recovery. Domain expressions stay host-curated. See [API reference](../api/reference.md#compound-expressions).

## What happens with a tie between similar words?

The motor returns the closest options for the host to ask, without guessing a topic (`needsClarification: true` when tied).

## Are there runtime dependencies?

No. `dependencies` is empty. Node.js `>=18` is required.

---

[Previous: ← 07 — Migration and versioning](./07-migration-and-versioning.md) | [Next: Guide home](./README.md)
