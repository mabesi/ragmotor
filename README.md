<p align="center">
  <img src="docs/design/assets/logo.webp" alt="ragmotor" width="520">
</p>

<p align="center"><strong>Answers from your base first. The model only when needed.</strong></p>

<p align="center">
  <a href="docs/index.md">Documentation</a> ·
  <a href="docs/user-guide/README.md">User Guide</a> ·
  <a href="docs/api/README.md">API</a>
</p>
<p align="center">
  <a href="docs/development/README.md">Development</a> ·
  <a href="docs/versions/v0.5/specification.md">Specification</a> ·
  <a href="docs/product/next-steps.md">Next Steps</a>
</p>

<p align="center">
  <a href="README-pt-BR.md">Leia a versão em Português (Brasil)</a>
</p>

![ragmotor banner](docs/design/assets/banner.webp)

## Overview

<div align="justify">

ragmotor is a lightweight, dependency-free RAG engine for Node.js that answers questions from a knowledge base supplied by the host system. It searches locally with meaning-based BM25F-style retrieval, handles badly written questions, and answers directly from the base before calling a model.

The engine is pure: it ships no knowledge base, no admin panel, and no conversation or unanswered-question storage. The host supplies the base, product terms, synonyms, writing rules, and model key. The motor returns ready, clean text plus separate links, typed errors, and optional diagnostics.

</div>

## Quickstart

```bash
npm install ragmotor
```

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
        topic: 'connection'
      }
    ]
  }
});

const result = await motor.ask('how do i link my account?');
// { ok: true, semResposta: false, source: 'direct', match: 'qa', text: 'Open Settings and click Connect account.', ... }
```

## Stack and runtime

- Node.js `>=18`, ESM package (`"type": "module"`).
- No runtime dependencies (`dependencies: {}`).
- No vector database, no embeddings, no embedding service, no third-party search runtime.
- Model only when local evidence is not enough; no intermediate model call for query expansion or relevance judging.
- TypeScript declarations in `src/index.d.ts`.

## Current status

<div align="justify">

The current published release is `ragmotor@0.6.1` on npm (patch fixing npm README metadata so the package page renders `README.md`), including local-first BM25F retrieval, Portuguese stemming, aliases/keywords, margin-based direct answers, `updateBase`, retrieval configuration, diagnostics, TypeScript declarations, official `evidence` signals, hard zero-backstage output, pure context contract with updated summary, sustainable offers, message parts, level-aware answers and direction, granular debug diagnostics with real-flow reason codes, typed relations with confidence, compound-expression recognition, and the expanded 290-case evaluation battery with zero-leak counters. Active work and open owner decisions live only in [Next Steps](docs/product/next-steps.md); the derived snapshot is [Project Status](docs/product/project-status.md).

</div>

## Documentation

| Area | Start here |
| --- | --- |
| Documentation gateway and detailed index | [docs/index.md](docs/index.md) · [docs/README.md](docs/README.md) |
| User guide | [User guide home](docs/user-guide/README.md) · [Getting started](docs/user-guide/01-getting-started.md) |
| API | [API overview](docs/api/README.md) · [API reference](docs/api/reference.md) |
| Development | [Development home](docs/development/README.md) · [Local environment](docs/development/local-environment.md) · [Evaluation and tuning](docs/development/evaluation-and-tuning.md) |
| Specification and versions | [v0.5 specification](docs/versions/v0.5/specification.md) · [Versions home](docs/versions/README.md) |
| Changes and features (two clicks) | [v0.5 version page](docs/versions/v0.5/README.md) · [v0.5 feature 0001](docs/versions/v0.5/new-features/0001-zero-backstage-context.md) · [RM-012 change record](docs/changes/RM-012-diagnostics-typed-relations-expressions.md) · [0.6.0 release record](docs/changes/RM-013-release-0-6-0.md) · [0.6.1 README fix record](docs/changes/RM-014-npm-readme-fix.md) |
| Product and next steps | [Product overview](docs/product/overview.md) · [Milestones](docs/product/milestones-and-deliveries.md) · [Next steps](docs/product/next-steps.md) · [Project status](docs/product/project-status.md) |
| Architecture and contracts | [Architecture](docs/architecture/README.md) · [Contracts](docs/contracts/README.md) |
| Design and archive | [Design](docs/design/README.md) · [Archive](docs/archive/README.md) |

## Main commands

```bash
npm test
npm run evaluate
npm run check:docs
node examples/basic-direct-answer.mjs
npm pack --dry-run
```

## Tests and examples

- `npm test` — correctness gate.
- `npm run evaluate` — retrieval evaluation with synthetic fixture and mock model, zero provider calls.
- `npm run check:docs` — internal Markdown link checker.
- `node examples/basic-direct-answer.mjs` — runnable consumer example with fictitious data and no model key.

## License

MIT
