# v0.3 Specification

- **Status:** in development
- **Frozen date:** —
- **Supersedes:** v0.2

> **Scope note:** v0.3 currently contains documentation and repository-structure standardization only. No runtime or public API change is approved for v0.3, and no release date is set. This specification is a copy of the v0.2 specification with status `in development`; any future product scope requires a separate approved feature proposal.

## Inherited specification (from v0.2)

Version `0.2.0` is the current published release and contains the RM-004 local-first retrieval work. The inherited behavior is:

- Pure Node.js ESM engine, Node.js `>=18`, no runtime dependencies, no knowledge base/panel/conversation storage.
- Host owns base, product terms, synonyms, term context, writing rules, contact, model key, UI, unanswered-question storage, rate limiting, and release approval.
- Recognition layers: owner synonym/product term; sound/letter similarity including swapped syllables; model last; near-ties return options without guessing.
- Shared Portuguese analysis pipeline with abbreviation expansion, accent removal, tokenization, stop-word removal, and conservative light stemming; product terms, short tokens, and digit tokens protected.
- In-memory index built at `createRagMotor` and `updateBase`; QA and chunks share one IDF corpus; deterministic; memory only.
- BM25F-style ranking: QA weights question 5.0, aliases 4.5, keywords 3.5, topic 2.0, answer 1.0; chunk weights title 3.0, aliases 4.0, keywords 3.5, body 1.0; `k1 = 1.2`, `b = 0.75`; smoothed IDF; match weights exact 1.00, synonym 0.98, stem 0.92, fuzzy <= 0.85; bounded phrase/proximity/context/topic bonuses; fuzzy expansion only after exact/stem/synonym misses, max 3 per term.
- Aliases/keywords caps: 20 aliases, 30 keywords per item; normalization/deduplication; loose-document inheritance; pre-sliced chunk override.
- Direct decision order: exact question/alias, direct QA, direct chunk, combined local answer, model, no-answer. Evidence/margin rules use weighted coverage, strong-field coverage, score floor, weak-fuzzy rejection, margin delta/ratio over the best non-duplicate competitor, and multi-part handling.
- Retrieval defaults: `directWeightedCoverage: 0.72`, `directMarginRatio: 1.09`, `directMarginDelta: 0.25`, `chunkWeightedCoverage: 0.75`, `combinedWeightedCoverage: 0.88`, `maxCandidates: 8`, `debug: false`, `minEvidenceFloor: 0.2`, `evidenceMinCoverage: 0.12`, `maxEvidenceChars: 6000`; invalid values throw `TypeError`.
- `updateBase` atomic swap with failed-preparation rollback; `getStats` includes index facts; diagnostics off by default and privacy-bounded when enabled.
- Model fallback receives capped, de-duplicated, rank-ordered evidence, never the whole base; no intermediate LLM call for expansion/judging; standardized errors (`quota`, `temporary`, `configuration`) with key redaction.
- Evaluation fixture (182 cases, 15 categories), mock model, zero provider calls, gates: Recall@5 >= 0.95, MRR >= 0.85, direct precision >= 0.95, false direct rate <= 0.02, local answer rate >= 0.70, no-answer accuracy >= 0.90.
- Archived local-first decision incorporated: local lexical retrieval first; no embeddings/vector database/third-party search/LLM query expansion; English documentation with `README.pt-BR.md` as the only translated documentation file.
- Provider adapters: `openai`, `opencode-go`, `anthropic`, `google`/`gemini`, `openrouter`, `groq`, `mistral`, plus custom adapter.

## v0.3 delivered scope

- [0001 — Project structure standardization](new-features/0001-project-structure-standardization.md) — change block [0001](changes/0001-project-structure-standardization.md)
- [0002 — Preserve legacy npm README asset paths](new-features/0002-legacy-npm-readme-assets.md) — change block [0002](changes/0002-legacy-npm-readme-assets.md)
- Documentation/structure only: no npm publication, no package version change (`0.2.0` remains current), no runtime/API/retrieval change.
