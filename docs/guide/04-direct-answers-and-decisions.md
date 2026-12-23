# 04 — Direct Answers and Decisions

**What you will accomplish:** understand every route, how weighted coverage, evidence floor, competitor margin, duplicate-answer handling, and context limits work, how to configure retrieval, and how to read diagnostics.

## Routes in order

1. **Exact stored question or exact alias** — returns the stored answer immediately.
2. **Direct QA** — a QA item with strong evidence and clear margin.
3. **Direct chunk** — a complete chunk with title/alias/keyword/exact-phrase evidence or exceptionally strong body coverage.
4. **Combined** — two or three contributing items for a multi-part question.
5. **Model** — fallback with capped, de-duplicated, rank-ordered evidence.
6. **No-answer** — `semResposta: true` with options, topics, nearby questions, and contact.

`result.source` is `'direct'`, `'model'`, or `'none'`; for local answers `result.match` is `'qa'`, `'chunk'`, or `'combined'`.

## Weighted coverage and strong fields

- `weightedCoverage` is the IDF-weighted share of query terms matched by a record.
- `strongFieldWeightedCoverage` restricts that share to strong fields:
  - QA: `question`, `aliases`, `keywords`
  - chunk: `title`, `aliases`, `keywords`
- `coverage` is unweighted content-token coverage kept for compatibility.

## Margin rule

A high rank alone is not permission to answer directly. The best competitor is the highest-scoring different item whose normalized answer/body is not identical to the top candidate.

- `delta = top.score - competitor.score`
- `ratio = top.score / competitor.score` (infinite when competitor score is zero)
- Margin passes when `delta >= directMarginDelta` **and** `ratio >= directMarginRatio`.

Duplicate same-answer items do not block each other.

## Direct QA eligibility

All of:

- no unresolved recognition ambiguity;
- no weak fuzzy match (a fuzzy-resolved term matching only via stem or only weak fields);
- `weightedCoverage >= directWeightedCoverage`;
- at least one strong-field match, or phrase match;
- unless phrase match, `strongFieldWeightedCoverage >= directWeightedCoverage`;
- `score >= minEvidenceFloor`;
- margin passes;
- for multi-part questions (` e `, comma, or semicolon), `weightedCoverage >= 0.85`.

## Direct chunk eligibility

All of:

- no weak fuzzy match;
- `weightedCoverage >= chunkWeightedCoverage`;
- title/alias/keyword match, phrase match, or `bodyWeightedCoverage >= 0.9`;
- `score >= minEvidenceFloor`;
- margin passes;
- for multi-part questions, `weightedCoverage >= 0.85`.

## Combined local answer

- Only for multi-part questions.
- Two or three items maximum.
- Usable items need `weightedCoverage >= 0.2` and `score >= minEvidenceFloor`.
- Greedy selection by newly covered IDF-weighted terms with a redundancy penalty.
- Every selected item must contribute at least one discriminative term not covered by the others.
- Union weighted coverage must reach `combinedWeightedCoverage`.
- Output uses `label: answer/body` paragraphs and de-duplicated links.

## Context limits

Previous context is supplied by the host per call:

```js
const result = await motor.ask('how do I change it?', {
  context: {
    interactions: [{ question: 'How do I change my password?', answer: 'Open Profile.' }],
    summary: { level: 'simples', topic: 'password' }
  }
});
```

Context adds a bounded bonus (up to `0.8`) and breaks ties, but cannot create direct eligibility by itself. The motor stores no conversation.

## Retrieval configuration

```js
const motor = createRagMotor({
  base: { qa: [] },
  retrieval: {
    directWeightedCoverage: 0.72,
    directMarginRatio: 1.09,
    directMarginDelta: 0.25,
    chunkWeightedCoverage: 0.75,
    combinedWeightedCoverage: 0.88,
    maxCandidates: 8,
    debug: false,
    minEvidenceFloor: 0.2,
    evidenceMinCoverage: 0.12,
    maxEvidenceChars: 6000
  }
});
```

Invalid values throw `TypeError` at construction. Coverage thresholds must be in `[0, 1]`, `directMarginRatio >= 1`, `directMarginDelta >= 0`, `minEvidenceFloor >= 0`, `maxCandidates` integer `1..50`, `debug` boolean, `maxEvidenceChars` integer `200..100000`.

## Diagnostics

Set `debug: true` to add `result.diagnostics`:

```js
const motor = createRagMotor({ base: { qa: [] }, retrieval: { debug: true } });
const result = await motor.ask('how do I connect my account?');
if (result.diagnostics) {
  console.log(result.diagnostics.route);
  console.log(result.diagnostics.topCandidateIds);
  console.log(result.diagnostics.weightedCoverage);
  console.log(result.diagnostics.margin);
  console.log(result.diagnostics.matchedTermKinds);
}
```

Diagnostics include route, top candidate ids/scores, weighted coverage, margin, and matched-term kinds. They never include the model key, full base text, or visitor data beyond the current question's analyzed terms.

## Interpreting results

- `source: 'direct'` + `match: 'qa' | 'chunk' | 'combined'` — local answer.
- `source: 'model'` — model answered after local rules failed.
- `semResposta: true` / `source: 'none'` — no answer; host may store for review.
- `ok: false` — standardized provider error; no `text` field.

## Next steps

- Configure a model in [05 — Model providers](05-model-providers.md).
- Tune rules with evidence in [07 — Evaluation and tuning](07-evaluation-and-tuning.md).

---

[Previous: ← 03 — Recognition and retrieval](03-recognition-and-retrieval.md) | [Guide index](README.md) | [Next: 05 — Model providers →](05-model-providers.md)
