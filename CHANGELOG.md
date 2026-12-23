# Changelog

All notable changes to ragmotor are documented here. Version change blocks under `docs/versions/` remain the immutable release paper trail.

## 0.4.0 — 2026-12-23

RM-008 — clean output and coherent composition:

- Final output gate removes internal identifiers, slugs, title prefixes, base mentions, empty placeholders, and provider/quota wording; answers that would become empty fall back to a welcoming no-answer.
- Composition coherence checks: combined answers require asked parts, deduplicate repeated closings, reject contradictory facts, and fall back to the single best item.
- Weak or off-topic evidence clarifies or returns a welcoming no-answer instead of answering about another subject.
- Provider/quota errors remain typed engine events, never visitor answer content.
- Absolute security promises are softened/blocked in direct, combined, and model answers.
- Level-aware answers: question level is recorded as `result.level` on every result and drives prompt framing (beginner gets analogy + next step; advanced/technical gets precision without beginner framing).
- Evaluation fixture grows to 240 cases including RM-008 regressions; gates cover leaks, truncation, false direct answers, level accuracy, and false no-answer.

## 0.3.0 — 2026-12-23

- RM-006: official `evidence` signal on every result, clean visitor output, truncation protection, level-aware no-answer suggestions, model evidence/prompt refinements, 230-case real-battery evaluation.
- RM-007: publication of `ragmotor@0.3.0` through Trusted Publisher/OIDC with provenance.
- v0.3 project structure standardization and legacy npm README asset compatibility paths.

## 0.2.0 — 2026-12-23

- RM-004: local-first BM25F-style retrieval, light Portuguese stemming, aliases/keywords, margin-based direct answers, `updateBase`, retrieval configuration, diagnostics, TypeScript declarations, guide and standardized layout.
- RM-005: publication of `ragmotor@0.2.0` through Trusted Publisher/OIDC with provenance.

## 0.1.1 — 2026-12-22

- RM-001: pure in-memory RAG engine with direct answers, recognition layers, model fallback, clean output, standardized errors and provider adapters.
- RM-002: npm Trusted Publisher/OIDC publish workflow.
- RM-003: publication of `ragmotor@0.1.1` through the publish workflow with provenance.
