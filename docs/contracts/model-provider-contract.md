# Model Provider Contract

The model is the last fallback layer, after local retrieval and direct/combined decision rules fail.

## Provider configuration

`config.model` accepts:

- `provider`: `openai`, `opencode-go`, `anthropic`, `google`/`gemini`, `openrouter`, `groq`, `mistral`, or a custom adapter;
- `model`: provider model identifier;
- `apiKey`: kept in memory only;
- optional `baseUrl`, `timeoutMs`, `maxTokens`, `temperature`, `headers`, `fetch`, `adapter`.

## Evidence sent to the model

- Only candidates above `evidenceMinCoverage`, de-duplicated by item id and normalized answer/body.
- If none passes the evidence floor, fall back to top-ranked candidates (up to four) before any bounded base fallback; the whole base is never sent.
- Capped by `maxCandidates` and `maxEvidenceChars`, ordered by final rank with source id, type, title/topic, and text.
- If no candidate passes the floor, a bounded fallback of up to four records is sent; the whole base is never sent.
- No intermediate LLM call is made for query expansion, intent classification, relevance judging, typed relation expansion, compound-expression recognition, or diagnostics. Rejection diagnostics are local, debug-only, never alter results, and never reach visitor text.
- Prompt rules distinguish existing from planned/future status present in evidence and reserve `SEM_RESPOSTA` for truly unsupported questions.
- Model output truncated mid-sentence is trimmed to the last complete sentence when safe; otherwise a standardized `temporary` error is returned, never cut text.
- Provider/quota errors remain typed engine events, never visitor answer content; provider/quota wording in model/composed output triggers the final gate's no-answer fallback. Knowledge-base/FAQ/source/model/provider mentions, ids/slugs, and raw/encoded links are removed or rejected by the hard zero-backstage gate on final text.
- Question level drives framing: beginner gets analogy + practical next step; intermediate gets moderate precision; advanced/technical gets a precise summary plus direction to host-supplied `deeperMaterial`, with no beginner framing/basic analogies. Out-of-scope advanced/technical questions return the context summary plus direction.
- Prompt context includes up to the last 8 host-supplied interactions and a short summary with marked topic changes, previously offered suggestions, and contact direction; the engine stores no conversation.

## Writing-rule boundary

The model request carries owner rules: answer only from the base; no absolutes/guarantees; never mention base/FAQ/sources/models/providers/quota/ids/slugs; cite screens/buttons/steps only if literally in base; explain technical terms; links by page name, never raw or encoded routes; clean output; level follows the question with deeper-material direction for advanced/technical; no-answer marker when unsupported. The motor cleans output and separates links; the host renders safely.

## Typed errors

Provider failures resolve with `ok: false` and `error`:

- `quota`: rate limit/quota reached; `retryAfterSeconds` when reported; retry after wait.
- `temporary`: network/5xx/overload; retryable.
- `configuration`: missing/invalid key, unknown provider/model, bad request; owner problem.

Error results have no `text`; the host renders visitor-safe messages.

## Key handling

- Key stays in memory only; never persisted, logged, returned, or included in diagnostics.
- Error messages redact the key if echoed by a provider.
- No npm token or secret is used for publication; releases use Trusted Publisher/OIDC.

## Related

- [User guide — model providers](../user-guide/04-model-providers.md)
- [API reference](../api/reference.md)
