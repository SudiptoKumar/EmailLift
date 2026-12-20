# EmailLift v8 — Refine and Smart Rescue

Date: 2026-12-18. Candidate for Muse's audit. No push or deployment.

## Scope and rulings

- Based on the supplied live v7 ZIP, 1,580,272 bytes, SHA-256 `8e9a9e2a82bdd6acf295ea5db56a230ad8e25fd591cbe09fbef949f51402b9ea`. Archive integrity passed and digest matches the delivered v7. Existing work and evidence are retained.
- Refine is the ninth and final tile after the eight unchanged provider logos. A native button uses an inline Lucide-style sparkles icon, the existing circular chip class, accessible name/title "Refine," aria-pressed, existing ring/check, keyboard focus and equal target dimensions. No new decorative text, CSS rules, design tokens, icon downloads or dependencies. It defaults off separately in Extract and Compare. The existing clear button clears both provider and Refine selections; its accessible name describes both.
- Refine requires exactly one literal period after the last at-sign. Local-part dots and plus-addressing are irrelevant. Provider selections still use OR with one another; Refine intersects them and existing text filters. No providers selected means all providers. Refine off retains the prior multi-dot behavior, subject to the separate always-on rescue rule.
- Compare's NEW/OLD stats remain pre-output-filter values. Both modes render, count, copy, select and export the same final filtered list. Compare still subtracts normalized OLD from normalized NEW before applying Refine to final output. No change to Compare's input limits, cached file processing, source order or duplicate accounting.

## Exact Smart Rescue rule

1. The original candidate scanner and punctuation trimming run first; no changes to accepted local-part syntax, candidate boundaries or the opt-in obfuscation setting.
2. Attempt rescue only on the final domain label, after the last period and after the at-sign, when it consists entirely of ASCII letters. The candidate must have a domain with a period. Do not rescue if an at-sign or Unicode letter/number/mark immediately follows the scanned candidate.
3. Recognized suffixes: com, net, org, io, me, co, edu, gov. Prefer the longest matching suffix, so com is tested before co. Do not shorten an exact supported suffix.
4. Do not shorten a complete IANA-registered longer extension, such as company, network, organic, media, education or men. A candidate which starts with a supported suffix but is otherwise unknown is eligible for rescue. The eight explicitly requested known provider domains (gmail.com, yahoo.com, outlook.com, hotmail.com, icloud.com, proton.me, aol.com and live.com) take precedence when truncation yields that exact provider domain and the complete longer suffix is not registered. For example, proton.menow is rescued to proton.me, but proton.men is retained.
5. For other domains, preserve candidates when a longer registered extension is itself a prefix of the final label or when the label is an incomplete prefix of a longer registered extension. For instance, companyjunk and comput stay unchanged rather than being guessed as com; menow stays unchanged for a generic domain. This is deliberately conservative.
6. Accept the shortened candidate only if it passes the existing syntax validator. Otherwise retain the original candidate and original validation outcome. Preserve local part and first-seen casing, including plus tags. Do not synthesize missing dots, remove numeric/hyphenated tails, remove subdomains, split glued local parts, or infer mailbox ownership. Existing permissive syntax validation for unrescued unknown suffixes is unchanged; they are not automatically rejected.
7. Rescue is applied before validation accounting, case-insensitive deduplication and Compare subtraction. Original reading input remains intact. Provider filtering, Refine, formatting, copy and downloads consume the normalized results. Thus gmail.comnow becomes gmail.com and passes Refine; mail.yahoo.com is unchanged and is removed only when Refine is on.

Authority for the ambiguity guard: IANA root-zone list, version 2026121800, dated 2026-12-18. The exact raw registry snapshot, checksum and derivation description are in evidence/v8/iana-tlds-snapshot.txt and evidence/v8/iana-source.txt. Only 39 longer registered alternatives relevant to these eight common suffix prefixes are embedded in the source. No runtime network or DNS calls. Registry changes after the snapshot are not automatically recognized. Rescue is a heuristic, not DNS or mailbox verification; a malformed input may still be ambiguous. The exact known-provider rule is an intentional higher-confidence priority over longer _partial_ suffix interpretations, but a complete registered suffix is always preserved.

