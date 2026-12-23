# API Reference

**What you will accomplish:** look up every public configuration option, base shape, retrieval option, ask result, error, method, exported helper, default, cap, and TypeScript declaration.

## Package entry point

```js
import { createRagMotor } from 'ragmotor';
```

- ESM only (`"type": "module"`), Node.js `>=18`.
- Runtime dependencies: none.
- Types: `src/index.d.ts`; exports map exposes `types` and `default`.

## `createRagMotor(config)`

Configuration fields:

| Field | Type | Description |
| --- | --- | --- |
| `base` | `BaseInput` | QA items, loose documents, pre-sliced chunks. |
| `terms` | `TermsInput \| Array` | Product terms, synonyms, optional `context`/`writingRules`. |
| `synonyms` | `Record<string, string \| string[]>` | Owner synonym map. |
| `extraWords` | `string[]` | Optional extra general vocabulary. |
| `termContext` | `string` | Term context sent to the model. |
| `writingRules` | `string \| string[]` | Owner writing rules sent to the model. |
| `contact` | `string \| { name, address }` | Last-resort contact in no-answer output. |
| `model` | `ModelConfig` | Provider/model/key and optional adapter options. |
| `fetch` | `typeof fetch` | Optional fetch implementation. |
| `retrieval` | `RetrievalConfig` | Ranking/decision thresholds and diagnostics. |
| `deeperMaterial` | `string \| { name, address } \| object \| array` | Host-supplied deeper material/direction used for advanced/technical answers (aliases: `deeperMaterialLink`, `deepDive`, `advancedMaterial`, `terms.deeperMaterial`). |
| `noAnswerText` / `noAnswerMessage` / `messages.noAnswer` | `string` | Optional host-customisable main no-answer text (default polite sentence remains otherwise). |

Invalid `retrieval` throws `TypeError` at construction.

## Base shapes

```js
const base = {
  qa: [
    {
      id: 'connect',
      question: 'How do I connect my account?',
      aliases: ['How do I link my account?'],
      keywords: ['connection', 'key'],
      answer: 'Open Settings and click Connect.',
      topic: 'connection',
      links: [{ name: 'Settings', address: '/settings' }]
    }
  ],
  documents: [
    {
      id: 'billing',
      title: 'Billing',
      aliases: ['Payments'],
      keywords: ['invoice'],
      text: '# Duplicate invoice\nOpen My Payments and click Duplicate.'
    }
  ],
  chunks: [
    {
      id: 'storage-limit',
      title: 'Storage limit',
      theme: 'storage attachments',
      aliases: ['How much space do I have?'],
      keywords: ['storage', 'attachments'],
      text: 'Each account has 5 GB of storage.'
    }
  ]
};
```

Compatibility names: `pergunta`/`q`/`title` (question), `resposta`/`a`/`text`/`content` (answer), `alternativeQuestions`/`perguntasAlternativas` (aliases), `palavrasChave` (keywords), `tema`/`subject` (topic), `vinculos` (links), `trechos` (chunks), `docs`/`documentos` (documents).

Caps and normalization:

- aliases: max **20** per item; keywords: max **30** per item;
- non-array ignored; non-string/empty dropped; trimmed; de-duplicated after normalization;
- loose-document chunks inherit document aliases/keywords; pre-sliced chunk values win over document-level values;
- provide stable unique `id`s for items used in diagnostics/evaluation.

## Retrieval configuration

```js
{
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
```

Validation ranges: coverage thresholds finite in `[0,1]`; `directMarginRatio >= 1`; `directMarginDelta >= 0`; `minEvidenceFloor >= 0`; `maxCandidates` integer `1..50`; `debug` boolean; `maxEvidenceChars` integer `200..100000`; `weakEvidenceCoverage` in `[0,1]`.

Weak evidence below `weakEvidenceCoverage` or without discriminative evidence triggers a clarifying question/welcoming no-answer instead of a wrong-topic answer.

## `ask(question, options?)`

`question` must be a string. `options`:

```js
{
  context: {
    interactions: [{ question: '...', answer: '...' }],
    summary: {
      level: 'simples',
      topic: 'card',
      previousTopic: 'password',
      topicChanged: true,
      topicChanges: [{ from: 'password', to: 'card' }]
    },
    topic: 'card',
    text: '...'
  },
  noAnswerText: 'Optional per-call no-answer text'
}
```

Interactions may be strings or objects with `role`/`text`/`content`/`question`/`answer`. The host owns conversation storage and supplies up to the last **8** interactions plus a short summary with topic changes marked; the engine uses it to disambiguate/sustain dialogue and stores nothing. `summary` may be a string or an object with `level`, `topic`, `previousTopic`, `topicChanged`, `topicChanges`, `recentTopics`, `lastSuggestions`, `lastContact`, `text`, `summary`, and `interactionCount` (as returned in `result.contextSummary`).

### Official evidence signal

