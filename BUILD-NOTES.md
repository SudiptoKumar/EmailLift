# EmailLift v3 — White At logo and SEO update

Build date: 2026-12-18
Source base: EmailLift v3 SEO candidate. Current GitHub main README commit supplied by owner: `cbf41d9`.
Scope: final brand mark replacement, icon raster regeneration, OG artwork, header mark, and SEO metadata alt text. Existing extraction logic and SEO structure remain unchanged except removal of the old button glyph so no rejected artwork remains in the interface.

## Final brand mark

- The supplied `/mnt/data/final-logo.svg` is the canonical master.
- `public/favicon.svg`, `public/logo.svg`, and `public/icons/icon-maskable.svg` are byte-identical copies of the supplied master.
- Header brand marks on home, Privacy, Terms, and 404 reference `/logo.svg` directly.
- `favicon.ico` contains 16-, 32-, and 48-pixel frames rendered from the master.
- PNG favicon assets are 48, 96, and 192 pixels; Apple touch icon is 180 pixels.
- PWA manifest icons at 192 and 512 pixels, both `any` and `maskable`, are rasterized from the same master.
- OG SVG/PNG artwork uses the exact master logo. PNG dimensions are 1200 × 630.
- Metadata alt text describes the final White At mark.
- The previous Extract-button glyph was removed; the Extract button label remains unchanged.
- Old screenshots and icon previews that contained the rejected mark were removed/replaced.

## README preservation

`README.md` is intentionally excluded from this ZIP. The owner confirmed that the premium centered-logo/badges/screenshots README is already on GitHub main at commit `cbf41d9`. Do not restore the older README from the earlier v3 ZIP and do not overwrite the GitHub README. Apply these source changes while leaving the main-branch README untouched.

## SEO decisions retained

- Homepage title: `Email Extractor — Extract Emails from Text Free | EmailLift`.
- Homepage description remains 153 characters and includes extraction, deduplication, filtering, downloads, free use, and browser-local processing.
- Privacy and Terms retain unique titles, descriptions, canonical URLs, and index/follow directives.
- Custom 404 remains noindex.
- Canonical URLs, Open Graph/Twitter tags, WebSite + SoftwareApplication + FAQPage JSON-LD, exact visible FAQ parity, robots.txt, and three-entry sitemap remain in place.
- No ratings or review claims are added.
- Browser theme color remains the brand blue; page and manifest background remain white.

## Commands and results

Environment: Node v22.16.0; npm 10.9.2.

- `npm test`: run in this round; result recorded in `evidence/commands-v3.txt`.
- `npm run typecheck`: run in this round; result recorded in `evidence/commands-v3.txt`.
- `npm run audit:tokens`: run in this round; result recorded in `evidence/commands-v3.txt`.
- `npm run build:offline`: run in this round; result recorded in `evidence/commands-v3.txt`.
- `npm run verify`: attempted if the installed toolchain is available; exact failure/result recorded below.
- `npm run build`: attempted if the installed toolchain is available; exact failure/result recorded below.

## Mechanical formatting authorization

The previously granted Muse Option B authorization remains available. Muse may run only `prettier --write .` and `stylelint --fix` for mechanical formatting, with a full diff. No logic, design, copy, dependency, or functionality changes are authorized. Stop if the diff is not purely mechanical.

## Dependency and lockfile note

The supplied v3 ZIP does not include a `package-lock.json`. The owner reports that GitHub main has a verified lockfile; preserve the current main-branch lockfile when applying these changes. No lockfile was fabricated.

## NOT VERIFIED

- Full `npm run verify` if any lint/format dependencies are unavailable in this execution environment.
- Prettier and Stylelint after mechanical formatting, unless Muse runs them successfully.
- Full Vite production build if Vite is unavailable; the offline static build is separately reported.
- Live Vercel responses for favicon, sitemap, robots, cache headers, and 404 status.
- Actual browser-tab rendering across devices.
- Google Search Console submission, recrawl, indexing, and actual search-result favicon display. Google may take time to recrawl; instant display is not guaranteed.
- Lighthouse and complete manual WCAG 2.2 AA audit.
- Legal and trademark review.

No GitHub push, Vercel deployment, Search Console submission, or production approval was performed.
