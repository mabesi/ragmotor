<p align="center">
  <img src="../design/assets/logo.webp" alt="ragmotor" width="360">
</p>

# API

This area describes the public API surface of ragmotor and links to the complete reference.

## Public API surface

- Entry point: `src/index.js`, ESM only, Node.js `>=18`, no runtime dependencies.
- Types: `src/index.d.ts` via package `exports["."].types`.
- Primary factory: `createRagMotor(config)` returning `{ ask, updateBase, getTopics, getStats }`.
- Configuration: base shapes, owner terms/synonyms, term context, writing rules, contact, model configuration, retrieval configuration.
- Results: direct/local, model, no-answer (`semResposta`), standardized errors, warnings, optional diagnostics.
- Exported helpers: retrieval/stemming/analysis/index/search, base/text/sanitization, model adapters/prompt helpers, error classification.

## Stability expectation

Existing public fields and behavior remain backward compatible unless a version specification explicitly adds an optional field or method. New optional fields/methods are documented in the reference and declared in `src/index.d.ts`. Breaking changes require owner-approved version scope.

## Index

- [API reference](reference.md) — complete configuration, base shapes, retrieval options, results, errors, methods, helpers, defaults, caps, and TypeScript declarations.
- [Host base contract](../contracts/host-base-contract.md)
- [Model provider contract](../contracts/model-provider-contract.md)
- [User guide](../user-guide/README.md)
- [Documentation index](../README.md)
