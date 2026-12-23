# RM-001 — Execution of the lightweight RAG engine (`ragmotor`)

- **Version:** v0.1
- **Block:** 0001
- **Status:** done
- **Legacy ID:** RM-001
- **Immutability:** immutable after the v0.3 structural migration; corrections require a new block or version.


Date: 22/12/2026
Request: `docs/versions/v0.1/new-features/0001-rag-engine.md`
Branch: `main` (synced with `origin/main` via `git pull --ff-only`)

## Delivered

- npm package `ragmotor` in Node.js ESM, with no runtime dependencies (`dependencies: {}`).
- Pure in-memory engine: receives base, terms, term context, writing rules, and model configuration; does not store conversations or questions and does not persist the key.
- Flexible input:
  - question/answer items (`qa`, `questions`, `perguntas`, `faq`, or a list);
  - loose documents (`title`/`text`, `content`, `body`) automatically sliced into topical chunks, each with its own title and theme;
  - documents or a base already sliced (`chunks`/`trechos`) handled through the same path.
- Response flow in the request's order:
  1. normalization with accent removal, abbreviation expansion, and stop-word removal;
  2. meaning-based search scoring words together, in order and nearby, base question weighted higher than answer, and previous context breaking ambiguous topic ties;
  3. direct answer without the model by similar base question, complete document chunk, or organized combination of 2 to 3 items;
  4. model only when the base does not answer on its own, with a request containing rules, owner terms, term context, writing rules, answer level, and recent context when needed;
  5. `semResposta` with a known topic, nearby question, contact as a last resort, and similar-word suggestions when identified.
- Layered recognition: owner synonym; sound and letter similarity (Damerau-Levenshtein + phonetic key + syllable/part swap); model when nothing matched. A tie returns options without choosing a topic.
- General Portuguese similar-word base embedded, extended only with owner terms.
- Provider adapters with a single interface: `openai`, `opencode-go`, `anthropic`, `google`/`gemini`, `openrouter`, `groq`, and `mistral`, plus an injectable custom adapter.
- Errors standardized by type: `quota` (with `retryAfterSeconds` when the provider reports it), `temporary` (retryable), and `configuration` (owner problem). Key redacted in error messages and absent from output.
- Clean output: ready text, links separated as `{ name, address }`, removal of raw markup (asterisks, brackets, HTML, code, loose routes, and raw URLs), and guaranteed sentence ending.
- Inconsistent-term warning between context and base returned in `warnings`, without altering context or owner terms.

## Main files

- `package.json`
- `src/index.js`, `src/engine.js`
- `src/normalizer.js`, `src/similarity.js`, `src/lexicon.js`
- `src/chunker.js`, `src/base.js`, `src/search.js`, `src/direct.js`, `src/no-answer.js`
- `src/sanitize.js`, `src/terms.js`, `src/errors.js`
- `src/model/adapters.js`, `src/model/prompt.js`
- `tests/direct.test.js`, `tests/recognition.test.js`, `tests/no-answer.test.js`, `tests/model.test.js`
- `README.md`

## Tests run

Command:

```bash
npm test
```

Result:

```text
ℹ tests 25
ℹ suites 0
ℹ pass 25
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

Coverage of the items required by the request:

| Required item | Test(s) |
| --- | --- |
| Direct answer without model | `direct answer without model returns the stored base answer` |
| Sliced chunk answering on its own | `loose document is sliced by topic and a chunk answers on its own`, `pre-sliced base is handled like a loose document` |
| Badly written question recognized in the three layers | `layer 1: owner synonym resolves to the product term`, `layer 2: similarity recognizes aidhande, andehandle, coneçao and conetar`, `layer 3: model understands the question when nothing matched`, `layer 2: misspelled question finds a direct answer`, `swapped syllable in a known term is recognized` |
| Tie returning options | `near-tie between words returns options without calling the model or guessing the topic` |
| No answer with word suggestion | `no answer with a similar-word suggestion`, `no answer without a similar word offers topic, nearby question, and contact last` |
| Standardized error of the three types | `quota error is standardized with wait time and without leaking the key`, `temporary error: provider failure asks for retry`, `temporary network error is also standardized`, `configuration error: invalid key is an owner problem`, `configuration error: missing key does not call the provider` |
| Output without raw markup | `output is always clean: no raw markup, loose route, or raw link` |
| Inconsistent-term warning | `inconsistent term warning between context and base` |
| Request extras | two/three items organized without model, context breaking topic tie, model request with rules/level/context, OpenCode Go adapter |

## Notes

- No secret was written to disk; the key stays only in memory in the motor configuration.
- `npm test` uses the native Node.js test runner (`node --test`), with no external dependencies.
