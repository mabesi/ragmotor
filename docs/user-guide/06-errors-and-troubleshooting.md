# 06 — Errors and Troubleshooting

**What you will accomplish:** diagnose provider errors, understand retry guidance, fix common integration mistakes, explain why a question went to model or no-answer, use diagnostics, correct alias/keyword mistakes, and handle stale base snapshots.

## Provider errors

`ask` resolves with `ok: false` and a standardized `error` object:

```js
const result = await motor.ask('How do I configure it?');
if (!result.ok) {
  switch (result.error.type) {
    case 'quota':
      console.log('Retry after', result.error.retryAfterSeconds ?? 'later');
      break;
    case 'temporary':
      console.log('Temporary failure; retry is safe');
      break;
    case 'configuration':
      console.log('Owner must fix configuration:', result.error.message);
      break;
  }
}
```

- `quota` — rate limit/quota reached. Use `retryAfterSeconds` when present. Never expose provider internals to visitors.
- `temporary` — network/5xx/overload or incomplete/truncated model output. Retry with backoff; cut text is never delivered.
- `configuration` — missing/invalid key, unknown provider/model, bad request. Owner problem; do not retry blindly.
- The key is redacted from messages and never present in results or diagnostics.
- Every result (including errors) includes `evidence` with `hasEvidence`, `strength`, `candidateCount`, and `weightedCoverage`, plus question-derived `level`; use them instead of `retrieval.debug`. The hard zero-backstage gate guarantees provider/quota/base/FAQ/source/model wording, ids, slugs, and raw/encoded links never ship; quota/provider mentions fall back to the host standard no-answer.

## Why did a question go to the model?

Use `retrieval: { debug: true }` and inspect `result.diagnostics`:

```js
const motor = createRagMotor({ base, retrieval: { debug: true } });
const result = await motor.ask('how do I connect it?');
console.log(result.diagnostics);
```

Common reasons:

- `weightedCoverage` below the direct threshold;
- no strong-field match and no phrase match;
- `strongFieldWeightedCoverage` below threshold;
- margin `delta` or `ratio` failed against a competing item;
- weak fuzzy match (fuzzy term matched only via stem or weak fields);
- multi-part question with partial coverage below `0.85`;
- no local candidate passed the evidence floor.

## Why did a question go to no-answer?

With `retrieval: { debug: true }`, read `result.diagnostics.reasonCode` and `rejectedCandidates[].reasonCode`:

- `NO_CANDIDATES` — no candidate records were retrieved (no content or no matching terms).
- `LOW_QUERY_COVERAGE` / `NO_DISCRIMINATIVE_TERM` / `INSUFFICIENT_EVIDENCE` — candidate retrieved but coverage, discriminative evidence, or score floor failed.
- `WEAK_FUZZY_MATCH` — candidate matched only weakly fuzzily.
- `MARGIN_NOT_MET` — candidate failed the competitor margin.
- `AMBIGUOUS_CONCEPT` — recognition near-tie requires clarification.
- `MULTIPART_INCOMPLETE` — multi-part question could not cover asked parts.
- `BODY_ONLY_MATCH` / `ANSWER_ONLY_MATCH` — only non-strong body/answer evidence matched.
- `RELATION_NOT_DIRECT` — match came only from a retrieval-only relation (`related`/`broader`/`narrower`/`opposite`).
- `COMPOSITION_FAILED` — combined coherence failed and fallback could not compose; check `diagnostics.composition`.
- `UNSUPPORTED_QUESTION` — model returned `SEM_RESPOSTA`/empty output or no model was configured for an unsupported question.
- `OUTPUT_GATE_REJECTED` — final zero-backstage gate rejected answer text.
- Check `semResposta`, `evidence`, `suggestions`, `options`, `topics`, `nearbyQuestions`, `contact`, and debug-only `diagnostics` (`query`, `rejectedCandidates`, `questionParts`, `localAnswerEvidence`). Diagnostics never reach visitors and never change the functional result.
- Hosts may customise the main no-answer text with `noAnswerText`, `noAnswerMessage`, `messages.noAnswer`, or per-ask options; defaults are polite and suggestions are level-aware questions/topics from sustainable base content, without repeating the asked topic or the previous turn's suggestion/contact direction when context is supplied.

## Common integration mistakes

- **Model key missing:** `error.type === 'configuration'`; the provider is not called.
- **Wrong provider name:** construction stores a configuration error; check `listProviders()`.
- **Aliases/keywords not arrays:** they are ignored by design; wrap them in arrays.
- **Too many aliases/keywords:** capped at 20/30 per item.
- **Duplicate ids:** retrieval works but diagnostics/evaluation cannot distinguish them; use unique ids.
- **Private content in base:** keep internal content out of public bases.
- **Rendering raw HTML without escaping:** motor sanitizes text, host must still escape for its UI.
- **Storing conversation in the motor:** not supported; pass context per call from the host.

## Alias/keyword mistakes

- Aliases should be alternative questions, not answers or long paragraphs.
- Keywords should be short discriminative terms, not sentences.
- Do not use keywords to smuggle answer text; they are not returned in `text`.
- Use aliases for paraphrases that should answer directly; use keywords for discriminative vocabulary.

## Stale base snapshots

The index is built at `createRagMotor` and rebuilt only by `updateBase`. If published content changed and answers are stale, call `updateBase` after preparing the new base. If preparation throws, the old snapshot stays active; fix the base and retry.

## Diagnostics privacy

Diagnostics show ids, scores, coverage, margin, and matched term kinds. They do not include base text, the model key, or visitor data beyond analyzed terms of the current question. Do not log full questions or base content in production unless your privacy policy allows it.

---

[Previous: ← 05 — Host integration](./05-host-integration.md) | [Guide home](./README.md) | [Next: 07 — Migration and versioning →](./07-migration-and-versioning.md)
