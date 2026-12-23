# RM-004 — Local-first retrieval, evaluation, and standardized project structure

- **Version:** v0.2
- **Feature:** 0001
- **Status:** implemented
- **Legacy ID:** RM-004
- **Related block:** [../changes/0001-local-first-retrieval.md](../changes/0001-local-first-retrieval.md)


Status: done
Owner decision date: 2026-12-22
Target package: `ragmotor`
Current released version at approval: `0.1.1`

## 1. Objective

Improve ragmotor so that most answerable questions are resolved locally,
without calling an LLM, while keeping false direct answers rare.

The work has three inseparable parts:

1. Replace the current hand-weighted retrieval score with a deterministic,
   field-weighted BM25F-style ranker, light Portuguese stemming, item
   aliases/keywords, and a direct-answer decision based on evidence strength
   and margin over the best competing item.
2. Add a repeatable retrieval evaluation harness with a representative,
   synthetic fixture set. Measure the current implementation before changing
   the ranker and measure the new implementation with exactly the same cases.
3. Bring the repository and npm package layout to the owner's standardized
   project structure. Documentation and requests are written in English.
   `README.pt-BR.md` is the only translated documentation file. Documentation
   includes a complete user/developer guide under `docs/guide/`, not only a
   README and isolated reference pages.

Success is not "more direct answers at any cost". Success is a higher local
answer rate with measured direct-answer precision, measured false positives,
and no regression in recognition, no-answer behavior, model fallback, output
sanitization, or standardized errors.

## 2. Product constraints that do not change

- ragmotor remains a pure engine. It does not ship a knowledge base, an admin
  panel, conversation storage, or unanswered-question storage.
- The host system owns the base, product terms, synonyms, term context,
  writing rules, contact information, and the model key.
- The model key stays in memory only. It is never persisted, logged, returned,
  or written to documentation, tests, fixtures, or change records.
- No vector database.
- No embedding service or embedding model.
- No third-party search/RAG runtime dependency. Runtime dependencies remain
  empty.
- No intermediate LLM call for query expansion, intent classification, or
  relevance judging. The LLM remains the last layer, after local retrieval and
  local decision rules fail to produce a safe answer.
- Existing public behavior remains backward compatible unless this proposal
  explicitly adds an optional field or method.
- Portuguese language data remains Portuguese where it is product data:
  stopwords, abbreviations, general Portuguese vocabulary, stemming rules,
  Portuguese examples, and host-facing Portuguese answer text must not be
  translated merely to standardize documentation.
- Documentation, requests, decisions, change records, agent instructions,
  code comments, and test descriptions are in English.
- Do not publish a new npm version in this step. Do not change the package
  version. Release remains a separate owner-approved step.

## 3. Current state to preserve

At approval, the repository contains:

- ESM source under `src/`, with model adapters under `src/model/`.
- Node test suite under `tests/`.
- `README.md` in English and `README.pt-BR.md` in Portuguese.
- Logo and banner under `docs/design/assets/`.
- Requests under `docs/requests/` and completed-step records under
  `docs/changes/`, currently written in Portuguese.
- A GitHub Actions publish workflow using npm Trusted Publisher/OIDC.
- No runtime dependencies and Node.js `>=18`.

Current retrieval behavior that must be preserved or deliberately improved:

- Owner synonyms are the first recognition layer.
- Sound/letter similarity recognizes badly written known terms, including
  swapped syllables.
- Ambiguous near-ties ask for clarification instead of guessing a topic.
- Question text weighs more than answer text; chunk title/theme contributes
  to chunk ranking.
- Neighboring words, word order, phrase matches, previous context, and topic
  context help disambiguate.
- Direct QA, direct chunk, and combined local answers are attempted before
  the model.
- `semResposta: true` is returned when the base does not support an answer;
  the host decides whether to store the unanswered question.
- Output is clean text plus separate links. Raw Markdown, loose routes, and
  truncated sentences must not reach the visitor.
- Provider errors remain typed as quota, temporary failure, or configuration.

## 4. Standardized repository structure

Adopt the same project-control pattern used by the owner's standardized
projects, adapted to the `RM-` request prefix and the existing brand assets.
The target layout is:

