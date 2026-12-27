# RM-014 — npm README metadata fix and release 0.6.1

- **Status:** done
- **Date:** 2026-12-27
- **Request:** [docs/archive/requests/RM-014-npm-readme-fix.md](../archive/requests/RM-014-npm-readme-fix.md)
- **Package:** `ragmotor`
- **Published version:** `0.6.1`
- **Immutability:** release record kept as written after landing; corrections require a new post-release record or an owner-approved version record.

## Release summary

- Release commit: `a39d4c6bb082d0022acfad16e7b38de0d710b5a3` (`chore: release ragmotor 0.6.1`)
- Annotated tag: `v0.6.1` (tag object `58adb9592601446d3764124f4b092ff58b27d59c`) pointing to `a39d4c6bb082d0022acfad16e7b38de0d710b5a3`
- Publish workflow run: https://github.com/mabesi/ragmotor/actions/runs/52161642044 — **success** (`push` of tag `v0.6.1`, completed 2026-12-27T19:44:15Z)
- Publication path: `.github/workflows/publish.yml` with npm Trusted Publisher/OIDC and provenance; no npm token used; no manual publication; workflow file unchanged.
- Release content: rename `README.pt-BR.md` to `README-pt-BR.md` so npm selects `README.md` as the package README; update package files list, README alternate-language link, active documentation references, and add a regression test for npm README discovery; bump `package.json`/`package-lock.json` to `0.6.1`.
- Scope discipline: no functional/source changes beyond version bump, README filename/metadata fix, tests, and documentation; no consumer dependency updates; published `0.6.0` untouched.
- Legacy `docs/assets/logo.webp` and `docs/assets/banner.webp` preserved byte-identical to canonical `docs/design/assets/` copies; published README asset paths unchanged.

## Root cause investigation (evidence)

