# RM-013 — Release 0.6.0

- **Status:** done (historical release request)
- **Legacy ID:** RM-013
- **Historical note:** Completed release request for `ragmotor@0.6.0`; canonical release record: [docs/changes/RM-013-release-0-6-0.md](../../changes/RM-013-release-0-6-0.md).

## Origin

Owner decision on December 27, 2026: publish the
post-0.5.0 work (RM-012 — rejection diagnostics, typed
relations, compound expressions, wider battery,
documentation audit) today as version 0.6.0, freeing
Monday for the DealBond video and submission.

## Scope

1. Bump `package.json` to `0.6.0`; update version
   references in README (EN and PT-BR) and documentation
   that name the current version, keeping historical
   records untouched.
2. Full suite green with the total recorded; evaluation
   battery gates passing; documentation links checked.
3. Publish to npm through the existing Trusted Publisher
   workflow — no token, no manual `npm publish` with
   credentials.
4. Verify the published package on npm: version 0.6.0
   present, tarball contents consumer-only, README
   rendering with logo and banner images resolving.
5. Change record with the release evidence.

## Out of scope

- No functional changes beyond the version bump and
  version references.
- No AideBlog or AideHandle dependency updates in this
  block; consumers adopt 0.6.0 in their own blocks.

## Delivery

- Release commit and tag in `mabesi/ragmotor`.
- Change record in `docs/changes/RM-013-release-0-6-0.md`.
