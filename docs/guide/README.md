# ragmotor Complete Guide

This guide is for developers integrating `ragmotor` into a host system. It explains the implemented API, how local retrieval and decisions work, how to configure model providers, how to integrate safely, and how to evaluate and tune the motor.

## Reading paths

- **Five-minute start:** [01 — Getting started](01-getting-started.md) → [02 — Knowledge base](02-knowledge-base.md) → [04 — Direct answers and decisions](04-direct-answers-and-decisions.md).
- **Full integration path:** [01](01-getting-started.md) → [02](02-knowledge-base.md) → [03](03-recognition-and-retrieval.md) → [04](04-direct-answers-and-decisions.md) → [05](05-model-providers.md) → [06](06-host-integration.md) → [09](09-errors-and-troubleshooting.md) → [10](10-security-and-privacy.md).
- **Tuning and evaluation path:** [03](03-recognition-and-retrieval.md) → [04](04-direct-answers-and-decisions.md) → [07](07-evaluation-and-tuning.md) → [11](11-migration-and-versioning.md).

## Chapters

| Chapter | Audience | Purpose |
| --- | --- | --- |
| [01 — Getting started](01-getting-started.md) | New integrators | Install, create a minimal motor, get a first direct and no-answer result, and run without a model. |
| [02 — Knowledge base](02-knowledge-base.md) | Content owners and integrators | Shape QA items, aliases, keywords, documents, chunks, stable ids, and refresh content with `updateBase`. |
| [03 — Recognition and retrieval](03-recognition-and-retrieval.md) | Retrieval tuners | Understand synonyms, recognition layers, analysis, stemming, BM25F, bonuses, and why there are no embeddings. |
| [04 — Direct answers and decisions](04-direct-answers-and-decisions.md) | Integrators and tuners | Understand routes, weighted coverage, margin, duplicates, context limits, retrieval configuration, and diagnostics. |
| [05 — Model providers](05-model-providers.md) | Integrators with a model | Configure adapters, handle keys, cap evidence, use context/rules/levels, and handle provider errors. |
| [06 — Host integration](06-host-integration.md) | Application developers | Load content, refresh snapshots, render output, store unanswered questions, rate limit, and separate public/internal content. |
| [07 — Evaluation and tuning](07-evaluation-and-tuning.md) | Quality owners | Run the harness, design fixtures, read metrics, apply gates, and tune thresholds by evidence. |
| [08 — API reference](08-api-reference.md) | All developers | Complete reference for configuration, base shapes, options, results, errors, methods, helpers, defaults, caps, and types. |
| [09 — Errors and troubleshooting](09-errors-and-troubleshooting.md) | Support and developers | Diagnose provider errors, routing decisions, alias/keyword mistakes, and stale snapshots. |
| [10 — Security and privacy](10-security-and-privacy.md) | Security reviewers and developers | Key handling, public-content boundaries, prompt-injection posture, sanitization, diagnostics privacy, and fixtures. |
| [11 — Migration and versioning](11-migration-and-versioning.md) | Upgrading hosts | Upgrade from `0.1.1` to `0.2.0`, understand behavior changes, and re-evaluate before release. |
| [12 — FAQ](12-faq.md) | Everyone | Short answers to common design and integration questions. |

## Package boundaries

**ragmotor owns:** in-memory base preparation and indexing, text analysis, recognition layers, local retrieval, local direct/combined decisions, optional model request assembly and provider call, output sanitization, standardized errors, warnings, and optional diagnostics.

**The host owns:** the knowledge base, product terms, synonyms, term context, writing rules, contact information, conversation context passed per call, the model key, UI rendering, storage of unanswered questions for review, rate limiting, and release approval.

The motor stores no conversations, no unanswered questions, no knowledge base files, and no model key on disk. It has no runtime dependencies and requires Node.js `>=18`.
