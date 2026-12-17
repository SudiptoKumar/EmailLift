# EmailLift v4 — Provider quick filters

Date: 2026-12-18.

## Base and scope

- Base archive: revised White At v3, 616,364 bytes, SHA-256 `59b94ad0467bc3cf9c5c69a9a96671659953767d3d2826247fbe4e376fc83065`.
- The owner identifies GitHub main `fe61fbb` as the current premium documentation revision. This candidate uses the verified archive, not a checkout of that commit. Apply changes without deleting or overwriting the existing README or .github directory.
- README.md and .github are deliberately not included. No deployment or push is performed.
- All files under public/ are byte-identical to the base archive. White At icon SHA-256 remains `9806572df4d05a0a4ab6e11854d3f19a21d0e70c195c2228b2a5b7f55277092a`.
- Direct dependency pins, package version 1.0.1, extraction limits, pages and SEO/security settings are retained. A genuine npm-generated lockfile is included.

## Implementation decisions

Placement: a single horizontal-scroll row directly above the Output textarea. The left textarea is aligned on desktop; the natural Input, Extract, Output sequence is retained on mobile. Eight original color-coded initials on circular buttons; no visible text labels. Each chip has title, accessible name and pressed state. The clear icon is pinned to the end of the row only while a provider is selected.

Provider selection combines by OR. No selection includes every domain. Existing Contains, Domain and Exclude filters combine using AND. Selection and filtering retain first-seen input order unless an existing explicit sort or grouping option is selected.

Domain classification is case-insensitive and exact: Gmail includes gmail.com and googlemail.com; Yahoo includes yahoo.com and country-style regional endings such as yahoo.fr, yahoo.co.uk and yahoo.com.au; Outlook includes outlook.com; Hotmail includes hotmail.com; iCloud includes icloud.com, me.com and mac.com; Proton includes proton.me and protonmail.com; AOL includes aol.com; Live includes live.com and msn.com. Yahoo is intentionally narrower than an unrestricted prefix: two-letter suffixes or co/com followed by a two-letter suffix. This rejects arbitrary appended domains and does not assert verification of actual ownership of every regional domain.

Stats are filter-scoped: Found counts matching valid occurrences, Unique counts matching distinct first-seen addresses, Duplicates is their difference, Invalid counts rejected candidates matching active search/provider predicates, and Domains counts matching unique-address domains. The domain summary uses first-seen domain order. Occurrence counts and rejected candidates are kept in page/worker memory only. All underlying extraction data remains available when clearing filters, without re-extraction. Invalid format values disable output/export rather than exporting stale filtered results. Clipboard fallback copies the complete formatted filtered result, not just the first 500 displayed results.

All requested singular forms are implemented using countLabel. No new explanatory visible copy, external images, runtime dependencies or API endpoints.

## Verification

Build toolchain: Node v24.24.0, npm 11.21.3, Chromium 158.0.8127.0. Direct dependency versions match package.json; lockfile version 3.

- npm install --no-audit --no-fund --fetch-retries=0 --fetch-timeout=12000: exit 0, 215 packages installed; warning about deprecated ESLint pin and npm install-script policy for esbuild. Vite subsequently built successfully. No dependencies were changed.
- stylelint src glob with --fix: exit 0. Previously authorized descending-specificity reorder was applied to the existing primary button rule.
- prettier --write .: exit 0. Formatting applied locally, no Muse Option B follow-up needed.
- npm run verify: exit 0. ESLint, Stylelint, Prettier, strict TypeScript, 39 unit tests, static token/security/SEO audit, and Vite production build passed.
- Chromium production-preview test: 43 recorded assertions passed, plus Playwright expectations for counts, pressed state, filters, and status text. Real background Worker, filtered clipboard and TXT/CSV download, keyboard toggle, horizontal swipe and vertical page scroll verified. No horizontal overflow at the six widths 320, 360, 768, 1280, 1536 and 2560 CSS pixels. All provider touch targets at least 44 by 44 CSS pixels.
- Selected-state screenshots at 360 and 1280 included under evidence/screenshots. The previews use synthetic test addresses.
- Initial resource timing: 6 entries including navigation, 147,667 transferred bytes in a fresh local browser context.
- Initial JavaScript 6,427 gzip bytes, CSS 4,166 gzip bytes, lazy Worker 1,123 gzip bytes (gzip compress level 9; Vite's report differs slightly). The actual built assets are in dist.
- New glyph contrast on white and selected soft blue measured at or above 4.5:1. Individual values are in evidence/provider-contrast.txt.
- All public assets match the revised v3 archive exactly, including the master logo, favicon, sitemap, and social artwork.

Command logs, browser script, initial resource measurement, and asset-size report are under evidence/. The browser harness uses a separately installed test-only Chromium binary, not a project dependency. The Vite preview was bound to loopback because the default wildcard host encountered an environment interface-enumeration error. That did not affect the built assets.

## Not verified

- Current live GitHub main contents and exact transitive lockfile equivalence to main. Preserve the premium documentation and workflow files; review the generated lockfile before merging.
- Full manual independent WCAG 2.2 AA audit, real-device Safari/iOS and Android testing, and complete every-control re-audit by Muse.
- Lighthouse 95/100/100/100; local resource timing and measured gzip budgets are not Lighthouse scores.
- Actual mailbox ownership or deliverability; regional Yahoo classification is syntax-based.
- Live Vercel headers, routes, CDN cache, Google indexing or search favicon display, and legal review.
- Production approval remains with Muse and Karn.
