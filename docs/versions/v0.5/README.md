# v0.5

- **Status:** frozen (released)
- **Release version:** `0.5.0`
- **Release tag:** `v0.5.0`
- **Specification:** [specification.md](specification.md)

## Features

- [0001 — Zero backstage gate and pure context contract](new-features/0001-zero-backstage-context.md) — status `implemented`; legacy `RM-010`

## Change blocks

- [0001 — Zero backstage gate and pure context contract](changes/0001-zero-backstage-context.md)
- [0002 — Release ragmotor 0.5.0](changes/0002-release-0-5-0.md)

## Release notes — 0.5.0

- Hard zero-backstage final gate for direct, composed, and model answers (recompose without the reference or return the host standard no-answer; quota/provider mentions always no-answer).
- Evaluation leak counters for origin/backstage, encoded/raw links, repeated suggestions/contact, total leaks, and internal leaks, all gated at zero over 247 cases.
- Pure host-owned context contract: last 8 interactions plus summary with marked topic changes; result returns updated `contextSummary`/`summary` without storing conversation.
- Sustainable non-repeating no-answer offers; composed message parts around 20–25 words with genuinely long single sentences preserved.
- Technical/advanced summary plus host-supplied deeper-material direction without beginner framing.

## Notes

v0.5 is released as `ragmotor@0.5.0` on npm through the Trusted Publisher workflow with provenance. Release verification is recorded in [change block 0002](changes/0002-release-0-5-0.md). Active work is tracked only in [next-steps.md](../../product/next-steps.md).