```text
.
├── .assistant/
│   └── README.md
├── .github/
│   └── workflows/
│       ├── ci.yml
│       └── publish.yml
├── .gitignore
├── AGENTS.md
├── LICENSE
├── README.md
├── README.pt-BR.md
├── docs/
│   ├── README.md
│   ├── guide/
│   │   ├── README.md
│   │   ├── 01-getting-started.md
│   │   ├── 02-knowledge-base.md
│   │   ├── 03-recognition-and-retrieval.md
│   │   ├── 04-direct-answers-and-decisions.md
│   │   ├── 05-model-providers.md
│   │   ├── 06-host-integration.md
│   │   ├── 07-evaluation-and-tuning.md
│   │   ├── 08-api-reference.md
│   │   ├── 09-errors-and-troubleshooting.md
│   │   ├── 10-security-and-privacy.md
│   │   ├── 11-migration-and-versioning.md
│   │   └── 12-faq.md
│   ├── assets/
│   │   ├── banner.webp
│   │   └── logo.webp
│   ├── changes/
│   │   ├── RM-001.md
│   │   ├── RM-002.md
│   │   ├── RM-003.md
│   │   └── RM-004.md
│   ├── decisions/
│   │   └── 2026-12-22-local-first-retrieval-and-english-docs.md
│   └── requests/
│       ├── RM-001-rag-engine.md
│       ├── RM-002-publish-workflow.md
│       ├── RM-003-publish-version-0-1-1.md
│       └── RM-004-local-first-retrieval.md
├── package.json
├── scripts/
│   └── evaluate-retrieval.mjs
├── src/
│   ├── index.d.ts
│   ├── index.js
│   ├── model/
│   └── retrieval/
└── tests/
    └── fixtures/
        └── retrieval-cases.json
```

Implementation notes:

- Existing source modules may stay where they are if moving them would create
  churn without improving clarity. New retrieval-specific modules go under
  `src/retrieval/`. Do not perform a cosmetic rewrite of unrelated modules.
- Keep `docs/design/assets/logo.webp` and `docs/design/assets/banner.webp` at their current
  paths because both READMEs already reference them.
- Rename the three existing Portuguese request files to the English slugs
  above and translate their full contents to English. Update every internal
  reference to the renamed files.
- Translate `docs/versions/v0.1/changes/0001-rag-engine.md`, `RM-002.md`, and `RM-003.md` to
  English without changing the historical facts, dates, test counts, version
  numbers, or verification claims.
- Add `docs/README.md` as the project-control index. It must explain the
  purpose and naming convention for `requests/`, `changes/`, and
  `decisions/`, the request status values, and the English documentation
  rule with the single `README.pt-BR.md` exception.
- Add `AGENTS.md` with:
  - read-first order;
  - product/coordination and implementation roles;
  - proposal-before-work and change-record-after-work rules;
  - English documentation/request rule;
  - no secrets in the repository;
  - no production release or npm publication without recorded owner approval;
  - nothing is done until tests/evaluation have actually run;
  - Portuguese language data is product data and is not translated as
    documentation.
- Add `.assistant/README.md` as a short pointer to canonical paths only. It
  must not become a parallel inbox or duplicate source of truth.
- Add `.gitignore` covering at least `.env`, `.env.*` except
  `.env.example`, `node_modules/`, `coverage/`, `*.log`, and `.DS_Store`.
- Add `.github/workflows/ci.yml` for pushes and pull requests. It runs the
  test suite and the retrieval evaluation on Node.js 18, 20, and 22. It uses
  no secrets and does not publish anything.
- Keep `.github/workflows/publish.yml` behavior unchanged: Trusted
  Publisher/OIDC, provenance, public access, no npm token.

## 5. Standardized npm package structure

Update `package.json` without changing `name`, `version`, `license`, or the
publish workflow:

- Keep `"type": "module"` and Node.js `>=18`.
- Add `"types": "./src/index.d.ts"`.
- Change `exports` to expose types and the ESM entry point:

  ```json
  "exports": {
    ".": {
      "types": "./src/index.d.ts",
      "default": "./src/index.js"
    }
  }
  ```

- Add `"sideEffects": false` only after verifying that importing the package
  has no required side effect.
- Add relevant English `keywords`, `homepage`, and `bugs` metadata pointing
  to the public GitHub repository. Do not invent an author identity.
- The published tarball must contain only what consumers need:
  - `src/` including `src/index.d.ts`;
  - `README.md`;
  - `README.pt-BR.md`;
  - `LICENSE`;
  - `docs/design/assets/logo.webp`;
  - `docs/design/assets/banner.webp`.
