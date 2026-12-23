# 0003 — Official Evidence Signal, Clean Output and Real-Battery Evaluation

- **Version:** v0.3
- **Block:** 0003
- **Status:** done
- **Legacy ID:** RM-006
- **Immutability:** immutable after landing; corrections require a new block or version.

## What landed

- **Official evidence signal:** every `ask()` result now includes `evidence` with `hasEvidence`, `strength` (`none`/`weak`/`strong`), `candidateCount`, and `weightedCoverage`. Strong evidence requires a discriminative matched term (generic words such as price/account alone do not qualify) and sufficient weighted coverage; hosts can make model/rotation decisions without `retrieval.debug`. Diagnostics remain internal/debug-only and additive.
- **Clean visitor output:** `sanitizeText` strips internal candidate/item identifiers (`qa:faq-19`, known base ids), known document-title prefixes, internal labels (`Documento:`, `Pergunta:`, etc.), and “the base says / according to the base / a base diz” meta phrases; raw routes, Markdown markers, HTML, and raw URLs remain removed; links stay separate structured data. If cleaning empties an answer, the motor returns a no-answer result instead of leaking internals.
- **Direct and combined selection:** direct QA/chunk require discriminative evidence; combined answers parse clearly asked parts, require each pick to cover one part and contribute a unique term, and reject partial/neighbouring stitching.
- **No-answer suggestions:** meaningful questions/topics in `suggestions`, level-aware ordering/filtering for lay vs technical questions, asked-topic exclusion, word suggestions only for strong similarity matches present in base/product vocabulary, and host-customisable text via `noAnswerText`/`noAnswerMessage`/`messages.noAnswer` (config or per-ask option). Default polite text remains backward compatible.
- **Truncation protection:** model output must end in a complete sentence. Cut trailing fragments are trimmed to the last complete sentence; output without any complete sentence returns a standardized temporary error and never delivers cut text or a partial word.
- **Model evidence and prompt:** evidence remains capped, de-duplicated, and rank-ordered, with fallback to top-ranked candidates when coverage is below the floor (instead of unrelated first base items); prompt rules clarify existing versus planned status and reserve `SEM_RESPOSTA` for truly unsupported questions.
- **Real-battery evaluation:** fixture extended from 182 to 230 cases with synthetic Nimbus real-battery categories (purpose, price, mobile-only, selling/store, privacy, WhatsApp comparison, permissions, authentication/scopes, MCP/API, encryption, limits, moderation, export/retention, future vs existing, off-topic, badly written, truncation, model-evidence). Harness reports local answer rate, model route/call rates, false direct rate, false no-answer with strong evidence, leaked-internal count, truncated count, missing-evidence count, and gates zero leaks/truncation/false direct/missing evidence plus improvement of false no-answer over the recorded baseline.

## Files changed

- `src/engine.js` — official evidence on every result, clean-output options, truncation handling, custom no-answer text/level, top-candidate model evidence fallback.
- `src/retrieval/evidence.js` (new) — generic-vocabulary guard and evidence strength computation.
- `src/sanitize.js` — internal identifier/title/meta-phrase stripping.
- `src/direct.js` — discriminative evidence requirement, part-aware combined selection, empty-clean fallback, sanitize options.
- `src/no-answer.js` — meaningful/level-aware suggestions, asked-topic exclusion, strong base/product word suggestions, custom text.
- `src/model/prompt.js` — truncation repair helper and clarified model rules.
- `src/retrieval/index.js` — bounded context boost raised from max `0.8` to max `1.8` so retained context disambiguates expanded real-battery bases; `src/retrieval/stemmer.js` — strip final `-e` for tokens of length >= 5 (e.g., `vende`/`vender`); both documented behavior adjustments validated by the fixture.
- `scripts/evaluate-retrieval.mjs` — real-battery metrics, truncation/leak/evidence gates, mock model evidence behavior, baseline false-no-answer comparison.
- `tests/fixtures/retrieval-cases.json` — extended synthetic base/cases (230 cases); existing expectations adjusted where new synthetic items created near-duplicates or duplicates (documented below).
- `tests/rm006.test.js` (new) — evidence, clean output, combined selection, suggestions/custom text, truncation, prompt, and model-evidence tests.
- `tests/model.test.js` — clean-output mock response now ends with a complete sentence.
- Docs: `docs/user-guide/03-direct-answers-and-decisions.md`, `04-model-providers.md`, `06-errors-and-troubleshooting.md`, `docs/api/reference.md`, `docs/development/evaluation-and-tuning.md`, `docs/architecture/retrieval-engine.md`, `docs/contracts/model-provider-contract.md`, `docs/versions/v0.3/README.md`, `docs/versions/v0.3/specification.md`, `docs/product/milestones-and-deliveries.md`, `docs/product/next-steps.md`, `docs/product/project-status.md`, `src/index.d.ts`; RM-006 moved to `docs/versions/v0.3/new-features/0003-official-evidence-clean-output.md`.

