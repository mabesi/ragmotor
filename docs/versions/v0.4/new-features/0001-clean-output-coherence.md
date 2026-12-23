# Feature 0001 — Clean output, coherent composition, level-aware answers

- **Version:** v0.4
- **Feature:** 0001
- **Status:** implemented
- **Legacy ID:** RM-008
- **Related block:** [../changes/0001-clean-output-coherence.md](../changes/0001-clean-output-coherence.md)

## Origin

AideBlog chat battery of December 23, 2026 (two testers, 67 questions,
beginner/intermediate/advanced personas) after the knowledge base was
rewritten. The base text was right where answers came whole; the
remaining defects belong to composition and output. This block is
self-contained; examples below are literal findings.

## Problems to fix

1. **Internal identifiers leak to the visitor.** Answers contained
   codes such as `faq-51`, `faq-5`, slugs such as
   `denuncia-dono-aceito:` and phrases such as "a base diz" ("the base
   says"). No identifier, slug, internal reference or mention of the
   base may appear in the final text. Sanitise the composed output,
   not only each item.
2. **Incoherent stitching.** A good answer was glued to a block from
   another topic; closings were duplicated or broken; empty `( )`
   placeholders appeared; consecutive answers contradicted each other
   on history/retention. Combined items must share the topic, never
   repeat a closing, never emit an empty placeholder, and never state
   two contradictory facts in one answer.
3. **Wrong topic instead of clarification.** A question about what is
   paid was answered with leaving/deleting the account. When the best
   evidence is weak or off-topic, the engine must ask a short
   clarifying question or return the welcoming no-answer, never an
   answer about a different subject.
4. **Quota and provider limits exposed.** Internal limits and provider
   behaviour leaked into visitor-facing text. Provider/quota errors
   are engine events, never answer content.
5. **Absolute promises created by composition.** Individual items were
   careful, but stitched answers implied absolute security. The
   no-absolute-promise rule applies to the composed answer, including
   model-written text.
6. **Answer level ignores question level.** Technical questions
   (end-to-end encryption vs TLS, scopes, revocation) received
   beginner explanations ("a key is a password"). The engine must use
   the question level to choose depth: beginner gets analogy and next
   step, advanced gets precision without beginner framing.

## Rules

1. Output sanitisation is a final gate: identifiers, slugs, internal
   markers, empty placeholders and base/provider mentions are removed
   or the answer falls back to the welcoming no-answer. Never ship
   them to the visitor.
2. Composition coherence checks before delivery: same topic across
   parts, single closing, no contradiction between parts. Failing
   composition falls back to the single best item.
3. Weak-evidence threshold: below it, clarify or no-answer. A wrong
   topic answer is a defect, not a fallback.
4. Level detection from the question (vocabulary and specificity)
   drives depth and framing, recorded in the result for the host.
5. Keep every existing guarantee: direct answer first, evidence field,
   no-answer marking, truncation protection, error taxonomy.

## Tests

1. Full suite green, recording the total.
2. Regression cases from the battery: identifier leak, slug leak,
   duplicated closing, empty placeholder, wrong-topic question,
   quota mention, absolute-security composition, technical question
   answered at technical level, beginner question answered simply.
3. Evaluation set grows with these cases; report direct precision,
   false direct, false no-answer and leak count (target zero leaks).

## Out of scope

- No npm publish or version bump without separate owner approval.
- Knowledge-base content belongs to the host system (AideBlog AB-035).

## Delivery

- Code and tests in `mabesi/ragmotor`, documentation in English.
- Change record following the existing numbering.
