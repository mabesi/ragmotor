# v0.4

- **Status:** frozen (released)
- **Release version:** `0.4.0`
- **Release tag:** `v0.4.0`
- **Specification:** [specification.md](specification.md)

## Features

- [0001 — Clean output, coherent composition, level-aware answers](new-features/0001-clean-output-coherence.md) — status `implemented`; legacy `RM-008`

## Change blocks

- [0001 — Clean output, coherent composition, level-aware answers](changes/0001-clean-output-coherence.md)
- [0002 — Release ragmotor 0.4.0](changes/0002-release-0-4-0.md)

## Release notes — 0.4.0

- Final output gate strips internal ids/slugs/title prefixes/base mentions/empty placeholders, softens absolute promises, and suppresses provider/quota wording (fallback welcoming no-answer).
- Coherent combined answers require asked parts, never repeat a closing, reject contradictory facts, and fall back to the single best item.
- Weak/off-topic evidence asks a short clarifying question or returns a welcoming no-answer.
- Provider/quota errors are engine events only; quota is never visitor answer content.
- Level-aware answers: question level drives depth/framing and is recorded as `result.level`.
- 240-case evaluation fixture with RM-008 regressions and zero-leak/level gates.

## Notes

v0.4 is released as `ragmotor@0.4.0` on npm through the Trusted Publisher workflow with provenance. Release verification is recorded in [change block 0002](changes/0002-release-0-4-0.md). Active work is tracked only in [next-steps.md](../../product/next-steps.md).