- Tests, fixtures, scripts, requests, decisions, change records, agent files,
  workflow files, and `docs/guide/` must not be included in the npm tarball.
  The guide lives in the repository and is linked from both READMEs.
- Verify the exact tarball contents with `npm pack --dry-run` and record the
  file list summary in the change record.
- Add `scripts.evaluate` for the evaluation harness. Keep `npm test` as the
  full correctness gate; evaluation is a separate quality gate and must also
  pass in CI.

Create `src/index.d.ts` covering the public API exported from
`src/index.js`, including the new optional fields and methods in this
proposal. The declarations must describe the real runtime behavior; do not
declare options that are not implemented. At minimum, type:

- motor configuration;
- QA items, documents, chunks, aliases, keywords, and links;
- ask options and conversation context;
- direct/model/no-answer/error results, including `semResposta`;
- retrieval configuration and optional diagnostics;
- `ask`, `updateBase`, `getTopics`, and `getStats`;
- exported helper functions and error types that remain public.

## 6. Base model additions: aliases and keywords

Extend the host-provided base without breaking existing shapes.

### 6.1 QA items

A QA item may now include:

```js
{
  id: 'connect-assistant',
  question: 'How do I connect my assistant?',
  aliases: [
    'How do I link my assistant?',
    'Where do I put the key?'
  ],
  keywords: ['connection', 'key', 'link'],
  answer: '...',
  topic: 'connection',
  links: []
}
```

Accepted input aliases for compatibility:

- `aliases`
- `alternativeQuestions`
- `perguntasAlternativas`

Accepted keyword field names:

- `keywords`
- `palavrasChave`

### 6.2 Documents and chunks

Documents and pre-sliced chunks may include the same `aliases` and
`keywords` fields. When a document is sliced by ragmotor, document-level
aliases/keywords are inherited by its chunks unless a chunk provides its own
value. When the host provides pre-sliced chunks, chunk-level values win over
document-level values.

### 6.3 Normalization rules

- Ignore non-array alias/keyword values instead of throwing.
- Ignore non-string entries, trim whitespace, drop empty entries, and
  de-duplicate after normalization.
- Cap aliases at 20 per item and keywords at 30 per item to prevent an
  accidental base dump from dominating the index. Document the caps.
- Aliases are alternative ways to ask, not alternative answers. They are
  indexed as a high-weight question-like field.
- Keywords are discriminative terms, not prose. They are indexed as a
  high-weight metadata field, below question/aliases and above answer/body.
- Existing Portuguese field names already accepted by `prepareBase` keep
  working.

## 7. Index construction

Build the retrieval index once per base snapshot, during `createRagMotor` and
again only when `updateBase` is called. A question must not rebuild document
statistics.

The index must contain, for every QA item and chunk:

- stable item id and type;
- field token arrays for question, aliases, keywords, topic/title/theme,
  answer/body;
- original normalized text needed for phrase matching and output;
- field lengths;
- term frequencies per field;
- document frequency per analyzed term across the unified QA+chunk corpus;
- average field length per field across records that have that field;
- an inverted index from analyzed term to candidate records/fields;
- vocabulary needed for bounded fuzzy expansion;
- topic/title metadata used for context disambiguation and combined answers.

Implementation requirements:

- Treat QA items and chunks as one corpus for IDF so that a term common in
  the whole base is worth less than a rare discriminative term.
- Keep the index in memory only. No file, database, cache service, or network
  access is introduced.
- Index construction must be deterministic for the same input order.
- Duplicate ids: keep current behavior if already defined; otherwise, do not
  silently merge records. Retrieval diagnostics and evaluation expectations
  refer to ids, so the documentation must tell hosts to provide stable,
  unique ids for items they want to evaluate.
- Add `updateBase(base)` to the motor instance:
  - prepares and indexes the new base completely before swapping it in;
  - swaps the snapshot atomically from the caller's point of view;
  - preserves terms, synonyms, writing rules, contact, model configuration,
    and retrieval configuration;
  - refreshes known links, topics, vocabulary, and statistics;
  - returns the same shape as `getStats()` for the new snapshot;
  - if preparation throws, the previous snapshot remains active.
- Extend `getStats()` with index facts that do not leak base content, such as
  `indexedRecordCount`, `vocabularySize`, and `aliasCount`. Keep existing
  fields.

## 8. Portuguese text analysis and light stemming