## Verification

- Node v24.24.0, npm 11.21.3, TypeScript 5.8.3, Vite 7.0.0, Chromium 158.0.8127.0. Dependency pins and lockfile byte-identical. npm package version remains 1.0.1; delivery version v8.
- npm ci --offline --no-audit --no-fund: exit 0, 215 packages installed. Existing npm deprecation/install-script warnings unchanged.
- npm run verify: exit 0; ESLint, Stylelint, Prettier, TypeScript, 71 unit tests (60 existing, 11 added; one existing clear-button label expectation updated), token/SEO/security audit and Vite build all passed. Earlier candidate test detected the proton.menow conflict, corrected by giving exact provider domains priority over generic ambiguity handling. Initial failure log is preserved as evidence.
- npm run build:offline: exit 0. Production Vite dist restored afterward.
- Chromium: 74 Extract regression assertions, 67 Compare regression assertions and 28 new Refine/Rescue assertions, plus additional Playwright expectations. Tested Refine alone, alongside Gmail and Yahoo, restore on disable, reset, separate mode state, exact exports and counts, actual Workers, original NEW/OLD regression stats, keyboard Space/Enter, focus scrolling, touch swiping/tap and 390 CSS-pixel overflow. No page errors, external requests or CSP violations in the primary browser scenarios. Tests include the exact required examples, registered suffix preservation, punctuation, case, ambiguous tails and all eight provider/common suffixes.
- Compare rescue fixture: 7 valid NEW occurrences, 1 duplicate, 2 matches in OLD and 4 new unique before output filters; Refine leaves 3 in the final output, Refine plus Gmail leaves 1. Original v7 comparison fixture continues to return 13 / 3 / 5 / 5. Screenshot data are synthetic.
- New tile inherits a forty-four CSS-pixel target, visible keyboard outline and current palette. Measured non-text contrast: icon 16.83:1 unselected and 15.04:1 selected, ring 5.11:1 against track, check 5.57:1, focus 5.57:1 against white. Full WCAG conformance cannot be inferred from these targeted checks.
- Gzip level nine: home JavaScript 9,603 bytes, Extract Worker 1,595 bytes, Compare Worker 2,600 bytes; total JS 13,798 bytes. CSS unchanged at 4,754 bytes. Initial local uncompressed transfer 232,779 bytes across 14 requests including navigation. Budgets pass.
- Source preservation proof: README, .github, public assets, privacy/terms/404, head/header/footer, security policy, dependency files, CSS and tokens, original Compare UI/engine and both Workers' source are byte-identical. Worker bundles are rebuilt against shared rescue logic. All eight provider assets unchanged. No new public UI copy aside from accessible control names.
- Evidence under evidence/v8 includes browser scripts and logs, screenshots in both modes at phone and desktop sizes, contrast evidence, static build log, dependency/verification logs, bundle sizes, source delta, registry snapshot and archive inventory. To replay browser checks, serve production dist with evidence/v8/serve-with-csp.py, run each Python browser-check script with Python Playwright and Chromium (CHROMIUM_BINARY optional, TEST_BASE and TEST_PORT configurable). Prior evidence retained.

## NOT VERIFIED

- Lighthouse mobile 95+/100/100/100, complete WCAG 2.2 AA conformance, actual Safari/Firefox, physical Android/iOS devices and assistive-technology combinations. Chromium emulated touch and keyboard verified.
- Maximum-size real-device pasted-text performance, peak memory, offline-build browser execution, mailbox existence/deliverability and registry changes after pinned snapshot.
- Actual production Vercel/cache/indexing or GitHub branch equivalence beyond the uploaded live v7 archive. Muse independent audit and final Karn production approval pending. No deployment.

---

