# EmailLift

EmailLift is a browser-only email extraction and list-cleaning tool. It is built with Vite and strict TypeScript, uses custom CSS variables and components, and has no runtime dependencies, API routes, or database.

## Product behaviour

- Paste text or import TXT, CSV, and Markdown files.
- Append imported file contents to the existing input.
- Extract syntactically recognizable email addresses.
- Deduplicate case-insensitively and keep the first-seen spelling.
- Preserve plus tags as distinct addresses.
- Preserve input order unless A–Z or Z–A sorting is selected.
- Optionally group addresses by domain; domain groups retain first-seen order.
- Keep obfuscated-address recognition off unless the user enables it.
- Filter by contained text, domain text, and excluded text.
- Format with comma, pipe, colon, newline, semicolon, tab, or a custom separator.
- Apply optional lowercase output and blank-line batches.
- Copy, select, and download TXT or CSV output.
- Review extraction statistics and a first-seen domain summary.
- Hide statistics until the first extraction and show limit controls only when a limit is exceeded.

## Limits

| Limit                    |                              Value |
| ------------------------ | ---------------------------------: |
| Combined input           |                              5 MiB |
| Valid email occurrences  |                            100,000 |
| Initial output rendering |                      500 addresses |
| Domain summary rendering |                         10 domains |
| Worker threshold         | Above 200 KiB or above 5,000 lines |
| Custom separator         |                       8 characters |
| Group size               |                    2–500 addresses |

The source text is not replaced by extraction. Empty and no-result states preserve the input. Clearing requires confirmation. File contents are read in the browser and are not uploaded by the application.

## Requirements

- Node.js 22.12 or newer
- npm 10 or newer

Direct development dependency versions are pinned in `package.json`. A package lockfile is not included because the npm registry could not be resolved in the packaging environment (`EAI_AGAIN registry.npmjs.org`). Do not generate a partial or hand-written lockfile. Run `npm install` in a network-enabled environment and commit the resulting `package-lock.json` before deployment.

## Local development

```bash
npm install
npm run dev
```

Vite prints the local development URL. The application does not require environment variables or service credentials.

## Checks

```bash
npm run verify
```

The individual checks are also available:

```bash
npm run lint
npm run lint:css
npm run format:check
npm run typecheck
npm test
npm run audit:tokens
npm run build
npm run preview
```

`npm run build:offline` is provided for restricted environments. It uses the TypeScript compiler available on `PATH`, emits static ES modules, copies the authored CSS and public assets, and writes `dist/`. It is a validation fallback, not a replacement for the Vite production build used by Vercel.

## Architecture

```text
src/
  extractor.ts   Parsing, validation, deduplication, filters, and formatting
  limits.ts      Pure result/domain limit visibility and labels
  worker.ts      Background extraction message handler
  main.ts        Accessible interface and browser interactions
  icons.ts       Small Lucide icon paths used by the interface
  sample.ts      Sample input
  tokens.css     Palette, spacing, type, radius, and control tokens
  styles.css     Responsive component and page styling

privacy/         Privacy draft page
terms/           Terms draft page
public/          Inter WOFF2 files, icons, metadata, and social artwork
tests/           Extraction, Worker, and limit-visibility unit tests
scripts/         Static token audit and offline build helper
evidence/        V2 browser screenshots and recorded check output
```

## Extraction rules

EmailLift uses a practical syntax recognizer. It does not check mailbox existence, deliverability, domain ownership, or consent. It is not a complete implementation of every possible email-address standard extension. Internationalized local-parts are outside the current release scope; ASCII addresses and ASCII-compatible internationalized domains are supported.

Case-insensitive deduplication is an intentional product rule. Some mail systems can treat local-part case differently; EmailLift deliberately merges those variants and retains the first spelling encountered.

Obfuscated forms such as bracketed or parenthesized `at` and `dot` markers are ignored by default. The optional recognition switch uses narrow patterns and can still require user review.

CSV exports quote cells and prefix spreadsheet-formula-like leading characters with an apostrophe. TXT exports preserve the selected formatted addresses without that CSV-specific transformation.

## Privacy model

- No application API route.
- No database.
- No cookies or browser storage.
- No analytics or advertising code.
- No third-party scripts or remote font requests.
- No application network request containing pasted text or imported file contents.

The hosting provider may process ordinary site-request and security metadata under its own terms. The Privacy page is a draft for legal review, not a certification of compliance in any jurisdiction.

## Deployment to Vercel

1. Push the repository to `SudiptoKumar/EmailLift` after the independent code and interface review.
2. Import that repository into Vercel.
3. Use the Vite framework preset, build command `npm run build`, and output directory `dist`.
4. No environment variables are required.
5. Confirm the assigned project domain and attach `emaillift.vercel.app` if available.
6. Verify the live response headers, canonical URLs, routes, and real 404 response before production approval.

`vercel.json` defines security headers and the `/privacy` and `/terms` static rewrites. Immutable caching is restricted to hashed files beneath `/assets/`; unhashed root assets such as the favicon and logo are not assigned a one-year immutable cache. HSTS uses `max-age=31536000` as specified in the brief. No deployment is performed by this code package.

## Licences

- Inter font files: SIL Open Font License 1.1. Notices are in `LICENSES/`.
- Lucide icon paths: ISC licence. Notice is in `LICENSES/`.
- EmailLift application source: project owner to select the final distribution licence before public release.
