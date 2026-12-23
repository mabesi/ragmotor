# 0001 — Zero Backstage Gate and Pure Context Contract

- **Version:** v0.5
- **Block:** 0001
- **Status:** done
- **Legacy ID:** RM-010
- **Immutability:** immutable after landing; corrections require a new block or version.

## What landed

- **Hard zero-backstage final gate:** final text on every route is sanitized and checked against backstage leaks (`base`, `FAQ`, sources, models/providers, quota, internal ids/slugs, raw and percent-encoded links). Origin/model mention prefixes are removed to recompose the useful answer; quota/provider mentions always fall back to the host standard no-answer; residual leaks drop the offending sentence or fall back to no-answer. The gate runs again after advanced direction is attached.
- **Leak counters in evaluation:** `scripts/evaluate-retrieval.mjs` reports backstage origin leaks, encoded/raw link leaks, repeated suggestion/contact leaks, total leak count, and the existing internal leak count; all have zero gates. The synthetic fixture grows from 240 to 247 cases with RM-010 regressions: origin direct/composed/model, slug leak, encoded link, repeated suggestion, and 8-interaction dialogue continuation with a summary.
- **Pure context contract:** host supplies up to the last 8 interactions plus a short summary with marked topic changes. Context boosts are recency-weighted and summary-aware for dialogue disambiguation; prompt context includes the last 8 interactions, marked topic changes, previously offered suggestions, and contact direction. Every result returns updated `contextSummary` (and `summary` alias) with `level`, `topic`, `previousTopic`, `topicChanged`, `topicChanges`, `recentTopics`, `lastSuggestions`, `lastContact`, and `interactionCount`. The engine stores no conversation.
- **Only sustainable offers / no repeats:** no-answer options use base vocabulary only; topics/nearby questions come from base-supported content; technical no-answer skips generic beginner offers; previous suggestions and contact direction from context/summary are excluded in sequence. A fallback support contact is not re-added when contact was suppressed.
- **Message size:** combined parts are chunked on sentence boundaries to average 20–25 words (including labels); long single sentences stay intact. Direct/model multi-sentence answers may also be split; results include `parts` and `text = parts.join('\n\n')`.
- **Level with direction:** `deeperMaterial` (also accepting `deeperMaterialLink`, `deepDive`, `advancedMaterial`, or `terms.deeperMaterial`) supplies host direction; base item links are a fallback. Advanced/technical answers get a precise summary plus `Para aprofundar: ...` and link when not already present; out-of-scope advanced/technical no-answer returns the context summary plus direction and skips generic topic/option suggestions, never beginner framing.
- **Compatibility:** `sanitizeText`, `containsAbsolutePromise`, `softenAbsolutePromises`, and `containsProviderOrQuotaMention` remain; new exports include `findBackstageLeaks`, `containsBackstageMention`, `removeBackstageSentences`, context/material helpers, and message-part helpers. Existing tests with mock model text mentioning “modelo” now pass through cleaning (provider mentions are removed) rather than leaking; the adapter test now asserts the cleaned answer.

## Files changed

- `src/sanitize.js` — zero-backstage leak detection/removal, expanded origin/FAQ/model/provider/encoded-link cleanup, dangling-punctuation cleanup.
- `src/engine.js` — hard final gate with recompose/fallback, post-direction gate, `parts`, updated `contextSummary`/`summary` on every result, effective `deeperMaterial`, weak-evidence unchanged.
- `src/context.js` (new) — pure context interaction/summary normalization, previous-offer extraction, updated summary with marked topic changes, deeper material normalization.
- `src/message.js` (new) — sentence-boundary message-part splitting (20–25 word average; long sentence intact).
- `src/direct.js` — combined answer parts split around 20–25 words on sentence boundaries; existing coherence/dedupe rules preserved.
- `src/no-answer.js` — base-only sustainable suggestions, previous suggestion/contact exclusion, advanced summary + deeper direction, technical no-answer skips generic beginner offers.
- `src/model/prompt.js` — last 8 interactions, marked topic changes, previous offers, host deeper material, no-backstage rule, advanced direction guidance, anaphora expansion.
- `src/search.js`, `src/retrieval/index.js` — last 8 interactions; recency-weighted summary-aware context boost.
- `src/index.js`, `src/index.d.ts` — exports and type declarations for gate/context/message helpers, `deeperMaterial`, `parts`, `contextSummary`/`summary`.
- `tests/rm010.test.js` (new) — 8 RM-010 tests; `tests/model.test.js` updated for the 8-interaction window and cleaned provider text.
- `tests/fixtures/retrieval-cases.json` — 247 cases (7 RM-010 regressions).
- `scripts/evaluate-retrieval.mjs` — leak counters and gates.
- Docs: `docs/versions/v0.5/*`, `docs/versions/README.md`, product docs, user guide, API reference, architecture/contracts, and evaluation docs updated; legacy README assets untouched.

## Verification

- `npm test`: **74 tests, 74 pass, 0 fail** (66 existing + 8 RM-010).
- `npm run evaluate`: **247 cases — GATES: PASS**.

| Metric | Value | Gate |
| --- | ---: | --- |
| Recall@1 | 0.9526 | — |
| Recall@3 | 0.9858 | — |
| Recall@5 | 0.9905 | >= 0.95 |
| MRR | 0.9697 | >= 0.85 |
| Direct precision | 1.0000 | >= 0.95 |
| Direct recall | 0.9944 | — |
| False direct rate | 0.0000 | <= 0 |
| Local answer rate | 0.8863 | >= 0.70 |
| Model route rate | 0.0850 | — |
| Model-call rate | 0.2146 | — |
| False no-answer with strong evidence | 3 | < 6 baseline |
| No-answer accuracy | 1.0000 | >= 0.90 |
| Leaked internal count | 0 | <= 0 |
| Backstage origin leaks | 0 | <= 0 |
| Encoded/raw link leaks | 0 | <= 0 |
| Repeated suggestion leaks | 0 | <= 0 |
| Leak count total | 0 | <= 0 |
| Truncated count | 0 | <= 0 |
| Missing evidence count | 0 | <= 0 |
| Level accuracy | 1.0000 | >= 1 |
| Provider calls | 0 | <= 0 |

Route confusion: expected direct `direct=177, no-answer=1`; expected combined `combined=9, direct=1`; expected model `model=21, no-answer=2`; expected no-answer `no-answer=36`.

- `npm run check:docs`: Markdown links OK (80 Markdown files checked); legacy `docs/assets/` copies byte-identical to `docs/design/assets/`.
- `node examples/basic-direct-answer.mjs`: exit 0.
- `npm pack --dry-run`: `ragmotor@0.4.0`, **29 consumer files** (includes new `src/context.js` and `src/message.js`; excludes docs/tests/scripts/examples/lockfile); runtime dependencies empty.
- `git diff --check`: exit 0.
- Package version remains **`0.4.0`**; no npm publish, unpublish, deprecation, tag, or version bump. No AideBlog changes and no production/VPS/DNS access.

## Known limits

- Backstage sweeping is pattern-based Portuguese/English lexical detection plus id/slug/link checks, not a semantic classifier; unusual paraphrases beyond the tested patterns should be added to the fixture.
- Message splitting respects sentence boundaries and averages 20–25 words for long multi-sentence content; very short answers remain short and a genuinely long single sentence is intentionally not split.
- Context is host-supplied per call; the engine returns the updated summary but stores no conversation.
- v0.5 is in development without an approved npm release or package version bump.

## Immutability note

This block is immutable after landing. Any correction must create the next numbered block under `docs/versions/v0.5/changes/` referencing this block, or a new version following `docs/versions/README.md`.