Use one shared analysis pipeline for indexing and querying. A term must not
be analyzed one way in the base and another way in the question.

Pipeline order:

1. Expand known abbreviations.
2. Lowercase and strip accents for matching.
3. Tokenize on non-alphanumeric boundaries.
4. Remove stopwords for content matching, while retaining the normalized
   question string for exact/phrase checks.
5. Apply owner synonym/product-term resolution at the existing recognition
   layer.
6. Produce both the surface token and a light Portuguese stem for indexing
   and query matching.

Add a conservative stemmer, for example `stemPortuguese(token)` in
`src/retrieval/stemmer.js`, exported only if it is useful as public API and
typed in `src/index.d.ts`.

Stemming rules:

- Deterministic, dependency-free, and documented with examples.
- Do not stem tokens shorter than 5 characters.
- Do not stem tokens containing digits.
- Do not stem owner product terms or tokens explicitly protected by the
  lexicon.
- Normalize common plural forms before suffix reduction.
- Reduce common Portuguese verb/noun families so forms such as
  `cancelar`, `cancelamento`, and `cancelado` share a stem; likewise
  `conectar`, `conexão`, and `conectado` where the rule can do so safely.
- Prefer a short, explicit suffix table over an aggressive generic stemmer.
  Every suffix rule needs a positive test and at least one near-miss test
  showing that unrelated words are not collapsed.
- The stem is a matching key only. Never rewrite the visitor's question,
  the stored answer, product terms, or output text with stems.
- Exact surface matches score higher than stem-only matches.

## 9. BM25F-style ranking

Replace the current fixed coverage/order/proximity score as the primary
ranker with a field-weighted BM25F-style score. Keep phrase, proximity,
order, context, and topic signals only as bounded secondary bonuses.

### 9.1 Fields and default weights

Default field weights, before BM25 saturation:

| Record | Field | Default weight |
| --- | --- | ---: |
| QA | question | 5.0 |
| QA | aliases | 4.5 |
| QA | keywords | 3.5 |
| QA | topic | 2.0 |
| QA | answer | 1.0 |
| Chunk | title/theme | 3.0 |
| Chunk | aliases | 4.0 |
| Chunk | keywords | 3.5 |
| Chunk | body | 1.0 |

The exact defaults may be tuned only through the evaluation fixture, and the
final values must be documented in `docs/architecture/retrieval-engine.md` and the change record.

### 9.2 Scoring requirements

- Use smoothed IDF so rare terms matter more than common terms and no term
  produces a negative or infinite weight.
- Use BM25 term-frequency saturation and field-length normalization. A long
  answer must not win merely because it repeats common words.
- Use standard starting parameters `k1 = 1.2` and `b = 0.75`, unless the
  evaluation fixture justifies a documented change.
- Query-term match weights:
  - exact surface match: `1.00`;
  - owner synonym/product-term resolution: `0.98`;
  - stem-only match: `0.92`;
  - fuzzy expansion match: at most `0.85`, scaled by similarity.
- A query term contributes once per record at its best match quality. Do not
  count the same query term repeatedly because it appears in several fields;
  BM25F field combination handles field importance.
- Phrase bonus: exact normalized phrase or strong adjacent-bigram match adds
  a bounded bonus. It must not outweigh missing discriminative terms.
- Proximity/order bonus: bounded and smaller than the phrase bonus.
- Context/topic boost: bounded, documented, and never sufficient by itself to
  make an item direct-answer eligible. Context breaks ties; it does not
  create evidence.
- Scores must be finite, deterministic, and comparable within one query.
  Document that raw scores are ranking signals, not probabilities.
- Candidate generation should use the inverted index for exact/stem/synonym
  terms. Fuzzy expansion scans vocabulary only for query terms with no
  exact, stem, or synonym hit, with a documented maximum number of
  expansions per term.
- Preserve the existing fuzzy recognition strength for known product terms,
  including sound/letter similarity and swapped syllables. BM25F ranks
  evidence; it does not replace the recognition layer.

### 9.3 Candidate result shape

`searchBase` remains exported and backward compatible. Each candidate keeps
its existing identifying fields and gains, where applicable:

- `score`: final ranking score;
- `bm25Score`: field-weighted lexical score before bounded bonuses;
- `coverage`: unweighted content-token coverage, kept for compatibility;
- `weightedCoverage`: IDF-weighted share of discriminative query terms
  matched by the record;
