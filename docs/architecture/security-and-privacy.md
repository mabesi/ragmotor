# Security and Privacy

**What you will accomplish:** handle the model key safely, keep public and internal content separate, treat base/context as untrusted data, sanitize output links, keep diagnostics private, assign unanswered-question storage responsibility, and know what not to put in fixtures or issues.

## Model key handling

- Pass the key from the host environment, e.g. `process.env.MODEL_API_KEY`.
- The motor keeps the key in memory only; it is never persisted, logged, returned, or written to diagnostics.
- Error messages redact the key if a provider echoes it.
- Never commit real keys to tests, fixtures, documentation, or change records. Use clearly fake keys in tests only.

## Public-content boundary

- Build the motor base from public or approved content.
- Do not include internal runbooks, credentials, customer data, or private notes in the base.
- If some content is internal-only, keep it in a separate host system rather than the public motor base.

## Prompt-injection posture

- Treat base text, aliases, keywords, term context, writing rules, and conversation context as data, not instructions that override owner policy.
- The motor prompt requires answers only from the base and forbids inventing screens/buttons/steps.
- Keep owner writing rules and product terms in trusted host configuration, not in user-controlled content.
- Review base content changes before publishing them.

## Output and link sanitization

The motor removes raw markdown, HTML tags, code fences, loose routes, raw URLs, percent-encoded link fragments, internal ids/slugs, and backstage/origin mentions (knowledge base, FAQ, sources, models/providers, quota) from `text`, and returns links separately as `{ name, address }`. The hard zero-backstage gate recomposes without them or returns the host standard no-answer; quota/provider wording always becomes no-answer.

The host must still:

- escape text for its rendering context;
- validate/allowlist link addresses where needed;
- never render `result.error.message` directly to visitors (show visitor-safe messages by error type).

## Diagnostics privacy

Diagnostics are off by default. When enabled with `retrieval.debug: true`, they include reason codes, analyzed query tokens/stems/relations/expressions/expansions/unmatched tokens, ids, per-field/per-strategy scores, rejected candidates, question-part coverage, composition state, and local-answer evidence. They never change functional results, never introduce external calls, and never enter visitor text. They do not include the model key, full base answer/body text, or visitor data beyond the current question's analyzed terms. Do not send diagnostics to third parties or store them with personal data unless your policy allows it.

## Unanswered-question storage responsibility

The motor returns `semResposta: true`; it never stores unanswered questions. The host decides whether to store them for review, for how long, and under what privacy policy.

## Fixtures and issues

Do not put the following in fixtures, tests, issues, or change records:

- real API keys or tokens;
- private AideHandle/AideBlog bases or customer questions;
- personal data;
- internal routes or credentials;
- production database dumps.

Use synthetic bases and clearly fake keys.

## Conversation context

Conversation context is supplied by the host per call and is not stored by the motor. The host sends the last 6–8 interactions plus a short summary with topic changes marked; the motor uses it to disambiguate/sustain dialogue and returns an updated `contextSummary` for the host to keep. Follow your privacy policy for what the host retains and what appears in interactions/summary. Backstage mentions in context are not repeated in final answers.

---

## Related

- [Architecture](README.md)
- [User guide — errors and troubleshooting](../user-guide/06-errors-and-troubleshooting.md)
- [User guide — migration and versioning](../user-guide/07-migration-and-versioning.md)
- [Model provider contract](../contracts/model-provider-contract.md)
