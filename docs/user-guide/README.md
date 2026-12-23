<p align="center">
  <img src="../design/assets/logo.webp" alt="ragmotor" width="360">
</p>

# ragmotor User Guide

**What this guide is:** a complete, task-oriented guide for installing and integrating ragmotor into a host system. It uses fictitious examples and requires no real model key.

## Recommended path

1. [01 — Getting started](./01-getting-started.md)
2. [02 — Knowledge base](./02-knowledge-base.md)
3. [03 — Direct answers and decisions](03-direct-answers-and-decisions.md)
4. [04 — Model providers](04-model-providers.md)
5. [05 — Host integration](05-host-integration.md)
6. [06 — Errors and troubleshooting](06-errors-and-troubleshooting.md)
7. [07 — Migration and versioning](07-migration-and-versioning.md)
8. [08 — FAQ](08-faq.md)

## Shortcuts by profile

- **Five-minute start:** [01 — Getting started](./01-getting-started.md) → [02 — Knowledge base](./02-knowledge-base.md) → [03 — Direct answers and decisions](03-direct-answers-and-decisions.md).
- **Integrating a model:** [04 — Model providers](04-model-providers.md) → [05 — Host integration](05-host-integration.md).
- **Debugging production behavior:** [06 — Errors and troubleshooting](06-errors-and-troubleshooting.md) → [Architecture — retrieval engine](../architecture/retrieval-engine.md).
- **Upgrading:** [07 — Migration and versioning](07-migration-and-versioning.md).
- **Quick questions:** [08 — FAQ](08-faq.md).

## Guide index

| Page | Purpose |
| --- | --- |
| [01 — Getting started](./01-getting-started.md) | Install, create a minimal motor, first direct/no-answer result, run without a model. |
| [02 — Knowledge base](./02-knowledge-base.md) | QA items, aliases/keywords, topics, links, documents, chunks, ids, caps, `updateBase`. |
| [03 — Direct answers and decisions](03-direct-answers-and-decisions.md) | Routes, weighted coverage, margin, duplicates, context limits, retrieval config, diagnostics. |
| [04 — Model providers](04-model-providers.md) | Provider adapters, configuration, key handling, evidence cap, rules, errors. |
| [05 — Host integration](05-host-integration.md) | Loading content, refresh, rendering, unanswered storage, rate limiting, public/internal content. |
| [06 — Errors and troubleshooting](06-errors-and-troubleshooting.md) | Provider errors, routing diagnosis, diagnostics, alias/keyword mistakes, stale snapshots. |
| [07 — Migration and versioning](07-migration-and-versioning.md) | Upgrading from `0.1.1` to `0.2.0`, behavior changes, re-evaluation, versioning. |
| [08 — FAQ](08-faq.md) | Concise answers about design and integration. |

## Conventions

- Every page starts with what you will accomplish and ends with Previous/Next navigation.
- Code examples are ESM JavaScript and match the implemented API.
- The model key is never stored, logged, or returned; examples use no real key.
- Documentation is English; `README.pt-BR.md` is the only translated documentation file.

## Related areas

- [API](../api/README.md) and [API reference](../api/reference.md)
- [Development guide](../development/README.md) and [Evaluation and tuning](../development/evaluation-and-tuning.md)
- [Architecture](../architecture/README.md)
- [Contracts](../contracts/README.md)
- [Documentation index](../README.md)