- `matchedTerms`: analyzed query terms matched, with match kind;
- `fieldScores`: per-field contribution summary;
- `phraseMatch`: boolean;
- `contextBoost` and `topicBoost`: bounded bonus values actually applied.

Do not expose base text in diagnostics beyond what `searchBase` already
returns through candidate items.

## 10. Direct-answer decision by evidence and margin

A high rank alone is not permission to answer directly. Implement an explicit
local decision step after ranking.

For each candidate, compute:

- weighted coverage of discriminative query terms;
- whether the match came from question/aliases/keywords/title or only from
  answer/body;
- phrase or exact-alias evidence;
- final score;
- margin over the best competing candidate, using both absolute difference
  and ratio so the rule works for short and long questions;
- whether the competitor is truly competing: a different item whose answer
  or topic would lead the visitor somewhere different. Duplicate items with
  the same normalized answer do not block each other.

Decision order remains:

1. Exact stored question or exact alias.
2. Direct QA.
3. Direct chunk.
4. Combined local answer from two or three items.
5. Model fallback with retrieved evidence.
6. No-answer result.

Direct QA eligibility requires all of the following, using documented
defaults that may be tuned only through evaluation:

- weighted coverage at or above the direct threshold;
- at least one strong-field match in question, aliases, or keywords, unless
  the whole normalized question is an exact phrase in the answer;
- score at or above the minimum evidence floor;
- clear margin over the best competing item, unless the top item is an exact
  question/alias match;
- no unresolved recognition ambiguity.

Direct chunk eligibility requires:

- weighted coverage at or above the chunk threshold;
- title/theme, alias, keyword, or exact-phrase evidence, or exceptionally
  strong body coverage;
- clear margin over competing chunks/QA items;
- the chunk is complete enough to answer alone under the existing chunking
  rules. A partial chunk that needs joining goes to combined or model.

Combined local answer requirements:

- Two or three items maximum.
- Greedy selection by newly covered IDF-weighted query terms, with a
  redundancy penalty for items covering the same terms.
- Every selected item must contribute at least one discriminative term not
  covered by the others.
- Union weighted coverage must reach the combined threshold.
- Each selected item must pass a minimum individual relevance floor.
- Do not combine items merely because together they contain the words; if the
  topics are unrelated and the question is not multi-part, prefer model or
  no-answer over a stitched answer.
- Keep the existing organized output format and link de-duplication.

Configuration:

```js
createRagMotor({
  retrieval: {
    directWeightedCoverage: 0.72,
    directMarginRatio: 1.18,
    directMarginDelta: 0.35,
    chunkWeightedCoverage: 0.78,
    combinedWeightedCoverage: 0.88,
    maxCandidates: 8,
    debug: false
  }
})
```

- These are starting defaults for implementation and evaluation, not magic
  constants to hide in code. Final defaults must be justified by the fixture
  results and documented.
- Validate configuration: thresholds are finite numbers in documented
  ranges; invalid values throw a clear `TypeError` at construction time.
- `debug: true` adds a `diagnostics` object to results with route, top
  candidate ids/scores, weighted coverage, margin, and matched-term kinds.
  Diagnostics are off by default and never include the model key, full base
  text, or visitor data beyond the current question's analyzed terms.

## 11. Model fallback with less, better context

When local decision rules do not answer:

- Send the model only candidates above the evidence floor, de-duplicated by
  item id and normalized answer/body, capped by `maxCandidates` and by a
  documented total character budget.
- Order evidence by final rank. Include source id, type, title/topic, and
  text needed to answer. Do not send the whole base.
- If no candidate passes the evidence floor, preserve the existing third
  recognition layer: the model may interpret a badly written question, but
  the prompt must still require a no-answer outcome when the base does not
  support the answer.
- Do not add a separate model call to rewrite or expand the query.
- Keep existing writing rules: answer only from the base, no absolute
  guarantees, no invented screens/buttons/steps, technical terms explained,
  links by page name, level follows the question, clean output.
- A model answer remains `source: 'model'`. A local answer remains
  `source: 'direct'` with the existing `match` values.

## 12. Evaluation harness

Add `tests/fixtures/retrieval-cases.json` and
`scripts/evaluate-retrieval.mjs`.

### 12.1 Fixture rules

- At least 120 synthetic cases. No private AideHandle, AideBlog, customer,
  or personal data.
- The fixture includes its own small synthetic base with stable item ids,
  aliases, keywords, QA items, loose documents, and pre-sliced chunks.
