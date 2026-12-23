# 01 — Getting Started

**What you will accomplish:** install `ragmotor`, create a minimal motor, get a direct answer without a model, get a no-answer result, and run the test/evaluation commands.

## Requirements and installation

- Node.js `>=18`
- ESM project (`"type": "module"` or `.mjs`)
- No runtime dependencies are installed by `ragmotor`

```bash
npm install ragmotor
```

## Minimal motor

Create a base with one QA item and one loose document. No model configuration is required for local answers.

```js
import { createRagMotor } from 'ragmotor';

const motor = createRagMotor({
  base: {
    qa: [
      {
        id: 'connect-account',
        question: 'How do I connect my account?',
        aliases: ['How do I link my account?'],
        keywords: ['connection', 'key'],
        answer: 'Open Settings and click Connect account.',
        topic: 'connection',
        links: [{ name: 'Settings', address: '/settings' }]
      }
    ],
    documents: [
      {
        title: 'Billing',
        text: '# Duplicate invoice\nTo issue a duplicate invoice, open My Payments and click Duplicate.'
      }
    ]
  }
});

const direct = await motor.ask('how do i conect my acount?');
console.log(direct);
// {
//   ok: true,
//   semResposta: false,
//   text: 'Open Settings and click Connect account.',
//   links: [{ name: 'Settings', address: '/settings' }],
//   source: 'direct',
//   match: 'qa',
//   items: [{ type: 'qa', id: 'connect-account', question: '...', topic: 'connection' }]
// }
```

The misspelled question is recognized locally. No model is configured and none is called.

## First no-answer result

```js
const missing = await motor.ask('Which color is the official logo?');
console.log(missing);
// {
//   ok: true,
//   semResposta: true,
//   needsClarification: false,
//   text: 'Não foi capaz de encontrar uma resposta para a pergunta. ...',
//   links: [],
//   options: [],
//   topics: ['connection', ...],
//   nearbyQuestions: [],
//   contact: null,
//   source: 'none'
// }
```

The host decides whether to store the unanswered question for review.

## Run without a model

Omitting `config.model` keeps the motor fully local:

- exact question/alias, direct QA, direct chunk, and combined answers work;
- questions that cannot be answered locally return `semResposta: true` with options, topics, nearby questions, and contact;
- no network call is made.

## Optional model configuration

Add a model only when local evidence is not enough. The key stays in memory and is never logged or returned.

```js
const motorWithModel = createRagMotor({
  base: {
    qa: [
      {
        id: 'connect-account',
        question: 'How do I connect my account?',
        answer: 'Open Settings and click Connect account.'
      }
    ]
  },
  model: {
    provider: 'opencode-go',
    model: 'glm-5',
    apiKey: process.env.MODEL_API_KEY
  }
});

const result = await motorWithModel.ask('Can you explain the idea of linking my account in simple terms?');
```

## Verify the installation

```bash
npm test
npm run evaluate
```

`npm test` is the correctness gate. `npm run evaluate` runs the synthetic retrieval fixture and prints metrics and gates.

## Next steps

- Shape your content in [02 — Knowledge base](02-knowledge-base.md).
- Understand ranking in [03 — Recognition and retrieval](03-recognition-and-retrieval.md).

---

[Previous: Guide index](README.md) | [Guide index](README.md) | [Next: 02 — Knowledge base →](02-knowledge-base.md)
