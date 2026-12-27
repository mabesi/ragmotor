# Evaluation and Tuning

**What you will accomplish:** run the retrieval evaluation, understand the fixture and metrics, apply gates, compare baseline/final, build a private host evaluation set without committing private data, tune thresholds by evidence, and balance precision against local answer rate.

## Run the harness

```bash
npm run evaluate
```

The script `scripts/evaluate-retrieval.mjs` loads `tests/fixtures/retrieval-cases.json`, builds a motor with a deterministic mock model, runs every case, prints a compact table and route confusion, and exits non-zero when a gate fails.

CI runs `npm test` and `npm run evaluate` on Node.js 18, 20, and 22 with no secrets.

## Fixture categories

The synthetic fixture has **290 cases** across the original 15 categories, 18 real-battery categories, 10 RM-008 regression categories, 7 RM-010 zero-backstage/context categories, and 43 RM-012 cases across paraphrase, word-order, colloquial, abbreviation, typo, indirect, compound-question, negation, condition/temporality, ambiguous, no-coverage, related-not-equivalent, and compound-expression categories:

- exact question;
- alias/paraphrase;
- word order changed;
- misspelling and swapped syllable;
- abbreviation and informal Portuguese;
- verb/noun family variation for stemming;
- rare discriminative term versus common term;
- ambiguous term disambiguated by neighboring words;
- ambiguous term disambiguated by previous context;
- two-topic question suitable for combined answer;
- near-duplicate competing items where margin must prevent a wrong direct answer;
- answer present only in a document chunk;
- question with no answer in the base;
- question that looks answerable but is not supported by the base;
- technical question and lay question on the same topic;
- RM-010: origin mentions in direct/composed/model answers, slug leak, encoded link, repeated suggestion/contact with context, and dialogue continuation with 6–8 interactions plus marked topic-change summary;
- RM-012: paraphrases, word-order/colloquial/abbreviation/typo/indirect forms, compound questions, negation, condition/temporality, ambiguous and no-coverage questions, adversarial related/broader/narrower/opposite-not-equivalent cases, and compound-expression cases. Relations and curated expressions are supplied by the fixed fixture config; the same fixture is used for before/after measurement.

Each case has `id`, `question`, optional `context`, `expectedItemIds`, `expectedRoute` (`direct`, `combined`, `model`, `no-answer`), and `category`. At least 20% are model/no-answer cases so restraint is measured.

## Metrics

- **Recall@1/@3/@5** — expected item in top K ranked candidates.
- **MRR** — mean reciprocal rank of first expected item.
- **Direct-answer precision** — share of local predictions whose returned items include an expected item.
- **Direct-answer recall** — share of expected-direct cases answered locally.
- **False direct-answer rate** — share of model/no-answer cases incorrectly answered locally.
- **Local answer rate** — share of answerable cases answered locally (`direct` + `combined`).
- **Model route rate / model-call rate** — share of cases routed to the model / invoking the mock model.
- **False no-answer with strong evidence** — answerable cases with expected retrieval evidence that returned `semResposta: true`.
- **False no-answer rate** — share of answerable expected non-no-answer cases that returned `semResposta: true`.
- **Leaked-internal count** — answers containing internal ids, Markdown markers, or known base item ids.
- **Backstage origin leaks** — answers mentioning knowledge base, FAQ, sources, models/providers, or quota; target zero.
- **Encoded/raw link leaks** — answer text containing raw URLs/routes/Markdown links or percent-encoded link fragments; target zero.
- **Repeated suggestion leaks** — duplicated suggestions or suggestions/contact direction repeated from supplied context; target zero.
- **Leak count total** — any answer with an internal, origin, link, or repeated-suggestion leak; target zero.
- **Truncated count** — answers failing complete-sentence checks or delivering a cut mock tail.
- **Missing-evidence count** — results lacking the official `evidence` object.
- **No-answer accuracy** — share of expected no-answer cases returning `semResposta: true`.
- **Route confusion** — expected route → predicted route counts.
- **Index build time** and **query latency p50/p95**.

## Gates

