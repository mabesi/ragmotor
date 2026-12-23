# Retrieval Engine

**What you will accomplish:** understand owner synonyms, product terms, abbreviations, stopwords, stemming, fuzzy recognition, ambiguity handling, the analysis pipeline, index lifecycle, BM25F ranking, bonuses, and why ragmotor has no embeddings or vector database.

## Owner synonyms and product terms

Owner terms are the first recognition layer:

```js
const motor = createRagMotor({
  base: { qa: [{ id: 'orbit', question: 'What is OrbitDesk?', answer: 'OrbitDesk is the help tool.' }] },
  terms: {
    product: ['OrbitDesk'],
    synonyms: { OrbitDesk: ['help tool'] }
  }
});
```

A query using an owner synonym resolves to the product term before ranking. Product terms are protected from stemming.

## Recognition layers

1. **Owner synonym / exact known term** — highest priority.
2. **Sound and letter similarity** — tolerates swapped letters, missing letters, extra letters, and swapped syllables in a known term, e.g. `aidhande` and `andehandle` recognize `AideHandle`, `coneçao` recognizes `conexão`, `conetar` recognizes `conectar`.
3. **Model** — called only after local retrieval and decisions fail; the model may interpret badly written questions.

When similarity finds a near-tie too close to decide, the motor returns the closest options for the host to ask, without guessing a topic.

## Normalization and analysis pipeline

One shared pipeline is used for indexing and querying:

1. Expand known abbreviations (`vc` → `voce`, `pq` → `porque`, `q` → `que`, `tb` → `tambem`, `pra` → `para`, `p/` → `para`, `c/` → `com`, etc.).
2. Lowercase and strip accents for matching.
3. Tokenize on non-alphanumeric boundaries.
4. Remove Portuguese stopwords for content matching while keeping normalized text for phrase checks.
5. Apply owner synonym/product-term resolution and recognition layers.
6. Produce a surface token and a light Portuguese stem.

Stems are matching keys only; stored answers, questions, product terms, and output text are never rewritten with stems.

## Light Portuguese stemming

`stemPortuguese(token, protectedTerms?)` is conservative:

- Tokens shorter than 5 characters and tokens containing digits are not stemmed.
- Protected product terms/synonyms are returned as normalized surface tokens.
- Common plural forms are normalized first; final `-e` is removed for tokens of length >= 5 (for example `vende`/`vender` → `vend`).
- Explicit suffix families include `cancelar/cancelamento/cancelado`, `conectar/conectado/conexão`, `exportar/exportação/exportado`, `configurar/configuração`, `rastrear/rastreamento`, `atender/atendimento`, and `assinar/assinatura`.
- Near misses stay apart: `plano` ≠ `planta`, `conceito` ≠ `conectar`, `exposto` ≠ `exportar`.

The stemmer is a matching aid, not a full morphological analyzer.

## Index lifecycle

- `createRagMotor` prepares the base and builds the index once.
- `updateBase` builds the index for the new snapshot and swaps atomically.
- `ask` never rebuilds document statistics.
- QA items and chunks share one corpus for IDF.
- The index is in memory only; no file, database, cache, or network access is introduced.

## BM25F-style ranking

Default field weights:

| Record | Field | Weight |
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

Parameters: `k1 = 1.2`, `b = 0.75`. Smoothed IDF is `ln(1 + (N - df + 0.5) / (df + 0.5))`, finite and non-negative.

Match-kind weights:

- exact surface: `1.00`
- owner synonym/product-term: `0.98`
- stem-only: `0.92`
- fuzzy expansion / recognition fuzzy: at most `0.85`, scaled by similarity

A query term contributes once per record at its best match quality. BM25F field combination handles field importance.

### Bonuses

- Phrase: exact normalized phrase `+0.35`; adjacent bigram up to `+0.15` (keywords excluded because they are terms, not prose).
- Proximity/order: up to `+0.08`.
- Context: up to `+1.8` (bounded; raised from `0.8` in RM-006 for expanded real-battery bases), proportional to recency-weighted overlap with up to the last 8 supplied interactions plus summary/topic tokens; context breaks ties but never creates direct eligibility alone.
- Topic: up to `+0.2`.

`score = bm25Score + phraseBonus + proximityBonus + contextBoost + topicBoost`. Raw scores are ranking signals, not probabilities.

## Fuzzy expansion limits

- Exact, stem, and synonym hits come from inverted indexes.
- Fuzzy expansion scans vocabulary only when a query term has no exact, stem, or synonym hit.
- At most 3 expansions per term; threshold at least `0.78` (adjusted for short terms).

## Official evidence signal

Every result carries `evidence = { hasEvidence, strength, candidateCount, weightedCoverage }`, question-derived `level`, and an updated `contextSummary` (alias `summary`) while storing no conversation. `strong` requires a discriminative matched term and weighted coverage >= `0.5`; `weak` requires a discriminative matched term and coverage >= `0.12`; generic product words alone do not qualify. Weak/off-topic evidence below `weakEvidenceCoverage` asks a short clarifying question or returns a welcoming no-answer. The hard final gate removes internal ids/slugs/title prefixes/base/FAQ/source/model/provider/quota mentions/raw or encoded links/empty placeholders, softens absolute promises, and recomposes or falls back to the host standard no-answer when cleaning empties/exposes internals; combined composition checks coherence (closings, contradictions), splits long parts around 20–25 words on sentence boundaries (`parts`), and falls back to the single best item. No-answer offers only base-sustainable suggestions and never repeats prior suggestion/contact direction from context. Advanced/technical answers include summary + host `deeperMaterial` direction; model output truncated mid-sentence is trimmed to the last complete sentence or returned as a `temporary` error.

## Why no embeddings or vector database

ragmotor is a pure, dependency-free lexical engine:

- deterministic, testable ranking;
- no embedding model, embedding service, or vector database;
- no intermediate model call for query expansion or relevance judging;
- model remains the last layer only when local evidence is insufficient.

## Next steps

- See how evidence becomes a direct answer in [Direct answers and decisions](../user-guide/03-direct-answers-and-decisions.md).
- See tuning in [Evaluation and tuning](../development/evaluation-and-tuning.md).

---

## Related

- [Architecture](README.md)
- [API reference](../api/reference.md)
- [User guide](../user-guide/README.md)
- [Evaluation and tuning](../development/evaluation-and-tuning.md)
