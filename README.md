<p align="center">
  <img src="docs/assets/logo.webp" alt="ragmotor" width="520">
</p>

<p align="center"><strong>Answers from your base first. The model only when needed.</strong></p>

<p align="center"><a href="README.pt-BR.md">Leia em português</a></p>

Lightweight RAG engine that answers questions from a knowledge base provided by the host system: meaning-based search, tolerance for badly written questions, and direct answers from the base before calling the model.

![ragmotor banner](docs/assets/banner.webp)

## Why ragmotor

Most FAQ questions do not need an AI model. They need the right answer from the base, fast and free. ragmotor is a pure engine: it ships no knowledge base, no panel, and no conversation storage. Your system provides the base, the product terms, and the model key. The motor searches, decides, calls the model only when it must, cleans the output, and hands back a ready answer.

- **Direct answers first.** A question close enough to one in the base is answered straight from the base, with no model call, no cost, and no quota spent.
- **Documents too.** Loose documents are sliced into topical chunks by the motor. A complete chunk answers on its own; partial chunks go to the model when the answer needs pieces joined.
- **Badly written questions work.** Owner synonyms, sound and letter similarity, and finally the model understanding the question. Misspelled product terms are recognized without correcting the user's writing.
- **Meaning-based choice.** The topic comes from the whole question, not a single word. Neighboring words and previous context break ties, so "limits" about conversation does not drift to spending limits.
- **Clean output.** Ready text plus separate links. No raw markdown, no loose routes, no truncated sentences reaching the visitor.
- **Standardized errors.** Quota, temporary failure, and configuration problems come back typed, so the visitor never sees a generic error or internal detail.
- **No heavy RAG stack.** No vector database, no embedding service, no runtime dependencies. ESM, Node.js 18+.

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
      { question: 'How do I connect my account?', answer: 'Open Settings and click Connect account.', topic: 'connection' }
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
  }
});

const result = await motor.ask('how do i conect my acount?', {
  context: {
    interactions: [{ question: 'Previous question', answer: 'Previous answer' }],
    summary: { level: 'simple', topic: 'account' }
  }
});

// { ok: true, semResposta: false, text, links: [{ name, address }], source: 'direct' | 'model' | 'none', ... }
```

The model key is kept in memory only. It is never persisted, logged, or included in any result.

## Output

- `text`: ready, clean answer, with no raw markup, loose route, or code.
- `links`: separate list of `{ name, address }`, so your interface renders links its own way.
- `semResposta`: `true` when the motor found no answer. Includes `options` (closest words, for "did you mean...?"), `topics` the motor can answer, `nearbyQuestions`, and `contact` as a last resort. Storing the unanswered question for review is the host system's job.
- `warnings`: notices to the host system, such as an inconsistent product term between context and base. The motor reports; it never rewrites the owner's terms.
- `error`: on model failure, a standardized object `{ type: 'quota' | 'temporary' | 'configuration', retryable, ownerProblem, retryAfterSeconds? }`.

## How it decides

1. Direct answer from the base when the question is close enough to a stored one.
2. A complete document chunk answering on its own.
3. Two or three items that together answer, delivered organized, still with no model.
4. The model only for a new question, writing beyond recognition, explanation at the person's level, or joining topics the base does not join.

The model interprets the question and the provided context and returns the answer. The motor assembles the request the right way, decides when previous context goes along, receives the reply, cleans it, and delivers it. Absolutes are prevented in the request, not patched in the output: answer only from the base, never promise beyond it, never invent limits, screens, or buttons that are not literally in the base.

## Tests

```bash
npm test
```

## License

MIT