- Recall@5 >= `0.95`
- MRR >= `0.85`
- Direct-answer precision >= `0.95`
- False direct-answer rate <= `0` (zero false direct answers in the evaluation set)
- Local answer rate >= `0.70`
- No-answer accuracy >= `0.90`
- Zero leaked internals, zero backstage origin leaks, zero encoded/raw link leaks, zero repeated suggestion leaks, zero total leaks, zero truncated answers, zero missing evidence
- Zero real provider calls
- False no-answer with strong evidence improved versus the recorded 0.2.0 baseline (`6` → `1` in RM-006)

If a gate cannot be met without weakening another gate, stop and report the numeric trade-off instead of silently lowering thresholds.

## Baseline and final comparison

RM-004 recorded baseline and final metrics on the same fixture. Baseline gates failed on false direct rate (`0.1316`) and local answer rate (`0.6645`); final passed all gates with false direct rate `0.0000`, local answer rate `0.9226`, direct precision `1.0000`, and no-answer accuracy `1.0000`. See `docs/versions/v0.2/changes/0001-local-first-retrieval.md`.

RM-006 extended the fixture to 230 cases and recorded baseline/final on the same set: false no-answer with strong evidence `6` → `1`, truncated answers `2` → `0`, missing evidence `230` → `0`, local answer rate `0.8883` → `0.8985`, direct recall `0.9824` → `0.9941`, false direct rate `0` → `0`, leaked internals `0` → `0`. See `docs/versions/v0.3/changes/0003-official-evidence-clean-output.md`.

RM-008 extended the fixture to 240 cases with clean-output/composition/level regressions. RM-010 extended it to 247 cases and added the leak counters above; the final v0.5 block records direct precision `1.0000`, false direct `0`, false no-answer with strong evidence `3`, origin/link/repeated/total leaks `0`, and level accuracy `1.0000`. See `docs/versions/v0.5/changes/0001-zero-backstage-context.md`.

RM-012 extended the fixture to 290 cases (same fixed dataset before/after) and measured baseline (pre-RM-012 engine in a detached worktree at `dbd3e37`, same fixture/harness) vs final (items 1–3): Recall@5 `0.9879` → `0.9919`, MRR `0.9600` → `0.9620`, direct precision `1.0000` → `1.0000`, local answer rate `0.8340` → `0.8826`, false no-answer rate `0.0810` → `0.0202`, false direct rate `0.0000` → `0.0000`, false no-answer with strong evidence `20` → `5` (`< 6` gate), leaks `0` → `0`. Precision did not drop; local-rate gain was not bought with wrong direct answers. See [RM-012 change record](../changes/RM-012-diagnostics-typed-relations-expressions.md).

## Building a private host evaluation set

Do not commit private customer questions or private base content to this repository.

1. Collect representative answerable questions and real unanswered questions in the host.
2. Create an anonymized/synthetic host base with stable unique ids.
3. Record expected item ids in acceptable-answer order, expected route, optional context, and category.
4. Include restraint cases: no-answer and looks-answerable-but-unsupported.
5. Run the same metrics and gates against the host fixture without editing cases to make a ranker pass.

## Tuning by evidence

- Change one default at a time and re-run `npm run evaluate`.
- Keep margin rules: a high rank alone is not permission to answer directly.
- Prefer adding aliases/keywords for real paraphrases over lowering thresholds.
- Re-run `npm test` after every change.

## Precision/local-rate trade-off

Raising local answer rate can increase false direct answers. The safe levers are:

- better aliases/keywords and base quality;
- clearer discriminative terms;
- context supplied by the host (last 6–8 interactions plus summary with marked topic changes);
- documented threshold tuning validated against restraint cases.

## Next steps

- See every option in [API reference](../api/reference.md).
- Diagnose individual cases in [Errors and troubleshooting](../user-guide/06-errors-and-troubleshooting.md).

---

## Related

- [Development guide](README.md)
- [API reference](../api/reference.md)
- [Architecture — Retrieval engine](../architecture/retrieval-engine.md)
- [User guide](../user-guide/README.md)
