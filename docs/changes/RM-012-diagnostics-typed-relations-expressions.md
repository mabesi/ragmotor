# RM-012 — Rejection diagnostics, typed relations, compound expressions, wider battery, documentation audit

- **Status:** done
- **Date:** 2026-12-27
- **Request:** [docs/archive/requests/RM-012-diagnostics-typed-relations-expressions.md](../archive/requests/RM-012-diagnostics-typed-relations-expressions.md)
- **Version:** post-`0.5.0` change in `main`; package version remains `0.5.0`, no npm publication, tag, or version bump
- **Immutability:** change record kept as written after landing; corrections require a new post-release change record or an owner-approved version record.

## What landed

### 1. Granular rejection diagnostics

- Added `src/reasons.js` with `DIAGNOSTIC_REASON_CODES`: `NO_CANDIDATES`, `LOW_QUERY_COVERAGE`, `NO_DISCRIMINATIVE_TERM`, `WEAK_FUZZY_MATCH`, `MARGIN_NOT_MET`, `AMBIGUOUS_CONCEPT`, `MULTIPART_INCOMPLETE`, `BODY_ONLY_MATCH`, `INSUFFICIENT_EVIDENCE`, `UNSUPPORTED_QUESTION`, `COMPOSITION_FAILED`, `RELATION_NOT_DIRECT`, `ANSWER_ONLY_MATCH`, `OUTPUT_GATE_REJECTED`. Every code corresponds to a real condition in the flow; no aspirational or unreachable codes were added.
- `result.diagnostics` (only with `retrieval.debug: true`) now includes:
  - `reasonCode`, `rejectionCodes`, `details`;
  - `query`: original/normalized text, raw/normalized/resolved tokens, stems, recognized compound expressions, relation resolutions, expansions used (with details), unmatched tokens;
  - `topCandidates`: per-field scores, per-strategy scores, relation matches, expression matches, matched terms with `idf`, `fields`, `resolutionLayer`, `relationType`, `confidence`, `directAuthorized`, `expression`, and optional `expandedTerm`;
  - `rejectedCandidates`: per-candidate reason code, scores/margin/details, field/strategy scores and matched terms;
  - `questionParts`: per-part terms, matched terms, and coverage;
  - `combined` and `composition`: attempted/succeeded/reason code/stage/pick ids/coverage (including `COMPOSITION_FAILED` fallback);
  - `localAnswerEvidence`: match/reason/selected item ids/decision/official evidence/selected candidates.
- The diagnostics distinguish no base content (`NO_CANDIDATES`, empty top ids), a retrieved candidate rejected by the rules (top ids plus `rejectedCandidates` reason), and a correct candidate never retrieved (top ids/unmatched tokens).
- Diagnostics are computed locally, never change functional results, never invoke providers, and never enter visitor text or base answer/body text. The zero-backstage gate remains unchanged and absolute.

### 2. Typed relations over existing words, synonyms, and aliases

- Added `src/relations.js` with normalized relation types, confidence clamping `[0,1]`, weights, and direct-authorization helpers.
- Relation types:
  - direct-authorizing when remaining evidence suffices: `equivalent` (base weight `0.98`; untyped aliases keep `1.0`), `morphological` (`0.96`), `abbreviation` (`0.98`), `spelling_variant` (`0.94`);
  - retrieval-only, never authorizing direct on their own: `related` (`0.72`), `broader` (`0.68`), `narrower` (`0.68`), `opposite` (`0.30`, never equivalence).
  - Effective weight is `baseWeight * confidence`; untyped legacy strings default to `equivalent`, confidence `1`.
- Owner synonyms accept typed objects via `synonyms` maps, term-entry synonym arrays, and explicit `relations` config entries. Per-item aliases accept `{ text, type, confidence }` objects (QA, chunks, loose documents; inheritance/override preserved). Multilingual/POS aliases (`equivalente`, `morfologica`, `abreviacao`, `relacionado`, etc.) normalize to the English types.
- Retrieval marks matched terms `directAuthorized: false` for retrieval-only relations; direct QA/chunk/combined eligibility and direct phrase matching require direct-authorizing evidence. Typed related/broader/narrower/opposite aliases are excluded from exact-alias direct matches and appear in diagnostics with their relation/confidence. Untyped legacy aliases/synonyms keep existing direct behavior.