Every `ask()` result includes `evidence`, `level` (question-derived `simples`/`intermediario`/`avancado`/`tecnico`), and an updated `contextSummary` (also exposed as `summary`). Any answer text passes a hard zero-backstage final gate: knowledge-base/FAQ/source/model/provider/quota mentions, internal ids/slugs, raw/encoded links, title prefixes, and empty placeholders never ship as-is; the gate recomposes without them or returns the host standard no-answer (quota/provider mentions always fall back to no-answer). Absolute promises are softened; combined answers deduplicate closings and fall back to the single best item on contradictory facts. Long answers are split on sentence boundaries into `parts` averaging 20–25 words (genuinely long single sentences stay intact). Advanced/technical answers include a precise summary and a direction to host-supplied deeper material.

```js
{
  hasEvidence: true,       // true only for strong/weak related base evidence
  strength: 'strong',      // 'none' | 'weak' | 'strong'
  candidateCount: 2,       // retrieved candidates considered
  weightedCoverage: 0.86   // top candidate coverage (0 when none)
}
```

- `strong`: discriminative matched term and weighted coverage >= `0.5`.
- `weak`: discriminative matched term and weighted coverage >= `0.12`.
- `none`: otherwise (including generic product words alone on off-topic questions).
- Direct results are always `strong` with `hasEvidence: true`.
- Hosts use `result.evidence` for model/rotation decisions; `retrieval.debug` diagnostics remain optional and internal.

### Result shapes

Direct/local:

```js
{
  ok: true,
  semResposta: false,
  text: 'Ready answer.',
  links: [{ name: 'Settings', address: '/settings' }],
  source: 'direct',
  match: 'qa' | 'chunk' | 'combined',
  items: [{ type: 'qa' | 'chunk', id, question?, topic?, title?, theme?, label? }],
  parts: ['Ready answer.'],
  level: 'simples' | 'intermediario' | 'avancado' | 'tecnico',
  contextSummary: {
    level: 'simples', topic: 'connection', previousTopic: 'account',
    topicChanged: true, topicChanges: [{ from: 'account', to: 'connection' }],
    recentTopics: ['connection'], lastSuggestions: [], lastContact: null, interactionCount: 2
  },
  summary: { /* same object as contextSummary */ },
  evidence: { hasEvidence: true, strength: 'strong', candidateCount: 2, weightedCoverage: 1 }
}
```

Model:

```js
{
  ok: true,
  semResposta: false,
  text: 'Ready answer.',
  links: [],
  source: 'model',
  parts: ['Ready answer.'],
  level: 'simples' | 'intermediario' | 'avancado' | 'tecnico',
  contextSummary: { /* updated summary */ },
  summary: { /* same object as contextSummary */ },
  evidence: { hasEvidence: true, strength: 'strong' | 'weak' | 'none', candidateCount: 3, weightedCoverage: 0.42 }
}
```

No answer:

```js
{
  ok: true,
  semResposta: true,
  needsClarification: false,
  text: 'Não foi capaz de encontrar uma resposta para a pergunta. ...',
  links: [],
  options: ['conexão'],           // strong word suggestions only (base/product vocabulary)
  suggestions: ['Como conectar a conta?', 'conexão'], // meaningful level-aware topics/questions
  topics: ['conexão'],
  nearbyQuestions: ['Como conectar a conta?'],
  contact: { name: 'Support', address: '/support' } | null,
  source: 'none',
  parts: ['Não foi capaz de encontrar uma resposta para a pergunta. ...'],
  level: 'simples' | 'intermediario' | 'avancado' | 'tecnico',
  contextSummary: { /* updated summary; includes lastSuggestions and lastContact */ },
  summary: { /* same object as contextSummary */ },
  evidence: { hasEvidence: false, strength: 'none', candidateCount: 0, weightedCoverage: 0 }
}
```

Error:

```js
{
  ok: false,
  error: {
    type: 'quota' | 'temporary' | 'configuration',
    message: '...',
    retryable: true,
    ownerProblem: false,
    retryAfterSeconds: 30 // optional
  },
  level: 'simples' | 'intermediario' | 'avancado' | 'tecnico',
  contextSummary: { /* updated summary */ },
  evidence: { hasEvidence: true, strength: 'weak', candidateCount: 2, weightedCoverage: 0.21 }
}
```

A `temporary` error also covers incomplete/truncated model output that cannot be safely trimmed to the last complete sentence; the motor never returns cut text or partial words. Visitor text strips internal identifiers/known ids/title prefixes/base meta phrases, slugs, raw/encoded links, and empty placeholders; absolute security promises are softened; backstage/origin references and provider/quota wording are removed or become a host-standard no-answer. No-answer offers only base-sustainable suggestions and never repeats the prior suggestion/contact direction from context. Combined answers require coherent parts, deduplicate closings, reject contradictory facts, and fall back to the single best item when composition fails. Weak/off-topic evidence below `weakEvidenceCoverage` asks a short clarifying question or returns a welcoming no-answer.

Any result may include `warnings: [{ type, term?, variants?, message }]` and, when `retrieval.debug` is true, `diagnostics`:

```js
{
  route: 'direct' | 'combined' | 'model' | 'no-answer' | 'error',
  topCandidateIds: ['q-1'],
  topCandidates: [{ id, type, score, bm25Score, weightedCoverage, matchedTerms: [{ term, kind, weight }] }],
  weightedCoverage: 1,
  margin: { delta, ratio, pass, competitorId } | null,
  matchedTermKinds: ['exact']
}
```

