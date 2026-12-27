# Changelog

All notable changes to ragmotor are documented here. Version change blocks under `docs/versions/` remain the immutable release paper trail.

## 0.6.1 — 2026-12-27

- Fix npm README metadata: npm 11 readme discovery uses `glob('{README,README.*}')` and selected `README.pt-BR.md` ahead of `README.md`, so the published root `readmeFilename` was `README.pt-BR.md` (Portuguese content) and package/version README metadata did not represent the English README. Renamed the Portuguese README to `README-pt-BR.md` so it no longer matches npm's root readme glob; `README.md` is now the selected README with logo and banner paths intact.
- No runtime/API behavior changes; package version patch and documentation links updated.
- Published as `ragmotor@0.6.1` on npm through GitHub Actions Trusted Publisher/OIDC with provenance.

## 0.6.0 — 2026-12-27

RM-012 — rejection diagnostics, typed relations, compound expressions, wider battery, documentation audit:

- Granular rejection diagnostics: debug-only `diagnostics` now reports real-flow `reasonCode`/`rejectionCodes`, query detail (tokens, stems, compound expressions, relations, expansions, unmatched tokens), per-field/per-strategy scores, rejected candidates, question-part coverage, composition state, and local-answer evidence without changing results or visitor text.
- Typed relations with confidence: `equivalent`, `morphological`, `abbreviation`, and `spelling_variant` may sustain a direct answer when remaining evidence suffices; `related`, `broader`, `narrower`, and `opposite` retrieve only and never authorize direct on their own. Untyped aliases/synonyms keep legacy `equivalent` confidence `1` behavior.
- Compound expressions: host-curated expressions (`segunda via`, `dar baixa`, `não consigo acessar`, `deixar de pagar`) plus conservative automatic seeding are recognized as unit tokens in indexing/querying with diagnostics exposure.
- Expanded evaluation battery to 290 cases with before/after measurement on the same fixed dataset: direct precision stayed `1.0000`, false direct stayed `0`, local answer rate rose `0.8340` → `0.8826`, false no-answer rate fell `0.0810` → `0.0202`, false no-answer with strong evidence fell `20` → `5`, all leak counts stayed `0`.
- Full documentation audit closed with no open divergence: README EN/PT-BR, API reference, user guides, evaluation guide, architecture, security, contracts, product/status docs, and links updated to match the code.
- Published as `ragmotor@0.6.0` on npm through GitHub Actions Trusted Publisher/OIDC with provenance.

## 0.5.0 — 2026-12-23

RM-010 — zero backstage gate and pure context contract:

- Hard zero-backstage final output gate: direct, composed, and model answers never ship with knowledge-base, FAQ, source, model/provider, quota, internal id, slug, or raw/encoded link references; answers are recomposed without them or fall back to the host standard no-answer (quota/provider mentions always fall back to no-answer).
- Evaluation leak counters: the 247-case fixture reports backstage/origin leaks, encoded/raw link leaks, repeated suggestion/contact leaks, total leaks, and existing internal leak count, all gated at zero.
- Pure context contract: host supplies up to the last 8 interactions plus a short summary with topic changes marked; the engine uses context to disambiguate/sustain dialogue and returns updated `contextSummary`/`summary` with topic changes, recent suggestions, and last contact, without storing conversation.
- Sustainable offers: no-answer suggestions/topics/nearby questions come only from base-supported content and never repeat the prior suggestion or contact direction in sequence.
- Message size: long composed/model answers split on sentence boundaries into `parts` averaging 20–25 words; genuinely long single sentences stay intact.
- Level with direction: technical/advanced questions get a precise summary plus host-supplied `deeperMaterial` direction; out-of-scope advanced questions return summary plus direction without beginner framing.
- Published as `ragmotor@0.5.0` on npm through GitHub Actions Trusted Publisher/OIDC with provenance.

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
