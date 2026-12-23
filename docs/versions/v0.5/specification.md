# v0.5 Specification

- **Status:** frozen
- **Frozen date:** 2026-12-23
- **Supersedes:** v0.4
- **Released version:** `0.5.0`

> **Release note:** v0.5 is released as `ragmotor@0.5.0` through the Trusted Publisher workflow (OIDC + provenance). It contains RM-010 zero-backstage output, leak counters, pure context contract, sustainable offers, composed message sizing, and level-aware direction on top of the released `0.4.0` behavior.

## Inherited specification (from v0.4)

Version `0.4.0` was the prior published release. Its inherited behavior includes:

- Pure Node.js ESM engine, Node.js `>=18`, no runtime dependencies, no knowledge base/panel/conversation storage.
- Host owns base, product terms, synonyms, term context, writing rules, contact, model key, UI, unanswered-question storage, rate limiting, and release approval.
- Recognition layers: owner synonym/product term; sound/letter similarity including swapped syllables; model last; near-ties return options without guessing.
- Shared Portuguese analysis pipeline with abbreviation expansion, accent removal, tokenization, stop-word removal, conservative light stemming (including final `-e` removal for tokens of length >= 5), protected product terms/short tokens/digit tokens.
- In-memory index built at `createRagMotor` and `updateBase`; QA and chunks share one IDF corpus; deterministic; memory only.
- BM25F-style ranking: QA weights question 5.0, aliases 4.5, keywords 3.5, topic 2.0, answer 1.0; chunk weights title 3.0, aliases 4.0, keywords 3.5, body 1.0; `k1 = 1.2`, `b = 0.75`; smoothed IDF; match weights exact 1.00, synonym 0.98, stem 0.92, fuzzy <= 0.85; bounded phrase/proximity/context (max 1.8)/topic bonuses; fuzzy expansion only after exact/stem/synonym misses, max 3 per term.
- Aliases/keywords caps: 20 aliases, 30 keywords per item; normalization/deduplication; loose-document inheritance; pre-sliced chunk override.
- Direct decision order: exact question/alias, direct QA, direct chunk, combined local answer, model, no-answer. Evidence/margin rules use weighted coverage, strong-field coverage, score floor, weak-fuzzy rejection, margin delta/ratio over the best non-duplicate competitor, multi-part handling, and discriminative evidence.
- Retrieval defaults: `directWeightedCoverage: 0.72`, `directMarginRatio: 1.09`, `directMarginDelta: 0.25`, `chunkWeightedCoverage: 0.75`, `combinedWeightedCoverage: 0.88`, `maxCandidates: 8`, `debug: false`, `minEvidenceFloor: 0.2`, `evidenceMinCoverage: 0.12`, `maxEvidenceChars: 6000`, `weakEvidenceCoverage: 0.05`; invalid values throw `TypeError`.
- Official `evidence` on every result (`hasEvidence`, `strength`, `candidateCount`, `weightedCoverage`); diagnostics off by default and privacy-bounded when enabled.
- RM-008 final output gate, coherent composition, weak-evidence clarification, quota/provider separation, absolute-promise softening, and level-aware answers recorded as `result.level`.
- `updateBase` atomic swap with failed-preparation rollback; `getStats` includes index facts.
- Model fallback receives capped, de-duplicated, rank-ordered evidence, never the whole base; no intermediate LLM call for expansion/judging; standardized errors (`quota`, `temporary`, `configuration`) with key redaction; truncation protection.
- Provider adapters: `openai`, `opencode-go`, `anthropic`, `google`/`gemini`, `openrouter`, `groq`, `mistral`, plus custom adapter.
- Evaluation fixture: 240 cases with RM-008 regressions, leak/truncation/evidence/level gates.

## v0.5 delivered scope

- [0001 — Zero backstage gate and pure context contract](new-features/0001-zero-backstage-context.md) — change block [0001](changes/0001-zero-backstage-context.md)
- **Hard zero-backstage gate:** no direct, composed, or model answer ships with knowledge-base/FAQ/source/model/provider/quota mentions, internal ids, slugs, or raw/encoded links. The final text is cleaned/recomposed or falls back to the host's standard no-answer; quota/provider mentions always fall back to no-answer.
- **Leak counters in evaluation:** the 247-case fixture reports origin/backstage leaks, encoded/raw link leaks, repeated suggestion leaks, total leaks, and existing internal leak counts with zero-leak gates.
- **Pure context contract:** host supplies up to the last 8 interactions plus a short summary with topic changes marked; the engine uses it to disambiguate and sustain dialogue and returns an updated `contextSummary`/`summary` with topic, level, topic changes, recent suggestions, and last contact. The engine stores no conversation.
- **Only sustainable offers:** no-answer suggestions/topics/nearby questions come only from base-supported content; the same topic suggestion or contact direction is never repeated in sequence.
- **Message size:** composed/model parts split on sentence boundaries around 20–25 words on average; a genuinely long single sentence is kept intact. Results include `parts`.
- **Level with direction:** technical/advanced questions get a precise summary and a direction to host-supplied `deeperMaterial`; out-of-scope advanced questions return the summary plus direction without beginner framing.
