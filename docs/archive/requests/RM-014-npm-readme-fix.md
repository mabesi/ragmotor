# RM-014 — npm README missing on the package page; fix and release 0.6.1

- **Status:** done (historical release request)
- **Legacy ID:** RM-014
- **Historical note:** Completed npm README metadata fix and release request for `ragmotor@0.6.1`; canonical record: [docs/changes/RM-014-npm-readme-fix.md](../../changes/RM-014-npm-readme-fix.md).

## Origin

Owner report on December 27, 2026: the ragmotor page on
npm shows no README. Verified by Jimmy the same day: the
published 0.6.0 tarball contains `README.md` (5,080
bytes) and `README.pt-BR.md`, and `package.json` lists
both in `files`, yet the registry metadata `readme`
field is empty — also empty on 0.5.0, so this predates
the 0.6.0 release. The cause is not yet established;
candidates include the README starting with raw HTML
instead of Markdown, or a peculiarity of the Trusted
Publisher workflow publish. Investigate, do not guess.

## Scope

1. **Find the cause with evidence:** reproduce locally
   what npm extracts at pack/publish time (`npm pack`,
   inspect the generated metadata), compare against a
   package whose README renders, and identify exactly
   why the registry `readme` field is empty.
2. **Fix it:** adjust the README, `package.json` or the
   publish workflow as the evidence requires, keeping
   the approved logo/banner presentation and the
   published-asset compatibility copies intact. Public
   README stays free of backstage.
3. **Release 0.6.1** through the Trusted Publisher
   workflow — a published version cannot be altered.
   Full suite green with the total recorded; battery
   gates passing; documentation links checked.
4. **Verify on the registry:** after publishing, confirm
   the `readme` field is populated for 0.6.1 and the
   README renders with logo and banner resolving.
   Record the evidence, including the root cause, in the
   change record.

## Out of scope

- No functional changes beyond the README/publish fix
  and the version bump.
- No consumer dependency updates in this block.

## Delivery

- Fix, release commit and tag in `mabesi/ragmotor`.
- Change record in `docs/changes/RM-014-npm-readme-fix.md`.