- Each case states:
  - `id`;
  - `question`;
  - optional conversation `context`;
  - `expectedItemIds` in acceptable-answer order, empty for no-answer cases;
  - `expectedRoute`: `direct`, `combined`, `model`, or `no-answer`;
  - `category`.
- Required categories, each with multiple cases:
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
  - near-duplicate competing items where margin must prevent a wrong direct
    answer;
  - answer present only in a document chunk;
  - question with no answer in the base;
  - question that looks answerable but is not supported by the base;
  - technical question and lay question on the same topic.
- At least 20% of cases must be no-answer or model-route cases so the harness
  measures restraint, not only recall.

### 12.2 Metrics

The script prints a compact table and exits non-zero when a gate fails.
Report at least:

- Recall@1, Recall@3, Recall@5;
- MRR;
- direct-answer precision;
- direct-answer recall on cases expected to be direct;
- false direct-answer rate on model/no-answer cases;
- local answer rate on answerable cases (`direct` + `combined`);
- model-call rate, using a mock model so evaluation never calls a provider;
- no-answer accuracy;
- route confusion summary;
- index-build time and query latency p50/p95 for the fixture base.

### 12.3 Baseline and gates

- Before changing the ranker, run the harness against the current
  implementation and save the baseline numbers for the change record. If the
  harness needs small compatibility shims to run against the old code, keep
  them in the script, not in production code.
- After implementation, run the same fixture unchanged. Do not edit cases to
  make the new ranker pass. A case may be corrected only if it is objectively
  inconsistent with its own synthetic base, and the correction must be
  explained in the change record.
- Minimum gates for this step:
  - Recall@5 at least `0.95`;
  - MRR at least `0.85`;
  - direct-answer precision at least `0.95`;
  - false direct-answer rate at most `0.02`;
  - local answer rate at least `0.70` of answerable cases;
  - no-answer accuracy at least `0.90`;
  - zero real provider calls during evaluation.
- If a gate cannot be met without weakening another gate, stop and report the
  trade-off with numbers instead of silently lowering thresholds.

## 13. Documentation and complete guide to write or update

All documentation below is in English, except `README.pt-BR.md`.
Documentation means the complete guide in `docs/guide/` plus the project
control records. A long README is not a substitute for the guide.

### 13.1 README files

- `README.md`
  - Keep logo, tagline, Portuguese link, description, and banner.
  - Update features for BM25F-style ranking, stemming, aliases/keywords,
    margin-based direct answers, `updateBase`, and evaluation.
  - Show aliases/keywords in the usage example.
  - Link prominently to `docs/user-guide/README.md` as the complete guide.
  - State clearly: no vector database, no embeddings, no runtime
    dependencies, model only when local evidence is not enough.
- `README.pt-BR.md`
  - Mirror the user-facing README changes in Portuguese and link to the
    English complete guide. It remains the only translated documentation
    file.

### 13.2 Complete guide: `docs/guide/`

Create a complete, navigable guide for a developer integrating ragmotor into
a real host system. Every chapter is in English, starts with what the reader
will accomplish, uses runnable examples where applicable, links to the
previous/next chapter, and links back to `docs/user-guide/README.md`. Examples
must match the implemented API and must never contain a real key, token,
private base, or personal data.

- `docs/user-guide/README.md` — guide index and reading paths:
  - five-minute start;
  - full integration path;
  - tuning/evaluation path;
  - chapter table with audience and purpose;
  - package boundaries: what ragmotor owns and what the host owns.
- `docs/user-guide/01-getting-started.md`
  - installation, Node.js requirement, minimal motor, first direct answer,
    first no-answer result, and how to run without a model.
- `docs/user-guide/02-knowledge-base.md`
  - QA items, aliases, keywords, topics, links, loose documents, pre-sliced
    chunks, stable ids, caps, base quality rules, and `updateBase` after the
    host changes published content.
- `docs/architecture/retrieval-engine.md`
  - owner synonyms, product terms, abbreviations, stopwords, light
    Portuguese stemming, fuzzy/sound recognition, ambiguity, analysis
    pipeline, index lifecycle, BM25F fields/weights, IDF, match-kind
    weights, phrase/proximity/context bonuses, and why there are no
    embeddings or vector database.
