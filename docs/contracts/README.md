# Contracts

Contracts define the stable boundaries between ragmotor and its host system or model provider. They are normative for compatibility; task-oriented guidance lives in the user guide.

## Index

- [Host base contract](host-base-contract.md) — QA/document/chunk shapes, aliases/keywords, links, ids, caps, update semantics, host responsibilities.
- [Model provider contract](model-provider-contract.md) — provider config, evidence, writing rules, typed errors, key handling, no-intermediate-LLM rule.

## Stability rules

- Existing fields and behavior remain backward compatible unless a version specification explicitly adds an optional field/method.
- New optional fields/methods must be documented in `docs/api/reference.md` and `src/index.d.ts`.
- Breaking changes require a new minor/major version decision recorded by the owner.
- Contracts are English; Portuguese language data/examples remain product data.
- Related: [API reference](../api/reference.md), [user guide](../user-guide/README.md), [versions](../versions/README.md).
