# RM-012 — Rejection diagnostics, typed relations, compound expressions, wider battery, documentation audit

- **Status:** done (historical request)
- **Legacy ID:** RM-012
- **Historical note:** Completed request; canonical record: [docs/changes/RM-012-diagnostics-typed-relations-expressions.md](../../changes/RM-012-diagnostics-typed-relations-expressions.md).

## Origin

Owner decision on December 27, 2026, after reviewing an
external technical analysis of ragmotor 0.5.0
(`ragmotor-analise-melhorias-agente.md`, documentation-only
analysis) with Jimmy. Four items were approved as making
sense now, aimed at reducing question/answer correlation
errors; the rest of that roadmap (deterministic query
expansion with rank fusion, sentence/fact composition,
structured question interpretation, automatic lexical
learning, local embeddings) stays deferred until
diagnostics show the bottleneck is there. The owner also
ordered a full README/documentation audit after the
changes: what the code delivers must match what is
described, precisely.

## Scope

1. **Granular rejection diagnostics:** every no-answer or
   rejected candidate carries a specific, verifiable
   reason code reflecting the real flow — for example
   `NO_CANDIDATES`, `LOW_QUERY_COVERAGE`,
   `NO_DISCRIMINATIVE_TERM`, `WEAK_FUZZY_MATCH`,
   `MARGIN_NOT_MET`, `AMBIGUOUS_CONCEPT`,
   `MULTIPART_INCOMPLETE`, `BODY_ONLY_MATCH`,
   `INSUFFICIENT_EVIDENCE`, `UNSUPPORTED_QUESTION`,
   `COMPOSITION_FAILED` — creating only codes with a real
   corresponding condition. Diagnostics include, when
   applicable: original and normalized tokens, stems,
   recognized compound expressions, expansions used,
   unmatched tokens, per-field and per-strategy scores,
   coverage per question part, and the evidence behind a
   local answer. It must be possible to tell apart: no
   content in the base, correct candidate retrieved but
   rejected, and correct candidate never retrieved.
   Diagnostics never change the functional result and
   never introduce external calls; nothing diagnostic
   reaches the visitor (zero backstage stands).
2. **Typed relations over what already exists:** similar
   words and per-item aliases gain relation types with
   confidence. `equivalent` (same intent in the domain),
   `morphological`, `abbreviation` and `spelling_variant`
   may sustain a direct answer when the remaining
   evidence suffices. `related`, `broader` and `narrower`
   only retrieve candidates and never authorize a direct
   answer on their own. `opposite` is never equivalence.
   Existing untyped entries keep working with a
   documented default type, so current bases do not
   break. This is the direct guard against wrong
   correlation: suspending is related to cancelling, it
   is not cancelling.
3. **Compound expressions (n-grams):** recognize
   multiword units — bigrams/trigrams and known
   expressions such as "segunda via", "dar baixa",
   "não consigo acessar", "deixar de pagar" — as single
   units during indexing and querying, instead of
   independent tokens. Measure gain and false positives
   on the battery; do not implement every candidate
   algorithm indiscriminately. Expression handling is
   motor mechanism; domain expressions remain base
   content the host curates.
4. **Wider evaluation battery:** grow the current battery
   with paraphrases, word-order changes, colloquial
   wording, abbreviations, typos, indirect questions,
   compound questions, negation, conditions/temporality,
   ambiguous questions, no-coverage questions and
   adversarial related-but-not-equivalent cases. Report
   Recall@5, MRR, direct-answer precision, local answer
   rate, false no-answer rate and false direct-answer
   rate before and after items 1–3, on the same fixed
   dataset. Precision must not drop; a higher local rate
   bought with wrong answers is a failure, not a gain.
5. **README/documentation audit:** after items 1–4, audit
   README (EN and PT-BR) and the full documentation
   against the actual code: every described capability,
   parameter, default, weight, threshold, route, error
   and example is checked against implementation and
   tests. Fix every divergence in the documentation —
   or, if the code is wrong against a settled decision,
   stop and report instead of silently aligning either
   side. Public README stays free of backstage: no
   internal variables, model rotation or implementation
   detail beyond what a consumer needs. Record the audit
   result, item by item, in the change record.

## Tests

1. Full suite green, recording the total; battery metrics
   before/after recorded with the same dataset.
2. Regression: each reason code produced by a real case;
   related/broader/narrower never sustaining a direct
   answer alone; opposite never matching as equivalence;
   compound expression retrieved as a unit and not by its
   loose tokens alone; untyped legacy entries unchanged
   in behaviour; zero-backstage gate still absolute.
3. Documentation audit checklist closed with no open
   divergence, or each remaining divergence reported with
   the exact page and line.

## Out of scope

- No query expansion with rank fusion, sentence/fact
  composition, structured question interpretation,
  automatic lexical learning or embeddings in this block.
- No AideBlog or AideHandle code changes; mechanism is
  the motor, domain knowledge stays in the host's base.
- Do not publish to npm in this block; release is a
  separate owner decision.

## Delivery

- Code, tests and documentation in `mabesi/ragmotor`.
- Change record in `docs/changes/RM-012-diagnostics-typed-relations-expressions.md`.
