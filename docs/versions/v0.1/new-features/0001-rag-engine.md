# RM-001 — ragmotor: lightweight RAG engine

- **Version:** v0.1
- **Feature:** 0001
- **Status:** implemented
- **Legacy ID:** RM-001
- **Related block:** [../changes/0001-rag-engine.md](../changes/0001-rag-engine.md)


Technical specification. Decisions by Plínio on 22/12/2026, reviewed item by item.

## Package nature
- npm package `ragmotor`, Node.js ESM, with no runtime dependencies.
- Pure engine: it does not ship a knowledge base, does not ship a panel, and does not store conversations or questions. The host system provides the base, the product terms, and the model key; the motor returns the answer ready for whoever displays it.
- Package description: "Lightweight RAG engine that answers questions from a knowledge base provided by the host system: meaning-based search, tolerance for badly written questions, and direct answers from the base before calling the model."

## Input
- Base provided by the system in memory: question-and-answer items and loose documents (title and free text). A loose document is sliced by the motor into topical chunks, each chunk with its own title and theme; the system may provide the document already sliced and the motor treats both cases the same.
- Product terms and owner synonyms, term context for the model, and owner writing rules.
- Model key and model identification. The motor calls the model and keeps the key in memory, without persisting or logging the value.
- Models: main providers, including OpenCode Go, through a provider adapter with a single interface.

## Response flow, in this order
1. Question normalization: accents, expanded abbreviations, stop words removed, without correcting the person's writing in the answer.
2. Meaning-based search: topic defined by the whole question; chunk scored by the set of words together, in order and nearby; base question weighs more than the answer; previous context breaks ambiguous topic ties.
3. Direct answer without the model: a question sufficiently similar to a base question returns the stored answer; a complete document chunk answers on its own; two or three items that together answer are delivered organized, still without the model.
4. Model only when the motor cannot answer on its own: new question, badly written beyond recognition, explanation at the person's level, or joining topics the base does not join.
5. No answer: `semResposta` flag returned to the system, which stores it for review. The visitor-facing answer offers a topic the motor knows and a nearby question it answers, with contact as a last resort. When similar words are identified, the message is: it was not able to find an answer for the question, followed by "Were you perhaps referring to <word> or <word>?", with the closest options.

## Similar words and misspellings
- The motor ships a general base of similar Portuguese words and similarity rules; the owner adds only the product terms.
- Layers, in this order: owner synonym; similarity of sound and common letters in the same order, tolerating a swapped letter, a missing letter, an extra letter, and a swapped syllable in a known term (e.g. "aidhande" and "andehandle" recognize AideHandle; "coneçao" recognizes conexão; "conetar" recognizes conectar); model understanding the question when nothing matched.
- Tie between words too close to decide: return the closest options for whoever displays the question to ask, without guessing a topic.

## Model request assembly
- The model interprets the question and the context and returns the answer. The motor joins the information, asks the question in the right way, and defines when previous context goes along: the last 3 or 4 interactions plus a short summary of level and topic, supplied by whoever displays the conversation, without storing conversations on the server.
- Answer level follows the question level, read from vocabulary and topic; when in doubt, simple with an open door to go deeper.
- Rules in the request: answer only with what is in the base; do not claim beyond the base, without absolutes or guarantees; a screen, button, or step is cited only if it is literally in the base, otherwise describe the action without inventing a name; technical term translated on the spot, with a simple analogy; link by page name, never a raw route.
- The motor does not correct context that arrived wrong and does not alter owner terms; it can detect a term appearing in two different ways between context and base and return a warning to the system.

## Output
- Ready text and separate links (name and address), so whoever displays it can assemble them their own way.
- Output always clean: no raw markup, backend code, or broken format reaches the visitor, including asterisk, bracket, and loose route. The answer ends the sentence, without truncation.
- Standardized error by type, returned to the system: quota or limit reached, with wait time when the provider reports it; temporary model failure, with an indication to try again; configuration error, such as an invalid key, as an owner problem. The visitor never sees a generic error or internal detail.

## Tests
- Cover: direct answer without model, sliced chunk answering on its own, badly written question recognized in the three layers, tie returning options, no answer with word suggestion, standardized error of the three types, output without raw markup, and inconsistent term warning.
- Record the step in `docs/changes/` with the tests run.
