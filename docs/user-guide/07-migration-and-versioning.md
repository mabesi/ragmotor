# 07 — Migration and Versioning

**What you will accomplish:** upgrade a host from `0.1.1`/`0.2.0`/`0.3.0`/`0.4.0`/`0.5.0`/`0.6.0` to `0.6.1`, understand backward-compatible additions and behavior changes in ranking/direct decisions, re-run evaluation before release, and know the versioning expectations.

## Upgrading from 0.6.0 to 0.6.1

Version `0.6.1` is a patch release with no runtime/API behavior changes. It fixes npm README metadata (npm selected `README.pt-BR.md` ahead of `README.md`; the Portuguese README was renamed to `README-pt-BR.md` so `README.md` is selected and rendered on the npm package page). Published asset paths remain unchanged.

## Upgrading from 0.5.0 to 0.6.0

Version `0.6.0` is the release containing RM-012: granular debug rejection diagnostics with real-flow reason codes, typed relations with confidence and direct-authorization rules, compound-expression recognition, and the expanded 290-case evaluation battery; the documentation audit is closed. Changes are additive and backward compatible: untyped alias/synonym strings default to `equivalent`, confidence `1`; diagnostics remain debug-only; visitor output and `evidence` behavior are unchanged. Record: [docs/changes/RM-012](../changes/RM-012-diagnostics-typed-relations-expressions.md).

## Upgrading from 0.4.0 to 0.5.0

Version `0.5.0` is the release containing RM-010: hard zero-backstage final gate, evaluation leak counters (origin, raw/encoded links, repeated suggestions/contact, total leaks), pure host-owned context contract (up to last 8 interactions plus summary with marked topic changes and returned `contextSummary`/`summary`), sustainable non-repeating no-answer offers, sentence-boundary message `parts` averaging 20–25 words, and technical/advanced summary plus host-supplied `deeperMaterial` direction. Changes are additive and backward compatible; the evaluation fixture grew to 247 cases and all leak counters are gated at zero.

## Upgrading from 0.3.0 to 0.4.0

Version `0.4.0` is the release containing RM-008: final clean-output gate, coherent composition with closing/contradiction checks and single-best fallback, weak-evidence clarification, quota/provider separation, absolute-promise softening, and level-aware answer framing with `result.level` on every result. Changes are additive and backward compatible; the evaluation fixture grows to 240 cases with leak, truncation, false-direct, level and false-no-answer gates.

## Upgrading from 0.2.0 to 0.3.0

Version `0.3.0` is the release containing RM-006 (official `evidence` on every result, clean visitor output, truncation protection, level-aware no-answer suggestions, model evidence/prompt refinements, and the 230-case real-battery evaluation). Its changes are additive and backward compatible at the API level:

- Every result adds `evidence: { hasEvidence, strength, candidateCount, weightedCoverage }`.
- No-answer results add meaningful `suggestions`; host-customisable text is available via `noAnswerText`/`noAnswerMessage`/`messages.noAnswer`.
- Direct/combined answers require discriminative/part-aware evidence; neighbouring topics are not stitched in.
- Model output cut mid-sentence is trimmed to the last complete sentence or returned as a temporary error.
- Existing fields and stored QA behavior remain compatible.

## Upgrading from 0.1.1 to 0.2.0

Version `0.2.0` is the release containing RM-004. Its changes are additive and backward compatible at the API level:

- Existing base shapes (`qa`, `documents`, `chunks`, Portuguese field names) continue to work.
- `createRagMotor(config)` still accepts the previous configuration.
- Existing result fields (`ok`, `semResposta`, `text`, `links`, `source`, `match`, `items`, `warnings`, `error`) remain.
- New optional base fields: `aliases`/`alternativeQuestions`/`perguntasAlternativas`, `keywords`/`palavrasChave`.
- New optional configuration: `retrieval` (with documented defaults and validation).
- New method: `updateBase(base)`.
- New optional result data: `diagnostics` only when `retrieval.debug: true`.
- `getStats()` keeps existing fields and adds `indexedRecordCount`, `vocabularySize`, `aliasCount`, `keywordCount`.
- Package metadata adds types and conditional exports; the ESM default entry remains `src/index.js`.

## Behavior changes in ranking and direct decisions

Retrieval now uses BM25F-style ranking, stemming, aliases/keywords, and evidence/margin rules instead of the previous hand-weighted score. Consequences:

- Local answer rate is higher with measured direct-answer precision and false direct rate.
- A near-duplicate competitor can prevent a direct answer and route to the model or no-answer.
- Context breaks ties but cannot create direct eligibility alone.
- Fuzzy-resolved terms that match only via stem/weak fields are not sufficient for a direct answer.
- Model evidence is capped, de-duplicated, and ordered by rank.

## Re-run evaluation before release

Before any owner-approved release:

```bash
npm test
npm run evaluate
npm pack --dry-run
git diff --check
```

Record baseline/final metrics, test results, and package contents in the change record. Do not weaken gates to make a release pass.

## Versioning expectations

- Do not change the package version or publish without recorded owner approval.
- Release is a separate owner-approved step using the Trusted Publisher workflow (OIDC, provenance, no npm token).
- No release date or future version is promised by this guide.

---

[Previous: ← 06 — Errors and troubleshooting](./06-errors-and-troubleshooting.md) | [Guide home](./README.md) | [Next: 08 — FAQ →](./08-faq.md)
