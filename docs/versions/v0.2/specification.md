# v0.2 Specification

- **Status:** frozen
- **Frozen date:** 2026-12-23
- **Supersedes:** v0.1

## Scope

Release `0.2.0` contains the RM-004 local-first retrieval work on top of the v0.1 engine. It is a minor pre-1.0 release because it adds public API and behavior: aliases, keywords, `updateBase`, retrieval configuration, optional diagnostics, TypeScript declarations, BM25F-style local retrieval, light Portuguese stemming, and margin-based direct-answer decisions.

## Inherited behavior

All v0.1 behavior remains: pure in-memory engine, no runtime dependencies, host-owned base/terms/rules/key, clean output, standardized errors, recognition layers, no-answer output, provider adapters, and Trusted Publisher/OIDC publication.

## Local-first retrieval and decisions

- **Base additions:** QA items, documents, and chunks accept `aliases` (`alternativeQuestions`, `perguntasAlternativas`) and `keywords` (`palavrasChave`). Non-arrays ignored; non-strings/empties dropped; de-duplicated after normalization; caps 20 aliases and 30 keywords per item. Loose-document chunks inherit document aliases/keywords; pre-sliced chunk values win.
- **Shared analysis pipeline:** abbreviation expansion, accent removal, tokenization, stop-word removal, owner synonym/product-term resolution, surface token + conservative Portuguese light stem. Product terms, short tokens, and digit tokens are protected.
- **Index:** built once during `createRagMotor` and on `updateBase`; QA and chunks share one IDF corpus; fields, term frequencies, field lengths, document frequencies, average field lengths, inverted indexes, vocabulary, alias/keyword counts; memory only; deterministic for input order.
- **BM25F-style ranking:** field weights QA question 5.0, aliases 4.5, keywords 3.5, topic 2.0, answer 1.0; chunk title 3.0, aliases 4.0, keywords 3.5, body 1.0; `k1 = 1.2`, `b = 0.75`; smoothed IDF; match weights exact 1.00, owner synonym 0.98, stem 0.92, fuzzy at most 0.85 scaled by similarity; bounded phrase/proximity/context/topic bonuses.
- **Fuzzy expansion:** only when no exact/stem/synonym hit; vocabulary scan; max 3 expansions per term; threshold at least 0.78.
- **Direct decisions:** exact question/alias; direct QA; direct chunk; combined local answer; model; no-answer. Evidence/margin rules use weighted coverage, strong-field coverage, score floor, weak-fuzzy rejection, margin delta/ratio over the best non-duplicate competitor, and multi-part handling. Duplicate same-answer items do not block each other.
- **Combined answers:** multi-part questions only; 2–3 items; greedy IDF-weighted newly covered terms with redundancy penalty; every item contributes a discriminative term; union threshold.
- **Configuration defaults:** `directWeightedCoverage: 0.72`, `directMarginRatio: 1.09`, `directMarginDelta: 0.25`, `chunkWeightedCoverage: 0.75`, `combinedWeightedCoverage: 0.88`, `maxCandidates: 8`, `debug: false`, `minEvidenceFloor: 0.2`, `evidenceMinCoverage: 0.12`, `maxEvidenceChars: 6000`; invalid values throw `TypeError`.
- **Diagnostics:** absent by default; with `debug: true` adds route, top candidate ids/scores, weighted coverage, margin, matched-term kinds; never includes key, full base text, or visitor data beyond analyzed terms.
- **`updateBase`:** prepares/indexes new base before atomic swap; failed preparation keeps previous snapshot; preserves terms, synonyms, writing rules, contact, model, retrieval config; returns `getStats()`.
- **Stats:** keeps existing fields and adds `indexedRecordCount`, `vocabularySize`, `aliasCount`, `keywordCount`.
- **Model fallback:** only candidates above evidence floor, de-duplicated by item id and normalized answer/body, capped by `maxCandidates` and `maxEvidenceChars`, ordered by rank; bounded fallback when none passes; never the whole base; no intermediate LLM call for expansion/judging.
- **Evaluation:** synthetic fixture with 182 cases across 15 categories, mock model, zero provider calls, gates: Recall@5 >= 0.95, MRR >= 0.85, direct precision >= 0.95, false direct rate <= 0.02, local answer rate >= 0.70, no-answer accuracy >= 0.90.
- **Package:** `types` and `exports` with types/default, `sideEffects: false`, English keywords/homepage/bugs, `scripts.evaluate`, consumer-only tarball; runtime dependencies empty.
- **Standardized structure (RM-004):** English documentation/requests with `README.pt-BR.md` as the only translated documentation file; guide under `docs/guide/` at the time of v0.2; CI and Publish workflows.

## Archived decision incorporated

The v0.2 scope incorporates the decision formerly at `docs/archive/decisions/2026-12-22-local-first-retrieval-and-english-docs.md` (now archived at `docs/archive/decisions/`): local lexical retrieval first; no embeddings/vector database; no third-party search dependency; no LLM query expansion; English documentation with `README.pt-BR.md` as the only translated documentation file; standardized project structure. Alternatives rejected: third-party lexical search package, in-memory vector index, embedded vector database, LLM query expansion.

## Delivered features

- [0001 — Local-first retrieval and standardized structure](new-features/0001-local-first-retrieval.md)

## Change blocks

- [0001 — Local-first retrieval](changes/0001-local-first-retrieval.md)
- [0002 — Publish version 0.2.0](changes/0002-publish-version-0-2-0.md)

## Release

- Published version: `0.2.0`
- Tag: `v0.2.0` at commit `e771419b420abf5083c029aae396e7e5d9f1261a`
- Workflow run: https://github.com/mabesi/ragmotor/actions/runs/51233381286 (Trusted Publisher/OIDC, provenance, no npm token).
