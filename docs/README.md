# Documentation Index

This is the detailed index for ragmotor documentation. The short gateway is [docs/index.md](index.md).

## Recommended reading order

1. [Root README](../README.md)
2. [Product overview](product/overview.md) and [Product definition](product/product.md)
3. [Canonical next steps](product/next-steps.md) and derived [project status](product/project-status.md)
4. [Versions](versions/README.md) — current released specification and immutable change blocks
5. [User guide](user-guide/README.md)
6. [API](api/README.md) and [API reference](api/reference.md)
7. [Development guide](development/README.md) and [agent docs guide](development/agent-docs-guide.md)
8. [Architecture](architecture/README.md) and [Contracts](contracts/README.md)
9. [Design](design/README.md), [Proposals](proposals/README.md), [Requests](requests/README.md), [Plans](plans/README.md), [Post-release change records](changes/README.md)
10. [Archive](archive/README.md) only for historical context

## Folder tree

```text
docs/
├── index.md
├── README.md
├── product/
├── proposals/
├── versions/
│   ├── v0.1/
│   ├── v0.2/
│   ├── v0.3/
│   ├── v0.4/
│   └── v0.5/
├── changes/
├── user-guide/
├── api/
├── development/
├── architecture/
├── contracts/
├── design/
├── plans/
├── requests/
└── archive/
```

## Where each subject is located

| Subject | Canonical location |
| --- | --- |
| What ragmotor is and who it serves | [product/overview.md](product/overview.md) |
| Product principles, non-goals, responsibilities | [product/product.md](product/product.md) |
| Delivered milestones | [product/milestones-and-deliveries.md](product/milestones-and-deliveries.md) |
| Active backlog and owner decisions | [product/next-steps.md](product/next-steps.md) |
| Derived status snapshot | [product/project-status.md](product/project-status.md) |
| Unapproved proposals | [proposals/README.md](proposals/README.md) |
| Version specifications and immutable blocks | [versions/README.md](versions/README.md) |
| Post-release change records (no version bump) | [changes/README.md](changes/README.md) |
| User-facing guide | [user-guide/README.md](user-guide/README.md) |
| Public API surface and reference | [api/README.md](api/README.md), [api/reference.md](api/reference.md) |
| Local environment and maintenance process | [development/README.md](development/README.md) |
| Evaluation fixture, metrics, gates, tuning | [development/evaluation-and-tuning.md](development/evaluation-and-tuning.md) |
| Retrieval architecture | [architecture/retrieval-engine.md](architecture/retrieval-engine.md) |
| Security and privacy | [architecture/security-and-privacy.md](architecture/security-and-privacy.md) |
| Release and distribution | [architecture/release-and-distribution.md](architecture/release-and-distribution.md) |
| Host base contract | [contracts/host-base-contract.md](contracts/host-base-contract.md) |
| Model provider contract | [contracts/model-provider-contract.md](contracts/model-provider-contract.md) |
| Visual identity and assets | [design/visual-identity.md](design/visual-identity.md) |
| Temporal plans | [plans/README.md](plans/README.md) |
| Dated handoffs and external operations | [requests/README.md](requests/README.md) |
| Historical ideas, proposals, requests, decisions | [archive/README.md](archive/README.md) |

## Authoritative-source rule

- Version `specification.md` files and completed change blocks under `docs/versions/` are authoritative for approved behavior and release history.
- Approved features live under `docs/versions/<version>/new-features/`.
- `docs/product/next-steps.md` is the single canonical pending list; `project-status.md` is derived only.
- Guide, API, architecture, and contract documents explain the implementation but do not override a version specification.
- If a document conflicts with a frozen specification or approved decision, the specification prevails; raise the conflict for owner decision rather than silently changing behavior.

## Canonical status links

- Canonical next steps: [product/next-steps.md](product/next-steps.md)
- Derived project status: [product/project-status.md](product/project-status.md)
- Versions: [versions/README.md](versions/README.md)

## Archive warning

`docs/archive/` is historical only and is never the current source of truth. Current specifications, features, blocks, and active backlog are in `docs/versions/` and `docs/product/next-steps.md`.

## Next steps

- New to the library: start with the [User guide](user-guide/README.md).
- Maintaining the repository: read the [Agent docs guide](development/agent-docs-guide.md).
- Checking pending work: read [next-steps.md](product/next-steps.md).
