# 02 — Knowledge Base

**What you will accomplish:** structure QA items, aliases, keywords, topics, links, loose documents, and pre-sliced chunks; apply the normalization caps; keep ids stable; and refresh content with `updateBase`.

## QA items

```js
{
  id: 'connect-assistant',
  question: 'How do I connect my assistant?',
  aliases: ['How do I link my assistant?', 'Where do I put the key?'],
  keywords: ['connection', 'key', 'link'],
  answer: 'Open Settings, click Connect assistant, paste the key, and save.',
  topic: 'connection',
  links: [{ name: 'Settings', address: '/settings' }]
}
```

Field roles:

- `id`: stable unique identifier for diagnostics and evaluation. Provide unique ids for items you want to identify.
- `question`: the main way to ask; highest-weight field.
- `aliases`: alternative ways to ask, indexed as a high-weight question-like field.
- `keywords`: discriminative terms, indexed below question/aliases and above answer/body. They are not prose and do not become answer text.
- `answer`: stored answer returned by direct QA.
- `topic`: used for context/topic boosts, combined labels, and no-answer topics.
- `links`: `{ name, address }` pairs returned separately from `text`.

Compatibility input names accepted: `pergunta`, `q`, `title` for question; `resposta`, `a`, `text`, `content` for answer; `alternativeQuestions`, `perguntasAlternativas` for aliases; `palavrasChave` for keywords; `tema`, `subject` for topic; `vinculos` for links.

## Aliases and keywords normalization

- Non-array values are ignored instead of throwing.
- Non-string entries are ignored; strings are trimmed; empty entries are dropped.
- Entries are de-duplicated after normalization (accents, case, whitespace).
- Aliases are capped at **20 per item**.
- Keywords are capped at **30 per item**.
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
