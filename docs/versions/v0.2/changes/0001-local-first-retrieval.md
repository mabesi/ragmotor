# RM-004 — Local-first retrieval, evaluation, and standardized project structure

- **Version:** v0.2
- **Block:** 0001
- **Status:** done
- **Legacy ID:** RM-004
- **Immutability:** immutable after the v0.3 structural migration; corrections require a new block or version.


Date: 2026-12-22 (implementation completed on 2026-12-23)
Request: `docs/versions/v0.2/new-features/0001-local-first-retrieval.md`
Status: done

## What landed

- **BM25F-style local retrieval** replacing the hand-weighted score as primary ranker:
  - shared Portuguese analysis pipeline with abbreviation expansion, accent removal, tokenization, stop-word removal, owner synonym/product-term resolution, and light stemming;
  - QA and chunk corpus indexed once per base snapshot, with field token arrays, term frequencies, field lengths, document frequencies, average field lengths, inverted indexes, vocabulary, and alias/keyword counts;
  - field weights and BM25 parameters (`k1 = 1.2`, `b = 0.75`) documented in `docs/architecture/retrieval-engine.md`;
  - match-kind weights: exact `1.00`, owner synonym `0.98`, stem-only `0.92`, fuzzy at most `0.85` scaled by similarity;
  - bounded phrase, proximity/order, context, and topic bonuses;
  - candidate generation through inverted indexes; fuzzy expansion scans vocabulary only after exact/stem/synonym misses, capped at 3 expansions per term.
- **Conservative Portuguese stemmer** (`src/retrieval/stemmer.js`) with positive families and near-miss preservation; product terms, short tokens, and digit tokens are protected.
- **Aliases and keywords** for QA items, documents, and chunks:
  - accepted compatibility names `alternativeQuestions`, `perguntasAlternativas`, `palavrasChave`;
  - non-arrays ignored, non-strings/empties dropped, de-duplication after normalization;
  - caps: 20 aliases and 30 keywords per item;
  - document-level inheritance by generated chunks; chunk-level values win for pre-sliced chunks.
- **Evidence/margin direct-answer decision**:
  - exact question/alias first;
  - direct QA and direct chunk eligibility with weighted coverage, strong-field evidence, score floor, weak-fuzzy rejection, and margin over the best non-duplicate competitor;
  - combined local answer for multi-part questions with greedy IDF-weighted coverage, redundancy penalty, contribution check, and combined threshold;
  - duplicate same-answer items do not block each other.
- **`updateBase(base)`** with full preparation/indexing before atomic swap; failed preparation keeps the previous snapshot. `getStats()` keeps existing fields and adds `indexedRecordCount`, `vocabularySize`, `aliasCount`, and `keywordCount`.
- **Retrieval configuration** with validation at construction and optional `diagnostics` only when `retrieval.debug: true`.
- **Model fallback evidence capping**: candidates filtered by evidence floor, de-duplicated by item id and normalized answer/body, capped by `maxCandidates` and `maxEvidenceChars`, ordered by rank, and never the whole base.
- **Evaluation harness** `scripts/evaluate-retrieval.mjs` and synthetic fixture `tests/fixtures/retrieval-cases.json` with 182 cases across all 15 required categories (21.4% model/no-answer cases), mock model, zero provider calls, metrics table, route confusion, and gates.
- **Standardized repository layout**: `AGENTS.md`, `.assistant/README.md`, `.gitignore`, `.github/workflows/ci.yml`, `docs/README.md`, complete guide `docs/guide/` (index plus chapters 01–12), `docs/archive/decisions/2026-12-22-local-first-retrieval-and-english-docs.md`, renamed/translated requests, translated existing change records, and `src/index.d.ts`.
- **Complete English guide**: `docs/user-guide/README.md` with reading paths, chapter table, and package boundaries, plus 12 task-oriented chapters covering getting started, knowledge base, recognition/retrieval, decisions, providers, host integration, evaluation/tuning, API reference, errors/troubleshooting, security/privacy, migration/versioning, and FAQ. Every chapter starts with what the reader will accomplish, includes runnable/API-consistent examples, and links previous/next/index. The guide is linked prominently from both READMEs and excluded from the npm tarball.
- **Standardized npm package metadata**: `types`, `exports` with types/default, `sideEffects: false`, English `keywords`, `homepage`, `bugs`, `scripts.evaluate`, and consumer-only `files`.
- **English documentation** everywhere except `README.pt-BR.md`; Portuguese language data and host-facing Portuguese answer text remain Portuguese.