1. **Published artifacts were present.** The `0.6.0` tarball contained `package/README.md`, `package/README.pt-BR.md`, and both `docs/design/assets/{logo,banner}.webp`; `package.json` `files` listed all of them. The README files were not missing from the package.
2. **Registry root metadata selected the wrong README before 0.6.1.** `https://registry.npmjs.org/ragmotor` had `readmeFilename: "README.pt-BR.md"` and a populated root `readme` (5,154 chars) containing the Portuguese README (`Resposta da base primeiro...`). `npm view ragmotor readmeFilename` returned `README.pt-BR.md`, and `npm view ragmotor@0.6.0 readme` printed the Portuguese README. Version-level metadata under `versions["0.6.0"]` had no `readme` key, which is normal registry packument behavior (compared packages `is-number` and `lodash` also omit version-level `readme`). The package-side defect was therefore not an empty or missing README file but **wrong README selection** (`README.pt-BR.md` instead of `README.md`).
3. **npm README discovery reproduces the selection locally.** npm `11.21.3` at `/home/plinio/.nvm/versions/node/v26.14.0/lib/node_modules/npm/node_modules/@npmcli/package-json/lib/normalize.js` populates `readme` when absent with `glob('{README,README.*}', { cwd: pkg.path, nocase: true, mark: true })`, filters with `/\.m?a?r?k?d?o?w?n?$/i`, and takes the first non-directory match. Running that same glob on the pre-fix repository returned `['README.pt-BR.md', 'README.md']`, and `PackageJson.prepare()` returned `readmeFilename: README.pt-BR.md` with Portuguese content. `README.pt-BR.md` matches `README.*` because of the dot before `pt-BR`; glob ordering placed it before `README.md`.
4. **Raw HTML was not the cause.** The README starts with centered HTML, but GitHub Markdown API rendering of the published README returns populated `<img>` tags for both assets; GitHub/npm documentation supports raw HTML in Markdown. The selection behavior above was the reproducible package-side cause.
5. **npmjs.com page fallback had an additional external cause.** On 2026-12-27 npmjs.com experienced a README page-data ingestion/indexing outage beginning around 12:30Z: packages published afterward show "This package does not have a README" even when the registry packument has a populated `readme` and the tarball has `README.md` (public report: https://github.com/npm/cli/issues/10570). `0.6.0` was published at 18:59Z during that incident. The incident affects website indexing, not the registry metadata or tarball, and cannot be fixed in this repository. At verification time npmjs.com also blocked automated browser/HTTP inspection from this environment with an HTTP 403 Cloudflare challenge, so on-page rendering could not be independently observed; registry metadata, GitHub Markdown rendering, and CDN asset resolution were verified instead.

## Fix implementation

- Renamed `README.pt-BR.md` to `README-pt-BR.md` (hyphenated suffix no longer matches npm's `{README,README.*}` glob). `README.md` remains the root English README at the same asset paths.
- Updated `package.json` `files` to `./README.md` and `./README-pt-BR.md`; updated the alternate-language link in `README.md`, `AGENTS.md`, `tests/package.test.js`, and active documentation references (`docs/architecture/release-and-distribution.md`, `docs/design/README.md`, `docs/design/visual-identity.md`, `docs/development/agent-docs-guide.md`, `docs/user-guide/README.md`). Historical version/archive/change records were left untouched.
- Added a regression test in `tests/package.test.js` that filters root files with npm's `^readme(\..*)?$` candidate pattern and Markdown extension check, asserting only `README.md` is a Markdown candidate, `README-pt-BR.md` exists, and `README.pt-BR.md` does not. Also asserts `package.json` `files` includes `./README.md`.
- Verified locally after the rename with npm's own `PackageJson.prepare()`: `readmeFilename` = `README.md`, `readme` length `5187`, English tagline present, Portuguese tagline absent, both `docs/design/assets/logo.webp` and `docs/design/assets/banner.webp` referenced.

## Pre-release verification

Run before tagging `v0.6.1`:

- `npm test`: **81 tests, 81 pass, 0 fail** (baseline 80 + new README discovery regression test).
- `npm run evaluate`: **GATES: PASS** on the 290-case fixture:
  - Recall@5 `0.9919` (>= 0.95), MRR `0.9620` (>= 0.85), direct precision `1.0000` (>= 0.95), direct recall `0.9952`, false direct `0.0000` (<= 0), local answer rate `0.8826` (>= 0.7), model-call rate `0.2138`, false no-answer with strong evidence `5 < 6`, false no-answer rate `0.0202`, no-answer accuracy `1.0000` (>= 0.9), level accuracy `1.0000` (>= 1), provider calls `0`.
  - Leak gates: leaked internal `0` (<= 0), backstage origin leaks `0` (<= 0), encoded/raw link leaks `0` (<= 0), repeated suggestion leaks `0` (<= 0), total leaks `0` (<= 0), truncated `0` (<= 0), missing evidence `0` (<= 0).
  - Timing: index build `70.91 ms`, query p50 `1.262 ms`, p95 `26.503 ms`.
- `npm run check:docs`: documentation links OK (`88 Markdown files checked` before adding this record; final post-record recheck `89 Markdown files checked`); 2 legacy README asset pairs byte-identical.
- `npm pack --dry-run`: `ragmotor@0.6.1`, **32 consumer-only files**, runtime dependencies empty; tarball includes `README.md`, `README-pt-BR.md`, `LICENSE`, `docs/design/assets/{logo,banner}.webp`, `package.json`, and `src/` only.
- `node examples/basic-direct-answer.mjs`: exit 0 (direct answer, `updateBase`, updated answer).
- `git diff --check`: exit 0.
- Legacy/canonical asset hashes:
  - logo `1616364718c3c510d98fcb715d43c171d6783c6644c4e32eb48fd7d405de4e4b`
  - banner `bccf7385a80188509b1719bfff352b6e9700bb4659d5cd66c97dd08482cda01e`

## Workflow result

Run `52161642044` — https://github.com/mabesi/ragmotor/actions/runs/52161642044

- Event: `push`, tag `v0.6.1`, head SHA `a39d4c6bb082d0022acfad16e7b38de0d710b5a3`
- Result: **success** (`publish` job completed in 14s)
- Steps: Set up job ✓, Checkout ✓, Setup Node.js ✓, Prepare npm Trusted Publisher ✓, Run tests ✓ (`# tests 81`, `# pass 81`, `# fail 0`), Publish to npm ✓ (`+ ragmotor@0.6.1`), post steps ✓.
- Provenance signed and published to transparency log: `https://search.sigstore.dev/?logIndex=4601990007` (workflow log: `publish Signed provenance statement...`; `Your package is being processed and may take a few minutes to become available`).

## npm verification

Commands run after registry propagation (`--prefer-online` used to bypass local npm cache):

```bash
npm view ragmotor version --prefer-online
npm view ragmotor dist-tags --json --prefer-online
npm view ragmotor@0.6.1 version gitHead dist.tarball dist.integrity --json --prefer-online
npm view ragmotor readmeFilename --prefer-online
npm view ragmotor@0.6.1 readmeFilename --prefer-online
npm view ragmotor@0.6.1 readme --prefer-online
curl -fsSL https://registry.npmjs.org/-/npm/v1/attestations/ragmotor@0.6.1
curl -fsSL https://registry.npmjs.org/ragmotor
```

Results:

- `npm view ragmotor version` → `0.6.1`
- `npm view ragmotor dist-tags --json` → `{ "latest": "0.6.1" }`
- `npm view ragmotor@0.6.1`:

```json
{
  "version": "0.6.1",
  "gitHead": "a39d4c6bb082d0022acfad16e7b38de0d710b5a3",
  "dist.tarball": "https://registry.npmjs.org/ragmotor/-/ragmotor-0.6.1.tgz",
  "dist.integrity": "sha512-nEjHKjYYMncX7dj+f3SgBFtdZx81F9iKtna/ldPYa3qHS+/lM9QZvgvWwrnA3SVvSAL8lLyLQVcqiqHfYev6Sw=="
}
```

- Published timestamp: `2026-12-27T19:45:27.908Z`.
- Root packument after propagation:
  - `dist-tags.latest`: `0.6.1`
  - `readmeFilename`: `README.md`
  - root `readme`: populated, 5,187 chars, English tagline `Answers from your base first...`, no Portuguese tagline, contains `docs/design/assets/logo.webp` and `docs/design/assets/banner.webp`.
- `npm view ragmotor readmeFilename` → `README.md`; `npm view ragmotor@0.6.1 readmeFilename` → `README.md` (npm CLI resolves version query to root metadata when version-level readme is absent).
- `npm view ragmotor@0.6.1 readme` starts with `<p align="center">` / `ragmotor` logo reference (English README).
- Provenance attestations: **2** present (`https://github.com/npm/attestation/tree/main/specs/publish/v0.1` and `https://slsa.dev/provenance/v1`).
- Registry metadata includes `dist.signatures` (2 signatures) and `dist.attestations.provenance.predicateType: https://slsa.dev/provenance/v1`.

## Published package and README verification

Downloaded registry tarball `https://registry.npmjs.org/ragmotor/-/ragmotor-0.6.1.tgz` and inspected outside the repository:

- Exact consumer file count: **32 files**:
  - `package.json`, `LICENSE`, `README.md`, `README-pt-BR.md`;
  - `docs/design/assets/logo.webp`, `docs/design/assets/banner.webp`;
  - `src/` files (`base.js`, `chunker.js`, `context.js`, `direct.js`, `engine.js`, `errors.js`, `expressions.js`, `index.d.ts`, `index.js`, `lexicon.js`, `message.js`, `model/adapters.js`, `model/prompt.js`, `no-answer.js`, `normalizer.js`, `reasons.js`, `relations.js`, `retrieval/analyzer.js`, `retrieval/config.js`, `retrieval/evidence.js`, `retrieval/index.js`, `retrieval/stemmer.js`, `sanitize.js`, `search.js`, `similarity.js`, `terms.js`).
- Consumer-only boundary confirmed: no `tests/`, `scripts/`, `examples/`, docs pages, `docs/assets/` legacy copies, or `package-lock.json` in the tarball; runtime dependencies empty.
- `package/package.json` version `0.6.1`; `files` lists `./README.md` and `./README-pt-BR.md`; tarball README references `docs/design/assets/logo.webp` (line 2), `README-pt-BR.md` (line 19), and `docs/design/assets/banner.webp` (line 22).
- Tarball image hashes match canonical/legacy copies:
  - logo `1616364718c3c510d98fcb715d43c171d6783c6644c4e32eb48fd7d405de4e4b`
  - banner `bccf7385a80188509b1719bfff352b6e9700bb4659d5cd66c97dd08482cda01e`
- README rendering and image resolution:
  - GitHub Markdown API (`POST https://api.github.com/markdown`, GFM mode) on the published README returned HTTP `200` and rendered HTML containing `docs/design/assets/logo.webp` and `docs/design/assets/banner.webp` `<img>` elements plus the `README-pt-BR.md` link.
  - jsDelivr package CDN resolution from the published version: `https://cdn.jsdelivr.net/npm/ragmotor@0.6.1/docs/design/assets/logo.webp` → HTTP `200`, `image/webp`, `131238` bytes; `https://cdn.jsdelivr.net/npm/ragmotor@0.6.1/docs/design/assets/banner.webp` → HTTP `200`, `image/webp`, `411218` bytes. (unpkg still returned stale 404/partial metadata for the newly published version at verification time; the tarball itself and jsDelivr resolve both assets.)
- npmjs.com page caveat: the upstream README page-data incident in npm/cli#10570 was still open/unresolved in public comments at verification time, and automated requests to `www.npmjs.com` were challenged with Cloudflare HTTP 403. The package-side README metadata defect is fixed (`README.md` selected, populated English `readme`, correct `readmeFilename`); website Readme-tab rendering remains subject to npm's indexing recovery.

## Clean consumer installation test

In a temporary project outside the repository (`/tmp/opencode/rm014-consumer`):

1. Initialized an ESM project and installed `ragmotor@0.6.1` from npm (`--ignore-scripts`).
2. Imported `createRagMotor` from `ragmotor` and read installed package metadata version `0.6.1`.
3. Asked `"how do i link my account?"` against a small QA base with an alias and no model.
4. Confirmed local direct answer with `evidence`:

```json
{
  "version": "0.6.1",
  "ok": true,
  "source": "direct",
  "text": "Open Settings and click Connect account.",
  "evidence": {
    "hasEvidence": true,
    "strength": "strong",
    "candidateCount": 1,
    "weightedCoverage": 1
  }
}
```

5. Temporary project removed after recording; nothing committed from it.

## Boundary confirmations

- No functional library/API changes; only README filename/package metadata, tests, version bump, and documentation links changed.
- No consumer dependency updates; runtime dependencies remain empty.
- No production/VPS/DNS/server access.
- No existing version was unpublished, deprecated, or retagged. Only `ragmotor@0.6.1` was published (as `latest`), via Trusted Publisher/OIDC with provenance and no npm token.
- Published README asset paths remain unchanged (`docs/design/assets/...`); legacy `docs/assets/` copies remain byte-identical.
- Tag `v0.6.1` remains on release commit `a39d4c6bb082d0022acfad16e7b38de0d710b5a3`; this change-record/documentation commit is after publication and is not part of the tag.
