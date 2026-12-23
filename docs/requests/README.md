# Requests

`docs/requests/` is for dated handoffs and external operations, not feature specifications. Feature specifications live in `docs/versions/<version>/new-features/`.

## Rules

- Naming: `YYYY-MM-DD-task-name.md`.
- Header template:

```md
# Request — Title

- **Status:** proposed | approved | done | blocked | cancelled
- **Next-step link:** NS-XXX (or "none")
- **Environment:** local | CI | npm | GitHub | external system
- **Target system/tool:** ...
- **Exact action:** ...
- **Preconditions:** ...
- **Approval state:** not approved | owner approved on YYYY-MM-DD
- **Rollback / recovery:** ...
- **Verification / evidence:** ...
```

- Production or external actions require explicit recorded owner approval before execution.
- Never include secrets, tokens, passwords, private base content, or personal data.
- Completed handoffs with historical value move to `docs/archive/requests/`; current requests are linked from the active next-steps item when applicable.
- Older `RM-XXX` publish requests are historical and archived under `docs/archive/requests/`; they are not active specifications.
