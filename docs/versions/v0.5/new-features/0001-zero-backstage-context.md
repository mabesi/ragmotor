# Feature 0001 — Zero backstage gate and pure context contract

- **Version:** v0.5
- **Feature:** 0001
- **Status:** implemented
- **Legacy ID:** RM-010
- **Related block:** [../changes/0001-zero-backstage-context.md](../changes/0001-zero-backstage-context.md)

## Origin

AideBlog batteries of December 23, 2026 and owner refinement the
same day. Even after RM-008, answers still mentioned their origin
("A base..."), leaked slugs and repeated suggestions. Owner rule:
**zero times**. This block is self-contained.

## Rules

1. **Hard output gate.** No composed or model answer may mention
   the knowledge base, FAQ, sources, models, providers, quota,
   internal identifiers or slugs. An answer containing such a
   reference does not ship as-is: recompose without it, or return
   the host's standard no-answer. The gate runs on the final text,
   every path, no exceptions.
2. **Leak counter in evaluation.** The evaluation set counts
   backstage/origin leaks, encoded or raw links and repeated
   suggestions. Target: zero leaks. Report the count with the
   existing metrics.
3. **Pure context contract.** The host owns the conversation and
   delivers context: last 6 to 8 interactions plus a short summary,
   with topic changes marked. The engine receives it, uses it to
   disambiguate and sustain dialogue, and returns an updated
   summary. The engine stores no conversation, ever.
4. **Only offer what can be sustained.** A follow-up offer is made
   only when the base can sustain the next turn on that topic.
5. **Message size.** Composed parts average 20 to 25 words;
   splitting follows that size, except what cannot be summarised
   or split, such as a genuinely long sentence.
6. **No repeated suggestions.** Given the context, never repeat
   the same topic suggestion or contact direction in sequence.
7. **Level with direction.** Technical questions get a precise
   summary and a direction to deeper material supplied by the
   host; out-of-scope advanced questions return to that summary
   plus direction, never beginner framing.

## Tests

1. Full suite green, recording the total.
2. Regression cases: origin mention in direct, composed and model
   answers; slug leak; encoded link; repeated suggestion; dialogue
   continuation with 6–8 interaction context; topic change marked
   in summary; offer only when sustainable.
3. Evaluation report includes leak count, target zero.

## Out of scope

- No npm publish or version bump without separate owner approval.
- Base content, typing dots and page behaviour are AB-037 in
  AideBlog.

## Delivery

- Code and tests in `mabesi/ragmotor`, documentation in English.
- Change record following the existing numbering.
