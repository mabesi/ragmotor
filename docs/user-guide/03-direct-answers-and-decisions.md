# 03 — Direct Answers and Decisions

**What you will accomplish:** understand every route, how weighted coverage, evidence floor, competitor margin, duplicate-answer handling, zero-backstage output, message parts, and pure context work, how to configure retrieval, and how to read diagnostics.

## Routes in order

1. **Exact stored question or exact alias** — returns the stored answer immediately.
2. **Direct QA** — a QA item with strong evidence and clear margin.
3. **Direct chunk** — a complete chunk with title/alias/keyword/exact-phrase evidence or exceptionally strong body coverage.
4. **Combined** — two or three contributing items for a multi-part question.
5. **Model** — fallback with capped, de-duplicated, rank-ordered evidence.
6. **No-answer** — `semResposta: true` with meaningful suggestions, topics, nearby questions, optional strong word suggestions, and contact.

`result.source` is `'direct'`, `'model'`, or `'none'`; for local answers `result.match` is `'qa'`, `'chunk'`, or `'combined'`. Every result also includes the official `evidence` signal.

## Official evidence signal

Every `ask()` result (direct, model, no-answer, and standardized error) includes:

```js
{
  hasEvidence: true,        // related base material strong enough to justify model/rotation
  strength: 'strong',       // 'none' | 'weak' | 'strong'
  candidateCount: 3,        // retrieved candidates considered
  weightedCoverage: 0.87    // top candidate weighted coverage (0 when none)
}
```

`hasEvidence` is true only for `weak` or `strong` evidence. `strong` requires a discriminative matched term and weighted coverage >= `0.5`; `weak` requires a discriminative matched term and coverage >= `0.12`. Generic product words alone (for example price/account/plan) do not create strong evidence for an off-topic question. Hosts use `result.evidence` for model/rotation decisions without enabling `retrieval.debug`; diagnostics remain internal/debug-only.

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
- at least one direct-authorized discriminative match (generic-only words and retrieval-only relations `related`/`broader`/`narrower`/`opposite` do not qualify unless remaining direct evidence suffices; a typed direct relation `equivalent`/`morphological`/`abbreviation`/`spelling_variant` can sustain direct when the rest passes);
- at least one strong-field match, or phrase match (phrase matching uses only direct-authorized query terms);
- unless phrase match, `strongFieldWeightedCoverage >= directWeightedCoverage`;
- `score >= minEvidenceFloor`;
- margin passes;
- for multi-part questions (` e `, comma, or semicolon), `weightedCoverage >= 0.85`.

## Direct chunk eligibility

All of:

- no weak fuzzy match;
- `weightedCoverage >= chunkWeightedCoverage`;
- at least one direct-authorized discriminative match (generic-only words and retrieval-only relations do not qualify on their own);
- title/alias/keyword match, direct phrase match, or `bodyWeightedCoverage >= 0.9`;
- `score >= minEvidenceFloor`;
- margin passes;
- for multi-part questions, `weightedCoverage >= 0.85`.

## Combined local answer

- Only for multi-part questions with at least two clearly asked parts.
- Two or three items maximum; each pick must cover an asked part and contribute a unique discriminative term.
- Usable items need `weightedCoverage >= 0.3`, `score >= minEvidenceFloor`, and discriminative or phrase evidence.
- Greedy selection by newly covered IDF-weighted terms with a redundancy penalty.
- Every asked part must be covered; neighbouring/partial items are not stitched in.
- Union weighted coverage must reach `combinedWeightedCoverage`.
- Output uses `label: answer/body` paragraphs and de-duplicated links.
- Long composed answers split on sentence boundaries into parts averaging **20–25 words** (including labels); a genuinely long single sentence is kept intact. `result.parts` contains the message parts and `result.text === result.parts.join('\n\n')`.

## Pure context contract

The host owns the conversation and supplies context per call: the last **6–8 interactions** plus a short summary, with topic changes marked. The motor receives it, uses it to disambiguate and sustain dialogue, and returns an updated `contextSummary` (also exposed as `summary`) with `level`, `topic`, `previousTopic`, `topicChanged`, `topicChanges`, `recentTopics`, `lastSuggestions`, `lastContact`, and `interactionCount`. The motor stores no conversation, ever.

```js
const result = await motor.ask('how do I change it?', {
  context: {
    interactions: [
      { question: 'How do I change my password?', answer: 'Open Profile.' },
      { question: 'And the PIN?', answer: 'Open Cards.' }
    ],
    summary: {
      level: 'simples',
      topic: 'card',
      previousTopic: 'password',
      topicChanged: true,
      topicChanges: [{ from: 'password', to: 'card' }]
    }
  }
});
const nextContext = {
  interactions: [...history, { question, answer: result.text }],
  summary: result.contextSummary
};
```

