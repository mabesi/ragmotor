# Versions

Version folders record what was approved, what shipped, and the immutable change blocks for each version line.

## Structure

```text
versions/
├── README.md
├── v0.1/
│   ├── README.md
│   ├── specification.md
│   ├── changes/
│   └── new-features/
├── v0.2/
├── v0.3/
├── v0.4/
└── v0.5/
```

- `specification.md` — version scope and behavior. Frozen after release; status is `frozen`, `in development`, or `superseded`.
- `new-features/` — approved feature specifications, named `NNNN-short-english-slug.md`. These are moved from `docs/proposals/` when implementation starts.
- `changes/` — immutable completed-step blocks, named `NNNN-short-english-slug.md`. A block records what landed, files changed, tests/evaluation results, verification evidence, known limits, and an immutability note.

## Rules

1. Frozen specifications and completed blocks are not edited after the one-time structural migration. Corrections require a new numbered block referencing the previous block, or a new version.
2. Every block starts with a standard header: version, block number, status, legacy ID when migrated, and immutability note.
3. Each version `README.md` lists specification status, features, blocks, release tag/version, and links. No parallel pending list; active work lives in [docs/product/next-steps.md](../product/next-steps.md).
4. A version can be in development without an npm release; the package version changes only in an owner-approved release step.
5. Version folder names use `vMAJOR.MINOR` (for example `v0.2`); file names use English slugs.

## Version index

- [v0.1](v0.1/README.md) — first published line, release `0.1.1`.
- [v0.2](v0.2/README.md) — local-first retrieval and standardized structure, release `0.2.0`.
- [v0.3](v0.3/README.md) — structure standardization, legacy README compatibility, and RM-006 official evidence/clean output, released as `0.3.0`.
- [v0.4](v0.4/README.md) — clean output gate, coherent composition, weak-topic clarification, level-aware answers (RM-008), released as `0.4.0`.
- [v0.5](v0.5/README.md) — zero backstage gate, pure context contract, sustainable offers, message sizing, and level-aware direction (RM-010), in development; no npm release, package version remains `0.4.0`.