### 3. Compound expressions (n-grams)

- Added `src/expressions.js` and integrated expression matching into indexing/query analysis (`src/retrieval/analyzer.js`, `src/lexicon.js`, `src/retrieval/index.js`, `src/base.js`).
- Host-curated expressions come from `config.expressions`, `terms.expressions`, or `base.expressions` (strings or `{ text }`).
- Conservative automatic seeding: multiword keywords, stopword-free chunk titles/themes, and common cue patterns (`dar` + token, `deixar de` + token, `não consigo` + token, `consigo` + tokens) — not indiscriminate n-gram extraction. Domain expressions remain host-curated content.
- Recognized expressions add a single compound unit token in indexing and querying with its own IDF/match contribution alongside the underlying tokens (preserving typo/legacy recovery). Diagnostics expose `query.compoundExpressions`, `matchedTerms[].expression`, and candidate `expressions`; expression matches outrank candidates matching only loose tokens.

### 4. Wider evaluation battery and before/after metrics

- Extended `tests/fixtures/retrieval-cases.json` from 247 to **290 cases** with 43 RM-012 cases covering paraphrases, word-order changes, colloquial wording, abbreviations, typos, indirect questions, compound questions, negation, conditions/temporality, ambiguous questions, no-coverage questions, adversarial related/broader/narrower/opposite-not-equivalent cases, and compound-expression cases.
- `scripts/evaluate-retrieval.mjs` now also reports `falseNoAnswerRate`; typed relations/expressions are supplied by the fixed fixture config and the script passes `fixture.relations`/`fixture.expressions` into the motor.

Same fixed 290-case dataset, baseline vs final (items 1–3):

- Baseline: pre-RM-012 engine at commit `dbd3e37`, run in a temporary detached worktree with the same fixture and harness.
- Final: current implementation with diagnostics, typed relations, and compound expressions.

| Metric | Baseline | Final | Gate / note |
| --- | ---: | ---: | --- |
| Recall@1 | 0.9393 | 0.9393 | — |
| Recall@3 | 0.9798 | 0.9838 | — |
| Recall@5 | 0.9879 | 0.9919 | >= 0.95 |
| MRR | 0.9600 | 0.9620 | >= 0.85 |
| Direct-answer precision | 1.0000 | 1.0000 | >= 0.95; did not drop |
| Direct-answer recall | 0.9372 | 0.9952 | — |
| False direct-answer rate | 0.0000 | 0.0000 | <= 0 |
| Local answer rate | 0.8340 | 0.8826 | >= 0.70 |
| False no-answer rate | 0.0810 | 0.0202 | improved |
| False no-answer with strong evidence | 20 | 5 | < 6 gate |
| Model route rate | 0.0724 | 0.0828 | — |
| Model-call rate | 0.2448 | 0.2138 | — |
| No-answer accuracy | 1.0000 | 1.0000 | >= 0.90 |
| Leaked internal count | 0 | 0 | <= 0 |
| Backstage origin leaks | 0 | 0 | <= 0 |
| Encoded/raw link leaks | 0 | 0 | <= 0 |
| Repeated suggestion leaks | 0 | 0 | <= 0 |
| Leak count total | 0 | 0 | <= 0 |
| Truncated count | 0 | 0 | <= 0 |
| Missing evidence count | 0 | 0 | <= 0 |
| Level accuracy | 1.0000 | 1.0000 | >= 1 |
| Provider calls | 0 | 0 | <= 0 |

Route confusion final: expected direct `direct=206, no-answer=1`; expected combined `combined=11, direct=1, no-answer=1`; expected model `model=24, no-answer=3`; expected no-answer `no-answer=43`. Baseline route confusion: expected direct `direct=194, no-answer=13`; expected combined `combined=11, direct=1, no-answer=1`; expected model `model=21, no-answer=6`; expected no-answer `no-answer=43`.

