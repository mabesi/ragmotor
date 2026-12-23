<p align="center">
  <img src="docs/assets/logo.webp" alt="ragmotor" width="520">
</p>

<p align="center"><strong>Answers from your base first. The model only when needed.</strong></p>

<p align="center"><a href="README.pt-BR.md">Leia em português</a></p>

Lightweight RAG engine that answers questions from a knowledge base provided by the host system: meaning-based search, tolerance for badly written questions, and direct answers from the base before calling the model.

![ragmotor banner](docs/assets/banner.webp)

## Why ragmotor

Most FAQ questions do not need an AI model. They need the right answer from the base, fast and free. ragmotor is a pure engine: it ships no knowledge base, no panel, and no conversation storage. Your system provides the base, the product terms, and the model key. The motor searches, decides, calls the model only when it must, cleans the output, and hands back a ready answer.

- **Direct answers first.** A question close enough to the base is answered locally, with no model call, no cost, and no quota spent.
- **BM25F-style ranking.** Deterministic field-weighted retrieval with light Portuguese stemming, owner synonyms, and item aliases/keywords. No vector database, no embeddings, no runtime dependencies.
- **Margin-based decisions.** A high rank is not enough: direct answers require evidence strength and a clear margin over competing items, so false direct answers stay rare.
- **Documents too.** Loose documents are sliced into topical chunks by the motor. A complete chunk answers on its own; partial chunks or two-topic questions are joined locally or sent to the model.
- **Badly written questions work.** Owner synonyms, sound and letter similarity, and finally the model understanding the question. Misspelled product terms are recognized without correcting the user's writing.
- **Clean output.** Ready text plus separate links. No raw markdown, no loose routes, no truncated sentences reaching the visitor.
- **Standardized errors.** Quota, temporary failure, and configuration problems come back typed, so the visitor never sees a generic error or internal detail.
- **Model only when local evidence is not enough.** The model receives capped, de-duplicated, rank-ordered evidence, never the whole base.

## Install

```bash
npm install ragmotor
```

## Usage

```js
import { createRagMotor } from 'ragmotor';

const motor = createRagMotor({
  base: {
    qa: [
      {
        id: 'connect-account',
        question: 'How do I connect my account?',
        aliases: ['How do I link my account?', 'Where do I put the key?'],
        keywords: ['connection', 'key', 'link'],
        answer: 'Open Settings and click Connect account.',
        topic: 'connection'
      }
    ],
    documents: [
      { title: 'Billing', text: '# Duplicate invoice\nTo issue a duplicate invoice, open My Payments and click Duplicate.' }
    ]
  },
  terms: {
    product: ['Acme'],
    synonyms: { Acme: ['help'] }
  },
  termContext: 'Acme is the help tool.',
  writingRules: ['Use short sentences.'],
  model: {
    provider: 'opencode-go', // openai, anthropic, google/gemini, openrouter, groq, mistral
    model: 'glm-5',
    apiKey: process.env.MODEL_API_KEY
  },
  retrieval: {
    debug: false
  }
});

const result = await motor.ask('how do i conect my acount?', {
  context: {
    interactions: [{ question: 'Previous question', answer: 'Previous answer' }],
    summary: { level: 'simple', topic: 'account' }
  }
});

// { ok: true, semResposta: false, text, links: [{ name, address }], source: 'direct' | 'model' | 'none', ... }

// Replace the base atomically after new content is ready:
motor.updateBase({ qa: [], documents: [] });
```

The model key is kept in memory only. It is never persisted, logged, or included in any result.

## Output

- `text`: ready, clean answer, with no raw markup, loose route, or code.
- `links`: separate list of `{ name, address }`, so your interface renders links its own way.
- `semResposta`: `true` when the motor found no answer. Includes `options` (closest words, for "did you mean...?"), `topics` the motor can answer, `nearbyQuestions`, and `contact` as a last resort. Storing the unanswered question for review is the host system's job.
- `warnings`: notices to the host system, such as an inconsistent product term between context and base. The motor reports; it never rewrites the owner's terms.
- `error`: on model failure, a standardized object `{ type: 'quota' | 'temporary' | 'configuration', retryable, ownerProblem, retryAfterSeconds? }`.
- `diagnostics`: present only with `retrieval.debug: true`; shows route, top candidate ids/scores, weighted coverage, margin, and matched-term kinds, without base text or the model key.

## How it decides

1. Exact stored question or exact alias.
2. Direct answer from the base with evidence strength and margin over competing items.
3. A complete document chunk answering on its own.
4. Two or three contributing items that together answer, delivered organized, still with no model.
5. The model only when local evidence is not enough, with capped, de-duplicated, rank-ordered evidence.
6. A no-answer result with `semResposta: true`.

The model interprets the question and the provided context and returns the answer. The motor assembles the request the right way, decides when previous context goes along, receives the reply, cleans it, and delivers it. Absolutes are prevented in the request, not patched in the output: answer only from the base, never promise beyond it, never invent limits, screens, or buttons that are not literally in the base.

## Documentation

Start with the **[complete guide](docs/guide/README.md)** for integration, retrieval, decisions, providers, host patterns, evaluation, API reference, troubleshooting, security, migration, and FAQ.

- [Guide index](docs/guide/README.md)
- [01 — Getting started](docs/guide/01-getting-started.md)
- [02 — Knowledge base](docs/guide/02-knowledge-base.md)
- [03 — Recognition and retrieval](docs/guide/03-recognition-and-retrieval.md)
- [04 — Direct answers and decisions](docs/guide/04-direct-answers-and-decisions.md)
- [05 — Model providers](docs/guide/05-model-providers.md)
- [06 — Host integration](docs/guide/06-host-integration.md)
- [07 — Evaluation and tuning](docs/guide/07-evaluation-and-tuning.md)
- [08 — API reference](docs/guide/08-api-reference.md)
- [09 — Errors and troubleshooting](docs/guide/09-errors-and-troubleshooting.md)
- [10 — Security and privacy](docs/guide/10-security-and-privacy.md)
- [11 — Migration and versioning](docs/guide/11-migration-and-versioning.md)
- [12 — FAQ](docs/guide/12-faq.md)
- [Project control](docs/README.md)

## Tests and evaluation

```bash
npm test
npm run evaluate
```

## License

MIT
