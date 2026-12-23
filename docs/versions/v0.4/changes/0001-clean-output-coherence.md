# 0001 — Clean Output, Coherent Composition, Level-Aware Answers

- **Version:** v0.4
- **Block:** 0001
- **Status:** done
- **Legacy ID:** RM-008
- **Immutability:** immutable after landing; corrections require a new block or version.

## What landed

- **Final output gate:** every `ask()` result text passes through a final sanitizer in the engine. It removes internal identifiers (`faq-51`, `qa:...`, known item ids), kebab slugs (`denuncia-dono-aceito:`), document-title prefixes, base mentions (`a base diz`, `the base says`, `according to the base`, etc.), raw Markdown/routes, and empty placeholders (`( )`); softens absolute security promises; and suppresses provider/quota mentions (`quota`, `cota`, rate limit, provider errors, etc.). If the gate would empty the answer or expose provider/quota content, it returns a welcoming no-answer instead of leaking internals.
- **Coherent composition:** combined answers require each picked item to cover an asked part and contribute a unique discriminative term; duplicate same-answer items are excluded; repeated closing sentences are removed across parts; contradictory facts (maintain/delete, different numeric/time facts, polarity conflicts) reject composition; absolute-security phrasing rejects composition; failing composition falls back to the single best item. Empty placeholders never reach output.
- **Weak/off-topic evidence guard:** new retrieval option `weakEvidenceCoverage` (default `0.05`). When the top candidate lacks a discriminative match or falls below the threshold, the engine asks a short clarifying question / returns a welcoming no-answer instead of answering about a different subject. Asked-topic suggestions remain excluded.
- **Quota/provider separation:** provider/quota errors remain typed engine errors with no answer text; provider/quota mentions in model or composed output are removed by the final gate with no-answer fallback.
- **Level-aware answers:** `detectLevel` expanded for technical vocabulary (TLS, AES, OAuth scopes, revocation, encryption, MCP, etc.); `result.level` is now present on every result (direct, model, no-answer, error). Prompt guidance now differs by level: beginner gets concrete analogy + practical next step; intermediate gets moderate precision; advanced/technical gets precision and correct terminology without beginner framing or basic analogies (`a key is a password` forbidden).
- **Evaluation:** fixture grows from 230 to 240 cases with RM-008 regression categories (clean id, slug leak, empty placeholder, duplicate closing, contradiction fallback, wrong topic, quota mention, absolute security, technical level, beginner level). Harness leak detection includes ids/slugs/placeholders/provider-quota/absolute promises; reports level accuracy and keeps direct precision/false direct/false no-answer/leak metrics.

## Files changed

- `src/sanitize.js` — final-gate helpers (`containsAbsolutePromise`, `softenAbsolutePromises`, `containsProviderOrQuotaMention`), slug/placeholder/base-mention stripping, absolute softening.
- `src/engine.js` — final output gate, level on all results, weak/off-topic clarification, `weakEvidenceCoverage` use, no-answer clarification question.
- `src/direct.js` — combined coherence validation, closing deduplication, contradiction detection, absolute check, single-best fallback, dedupe same-answer candidates.
- `src/no-answer.js` — optional clarifying question and `needsClarification`.
- `src/model/prompt.js` — expanded technical level detection and level-specific framing guidance.
- `src/retrieval/config.js`, `src/retrieval/analyzer.js` — `weakEvidenceCoverage` config validation; deduplicated query terms.
- `src/index.js`, `src/index.d.ts` — exports and declarations for new helpers/options/level/evidence.
- `tests/rm008.test.js` (new) — RM-008 regression tests; `tests/fixtures/retrieval-cases.json` — 240-case synthetic fixture.
- `scripts/evaluate-retrieval.mjs` — expanded leak/level checks.
- Docs: `docs/versions/v0.4/*`, `docs/versions/README.md`, `docs/product/project-status.md`, `docs/product/next-steps.md`, `docs/product/milestones-and-deliveries.md`, user guide/API/architecture/contracts updates for final gate, level and weak-evidence behavior.

## Evaluation results (240-case fixture)

Command: `npm run evaluate` — **GATES: PASS**.

| Metric | Value | Gate |
| --- | ---: | --- |
| Recall@1 | 0.9463 | — |
| Recall@3 | 0.9854 | — |
| Recall@5 | 0.9902 | >= 0.95 |
| MRR | 0.9664 | >= 0.85 |
| Direct precision | 1.0000 | >= 0.95 |
| Direct recall | 0.9943 | — |
| False direct rate | 0.0000 | <= 0 |
| Local answer rate | 0.8927 | >= 0.70 |
| Model route rate | 0.0792 | — |
| Model-call rate | 0.2042 | — |
| False no-answer with strong evidence | 3 | < 6 baseline |
| No-answer accuracy | 1.0000 | >= 0.90 |
| Leaked internal count | 0 | <= 0 |
| Truncated count | 0 | <= 0 |
| Missing evidence count | 0 | <= 0 |
| Level accuracy | 1.0000 | >= 1 |
| Provider calls | 0 | <= 0 |

Route confusion: expected direct `direct=174, no-answer=1`; expected combined `combined=8, direct=1`; expected model `model=19, no-answer=2`; expected no-answer `no-answer=35`. The two model-route cases now return clarification/no-answer because they have only generic/weak evidence under the new RM-008 weak-evidence rule; the remaining false-no-answer case is the previously documented ambiguous support/office case.

## Tests and verification

- `npm test`: **66 tests, 66 pass, 0 fail** (58 existing + 8 RM-008 tests).
- `npm run evaluate`: 240 cases, **GATES: PASS**, zero provider calls.
- `npm run check:docs`: Markdown links OK; legacy `docs/assets/` copies byte-identical to canonical `docs/design/assets/`.
- `node examples/basic-direct-answer.mjs`: exit 0.
- `npm pack --dry-run`: `ragmotor@0.3.0`, 27 consumer files; no docs/tests/scripts/examples in tarball; runtime dependencies empty.
- `git diff --check`: exit 0.
- Package version remains `0.3.0`; no npm publication, unpublish, deprecation, or retag. No AideBlog changes and no production/VPS/DNS access.

## Known limits

- Generic-only weak-evidence questions now intentionally route to clarification/no-answer rather than model fallback; the evaluation route confusion reflects two prior model-route cases now clarified.
- Contradiction detection is conservative lexical/numeric/polarity based, not a general semantic reasoner; hidden fixtures should exercise explicit maintain/delete/time/polarity conflicts.
- Level affects prompt framing and `result.level`; stored base answers are returned as written and are not rewritten to a different level.
- v0.4 is in development without an approved npm release or package version bump.

## Immutability note

This block is immutable after landing. Any correction must create the next numbered block under `docs/versions/v0.4/changes/` referencing this block, or a new version following `docs/versions/README.md`.
