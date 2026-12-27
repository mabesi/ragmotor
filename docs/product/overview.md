# ragmotor Overview

- **Status:** current
- **Last reviewed:** 2026-12-27
- **Current released version:** `0.6.1`

ragmotor is a lightweight, dependency-free RAG engine for Node.js that answers questions from a knowledge base supplied by the host system. It performs meaning-based local lexical retrieval first and calls a language model only when local evidence is not enough.

## Who it serves

- Product teams that need fast, low-cost FAQ answers without spending model quota on every question.
- Host systems that already own their knowledge base, product terms, writing rules, and model credentials.
- Developers who need a pure ESM library with predictable behavior, typed errors, and no vector database or embedding service.

## Boundaries

**The host owns:** the knowledge base, product terms, synonyms, term context, writing rules, contact information, conversation context supplied per call, the model key, UI rendering, unanswered-question storage, rate limiting, and release approval.

**ragmotor owns:** in-memory base preparation and indexing, text analysis, recognition layers, BM25F-style local retrieval, local direct/combined decisions, optional model request assembly and provider call, output sanitization, standardized errors, warnings, and optional diagnostics.

The motor stores no conversations, no unanswered questions, no base files, and no model key on disk. It has no runtime dependencies and requires Node.js `>=18`.

## Current released version

Version `0.6.1` is the current published release on npm (patch fixing npm README metadata so the package page renders `README.md`). It includes RM-004 local-first retrieval (BM25F-style ranking, light Portuguese stemming, aliases/keywords, margin-based direct answers, `updateBase`, retrieval configuration, optional diagnostics, TypeScript declarations), RM-006 additive behaviors (official `evidence` on every result, truncation protection, level-aware no-answer suggestions, model evidence/prompt refinements, real-battery evaluation), RM-008 (clean-output gate, coherent composition, weak-evidence clarification, quota/provider separation, no absolute promises from composition, level-aware answer depth recorded as `result.level`), RM-010 (hard zero-backstage gate, evaluation leak counters, pure host-owned context contract with updated `contextSummary`, sustainable non-repeating offers, 20–25 word composed parts, and level-aware direction to host-supplied deeper material), and RM-012 (granular rejection diagnostics with real-flow reason codes, typed relations with confidence for aliases/synonyms, compound-expression recognition, a 290-case evaluation battery, and a full documentation audit). The RM-012 detail record remains at [docs/changes/RM-012-diagnostics-typed-relations-expressions.md](../changes/RM-012-diagnostics-typed-relations-expressions.md).

## Where to go next

- User guide: [docs/user-guide/README.md](../user-guide/README.md)
- Frozen v0.5 specification: [docs/versions/v0.5/specification.md](../versions/v0.5/specification.md)
- Released v0.5 version page: [docs/versions/v0.5/README.md](../versions/v0.5/README.md)
- Canonical backlog: [docs/product/next-steps.md](next-steps.md)
- Project status snapshot: [docs/product/project-status.md](project-status.md)