Precision did not drop (`1.0000` → `1.0000`); false direct stayed `0`; the higher local rate was not bought with wrong direct answers. `GATES: PASS`.

### 5. Documentation audit — README, PT-BR README, and full docs

Audit method: compared documented configuration fields/defaults, weights/thresholds, routes, error types, result fields, diagnostics shape, type declarations, examples, fixture counts, metrics/gates, and links against `src/` and tests; checked public README EN/PT for backstage/internal implementation detail.

| Area | Audit finding | Resolution |
| --- | --- | --- |
| README EN + PT-BR | Quickstart, stack/runtime, current status, links, and published asset paths checked; no internal variables/model-rotation/backstage detail in public README. Added post-0.5.0 status note and change-record link. | Updated; no divergence. |
| `docs/README.md`, `docs/index.md`, `docs/changes/README.md` | Folder tree was stale (only v0.1–v0.3, missing v0.4/v0.5, no `changes/`). | Updated tree, reading order, subject map; added post-release changes index. |
| Product docs (overview/status/next-steps/milestones/product) | Needed post-release RM-012 status/links without claiming a release or version bump. | Updated; counts/version remain `0.5.0`; NS-002 covers post-0.5.0 release decision. |
| User guide 02 — knowledge base | Alias normalization described strings only; needed typed alias objects, relations, base expressions. Fixed awkward keyword bullet wording. | Updated; matches typed alias/expression code and caps. |
| User guide 03 — direct answers | Direct eligibility lacked relation direct-authorization guard; retrieval config example/validation omitted `weakEvidenceCoverage`; diagnostics section listed only old fields. | Updated eligibility, config/default/validation, diagnostics/reason codes. |
| User guide 04 — model providers | Claimed technical terms always explained with simple analogies, diverging from advanced/technical prompt rule. | Corrected to level-aware terminology. |
| User guide 06 — errors/troubleshooting | No-answer causes lacked new reason codes/diagnostic fields. | Added reason-code troubleshooting and debug-only privacy note. |
| User guide 07 — migration/versioning | Needed post-0.5.0 additive/backward-compatible notes and fixture evolution. | Updated; historical 0.5.0/0.4.0 release notes retained. |
| User guide 08 — FAQ | No entries for typed relations or compound expressions. | Added both with API links. |
| `docs/api/reference.md` | Config table lacked `relations`/`expressions`, typed aliases/synonyms; diagnostics shape/helpers/types/defaults were outdated. | Added relation weight table, expression semantics, full diagnostics/reason-code shape, helpers/types/defaults. |
| `docs/development/evaluation-and-tuning.md` | Fixture count still 247, no false no-answer rate metric, no RM-012 before/after section. | Updated to 290, documented metric/gates, recorded baseline/final table and method. |
| `docs/architecture/retrieval-engine.md` | No typed relation weights/direct-auth rules, expression unit matching, or diagnostics reason-code design. | Added sections and updated evidence/gate summary. |
| `docs/architecture/security-and-privacy.md` | Diagnostics privacy description lacked new debug fields and local/no-external-call guarantees. | Updated diagnostics privacy. |
| `docs/contracts/host-base-contract.md` | Aliases documented as strings only; no base expressions or relation authorization rules. | Updated typed aliases, keywords seeding, expressions, compensation rules. |
| `docs/contracts/model-provider-contract.md` | Needed explicit statement that relations/expressions/diagnostics add no model call and diagnostics never reach visitors. | Updated contract. |
| `docs/product/product.md` | Decision summary lacked expression/relation/diagnostics explanation. | Updated summary. |
| Historical immutable docs (`docs/versions/**`, archive requests) | Frozen specifications and completed blocks checked for links only; not rewritten. | Preserved unchanged. |
| Link and asset checks | `npm run check:docs` resolves all relative links; legacy `docs/assets/logo.webp` and `docs/assets/banner.webp` remain byte-identical to `docs/design/assets/` copies. | Closed; no open divergence. |

No open documentation divergence remains from this audit. The audit did not find a code-vs-settled-decision conflict requiring a stop/report.

