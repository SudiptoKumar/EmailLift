# EmailLift v6 — Bordered provider strip (SVG revision)

Date: 2026-12-18.

## Scope

- Base: verified first v6 ZIP, 834,150 bytes, SHA-256 `edbbbcd4d0bb56ac52f73856a37a346749608b261caba32f78d160f8c044faab`.
- Owner-approved bordered pill layout unchanged from v6: all eight original circular provider chips, light-gray track, hairline border, six CSS pixels of padding, hidden scrollbar, horizontal scrolling, top-right selected check and blue ring. Clear remains beside the count, outside the track, visible only with selected providers. Filtering, extraction, source preservation, export and other behavior remain unchanged.
- This revision replaces only the Hotmail PNG with the supplied hotmail.svg file, exactly as attached. File length 4,885 bytes; SHA-256 `d9292ae70db9e2b06087f71c40e945e7eecd616a32d839cf5a89d40fa07a96c7`. No redrawing, modification or remote link. All eight providers are self-hosted SVGs; the other seven SVG files are byte-identical to the base. The supplied file has VTracer generator metadata and intrinsic dimensions of 480 by 480; its geometry is retained.
- Removed the previous PNG and its Icons8 footer credit at the owner's explicit request; restored the original footer markup and removed the credit-only CSS. The supplied file's independent upstream provenance, licensing and attribution requirements are not authenticated by the format conversion. Permission for publishing without attribution is not verified. Logos serve solely to identify providers; no affiliation or endorsement is claimed.
- Premium README.md and .github are excluded. Preserve existing documents and workflows when applying the archive. This is an archive-based candidate, not a fresh GitHub checkout. No push or deployment performed.

## Verification

Evidence includes the command logs, source delta, archive inventory, browser screenshots, request measurement and bundle sizes.

- Node v24.24.0, npm 11.21.3, Vite 7.0.0, Chromium 158.0.8127.0. Application version, dependency pins and lockfile remain byte-identical.
- npm ci --offline --no-audit --no-fund: exit 0, 215 packages installed. Existing npm warnings for the deprecated ESLint pin and esbuild install-script policy did not prevent a successful production build.
- Stylelint with --fix and Prettier with --write: exit 0. No delegation or test bypass.
- npm run verify: exit 0; ESLint, Stylelint, Prettier, strict TypeScript, 43 unit tests, token/SEO/security audit and Vite production build all passed. Logo test now checks the exact supplied SVG digest and absence of the obsolete PNG and credit.
- 70 Chromium browser assertions passed and additional Playwright expectations passed. All eight images decoded from local paths; Hotmail is the supplied SVG and no external requests are made; old credit absent. Filter OR/AND, source preservation, scoped stats, clipboard, exports, Worker, keyboard and touch scroll passed. Exact target sizes, track rounding/color/padding, top-right check, clear button, no visible scrollbar, no page overflow at six tested widths, no page errors or CSP violations with configured headers.
- Fresh screenshots at 360 and 1280 CSS pixels show two selected providers. Pixel comparison with original v6 in the main tool area shows differences confined to the Hotmail image bounding box at both widths. Footer returns to the original no-credit design. Screenshot inputs are synthetic.
- Initial network: 14 timing entries including navigation, 216,928 transferred bytes served without compression in the local test. Gzip (level nine): main JavaScript 6,427 bytes, Worker 1,123 bytes, total 7,550 bytes; CSS 4,248 bytes. Measured budgets pass.
- Source delta: changed only homepage markup, credit-only CSS, logo test and documentation; replaced PNG with the supplied SVG. Existing TypeScript, tokens, the other seven provider images, original branding/SEO assets, dependencies and security policy byte-identical. Dist and evidence regenerated.

## NOT VERIFIED

- Independent upstream Hotmail license, source and attribution requirements; do not infer clearance from conversion to SVG. Other trademark permissions and latest logo versions are not independently authenticated.
- Actual Firefox, Safari, physical iOS and Android scrollbar behavior; standard and WebKit suppression tested in Chromium but not universally device-tested.
- Lighthouse mobile targets, full independent WCAG 2.2 AA and Muse's product audit.
- Current GitHub main equivalence, live Vercel headers/deployment, CDN caching and Google indexing.
- Actual mailbox ownership and deliverability.

Ready for Muse's independent audit; no production approval asserted.
