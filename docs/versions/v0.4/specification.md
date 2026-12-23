# v0.4 Specification

- **Status:** frozen
- **Frozen date:** 2026-12-23
- **Supersedes:** v0.3
- **Released version:** `0.4.0`

> **Release note:** v0.4 is released as `ragmotor@0.4.0` through the Trusted Publisher workflow (OIDC + provenance). It contains the RM-008 clean output gate, coherent composition, weak-evidence clarification, quota/provider separation, no absolute promises from composition, and level-aware answers on top of the released `0.3.0` behavior.

## Inherited specification (from v0.3)

Version `0.3.0` was the prior published release. Its inherited behavior includes:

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
- `updateBase` atomic swap with failed-preparation rollback; `getStats` includes index facts.
- Model fallback receives capped, de-duplicated, rank-ordered evidence, never the whole base; no intermediate LLM call for expansion/judging; standardized errors (`quota`, `temporary`, `configuration`) with key redaction; truncation protection.
- Provider adapters: `openai`, `opencode-go`, `anthropic`, `google`/`gemini`, `openrouter`, `groq`, `mistral`, plus custom adapter.

## v0.4 delivered scope

- [0001 — Clean output, coherent composition, level-aware answers](new-features/0001-clean-output-coherence.md) — change block [0001](changes/0001-clean-output-coherence.md)
- **Final output gate:** strips internal ids/slugs/title prefixes/base mentions/empty placeholders, softens absolute promises, suppresses provider/quota mentions from visitor answers, and falls back to a welcoming no-answer when the gate would empty or expose internals.
- **Composition coherence:** combined answers require asked parts, deduplicate repeated closing sentences, reject contradictory facts, and fall back to the single best item when coherence fails.
- **Weak/off-topic evidence:** below `weakEvidenceCoverage` or without discriminative evidence, clarify or return a welcoming no-answer instead of answering a different subject.
- **Provider/quota errors:** remain engine events only (typed errors), never visitor answer content.
- **Level-aware answers:** question level is detected from vocabulary/specificity, recorded as `result.level` on results, and drives prompt framing (beginner: analogy + next step; advanced/technical: precision without beginner framing/analogies).
- **Evaluation:** fixture grows to 240 cases including RM-008 regression categories; gates include zero leaks/truncation/false direct, level accuracy, and direct precision/false no-answer reporting.
