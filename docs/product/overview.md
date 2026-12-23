# ragmotor Overview

- **Status:** current
- **Last reviewed:** 2026-12-23
- **Current released version:** `0.2.0`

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

Version `0.2.0` is the current published release on npm, containing the RM-004 local-first retrieval work: BM25F-style ranking, light Portuguese stemming, aliases/keywords, margin-based direct answers, `updateBase`, retrieval configuration, optional diagnostics, TypeScript declarations, and the complete documentation set.

## Where to go next

- User guide: [docs/user-guide/README.md](../user-guide/README.md)
- Frozen v0.2 specification: [docs/versions/v0.2/specification.md](../versions/v0.2/specification.md)
- Current development version: [docs/versions/v0.3/README.md](../versions/v0.3/README.md)
- Canonical backlog: [docs/product/next-steps.md](next-steps.md)
- Project status snapshot: [docs/product/project-status.md](project-status.md)