- `docs/user-guide/03-direct-answers-and-decisions.md`
  - exact, direct QA, direct chunk, combined, model, and no-answer routes;
    weighted coverage, evidence floor, competitor margin, duplicate-answer
    handling, context limits, retrieval configuration, diagnostics, and how
    to interpret `source`, `match`, and `semResposta`.
- `docs/user-guide/04-model-providers.md`
  - supported providers/adapters, configuration shape, key handling, model
    fallback boundary, evidence capping/deduplication, writing rules, term
    context, conversation context, level adaptation, and standardized
    provider errors.
- `docs/user-guide/05-host-integration.md`
  - end-to-end host pattern: loading published content, building the base,
    refreshing with `updateBase`, rendering text/links safely, storing
    unanswered questions in the host, turning reviewed unanswered questions
    into aliases/FAQ items, rate limiting in the host, and separating public
    content from internal content.
- `docs/development/evaluation-and-tuning.md`
  - running `npm run evaluate`, fixture design, categories, metric
    definitions, gates, baseline/final comparison, building a private host
    evaluation set without committing private data, tuning thresholds by
    evidence, and the precision/local-rate trade-off.
- `docs/api/reference.md`
  - complete public API reference: configuration, base shapes, retrieval
    options, ask options/results, errors, `updateBase`, `getTopics`,
    `getStats`, exported helpers, defaults, caps, and TypeScript declarations.
- `docs/user-guide/06-errors-and-troubleshooting.md`
  - quota, temporary failure, and configuration errors; retry guidance;
    common integration mistakes; why a question went to model/no-answer;
    using diagnostics; alias/keyword mistakes; stale base snapshots.
- `docs/architecture/security-and-privacy.md`
  - key handling, no secret persistence/logging, public-content boundary,
    prompt-injection treatment of base/context as data, link sanitization,
    diagnostics privacy, unanswered-question storage responsibility, and
    what not to put in fixtures or issues.
- `docs/user-guide/07-migration-and-versioning.md`
  - upgrading from `0.1.1`, backward-compatible additions, behavior changes
    in ranking/direct decisions, re-running evaluation before release, and
    versioning expectations. Do not promise a release date or version that
    the owner has not approved.
- `docs/user-guide/08-faq.md`
  - concise answers: why no embeddings, why no vector database, when the
    model is called, how to raise the local answer rate safely, how aliases
    differ from synonyms/keywords, how large a base can be, and what the host
    must still build.

Guide quality rules:

- No chapter may be a stub, placeholder, or copied README paragraph.
- Every configuration option and result field implemented in this proposal
  must appear in the API reference and in at least one task-oriented chapter.
- Every code example must be syntactically valid JavaScript and consistent
  with `src/index.d.ts`.
- Internal links must resolve. Chapter order in the index, previous/next
  links, and filenames must agree.
- Do not document unimplemented behavior as available. Future ideas must be
  labeled as not implemented or omitted.

### 13.3 Project-control documentation

- `docs/README.md`
  - Project-control conventions described in section 4, plus a link to the
    complete guide.
- `docs/archive/decisions/2026-12-22-local-first-retrieval-and-english-docs.md`
  - Decision: local lexical retrieval first; no embeddings/vector database;
    no third-party search dependency; English documentation/requests and a
    complete `docs/guide/`, with `README.pt-BR.md` as the only exception;
    standardized project structure.
  - Include alternatives considered: adopting a third-party lexical search
    package, in-memory vector index, embedded vector database, and LLM query
    expansion. State why each was rejected for this package.
- Translate and rename RM-001, RM-002, and RM-003 requests; translate their
  change records. Preserve facts and verification history.
- Update this proposal status to `done` only when implementation, tests,
  evaluation, complete guide, documentation, and change record are complete.

## 14. Tests

Keep all existing tests passing. Do not weaken or delete an existing test to
make the new ranker pass. Translate test descriptions to English where files
are touched; Portuguese input strings inside tests remain Portuguese when
they exercise Portuguese behavior.

Add focused tests for:

- stemmer positive families and near-miss non-collapses;
- protected product terms and short/digit tokens not being stemmed;
- IDF: a rare discriminative term outranks repeated common terms;
- field weights: question/alias/keyword match outranks answer-only match;
- alias exact match answers directly without a model call;
- keywords help retrieval without becoming answer text;
- fuzzy expansion only when exact/stem/synonym lookup misses;
- margin rule: near-duplicate competitor prevents a wrong direct answer;
- duplicate same-answer items do not block a direct answer;
- context breaks a tie but cannot create direct eligibility alone;
- combined answer uses weighted coverage and every pick contributes;
- unrelated items are not stitched into a combined answer;
- `updateBase` swaps content, links, topics, and stats; failed preparation
  keeps the previous snapshot;