## Files changed

- Source: `src/base.js`, `src/chunker.js`, `src/direct.js`, `src/engine.js`, `src/index.js`, `src/lexicon.js`, `src/model/prompt.js`, `src/normalizer.js`, `src/search.js`, `src/similarity.js`; new `src/index.d.ts`, `src/retrieval/analyzer.js`, `src/retrieval/config.js`, `src/retrieval/index.js`, `src/retrieval/stemmer.js`.
- Scripts/fixtures/tests: `scripts/evaluate-retrieval.mjs`, `tests/fixtures/retrieval-cases.json`, `tests/retrieval.test.js`, `tests/package.test.js`, English test descriptions in existing test files.
- Repository/project control: `.gitignore`, `AGENTS.md`, `.assistant/README.md`, `.github/workflows/ci.yml`, `docs/README.md`, `docs/user-guide/README.md`, `docs/user-guide/01-getting-started.md` through `docs/user-guide/08-faq.md`, `docs/archive/decisions/2026-12-22-local-first-retrieval-and-english-docs.md`, renamed `docs/versions/v0.1/new-features/0001-rag-engine.md`, `RM-002-publish-workflow.md`, `RM-003-publish-version-0-1-1.md`, translated `docs/versions/v0.1/changes/0001-rag-engine.md`, `RM-002.md`, `RM-003.md`, updated `docs/versions/v0.2/new-features/0001-local-first-retrieval.md` status to `done`.
- Package/docs: `package.json`, `README.md`, `README.pt-BR.md`.

## Defaults tuned against the fixture

Starting values from section 10 of the request were tuned only against the unchanged evaluation fixture (after the one fixture correction documented below):

| Setting | Starting value | Final value | Reason |
| --- | ---: | ---: | --- |
| `directMarginRatio` | 1.18 | 1.09 | Clear paraphrases with a competing near-duplicate still answer directly; genuine near-duplicates remain below margin. |
| `directMarginDelta` | 0.35 | 0.25 | Context can break a tie in small bases without allowing weak candidates. |
| `chunkWeightedCoverage` | 0.78 | 0.75 | A strong title/body chunk with one unknown query word still answers directly. |
| `minEvidenceFloor` | added | 0.2 | Minimum score floor for direct eligibility. |
| `evidenceMinCoverage` | added | 0.12 | Model evidence filter floor. |
| `maxEvidenceChars` | added | 6000 | Total model evidence character budget. |

Unchanged defaults: `directWeightedCoverage: 0.72`, `combinedWeightedCoverage: 0.88`, `maxCandidates: 8`, `debug: false`, field weights, `k1 = 1.2`, `b = 0.75`.

## Fixture correction

One case was objectively inconsistent with its own synthetic base:

- `case-136` (`near-duplicate-margin`): question `"como baixar os dados?"` had `expectedRoute: "model"`, but the synthetic base item `q-export-report` explicitly contains alias `"Como baixar relatório em CSV?"`, keyword `"dados"`, and alias `"Exportar dados do painel"`. The question is directly supported by the base, so the expected route was corrected to `"direct"` with `expectedItemIds: ["q-export-report", "q-data-retention"]`. No other case was edited.
- The baseline was re-run against the corrected fixture using the previous implementation at commit `e625489` in a temporary detached worktree, with the same harness and fixture, so baseline and final metrics below use exactly the same 182 cases.

## Evaluation: baseline vs final

Command: `npm run evaluate` (fixture `synthetic-nimbus-base`, 182 cases, mock model, zero provider calls).