## Files changed

- `src/reasons.js` (new) — diagnostic reason-code constants.
- `src/relations.js` (new) — relation types, confidence normalization, weights, direct-authorization rules.
- `src/expressions.js` (new) — curated/automatic expression selection and contiguous token matching.
- `src/lexicon.js` — typed synonym/relation metadata, expression resolution, additive expression units, typed direct flags.
- `src/base.js` — typed alias metadata/direct alias norms, expressions on prepared snapshots, inheritance preserved.
- `src/retrieval/analyzer.js` — expression-aware indexing/query terms, relation metadata, direct flags.
- `src/retrieval/index.js` — alias relation index, relation-aware match/strong coverage, direct-authorized phrase matching, expression tokens, diagnostics data hooks.
- `src/retrieval/evidence.js` — `hasDirectAuthorizingMatch` / `hasAnyDirectAuthorizedMatch`.
- `src/direct.js` — relation-safe eligibility/rejections, combination failure/coherence diagnostics, question-part coverage helpers.
- `src/engine.js` — debug flow state, reason-code assignment, detailed diagnostics assembly, query-only/no-external-call diagnostics, unchanged functional results.
- `src/index.js`, `src/index.d.ts` — exports/types for relations, expressions, diagnostics, reason codes, coverage helpers.
- `src/normalizer.js` — common conversational filler stopwords observed in the wider battery.
- `tests/rm012.test.js` (new) — 6 regression tests covering diagnostic distinction, every reason code real case, typed direct/retrieval-only relations, typed aliases/legacy defaults, compound expressions, diagnostics fields/safety.
- `tests/fixtures/retrieval-cases.json` — 290 fixed cases with relations/expression config.
- `scripts/evaluate-retrieval.mjs` — false no-answer rate metric, fixture relations/expressions config pass-through.
- Documentation files listed in the audit table, plus `docs/changes/README.md`, `docs/changes/RM-012-diagnostics-typed-relations-expressions.md`, and archived request.

## Tests and verification

- `npm test`: **80 tests, 80 pass, 0 fail**; includes 74 prior tests + 6 RM-012 tests.
- `npm run evaluate`: **290 cases — GATES: PASS** (final metrics table above; zero provider calls, zero leak counts).
- Documentation audit checklist: closed with no open divergence (table above).
- `npm run check:docs`: Documentation links OK (85 Markdown files checked); legacy README asset copies OK (2 pairs byte-identical).
- `node examples/basic-direct-answer.mjs`: exit 0.
- `npm pack --dry-run`: `ragmotor@0.5.0`, **32 consumer-only files** (new `src/reasons.js`, `src/relations.js`, `src/expressions.js` included); runtime dependencies empty.
- `git diff --check`: exit 0.
- Legacy asset hashes preserved: logo `1616364718c3c510d98fcb715d43c171d6783c6644c4e32eb48fd7d405de4e4b`; banner `bccf7385a80188509b1719bfff352b6e9700bb4659d5cd66c97dd08482cda01e`.

## Boundary confirmations

- No npm publication, unpublish, deprecate, tag, or package version bump; `package.json` remains `0.5.0`.
- No AideBlog or AideHandle code changes; mechanism is the motor, domain knowledge stays in host base/config.
- No production/VPS/DNS/server access.
- Out-of-scope roadmap items (deterministic query expansion with rank fusion, sentence/fact composition, structured question interpretation, automatic lexical learning, local embeddings) were not implemented.

## Known limits

- Diagnostics remain opt-in via `retrieval.debug: true` by design; they do not alter result fields or calls when disabled.
- Relation and expression handling is deterministic lexical matching, not semantic reasoning; automatic expression seeding is intentionally conservative and domain expressions remain host-curated.
- Final evaluation retains 5 false no-answer cases with strong evidence (under the `< 6` gate) plus route mismatches outside the declared gates: 3 model-expected cases returned no-answer, 1 expected-direct case clarified/no-answered, and 1 combined-expected case fell back to a single item; precision is `1.0000` and false direct is `0`.