- invalid retrieval configuration throws at construction;
- diagnostics are absent by default and present only with `debug: true`;
- model context is capped, de-duplicated, and ordered by rank;
- no-answer cases do not become direct answers because of common words;
- package exports still load under Node.js 18.

## 15. Implementation order

1. Add the evaluation fixture and harness. Record baseline metrics against
   the current implementation.
2. Add aliases/keywords normalization and index construction, including
   `updateBase`, without changing the public result shape.
3. Add the stemmer and shared analysis pipeline with unit tests.
4. Implement BM25F-style ranking and candidate diagnostics.
5. Implement evidence/margin direct decision and weighted combined answer.
6. Cap and de-duplicate model evidence.
7. Tune only documented defaults against the unchanged fixture. Record every
   default changed from section 10 and why.
8. Standardize repository structure, translate existing requests/changes,
   and write the complete English guide in `docs/guide/` plus the
   project-control documentation set.
9. Add type declarations and package metadata; verify `npm pack --dry-run`.
10. Run full verification and write `docs/versions/v0.2/changes/0001-local-first-retrieval.md`.

## 16. Verification

Run and record the actual results:

```bash
npm test
npm run evaluate
npm pack --dry-run
git diff --check
```

Also verify:

- CI workflow file is valid and uses no secrets.
- Publish workflow still uses Trusted Publisher/OIDC and no npm token.
- README image paths still resolve to `docs/design/assets/logo.webp` and
  `docs/design/assets/banner.webp`.
- Every `docs/guide/` chapter exists, is linked from the guide index, has
  working previous/next navigation, and contains no stub or placeholder.
- Guide code examples match the implemented API and `src/index.d.ts`.
- No documentation/request/decision/change file outside `README.pt-BR.md`
  remains in Portuguese. Portuguese examples and language data are allowed
  and must be identifiable as examples/data, not prose documentation.
- No secret, token, password, personal data, or private base content was added
  to code, tests, fixtures, documentation, or the change record.
- Package version remains `0.1.1` and nothing was published.

## 17. Acceptance criteria

This proposal is done only when all of the following are true:

- Evaluation baseline and final metrics are recorded side by side in
  `docs/versions/v0.2/changes/0001-local-first-retrieval.md`, using the same fixture.
- All gates in section 12.3 pass, or the step stops with a numeric trade-off
  report instead of claiming completion.
- Local answer rate on answerable fixture cases is at least 70%, with direct
  precision at least 95% and false direct rate at most 2%.
- Existing tests pass, new tests cover section 14, and `npm test` is green.
- Aliases, keywords, stemming, BM25F-style ranking, margin decision,
  weighted combined answer, `updateBase`, retrieval configuration, and
  optional diagnostics work as specified.
- Model fallback receives capped, de-duplicated evidence and is not called
  for local direct/combined answers.
- Repository layout matches section 4, including `AGENTS.md`,
  `.assistant/README.md`, `docs/README.md`, `docs/decisions/`, CI, and
  `.gitignore`.
- Documentation and requests are in English; the complete guide exists in
  `docs/guide/` with all chapters from section 13.2; `README.pt-BR.md` is
  the only translated documentation file.
- `src/index.d.ts` matches the runtime public API.
- `npm pack --dry-run` shows only the consumer files listed in section 5.
- Runtime dependencies remain empty; no embeddings, vector database, or
  third-party search package was added.
- Version remains `0.1.1`; no npm publication occurred.
- `docs/versions/v0.2/changes/0001-local-first-retrieval.md` records what landed, files changed, defaults
  tuned, baseline/final metrics, test count, evaluation result, tarball
  contents summary, and known limits.

## 18. Out of scope

- Publishing a new npm version or changing the version number.
- Adding embeddings, a vector index, or a vector database.
- Adding a third-party search/RAG dependency.
- LLM query expansion or an intermediate relevance-judging model call.
- Translating Portuguese language data or host-facing Portuguese answer text.
- Changing model provider adapters, except for evidence capping/deduplication
  required by section 11.
- Building an admin panel, base editor, analytics dashboard, or storage for
  unanswered questions.
- Importing private AideHandle/AideBlog bases or questions into fixtures.