Context adds a bounded bonus (up to `1.8`, recency-weighted and summary-aware) and breaks ties, but cannot create direct eligibility by itself.

## Zero-backstage output and coherence

Every final answer — direct, composed, model, no-answer, error path — passes a hard zero-backstage gate: knowledge-base/FAQ/source/model/provider/quota mentions, internal ids/slugs, and raw or encoded links never ship as-is. The gate recomposes without them when safe, or returns the host's standard no-answer; quota/provider mentions always fall back to no-answer. Absolute promises are softened, provider/quota errors stay typed engine events, repeated closings are deduplicated, contradictory combined facts fall back to the single best item, and weak/off-topic evidence asks a short clarifying question or returns a welcoming no-answer.

No-answer offers only what the base can sustain and never repeats the same topic suggestion or contact direction in sequence with the supplied context. `result.level` records question-derived level (`simples`/`intermediario`/`avancado`/`tecnico`) and drives framing: beginner gets an analogy + next step; intermediate gets moderate precision; advanced/technical gets a precise summary plus a direction to host-supplied `deeperMaterial`, never beginner framing. Out-of-scope advanced/technical questions return the context summary plus direction.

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
    maxEvidenceChars: 6000,
    weakEvidenceCoverage: 0.05
  }
});
```

Invalid values throw `TypeError` at construction. Coverage thresholds must be finite in `[0, 1]`, `directMarginRatio >= 1`, `directMarginDelta >= 0`, `minEvidenceFloor >= 0`, `maxCandidates` integer `1..50`, `debug` boolean, `maxEvidenceChars` integer `200..100000`, `weakEvidenceCoverage` in `[0, 1]`.

## Diagnostics

Set `debug: true` to add `result.diagnostics`:

```js
const motor = createRagMotor({ base: { qa: [] }, retrieval: { debug: true } });
const result = await motor.ask('how do I connect my account?');
if (result.diagnostics) {
  console.log(result.diagnostics.route);
  console.log(result.diagnostics.reasonCode);
  console.log(result.diagnostics.rejectionCodes);
  console.log(result.diagnostics.query);
  console.log(result.diagnostics.topCandidateIds);
  console.log(result.diagnostics.rejectedCandidates);
  console.log(result.diagnostics.questionParts);
  console.log(result.diagnostics.localAnswerEvidence);
}
```

Diagnostics include route, primary `reasonCode`, `rejectionCodes`, analyzed query detail (original/normalized tokens, stems, compound expressions, relation resolutions, expansions used, unmatched tokens), top candidates with per-field and per-strategy scores and relation/expression matches, rejected candidates with their own reason codes, coverage per question part, combined/composition state, and evidence behind a local answer. Diagnostics are emitted only when `retrieval.debug: true`, never change functional results, never call providers, and never reach visitor text. They never include the model key or full base answer/body text. Normal host integration should use the official `result.evidence` signal instead of enabling diagnostics.

Reason codes are emitted only for real flow conditions: `NO_CANDIDATES`, `LOW_QUERY_COVERAGE`, `NO_DISCRIMINATIVE_TERM`, `WEAK_FUZZY_MATCH`, `MARGIN_NOT_MET`, `AMBIGUOUS_CONCEPT`, `MULTIPART_INCOMPLETE`, `BODY_ONLY_MATCH`, `INSUFFICIENT_EVIDENCE`, `UNSUPPORTED_QUESTION`, `COMPOSITION_FAILED`, `RELATION_NOT_DIRECT`, `ANSWER_ONLY_MATCH`, and `OUTPUT_GATE_REJECTED`. You can distinguish no base content (`NO_CANDIDATES`/empty top candidates), a correct candidate retrieved but rejected (`rejectedCandidates`/top ids), and a correct candidate never retrieved (`unmatchedTokens`/empty matching ids).

## Interpreting results

- `source: 'direct'` + `match: 'qa' | 'chunk' | 'combined'` — local answer.
- `source: 'model'` — model answered after local rules failed.
- `semResposta: true` / `source: 'none'` — no answer; host may store for review.
- `ok: false` — standardized provider error; no `text` field.

## Next steps

- Configure a model in [04 — Model providers](./04-model-providers.md).
- Tune rules with evidence in [Evaluation and tuning](../development/evaluation-and-tuning.md).

---

[Previous: ← 02 — Knowledge base](./02-knowledge-base.md) | [Guide home](./README.md) | [Next: 04 — Model providers →](./04-model-providers.md)