## `updateBase(base)`

Prepares and indexes the new base before atomic swap. Returns `getStats()` for the new snapshot. Failed preparation keeps the previous snapshot active. Preserves terms, synonyms, writing rules, contact, model, and retrieval configuration.

## `getTopics()`

Returns a copy of known topic/title labels.

## `getStats()`

```js
{
  qaCount: 0,
  chunkCount: 0,
  topicCount: 0,
  modelConfigured: false,
  indexedRecordCount: 0,
  vocabularySize: 0,
  aliasCount: 0,
  keywordCount: 0
}
```

## Exported helpers

Engine and errors: `createRagMotor`, `RagMotorError`, `ERROR_TYPES`, `classifyProviderError`, `parseRetryAfter`.

Model: `getAdapter`, `listProviders`, `createModelClient`, `assembleModelRequest`, `detectLevel`, `parseModelResponse`, `repairTruncatedModelText`.

Retrieval: `stemPortuguese`, `buildProtectedTermSet`, `analyzeToken`, `analyzeTextTokens`, `analyzeQuery`, `buildRetrievalIndex`, `searchIndex`, `analyzeQueryTokensToTerms`, `searchBase`, `searchNearbyQuestions`, `smoothedIdf`, `DEFAULT_FIELD_WEIGHTS`, `BM25_PARAMS`, `MATCH_WEIGHTS`, `DEFAULT_RETRIEVAL_CONFIG`, `validateRetrievalConfig`.

Base/text/sanitization: `prepareBase`, `chunkDocument`, `chunkDocuments`, `buildLexicon`, `resolveQuestion`, `GENERAL_PORTUGUESE_WORDS`, `normalizeText`, `normalizeQuestion`, `tokenize`, `stringSimilarity`, `damerauLevenshtein`, `phoneticKey`, `sanitizeText`, `containsAbsolutePromise`, `softenAbsolutePromises`, `containsProviderOrQuotaMention`, `findBackstageLeaks`, `containsBackstageMention`, `removeBackstageSentences`, `detectTermInconsistencies`.

Context/message helpers: `getContextInteractions`, `normalizeDeeperMaterial`, `extractPreviousOffers`, `buildUpdatedContextSummary`, `splitMessageParts`, `formatMessageParts`, `splitSentencesIntoParts`, `countWords`.

## TypeScript declarations

`src/index.d.ts` declares the motor configuration including `deeperMaterial`, QA/document/chunk inputs, aliases/keywords/links, ask options and pure conversation context/summary, `noAnswerText`, direct/model/no-answer/error results including `semResposta`, `parts`, `contextSummary`/`summary`, and `evidence`, no-answer `suggestions`, retrieval configuration and diagnostics, `ask`/`updateBase`/`getTopics`/`getStats`, exported gate/context/message helpers, defaults, and error types.

## Defaults and caps summary

- Alias cap: 20; keyword cap: 30.
- BM25: `k1 = 1.2`, `b = 0.75`.
- Field weights: QA question 5.0, aliases 4.5, keywords 3.5, topic 2.0, answer 1.0; chunk title 3.0, aliases 4.0, keywords 3.5, body 1.0.
- Match weights: exact 1.0, synonym 0.98, stem 0.92, fuzzy max 0.85.
- Fuzzy expansion: max 3 per term, threshold at least 0.78.
- Bonuses: phrase exact 0.35 / bigram 0.15; proximity/order max 0.08; context max 1.8; topic max 0.2.
- Direct/combined text strips internal ids, title prefixes, and base meta phrases; links remain structured `{ name, address }`; empty cleaned answers become no-answer.
- No-answer `suggestions` are meaningful, level-aware questions/topics, exclude the asked topic, and `options` word suggestions require strong similarity to base/product vocabulary.
- Every result includes `evidence`; model truncation is repaired to the last complete sentence or returned as a `temporary` error, never cut text.
- **Level-aware answers:** question level is detected from vocabulary/specificity, recorded as `result.level` on every result, and drives prompt framing (beginner: analogy + next step; advanced/technical: precision without beginner framing or basic analogies).
- **Final output gate:** hard zero-backstage gate strips identifiers/slugs/title prefixes/base/FAQ/source/model/provider/quota mentions/raw or encoded links/empty placeholders, softens absolute promises, and falls back to the host standard no-answer when the answer cannot be safely recomposed. Weak/off-topic evidence below `weakEvidenceCoverage` clarifies/no-answers instead of answering another topic.
- **Pure context/message contract:** host supplies up to the last 8 interactions plus a short summary with marked topic changes; result returns updated `contextSummary`/`summary` and never stores conversation. Composed parts average 20–25 words (`parts`); genuinely long single sentences stay intact. Advanced/technical answers include summary + `deeperMaterial` direction without beginner framing.
- Retrieval defaults: see the configuration block above.

---

## Related

- [API overview](README.md)
- [User guide](../user-guide/README.md)
- [Host base contract](../contracts/host-base-contract.md)
- [Model provider contract](../contracts/model-provider-contract.md)
