# 02 — Knowledge Base

**What you will accomplish:** structure QA items, aliases, keywords, topics, links, loose documents, and pre-sliced chunks; apply the normalization caps; keep ids stable; and refresh content with `updateBase`.

## QA items

```js
{
  id: 'connect-assistant',
  question: 'How do I connect my assistant?',
  aliases: [
    'How do I link my assistant?',
    { text: 'How do I attach my assistant?', type: 'equivalent', confidence: 0.95 }
  ],
  keywords: ['connection', 'key', 'link'],
  answer: 'Open Settings, click Connect assistant, paste the key, and save.',
  topic: 'connection',
  links: [{ name: 'Settings', address: '/settings' }]
}
```

Field roles:

- `id`: stable unique identifier for diagnostics and evaluation. Provide unique ids for items you want to identify.
- `question`: the main way to ask; highest-weight field.
- `aliases`: alternative ways to ask, indexed as a high-weight question-like field. Entries may be strings (default relation `equivalent`, confidence `1`) or typed objects `{ text, type, confidence? }`. Direct-authorizing types (`equivalent`, `morphological`, `abbreviation`, `spelling_variant`) may sustain a direct answer; `related`, `broader`, `narrower`, and `opposite` only retrieve candidates and never authorize direct on their own.
- `keywords`: discriminative terms, indexed below question/aliases and above answer/body. They are not prose and do not become answer text. Multiword keywords also seed compound-expression recognition.
- `expressions` (base-level or motor config): optional host-curated multiword units such as `segunda via`, `dar baixa`, `não consigo acessar`, `deixar de pagar`; expressions are recognized as compound units during indexing/querying.
- `answer`: stored answer returned by direct QA.
- `topic`: used for context/topic boosts, combined labels, and no-answer topics.
- `links`: `{ name, address }` pairs returned separately from `text`.

Compatibility input names accepted: `pergunta`, `q`, `title` for question; `resposta`, `a`, `text`, `content` for answer; `alternativeQuestions`, `perguntasAlternativas` for aliases; `palavrasChave` for keywords; `tema`, `subject` for topic; `vinculos` for links.

## Aliases and keywords normalization

- Non-array values are ignored instead of throwing.
- Alias entries may be strings or `{ text, type?, confidence? }` objects; other/non-object invalid entries are ignored. Text is trimmed; empty entries are dropped.
- Entries are de-duplicated after normalization (accents, case, whitespace).
- Aliases are capped at **20 per item**.
- Non-string keyword entries are ignored; strings are trimmed; empty entries are dropped; keywords are capped at **30 per item**.
- The caps prevent an accidental base dump from dominating the index.

## Loose documents and chunks

```js
{
  title: 'Billing',
  aliases: ['Payments'],
  keywords: ['invoice', 'boleto'],
  text: '# Duplicate invoice\nOpen My Payments and click Duplicate.\n\n# Invoice note\nDownload the invoice note as PDF.'
}
```

Loose documents are sliced by Markdown headings or paragraphs into chunks. Each chunk gets its own title and theme. Document-level aliases and keywords are inherited by generated chunks.

Pre-sliced chunks can be provided under `base.chunks` or inside a document's `chunks` array:

```js
{
  title: 'Storage',
  chunks: [
    {
      id: 'storage-limit',
      title: 'Storage limit',
      theme: 'storage attachments',
      aliases: ['How much space do I have?'],
      keywords: ['storage', 'attachments'],
      text: 'Each account has 5 GB of storage for attachments.'
    }
  ]
}
```

Chunk-level aliases and keywords win over document-level values when provided.

## Stable ids

Provide stable unique ids for QA items and pre-sliced chunks. Generated loose-document chunks without explicit ids receive deterministic `chunk-N` ids based on input order; if a document has `id`, generated chunk ids are prefixed from it.

## Typed relations and compound expressions

Owner relations are configured under `relations` or `terms.synonyms` with `{ term, canonical/target, type, confidence }` (or typed objects inside a synonyms array). Relation types are `equivalent`, `morphological`, `abbreviation`, `spelling_variant` (direct-authorizing when remaining evidence suffices) and `related`, `broader`, `narrower`, `opposite` (retrieval-only; never direct on their own; `opposite` is never equivalence). Untyped strings remain `equivalent` with confidence `1`.

Host-curated expressions live in `config.expressions`, `terms.expressions`, or `base.expressions` as strings or `{ text }` objects. The motor also conservatively seeds candidate expressions from multiword keywords, chunk titles/themes without stopwords, and common cue patterns (`dar` + token, `deixar de` + token, `não consigo` + token, `consigo` + tokens). Domain expressions remain the host's curated content.

## Base quality rules

- Keep one question per QA item; put paraphrases in aliases.
- Use keywords for discriminative terms, not sentences.
- Avoid near-duplicate items with different answers unless the margin rule should route them to the model.
- Write answers that stand alone; direct QA returns the stored answer.
- Prefer concrete topics and consistent product term spelling.
- Do not put secrets or private data in the base.

## Refreshing content with `updateBase`

When published content changes, build a new base object and call `updateBase`:

```js
const stats = motor.updateBase({
  qa: [
    {
      id: 'cancel-plan',
      question: 'How do I cancel my plan?',
      answer: 'Open Settings, click Plan, and choose Cancel subscription.',
      topic: 'billing'
    }
  ]
});

console.log(stats);
// { qaCount: 1, chunkCount: 0, topicCount: 1, modelConfigured: false,
//   indexedRecordCount: 1, vocabularySize: ..., aliasCount: 0, keywordCount: 0 }
```

`updateBase` prepares and indexes the whole new base before swapping it in atomically. If preparation throws, the previous snapshot stays active. Terms, synonyms, writing rules, contact, model configuration, and retrieval configuration are preserved.

## Next steps

- See how these fields are ranked in [Architecture — Retrieval engine](../architecture/retrieval-engine.md).
- See the full shape reference in [API reference](../api/reference.md).

---

[Previous: ← 01 — Getting started](./01-getting-started.md) | [Guide home](./README.md) | [Next: 03 — Direct answers and decisions →](./03-direct-answers-and-decisions.md)
