# ragmotor Product Definition

- **Status:** current
- **Last reviewed:** 2026-12-23

## Positioning

ragmotor is a local-first, pure retrieval engine for FAQ-style questions. It answers from the host-provided base whenever local evidence is strong enough and reserves the model for genuinely new, poorly written, or cross-topic questions.

## Principles

1. **Direct answers first.** Most questions should be answered locally, with no model call and no quota spent.
2. **Evidence and restraint.** A high rank alone is not permission to answer directly; direct answers require evidence strength and margin over competing items.
3. **Pure engine.** No knowledge base, no admin panel, no conversation storage, no unanswered-question storage.
4. **No heavy RAG stack.** No vector database, no embedding service, no third-party search runtime dependency.
5. **Model last.** No intermediate model call for query expansion, intent classification, or relevance judging.
6. **Zero-backstage clean output.** Ready text plus separate links; no raw markup, loose routes, truncated sentences, or backstage/origin mentions, ids, slugs, or links.
7. **Standardized errors.** Quota, temporary failure, and configuration problems are typed for the host.
8. **Deterministic and testable.** Local retrieval and decisions are measured by a repeatable evaluation harness.

## Non-goals

- Shipping or hosting a knowledge base or content management UI.
- Storing conversations, questions, or unanswered-question queues.
- Providing a hosted model gateway or managing the host's model account.
- Vector search, embeddings, or semantic reranking with external models.
- Publishing releases without recorded owner approval.

## Host versus motor responsibilities

| Area | Host | ragmotor |
| --- | --- | --- |
| Knowledge base and product terms | Owns and supplies | Prepares and indexes in memory |
| Model key and provider account | Owns and supplies | Keeps in memory only; never persists/logs |
| Conversation context | Supplies last 6–8 interactions plus summary per call and owns storage | Uses it to disambiguate/sustain dialogue and returns an updated summary; never stores conversation |
| Unanswered questions | Decides whether/where to store | Returns `semResposta: true` |
| UI rendering and rate limiting | Owns | Returns clean text and separate links |
| Local retrieval and decisions | — | Owns |
| Model request/response and errors | Displays visitor-safe errors | Owns request assembly, call, redaction, typed errors |
| Release approval and npm publication | Owns and approves | Provides workflow and package |

## Local-first decision summary

The motor analyzes the question with compound-expression units and typed owner relations, resolves owner synonyms/product terms, scores QA items and chunks with BM25F-style field weighting, applies bounded phrase/proximity/context/topic bonuses, and then applies evidence and margin rules; debug-only diagnostics explain each rejection with real-flow reason codes without changing results. Only when local rules cannot produce a safe answer does it call the configured model with capped, de-duplicated, rank-ordered evidence. Otherwise it returns a no-answer result with base-sustainable options, topics, nearby questions, and contact, without repeating the previous suggestion/contact direction. Every final answer passes the zero-backstage gate; technical answers point to host-supplied deeper material.

## Related documents

- [Overview](overview.md)
- [Milestones and deliveries](milestones-and-deliveries.md)
- [Canonical next steps](next-steps.md)
- [v0.2 specification](../versions/v0.2/specification.md)