## Fixture evolution (same 230 cases for baseline and final)

- Synthetic Nimbus real-battery QA items (`rb-*`) were added for purpose, price, mobile-only, selling/store, privacy, WhatsApp comparison, permissions, authentication/scopes, MCP/API, encryption, limits, moderation, export/retention, future-vs-existing, and mobile app.
- Existing expectations adjusted only where the expanded synthetic base objectively changed the case:
  - `case-136` (“como baixar os dados?”) is now near-ambiguous with new `rb-export-retention` and remains in the near-duplicate category as a model-route case with acceptable ids including `rb-export-retention`; `q-export-report`/`q-data-retention` remain acceptable.
  - `case-144` (“quem pode remover membros”) accepts `chunk-7` or `rb-permissions` (new permissions item shares the same answer text; duplicate same-answer items do not block).
  - `rb-limits` question/aliases and `rb-privacy` alias were worded to avoid accidental generic collisions; `case-225` badly-written query is “os dado criptografado?”.
- New mock behavior: model-route cases with `mockRequiresExpectedEvidence` answer only when the expected item id appears in prompt evidence (models false no-answer when evidence misses); truncation cases use `mockModelText` with a complete first sentence plus cut tail.

## Evaluation baseline vs final

Baseline: previous 0.2.0 implementation at commit `263969e`, same 230-case fixture and harness, temporary detached worktree. Final: this block.

| Metric | Baseline (0.2.0) | Final (RM-006) | Gate |
| --- | ---: | ---: | --- |
| Recall@1 | 0.9543 | 0.9594 | — |
| Recall@3 | 0.9848 | 0.9848 | — |
| Recall@5 | 0.9898 | 0.9898 | >= 0.95 |
| MRR | 0.9700 | 0.9728 | >= 0.85 |
| Direct precision | 1.0000 | 1.0000 | >= 0.95 |
| Direct recall | 0.9824 | 0.9941 | — |
| False direct rate | 0.0000 | 0.0000 | <= 0 (zero false direct) |
| Local answer rate | 0.8883 | 0.8985 | >= 0.70 |
| Model route rate | 0.0696 | 0.0826 | — |
| Model-call rate | 0.2391 | 0.2304 | — |
| False no-answer with strong evidence | 6 | **1** | < 6 (improved vs baseline) |
| No-answer accuracy | 1.0000 | 1.0000 | >= 0.90 |
| Leaked internal count | 0 | **0** | <= 0 |
| Truncated count | 2 | **0** | <= 0 |
| Missing evidence count | 230 | **0** | <= 0 |
| Provider calls | 0 | 0 | <= 0 |
| Index build time (ms) | 38.41 | 21.96 | — |
| Query latency p50 (ms) | 0.386 | 0.448 | — |
| Query latency p95 (ms) | 18.796 | 19.391 | — |

Final gates: **PASS** (all gates). Baseline failed truncated count and missing evidence, and had 6 false no-answer-with-strong-evidence cases. One expected-direct case (`atendimento do suporte`) remains ambiguous and routes to no-answer/model; it accounts for the final false-no-answer count of 1.

## Tests and verification

- `npm test`: **58 tests, 58 pass, 0 fail** (44 existing + 14 RM-006 tests).
- `npm run evaluate`: **GATES: PASS**, 230 cases, zero provider calls.
- `docs` link/asset check: `npm run check:docs` → links OK and 2 legacy README asset copies byte-identical; `docs/assets/` legacy paths preserved.
- `node examples/basic-direct-answer.mjs`: exit 0; direct answer, `updateBase`, stats unchanged.
- `npm pack --dry-run`: `ragmotor@0.2.0`, 27 consumer files (including new `src/retrieval/evidence.js`); design assets at `docs/design/assets/`; no docs/tests/scripts/examples in tarball; runtime dependencies empty.
- `git diff --check`: exit 0.
- No npm publication, unpublish, deprecation, retag, or version bump occurred; package version remains `0.2.0`.

## Known limits

- One synthetic real-battery permission-related case remains ambiguous between two items and routes to no-answer/model; baseline had 6 false no-answer-with-evidence cases, final has 1.
- Generic-only phrasing (only generic product words without a discriminative term) intentionally cannot create strong evidence; hosts should provide discriminative terms/aliases for generic-only FAQ titles.
- Truncation repair only accepts text ending in terminal punctuation, or trims to the last complete sentence; an unpunctuated single sentence is treated as incomplete/temporary error per the no-cut-output rule.
- `NS-002`, `NS-003`, and `NS-004` remain active in `docs/product/next-steps.md`; v0.3 still has no npm release or version bump.

## Immutability note

This block is immutable after landing. Any correction must create the next numbered block under `docs/versions/v0.3/changes/` referencing this block, or a new version following `docs/versions/README.md`.
