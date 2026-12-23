# Decision: Local-First Retrieval and English Documentation

- **Status:** archived (historical; incorporated into the v0.2 specification)
- **Historical note:** Historical decision only. Current canonical specification: [v0.2 specification](../../versions/v0.2/specification.md).


Date: 2026-12-22
Status: accepted

## Decision

ragmotor uses deterministic, local lexical retrieval first:

- field-weighted BM25F-style ranking over QA items and chunks;
- one shared Portuguese analysis pipeline with a conservative light stemmer;
- owner synonyms and product terms as the first recognition layer;
- evidence strength and margin over competing items before any direct answer;
- optional model fallback only after local retrieval and decision rules fail to produce a safe answer;
- English documentation, requests, decisions, change records, and test descriptions, with `README.pt-BR.md` as the only translated documentation file;
- a complete English user/developer guide under `docs/guide/` (index plus twelve chapters), linked from both READMEs and excluded from the npm tarball;
- the standardized repository and npm package layout described in RM-004.

No embeddings, no vector database, no third-party search runtime dependency, and no intermediate LLM call for query expansion, intent classification, or relevance judging are added. Runtime dependencies remain empty.

## Context

The engine must answer most FAQ-style questions locally, quickly, and without spending model quota, while keeping false direct answers rare. The host owns the base, product terms, synonyms, term context, writing rules, contact information, and model key. The motor stays pure and in-memory.

A repeatable retrieval evaluation fixture and harness were added so ranking and direct-answer rules are tuned against measured evidence rather than intuition.

## Alternatives considered

- **Third-party lexical search package** (for example MiniSearch, Lunr, FlexSearch, or Orama): rejected because it would add a runtime dependency, a second tokenization/ranking model, and language behavior that would need to be bridged with ragmotor's Portuguese analysis and recognition layers. The required BM25F-style ranker is small, deterministic, and fits in the existing pure-engine design.
- **In-memory vector index**: rejected because it requires an embedding model or embedding service, adds runtime cost and model calls before local answering, and conflicts with the no-embeddings constraint. Lexical BM25F with stemming, aliases, and keywords is sufficient for the measured fixture and keeps the package dependency-free.
- **Embedded vector database**: rejected because it adds native or large runtime dependencies, persistence concerns, and operational weight for a pure in-memory motor that receives the base from the host.
- **LLM query expansion**: rejected because it adds an intermediate model call before local retrieval, increases latency and cost, and makes direct-answer decisions non-deterministic. The model remains the last layer, after local retrieval and decision rules fail.
- **Keeping Portuguese documentation**: rejected in favor of one English documentation set for consistency with the owner's standardized projects, while preserving `README.pt-BR.md` as the single translated entry point and keeping Portuguese language data as product data.

## Consequences

- Retrieval quality is measured by `npm run evaluate` with baseline and final metrics recorded in `docs/changes/RM-004.md`.
- Ranking weights, thresholds, and margin defaults are documented in `docs/guide/03-recognition-and-retrieval.md` and `docs/guide/04-direct-answers-and-decisions.md` and can only be tuned against the fixture with recorded justification.
- The npm tarball contains only consumer files (`src/`, both READMEs, `LICENSE`, and the two brand assets); tests, fixtures, scripts, requests, decisions, change records, agent files, and workflows are excluded.
- New retrieval features must keep the public API backward compatible unless a request explicitly adds an optional field or method.
