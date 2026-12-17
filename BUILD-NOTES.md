# EmailLift v2 — Build notes and fix-round report

Build date: 2026-12-18
Package version: 1.0.1

## Delivery scope

- Complete Vite + strict TypeScript static-site source.
- No runtime dependencies, API routes, database, or environment secrets.
- Static pages: `/`, `/privacy`, `/terms`, and `404.html`.
- Offline-generated `dist/` is included for source inspection and browser smoke testing.
- The Vite production build remains the intended Vercel deployment build.
- V2 applies all available Muse fix-round-1 source changes; the independent Muse audit is still pending.

## Fix-round-1 changes

1. Replaced the custom worker interface method parameter declarations with a typed `WorkerContext` using inherited `Window.addEventListener` typing and a tuple-typed `postMessage` signature. The worker message handler still has typed request/response data.
2. Added `src/limits.ts`, a pure helper for accurate render-limit/domain-limit visibility and labels. Added seven unit tests for zero, under-limit, over-limit, and expanded states.
3. Result-limit row is hidden unless filtered results exceed 500. Domain-limit row is hidden unless domains exceed 10. Labels now report `Showing first N of M` and `Showing all M` accurately.
4. Removed the visible TXT/CSV filename line; accessible download button labels remain.
5. Removed the `Paste / Extract / Copy` steps row.
6. Moved the Extract action into the workspace DOM order between Input and Output. On mobile it appears immediately after Input and before Output. On desktop CSS grid areas retain side-by-side Input/Output panels with a full-width Extract action beneath them.
7. Statistics remain hidden until the first extraction and re-hide when extraction state is reset. All five statistics remain available after extraction.
8. Restricted immutable caching to hash-shaped filenames under `/assets/`. Root favicon/logo/OG files and other unhashed assets are not matched.
9. HSTS is set to `max-age=31536000` (one year), matching the brief.
10. Added `evidence/` to `.gitignore`; evidence remains in this audit ZIP.
11. Updated CSS selector classes and ordering to avoid descending-specificity patterns; normalized alpha values to equivalent percentages and shortened only equivalent hex colors.
12. Kept input order as the default, case-insensitive first-seen deduplication, plus-tag distinction, obfuscation opt-in OFF, TXT/CSV/MD import, 5 MiB/100,000 limits, Worker threshold, filtering, formatting, privacy pages, and output actions.

## Dependency versions

Direct development dependencies pinned in `package.json`:

| Package                     | Version |
| --------------------------- | ------: |
| `@eslint/js`                |  9.29.0 |
| `eslint`                    |  9.29.0 |
| `globals`                   |  16.3.0 |
| `prettier`                  |   3.6.2 |
| `stylelint`                 | 16.21.1 |
| `stylelint-config-standard` |  38.0.0 |
| `typescript`                |   5.8.3 |
| `typescript-eslint`         |  8.35.0 |
| `vite`                      |   7.0.0 |

Runtime dependencies: 0.

A `package-lock.json` is not included. The packaging environment could not resolve `registry.npmjs.org`, so npm could not resolve package metadata or create a trustworthy lockfile. A partial or hand-authored lockfile would be misleading. Muse successfully installed dependencies in its VM for v1; it should run `npm install` in that network-enabled environment and generate the v2 lockfile during its audit if desired.

## Environment

| Tool                | Version / result                   |
| ------------------- | ---------------------------------- |
| Node.js             | v22.16.0                           |
| npm                 | 10.9.2                             |
| TypeScript compiler | 5.8.3                              |
| Chromium            | 144.0.7559.96                      |
| Python Playwright   | Available in the audit environment |
| npm registry        | NOT AVAILABLE: DNS `EAI_AGAIN`     |

## Commands and results

| Command                                                                    | Result                                                             | Evidence                              |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------- |
| `npm test`                                                                 | PASS — 29 tests, 0 failures                                        | `evidence/unit-tests-v2.tap`          |
| `npm run typecheck`                                                        | PASS                                                               | `evidence/typecheck-v2.txt`           |
| `npm run audit:tokens`                                                     | PASS — 44 files scanned                                            | `evidence/static-audit-v2.txt`        |
| `npm run build:offline`                                                    | PASS — static ES-module output created                             | `evidence/offline-build-v2.txt`       |
| Browser smoke harness                                                      | PASS — 21 assertions, no page errors                               | `evidence/browser-checks-v2.txt`      |
| CSS parser / selector-order scan                                           | PASS — no parse errors or descending-specificity candidates        | `evidence/css-structure-audit-v2.txt` |
| `npm install --no-audit --no-fund --fetch-retries=0 --fetch-timeout=20000` | BLOCKED — `EAI_AGAIN registry.npmjs.org`                           | `evidence/dependency-install-v2.txt`  |
| `npm run verify`                                                           | NOT VERIFIED — exits 127 at `eslint .`: `sh: 1: eslint: not found` | `evidence/verify-v2.txt`              |
| `npm run lint:css`                                                         | NOT VERIFIED — exits 127: `sh: 1: stylelint: not found`            | `evidence/stylelint-v2.txt`           |
| `npm run format:check`                                                     | NOT VERIFIED — exits 127: `sh: 1: prettier: not found`             | `evidence/prettier-v2.txt`            |
| `npm run build`                                                            | NOT VERIFIED — exits 127: `sh: 1: vite: not found`                 | `evidence/vite-build-v2.txt`          |

`npm run verify` is intentionally not reported as passing. Its exact first failure is the unavailable ESLint executable. The package registry DNS error prevented installing ESLint, Stylelint, Prettier, and Vite in this environment. Muse must rerun `npm install` and `npm run verify` in its working VM.

