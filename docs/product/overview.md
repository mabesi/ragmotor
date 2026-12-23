# ragmotor Overview

- **Status:** current
- **Last reviewed:** 2026-12-23
- **Current released version:** `0.4.0`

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

Version `0.4.0` is the current published release on npm. It includes RM-004 local-first retrieval (BM25F-style ranking, light Portuguese stemming, aliases/keywords, margin-based direct answers, `updateBase`, retrieval configuration, optional diagnostics, TypeScript declarations), RM-006 additive behaviors (official `evidence` on every result, truncation protection, level-aware no-answer suggestions, model evidence/prompt refinements, 230-case real-battery evaluation), and RM-008 (final clean-output gate, coherent composition with contradiction/closing checks, weak-evidence clarification, quota/provider separation, no absolute promises from composition, and level-aware answer depth recorded as `result.level`).

v0.5 is in development with RM-010: a hard zero-backstage final gate, evaluation leak counters, a pure host-owned context contract with updated `contextSummary`, sustainable non-repeating offers, 20–25 word composed parts, and level-aware direction to host-supplied deeper material. No npm release or package version bump is approved; package version remains `0.4.0`.

## Where to go next

- User guide: [docs/user-guide/README.md](../user-guide/README.md)
- Frozen v0.4 specification: [docs/versions/v0.4/specification.md](../versions/v0.4/specification.md)
- Released v0.4 version page: [docs/versions/v0.4/README.md](../versions/v0.4/README.md)
- v0.5 in development: [docs/versions/v0.5/README.md](../versions/v0.5/README.md)
- Canonical backlog: [docs/product/next-steps.md](next-steps.md)
- Project status snapshot: [docs/product/project-status.md](project-status.md)