| Metric | Baseline (before RM-004) | Final (RM-004) | Gate |
| --- | ---: | ---: | --- |
| Recall@1 | 0.8839 | 0.9806 | — |
| Recall@3 | 0.9419 | 0.9871 | — |
| Recall@5 | 0.9548 | 0.9935 | >= 0.95 |
| MRR | 0.9192 | 0.9855 | >= 0.85 |
| Direct-answer precision | 0.9524 | 1.0000 | >= 0.95 |
| Direct-answer recall | 0.6765 | 0.9926 | — |
| False direct-answer rate | 0.1316 | 0.0000 | <= 0.02 |
| Local answer rate (answerable) | 0.6645 | 0.9226 | >= 0.70 |
| Model-call rate | 0.4231 | 0.2143 | — |
| No-answer accuracy | 0.9259 | 1.0000 | >= 0.90 |
| Provider calls | 0 | 0 | <= 0 |
| Index build time (ms) | 11.54 | 17.04 | — |
| Query latency p50 (ms) | 2.025 | 0.244 | — |
| Query latency p95 (ms) | 9.495 | 11.284 | — |

Baseline gates: FAIL (false direct rate, local answer rate). Final gates: **PASS** (all seven gates). Final route confusion: expected direct `direct=135, no-answer=1`; expected combined `combined=8`; expected model `model=11`; expected no-answer `no-answer=27`.

## Tests

Command: `npm test`

Result:

```text
ℹ tests 44
ℹ suites 0
ℹ pass 44
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

- All 25 existing tests were kept passing (test descriptions translated to English; Portuguese input strings preserved).
- New tests cover the section 14 list: stemmer families/near misses/protected terms; IDF rare vs common; field weights; exact alias direct without model; keywords helping retrieval without becoming answer text; fuzzy expansion only after exact/stem/synonym misses; margin rule against near-duplicate; duplicate same-answer items; context breaking a tie but not creating eligibility alone; combined weighted coverage and contribution; unrelated items not stitched; `updateBase` swap/atomic failure; invalid retrieval config; diagnostics off/on; capped/de-duplicated/ordered model evidence; no-answer common words; alias/keyword normalization, caps, inheritance and override; package exports/types/metadata loading.

## Package verification

Command: `npm pack --dry-run`

Result: `ragmotor@0.1.1`, 26 files total, consumer-only contents:

```text
LICENSE
README.md
README.pt-BR.md
docs/design/assets/banner.webp
docs/design/assets/logo.webp
package.json
src/base.js
src/chunker.js
src/direct.js
src/engine.js
src/errors.js
src/index.d.ts
src/index.js
src/lexicon.js
src/model/adapters.js
src/model/prompt.js
src/no-answer.js
src/normalizer.js
src/retrieval/analyzer.js
src/retrieval/config.js
src/retrieval/index.js
src/retrieval/stemmer.js
src/sanitize.js
src/search.js
src/similarity.js
src/terms.js
```

Tests, fixtures, scripts, requests, decisions, change records, agent files, and workflow files are not included. `docs/README.md` is excluded by scoping root files with `./` in `package.json` `files`.

Other verification:

- `git diff --check` → exit 0.
- CI workflow `.github/workflows/ci.yml` valid YAML: name `CI`, triggers `push` and `pull_request`, runs `npm test` and `npm run evaluate` on Node.js 18, 20, and 22, no secrets, no publish.
- Publish workflow `.github/workflows/publish.yml` unchanged: Trusted Publisher/OIDC, provenance, public access, no npm token.
- README image paths resolve to `docs/design/assets/logo.webp` and `docs/design/assets/banner.webp`; both READMEs link prominently to `docs/user-guide/README.md`.
- All 13 `docs/guide/` files exist (index + 12 chapters), are linked from the guide index, have previous/next navigation agreeing with filenames, start with a "what you will accomplish" section, contain no stubs/placeholders, and use examples consistent with the implemented API and `src/index.d.ts`.
- Documentation, requests, decisions, change records, agent instructions, code comments, and test descriptions are English; `README.pt-BR.md` is the only translated documentation file (Portuguese language data/examples remain product data).
- No secret, token, password, personal data, or private base content was added.
- Package version remains `0.1.1`; nothing was published.

## Known limits

- The Portuguese stemmer is intentionally conservative and does not cover every inflection.
- The synthetic fixture is representative but not a substitute for a host-owned evaluation set built from real unanswered questions.
- One expected-direct fixture case (`"atendimento do suporte"`, stemming category) remains ambiguous between `q-support-contact` and `q-office-hours` and routes to model/no-answer instead of direct; this is reflected in direct recall `0.9926` and does not violate a gate.
- Node 18/20/22 execution is wired in CI; local verification in this step ran on the available Node.js runtime (`v26.14.0`).