# EmailLift v9 — Quality features

Build date: 2026-12-20
Source base: user-supplied `emaillift-current-source(1).zip` (live v8 source snapshot).
Scope: exactly the five requested quality additions: known-domain typo correction, role-address hiding, disposable-domain hiding, a session-only suppression list, and an invalid-candidate review list. Extract and Compare remain the two existing modes. No new dependencies, APIs, server routes, or deployment changes.

## UI and state

- Three inline SVG quality tiles follow the eight provider logos and Refine: pencil, briefcase, clock. They share the existing chip dimensions, selected ring/check state, horizontal scrolling, keyboard operation, `aria-pressed`, title and accessible labels.
- The same three controls appear as switches at the top of the existing Format & filters details section. Tile and switch state are synchronized.
- Fix domain typos defaults ON, matching the supplied approved design preview. Hide role emails and Hide disposable both default OFF as specified.
- Quality settings and suppression text are saved in the in-memory mode state separately for Extract and Compare. They are not written to local or session storage.
- The Output clear control clears provider, Refine, and all three quality toggles; it does not clear the suppression list. The full mode Clear action resets the active mode's quality defaults and suppression text.
- Invalid candidates are shown only for Extract input, as requested. The count/list is case-insensitively deduplicated; at most 100 candidates render until Show all is selected. The existing extraction invalid-occurrence statistic remains occurrence-based.

## Processing order and comparison semantics

Extract: existing extraction and Smart Rescue -> optional known-domain typo correction -> case-insensitive deduplication -> exact suppression -> optional role hiding -> optional disposable hiding -> Refine/provider/contains/domain/exclude filters -> sort/format.

Compare: existing source extraction and Smart Rescue -> optional typo correction on both OLD and NEW sets -> case-insensitive deduplication -> OLD subtraction -> suppression -> optional role hiding -> optional disposable hiding -> Refine/provider/contains/domain/exclude filters -> sort/format. This means a corrected NEW address can match and be excluded by a corrected OLD address. The Compare `New unique` display follows the final filtered output count; Found in NEW, Duplicates, and Already in OLD remain comparison-source metrics.

All switches and the suppression textarea re-render the current output without re-extracting. Copy and both download formats use the final filtered result. The source extraction result is not overwritten.

## Exact quality rules

### Fix domain typos

- The correction dictionary is a fixed local allowlist of the provider/common domains named in the feature brief, with common Yahoo regional domains and common GMX/Yandex variants included explicitly.
- A correction is allowed only when the first domain label differs from exactly one known domain label by one adjacent transposition, one missing character, or one extra character, while the remaining domain suffix is identical. There is no arbitrary substitution, fuzzy multi-edit, subdomain rewrite, or custom-domain correction.
- `.con`, `.cm`, and `.co` are corrected to `.com` only when the domain label before that suffix is an exact known `.com` provider label.
- If there is not exactly one matching known domain, the original address is retained. Fixed count is the number of distinct source addresses corrected; in Compare it includes distinct corrections across OLD and NEW because both sides must be normalized before subtraction.
- Addresses are deduplicated again after correction, preserving first-seen spelling and combining occurrence counts.

### Hide role emails

- Uses the exact role-local-part list in the feature brief, case-insensitively.
- The local-part before the first plus sign is compared, so `info+tag@domain` is treated as `info@domain`.
- Substrings such as `myinfo@domain` are not hidden.

### Hide disposable

- Uses the exact curated domain list in the feature brief, bundled locally. `simplelogin.co` is deliberately excluded.
- Exact listed domains and their subdomains are hidden. No external list lookup or deliverability claim is made.

### Suppression list

- Entries are full email addresses (exact match) or whole domains written as `@domain.com` or `domain.com`.
- Matching is case-insensitive. Domain entries match that exact domain, not arbitrary subdomains.
- TXT, CSV, and Markdown files can be imported locally. Entries and typed text remain in page memory only; no server, API, cookie, or browser storage is used.
- Suppression is applied before role/disposable hiding and its count is the number of distinct addresses removed.

