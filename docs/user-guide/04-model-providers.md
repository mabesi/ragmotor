# 04 — Model Providers

**What you will accomplish:** configure supported providers or a custom adapter, keep the key safe, understand the model fallback boundary, cap evidence, supply writing rules/term context/conversation context/deeper material, adapt level, and handle standardized provider errors.

## Supported providers

Built-in adapters with one interface:

- `openai`
- `opencode-go` (OpenAI-compatible endpoint `https://opencode.ai/zen/go/v1` by default)
- `anthropic`
- `google` / `gemini`
- `openrouter`
- `groq`
- `mistral`

Plus an injectable custom adapter.

## Configuration

```js
const motor = createRagMotor({
  base: {
    qa: [{ id: 'connect', question: 'How do I connect my account?', answer: 'Open Settings.' }]
  },
  terms: { product: ['Acme'], synonyms: { Acme: ['help'] } },
  termContext: 'Acme is the help tool.',
  writingRules: ['Use short sentences.', 'Never promise a guarantee.'],
  deeperMaterial: { name: 'Advanced TLS guide', address: '/guides/tls' },
  model: {
    provider: 'opencode-go',
    model: 'glm-5',
    apiKey: process.env.MODEL_API_KEY,
    timeoutMs: 30000,
    maxTokens: 1024,
    temperature: 0.2
  }
});
```

Optional model fields: `baseUrl`, `timeoutMs`, `maxTokens`, `temperature`, `headers`, `fetch`, `adapter`.

The key is kept in memory only. It is never persisted, logged, returned in results, written to diagnostics, or included in error messages (it is redacted if a provider echoes it).

## Custom adapter

```js
const motor = createRagMotor({
  base: { qa: [] },
  model: {
    provider: 'custom',
    model: 'my-model',
    apiKey: 'test-only-key',
    adapter: {
      async complete({ system, messages, model, apiKey }) {
        return { text: `Answer from ${model}` };
      }
    }
  }
});
```

The adapter receives `{ model, apiKey, system, messages, baseUrl, fetchImpl, timeoutMs, maxTokens, temperature, headers }` and returns `{ text, usage?, raw? }`.

## Model fallback boundary

The model is called only after local direct/combined rules fail. It receives:

- only candidates above `evidenceMinCoverage`;
- evidence de-duplicated by item id and normalized answer/body;
- at most `maxCandidates` entries and `maxEvidenceChars` total characters;
- evidence ordered by final rank, including source id, type, title/topic, and text;
- no candidate above the floor falls back to the top-ranked candidates (up to four) rather than unrelated first base items; only when retrieval returns nothing does it use a bounded base fallback — never the whole base.

There is no separate model call for query expansion, intent classification, or relevance judging.

Model answers must end in a complete sentence. A cut trailing fragment is trimmed to the last complete sentence; output with no complete sentence returns a standardized `temporary` error and never delivers partial words.

## Writing rules, terms, context, and level

The model request includes:

- answer only from the base; no invented facts, absolutes, or guarantees;
- when the base distinguishes existing from planned/future status, separate what exists now from what is planned;
- return the no-answer marker only when the evidence truly does not answer the question;
- screens, buttons, or steps cited only if literally in the base, otherwise describe the action without inventing names;
- technical terms explained according to level: simple analogies at beginner/intermediate, precise terminology without basic analogies at advanced/technical;
- no backstage/origin mentions: no base, FAQ, source, model/provider, quota, internal id, slug, or raw/encoded link in the answer;
- links by page name, never raw routes or encoded links;
- owner product terms, term context, writing rules, and host deeper material when configured;
- answer level derived from question vocabulary/specificity and recorded as `result.level`; beginner gets analogy + practical next step, intermediate gets moderate precision, advanced/technical gets a precise summary plus direction to host-supplied deeper material, never beginner framing or basic analogies;
- the last 6–8 host-supplied interactions only when relevant, plus a short summary with marked topic changes, previously offered suggestions, and contact direction; no server-side conversation storage.

```js
const result = await motor.ask('How do I configure it?', {
  context: {
    interactions: [{ question: 'I am setting up my account', answer: 'Great.' }],
    summary: { level: 'simples', topic: 'account' }
  }
});
// result.contextSummary (and result.summary) can be sent back as the next context.summary.
```

The final gate runs on every model answer too: backstage wording is removed or the answer is recomposed; if it cannot be cleaned, the motor returns the host's standard no-answer. Quota/provider wording never reaches visitors. Technical/advanced answers receive the host-supplied `deeperMaterial` direction when configured (base item links are used as a fallback). `result.parts` contains the message parts after sentence-boundary splitting around 20–25 words; genuinely long single sentences stay intact.

## Standardized provider errors

On failure, `ask` resolves with:

```js
{
  ok: false,
  error: {
    type: 'quota' | 'temporary' | 'configuration',
    message: '...',
    retryable: true,
    ownerProblem: false,
    retryAfterSeconds: 30 // when the provider reports it
  }
}
```

- `quota`: rate limit/quota reached; retry after `retryAfterSeconds` when present.
- `temporary`: network/5xx/overload or incomplete/truncated model output; safe to retry.
- `configuration`: invalid/missing key, unknown provider/model, bad request; owner must fix.

The error result has no `text`; the host renders visitor-safe messages.

## Next steps

- Wire the motor into your app in [05 — Host integration](./05-host-integration.md).
- Troubleshoot provider failures in [06 — Errors and troubleshooting](./06-errors-and-troubleshooting.md).

---

[Previous: ← 03 — Direct answers and decisions](./03-direct-answers-and-decisions.md) | [Guide home](./README.md) | [Next: 05 — Host integration →](./05-host-integration.md)
