# Visual Identity

ragmotor uses a violet-led brand identity with a centered logo, a tagline, and a banner for repository and documentation headers.

## Assets

- Canonical logo: `docs/design/assets/logo.webp`
- Canonical banner: `docs/design/assets/banner.webp`

These two canonical files are included in the npm tarball as brand assets; other design/documentation files are excluded.

## Legacy npm README compatibility paths

- `docs/assets/logo.webp` and `docs/assets/banner.webp` are a documented public-compatibility exception for already-published npm READMEs (notably `ragmotor@0.2.0`).
- The legacy copies must remain byte-for-byte identical to the canonical files under `docs/design/assets/` while any published npm README references them.
- Do not delete, rename, or let the legacy copies drift during documentation cleanup. Removing them requires a separate owner decision after verifying that no published README still depends on them.
- The automated `npm run check:docs` guard fails if either legacy file is missing or differs from its canonical counterpart.
- Relative image paths in a published npm README resolve as public URLs against the repository default branch, not against private repository layout; future README image paths must be checked against npm rendering behavior.

## Logo usage

- Keep the logo centered in documentation headers.
- Preserve aspect ratio and clear space around the mark; do not crop or place text over it.
- Use on light or neutral backgrounds with sufficient contrast.
- Keep the English tagline "Answers from your base first. The model only when needed." and the Portuguese mirror in `README.pt-BR.md`.

## Banner usage

- Use the banner below the tagline/language link and above the first content section.
- Do not stretch or recolor the banner.
- Keep the banner readable at repository width; do not add text over the artwork.

## Violet palette and legibility

- Primary brand tone: violet/violet-adjacent accent palette consistent with the logo and banner.
- Use high-contrast neutral text on light backgrounds for prose, tables, and code; avoid low-contrast violet text for body copy.
- Keep headings, links, and code legible without relying on color alone.
- Preserve clear space and minimum size for small displays.

## Language and header layout

- English `README.md` and Portuguese `README.pt-BR.md` share the same header structure: centered logo, tagline, balanced centered header link rows, explicit alternate-language link after main header links and before first content section.
- Alternate-language labels: `Leia a versão em Português (Brasil)` in English README; mirrored explicit label in pt-BR.