### Invalid review

- The existing valid-address extraction expression is unchanged. A separate scanner adds malformed email-like candidates including a trailing `bad@`, adjacent `@@`, missing TLD, missing local part, malformed dots, and spaces around the at-sign.
- Valid extraction results are not changed by this scanner. The UI list deduplicates candidates case-insensitively and preserves first-seen spelling/order.
- The invalid list is scoped to Extract input. It is hidden in Compare mode because the requirement specifically defines it for Extract input.

## Verification actually completed

- `node --experimental-strip-types --test tests/*.test.mjs`: PASS, 94/94 tests.
- Global TypeScript 5.8.3 `tsc --noEmit -p tsconfig.json`: PASS.
- `npm run typecheck`: PASS, exit 0.
- `node scripts/audit.mjs` and `npm run audit:tokens`: PASS, no findings. The audit checked SEO/JSON-LD/crawler assets, White At master identity, CSP/security headers, zero runtime dependencies, no third-party API calls, design tokens, and source hygiene.
- PostCSS parser check of `src/styles.css` and `src/tokens.css`: PASS.
- Python HTMLParser check: PASS, 98 unique IDs, no duplicates.
- `PATH=<global TypeScript 5.8.3 bin> npm run build:offline`: PASS. Static fallback output contains 45 files.
- Offline static module sizes: 22,265 bytes total gzip across 12 JavaScript modules (including workers); CSS 5,628 bytes gzip across `styles.css` and `tokens.css`. These are per-module compressed totals, not the Vite-optimized production bundle.
- 100,000-address Node benchmark with all quality switches active: extraction 498 ms; quality filtering 1,254 ms in this environment. This is a Node benchmark, not a physical-device result.

## Dependency/toolchain limitation

The supplied archive's dependencies were not installed in this environment. Online `npm ci` timed out. `npm ci --offline` failed with `ENOTCACHED` for `yocto-queue@0.1.0`.

- `npm run verify`: NOT PASS; exit 127 at its first command, `eslint: not found`.
- `npm run lint`: exit 127, `eslint: not found`.
- `npm run lint:css`: exit 127, `stylelint: not found`.
- `npm run format:check`: exit 127, `prettier: not found`.
- `npm run build`: exit 127, `vite: not found`.
- `npm run typecheck`: PASS using globally available TypeScript 5.8.3.
- `npm run test`: PASS, 94/94.
- `npm run audit:tokens`: PASS.
- `npm run build:offline`: PASS using globally available TypeScript 5.8.3.

The complete command output is saved under `evidence/*-v9.txt` and `evidence/unit-tests-v9.tap`. The npm dependency lockfile and dependency declarations are unchanged; no new dependency was added.

## NOT VERIFIED

- Full `npm run verify` exit 0. It is blocked by missing local ESLint/Stylelint/Prettier/Vite binaries, not by a reported source-code lint finding.
- Vite-optimized production build and production bundle budget measurement. The offline static build and per-module gzip measurements are available, but they are not a substitute for Vite's production bundle.
- Fresh application screenshots and interactive browser click-through. Playwright navigation to local HTTP and file URLs was blocked by the managed Chromium environment (`ERR_BLOCKED_BY_ADMINISTRATOR`), so existing README screenshots were preserved rather than replaced with fabricated images.
- Full WCAG 2.2 AA audit, Lighthouse, Safari/Firefox, and physical Android/iOS phone testing.
- Production GitHub/Vercel state. No push, deployment, or live change was made.

README feature descriptions and JSON-LD featureList were updated. Existing README screenshot assets remain unchanged pending Muse's browser screenshots. README and `.github/` are preserved.

## Fresh archive extraction gate

The delivered ZIP was extracted into a clean directory. From that extraction, `npm run test` passed 94/94, `npm run typecheck` passed, `npm run audit:tokens` passed, and `npm run build:offline` passed. `npm run verify` was attempted and exited 127 at `eslint: not found`, matching the local dependency/toolchain limitation above. The exact fresh-extraction results are in `evidence/fresh-extraction-v9.txt`.

