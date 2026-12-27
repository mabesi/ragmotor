# Host Base Contract

The host supplies the base in memory to `createRagMotor` or `updateBase`. ragmotor prepares and indexes it; the host remains the source of truth for content.

## QA item

```js
{
  id: 'connect-account',
  question: 'How do I connect my account?',
  aliases: ['How do I link my account?'],
  keywords: ['connection', 'key'],
  answer: 'Open Settings and click Connect account.',
  topic: 'connection',
  links: [{ name: 'Settings', address: '/settings' }]
}
```

- `id`: stable unique id recommended for diagnostics/evaluation.
- `question`: required; highest-weight field.
- `answer`: required; returned by direct QA.
- `aliases`: optional array of strings or typed objects `{ text, type?, confidence? }`, alternative questions; cap 20 per item. Untyped strings default to `equivalent` confidence `1`. Relation types: `equivalent`, `morphological`, `abbreviation`, `spelling_variant` may sustain direct; `related`, `broader`, `narrower`, `opposite` retrieve only and never authorize direct alone.
- `keywords`: optional string array, discriminative terms; cap 30 per item; not answer text. Multiword keywords also seed compound-expression recognition.
- `topic`: optional; used for topic/context boosts, combined labels, no-answer topics.
- `links`: optional `{ name, address }[]`; returned separately from `text` and used as fallback host-supplied deeper material for advanced answers.

Compatibility names accepted: `pergunta`, `q`, `title`; `resposta`, `a`, `text`, `content`; `alternativeQuestions`, `perguntasAlternativas`; `palavrasChave`; `tema`, `subject`; `vinculos`.

## Documents and chunks

- Loose document: `{ id?, title?, aliases?, keywords?, text }`; sliced into topical chunks with title/theme. Document aliases/keywords are inherited by generated chunks.
- Pre-sliced chunk: `{ id?, title?, theme?, aliases?, keywords?, text }` under `base.chunks`, `base.trechos`, or a document's `chunks` array. Chunk-level aliases/keywords win over document-level values.
- Generated loose-document chunks without explicit ids receive deterministic `chunk-N` ids; with document `id`, generated ids are prefixed from it.

## Normalization and caps

- Non-array aliases/keywords ignored; invalid/empty alias entries or non-string keywords dropped; trimmed; de-duplicated after normalization.
- Caps: 20 aliases, 30 keywords per item.
- Host-curated expressions may be supplied via `config.expressions`, `terms.expressions`, or `base.expressions` as strings or `{ text }` objects; automatic seeding is conservative (multiword keywords, stopword-free chunk titles/themes, common cue patterns). Domain expressions remain host content.
- Stable unique ids are the host's responsibility.

## Update semantics

- `updateBase(base)` prepares and indexes the new base completely before swapping atomically.
- If preparation throws, the previous snapshot remains active.
- Terms, synonyms, writing rules, contact, model, and retrieval configuration are preserved.
- `getStats()` reports index facts without base text or key.

## Host responsibilities

The host owns content quality, public/internal content separation, privacy, conversation storage (supplying up to the last 8 interactions plus a short summary with topic changes marked and keeping the returned `contextSummary`), unanswered-question storage, rate limiting, rendering, deeper material for advanced answers (`deeperMaterial`), and model key management. Final answer text from the motor is always zero-backstage: backstage/origin mentions, ids/slugs, raw/encoded links, and quota/provider wording never ship.

## Related

- [User guide — knowledge base](../user-guide/02-knowledge-base.md)
- [API reference](../api/reference.md)