## Unit-test coverage

The original 22 tests remain, with seven new pure limit-presentation tests:

- Result limit hidden at zero and below/equal to 500.
- Result limit visible above 500 with accurate count.
- Expanded result label reports all results.
- Domain limit hidden at three and below/equal to 10.
- Domain limit visible above 10 with accurate count.
- Expanded domain label reports all domains.
- Existing extraction, deduplication, plus-tag, ordering, filters, formatting, grouping, lowercase, file caps, Worker threshold, and Worker response tests remain green.

## Browser smoke checks

The v2 Chromium smoke harness recorded 21 assertions. It checked:

- Initial statistics and both limit rows are hidden.
- Filename subtext and the steps row are absent.
- Input order, case-insensitive deduplication, and plus tags remain correct.
- Statistics appear after extraction.
- Three results and three domains do not show limit controls.
- 501 results show exactly `Showing first 500 of 501 results` and render 500 initially.
- Twelve domains show exactly `Showing first 10 of 12 domains`.
- No horizontal overflow at 320, 360, 768, 1280, or 1536 CSS-pixel viewports.
- On mobile, the Extract button is positioned between Input and Output.
- No browser page errors were recorded.

The harness uses an in-page Worker mock for UI checks; the actual Worker message handler remains covered by Node unit tests. These checks are not a substitute for Muse's independent install, real Vite build, live browser click-through, actual Worker execution, or manual assistive-technology review.

Screenshots are in `evidence/screenshots/` and are generated from the v2 offline static output.

## Gzip measurements

Measured from the v2 offline static output using `gzip -c`. These are source-module measurements, not a Vite/Rollup production bundle report.

| Asset                               | Gzip bytes |
| ----------------------------------- | ---------: |
| `main.js`                           |      5,293 |
| `extractor.js`                      |      2,121 |
| `icons.js`                          |        443 |
| `limits.js`                         |        279 |
| `sample.js`                         |        214 |
| Initial JavaScript modules combined |      8,350 |
| Worker module (lazy)                |        275 |
| `styles.css`                        |      3,609 |
| `tokens.css`                        |        612 |
| CSS combined                        |      4,221 |
| All JavaScript including Worker     |      8,625 |

These offline source-module measurements are below the 100 KB JavaScript and 30 KB CSS gzip budgets. The actual Vite production bundle sizes and captured network request waterfall remain NOT VERIFIED because Vite could not be installed here.

## Contrast measurements

Calculated from the authored token palette using WCAG relative luminance. The blue accent token was shortened to an equivalent three-digit hexadecimal notation; alpha values were changed from decimal notation to equivalent percentages. No color meaning was changed.

| Foreground / background role            | Contrast |
| --------------------------------------- | -------: |
| Primary text on white                   |  16.83:1 |
| Primary text on canvas                  |  15.46:1 |
| Secondary text on white                 |   6.05:1 |
| Secondary text on canvas                |   5.56:1 |
| Tertiary text on muted surface          |   4.54:1 |
| Accent on white                         |   5.57:1 |
| White on primary accent button          |   5.57:1 |
| Success text on white                   |   6.58:1 |
| Error text on white                     |   6.57:1 |
| Warning text on white                   |   5.89:1 |
| Accent on accent-soft surface           |   4.97:1 |
| Control boundary on muted input surface |   3.25:1 |
| Focus indicator on white                |   5.57:1 |

These selected pair measurements are not a complete WCAG 2.2 AA audit.

## Static token and privacy audit

`npm run audit:tokens` passed. It scans project text sources for raw hex colors and raw pixel values outside `src/tokens.css`, prohibited placeholder/console/explicit-any patterns, browser storage/network APIs, remote scripts, direct email addresses in public HTML, unexpected runtime dependencies, Zustand, and API routes. It also checks project structure. The report is `evidence/static-audit-v2.txt`.

## Security and SEO included in source

- HSTS: `max-age=31536000`.
- CSP without `unsafe-inline` or `unsafe-eval`.
- `frame-ancestors 'none'` and `X-Frame-Options: DENY`.
- `nosniff`, `Referrer-Policy`, and `Permissions-Policy`.
- Canonical URLs for the three public pages.
- Open Graph and Twitter metadata with authored 1200 × 630 artwork.
- JSON-LD.
- Sitemap and robots file.
- SVG and ICO favicon, 180-pixel Apple touch icon, and 192/512 manifest icons.
- Immutable cache only for hash-shaped filenames beneath `/assets/`.

Live Vercel response headers and real route/404 status remain NOT VERIFIED.

## NOT VERIFIED

1. `npm run verify` end-to-end: unavailable because ESLint, Stylelint, Prettier, and Vite could not be installed in this environment.
2. `npm install` and generation of a genuine `package-lock.json`: blocked by `EAI_AGAIN registry.npmjs.org`.
3. ESLint 0/0, Stylelint 0/0, and Prettier `format:check`: not executable here; Muse must rerun these after dependency installation.
4. Vite production build, actual Rollup bundle sizes, and captured initial-load request waterfall.
5. Lighthouse mobile Performance 95+, Accessibility 100, Best Practices 100, and SEO 100.
6. Complete WCAG 2.2 AA criterion-by-criterion audit and manual keyboard/screen-reader review.
7. Actual production-origin Worker execution and device-memory performance at the 5 MiB / 100,000-address limits.
8. Live Vercel security-header responses, `/privacy` and `/terms` rewrite behaviour, and real 404 status.
9. GitHub repository access, domain assignment, and production deployment.
10. Trademark availability and legal review of the Privacy and Terms drafts.

No production approval or deployment is claimed. Muse's independent v2 audit and Karn's final approval remain outstanding.