---

# EmailLift v10 — Auto presets

Build date: 2026-12-20. Candidate for Muse's independent audit. No push or deployment.

## Source and scope

- Based on the supplied `emaillift-current-source(2).zip`, 936,800 bytes, SHA-256 `a2c6e6d395add18c5f3b24b3e33673c4e03c0141572e95c5a62947093ff58741`.
- Adds only the five requested preset chips and their preset behavior: All, Clean, Personal, Business, and the non-action Custom state indicator.
- The same two five-button rows appear above the provider strip in Output and at the top of the existing Format & filters details. Both rows share `aria-pressed` state. They use native buttons, a 44 CSS-pixel minimum height, visible focus, compact horizontal scrolling and hidden scrollbars.
- Active All/Clean/Personal/Business uses the blue filled state. Active Custom is visually distinguished with a dashed accent border and light accent surface. Custom remains focusable and its click intentionally has no effect.
- No header navigation, FAQ, new screen, explanatory paragraph, icon, emoji, or dependency was added.

## Exact preset definitions

| Preset   |                                    Fix typos | Hide roles | Hide disposable | Refine | Providers | Hide free-mail |
| -------- | -------------------------------------------: | ---------: | --------------: | -----: | --------- | -------------: |
| All      |                                          Off |        Off |             Off |    Off | None      |            Off |
| Clean    |                                           On |         On |              On |     On | None      |            Off |
| Personal |                                           On |         On |              On |     On | All eight |            Off |
| Business |                                           On |        Off |              On |     On | None      |             On |
| Custom   | Derived from current state; no preset action |            |                 |        |           |                |

- Default load remains the original v9 state: Fix domain typos ON, Hide role emails OFF, Hide disposable OFF, Refine OFF, no provider selected, free-mail visible. This state is Custom.
- Active preset is derived from actual filter state, not stored as a separate label. Any scoped manual change moves to Custom unless the resulting state exactly matches one of the four presets; returning to an exact preset reactivates its name.
- Preset scope is only the three quality switches, Refine, provider selection, and the internal free-mail exclusion. Contains/Domain/Exclude, sort, format, lowercase, group-by, suppression text, and invalid review are not changed by presets and do not affect preset identity.
- Preset state is saved per Extract/Compare mode using the existing `ModeState.filters` snapshot. The internal `hideFreeMail` flag is part of `FilterOptions` and is restored with the other filters.
- The Output-heading clear x applies the All preset to the preset scope and leaves suppression text untouched. Full Clear remains the existing full reset: clears input/results and suppression, restores the original v9 defaults, and therefore returns to Custom.

## Business free-mail matching

Business uses an independent exact-domain exclusion, composed with provider selection using AND. It does not select any provider logo. This prevents the provider OR rule from accidentally turning Business into a provider preset.

Exact free-mail domains embedded locally: `gmail.com`, `googlemail.com`, `yahoo.com` and supported Yahoo regional forms, `ymail.com`, `outlook.com`, `hotmail.com`, `live.com`, `msn.com`, `icloud.com`, `me.com`, `mac.com`, `proton.me`, `protonmail.com`, `aol.com`, `gmx.com`, `gmx.de`, `gmx.net`, `gmx.at`, `gmx.ch`, `gmx.fr`, `zoho.com`, `zoho.eu`, `zoho.in`, `mail.com`, `yandex.com`, `yandex.ru`, `yandex.net`, `yandex.by`, `yandex.kz`, `yandex.ua`, `yandex.com.tr`, `qq.com`, `163.com`, and `126.com`.

Yahoo regional matching follows the existing Yahoo provider rule. Matching is exact; lookalikes, arbitrary subdomains and suffix strings do not match. No DNS, mailbox, or deliverability checks are performed.

## Preset fixture

Input:

```text
ana@gmial.com
info@company.com
bob@mailinator.com
cara@yahoo.com
dan@company.com
eve@gmail.com.de
```

Expected results verified by unit tests:

- All: six original addresses; no typo correction or other preset filtering.
- Clean: `ana@gmail.com`, `cara@yahoo.com`, `dan@company.com`.
- Personal: `ana@gmail.com`, `cara@yahoo.com`.
- Business: `info@company.com`, `dan@company.com`.
- Clean followed by manually switching Hide role emails OFF: Custom, with `info@company.com` restored; four final addresses.

The tests also cover Custom click no-op, active-preset derivation, provider OR combined with free-mail AND, and the clear control preserving suppression data. Per-mode storage/restore is covered by source-level UI assertions; interactive browser testing could not be completed in this environment.

## Verification actually completed

- `tsc --noEmit -p tsconfig.json`: PASS.
- `node --experimental-strip-types --test tests/*.test.mjs`: PASS, 110/110 tests, zero failures.
- `npm run audit:tokens`: PASS, no findings. SEO metadata, JSON-LD, sitemap, robots, manifest, White At identity, CSP/security headers, zero runtime dependencies, token-only design and source hygiene checked.
- `npm run build:offline`: PASS, 52 filesystem entries in the offline static output.
- CSS syntax: PASS with tinycss2 and PostCSS for both `src/styles.css` and `src/tokens.css`.
- HTML parse and duplicate-ID audit: PASS for index, Privacy, Terms and 404.
- No new dependencies. `package.json` and `package-lock.json` remain unchanged.
- Static-module gzip level 9: JavaScript 23,173 bytes across 13 modules (89,816 raw bytes); CSS 5,757 bytes across styles.css and tokens.css (31,677 raw bytes). Both totals are below the 100 KB JS / 30 KB CSS limits. These are offline static module totals, not Vite's optimized production bundle.

## Toolchain limitation and NOT VERIFIED

- Online `npm ci --no-audit --no-fund` timed out after 120 seconds without completing.
- `npm ci --offline --no-audit --no-fund`: EXIT 1, `ENOTCACHED` for `yocto-queue@0.1.0`.
- `npm run verify`: NOT PASS, EXIT 127 at its first command because `eslint` is not installed. Exact output is in `evidence/v10/verify.txt`.
- `npm run lint:css`: NOT VERIFIED, EXIT 127, `stylelint: not found`.
- `npm run format:check`: NOT VERIFIED, EXIT 127, `prettier: not found`.
- `npm run build`: NOT VERIFIED, EXIT 127, `vite: not found`.
- `npm run typecheck`, unit tests, static audit and offline build did pass independently.
- Browser screenshot/click-through: NOT VERIFIED. Playwright Chromium navigation to the local test server was blocked with `ERR_BLOCKED_BY_ADMINISTRATOR`; a separate headless file screenshot attempt timed out. No fabricated screenshots were added. Existing README screenshot assets were retained unchanged; README feature descriptions were updated.
- Lighthouse, full WCAG 2.2 AA conformance, Safari/Firefox and physical Android/iOS testing are NOT VERIFIED.
- Production Vite bundle size, initial transfer waterfall, live Vercel behavior, deployment and GitHub push were NOT VERIFIED / NOT PERFORMED.

Evidence files are under `evidence/v10/`. No production deployment or repository push was performed.

## Fresh archive extraction check

The packaged `emaillift-v10.zip` was extracted into a new directory. From that fresh extraction:

- `tsc --noEmit -p tsconfig.json`: PASS.
- `node --experimental-strip-types --test tests/*.test.mjs`: PASS, 110/110.
- `npm run audit:tokens`: PASS.
- `npm run build:offline`: PASS, 52 filesystem entries.
- `npm run verify`: NOT VERIFIED / EXIT 127 at `eslint: not found`, the same dependency installation limitation.

Fresh extraction logs are in `evidence/v10/fresh-extraction-*`.
