<div align="center">

<img src=".github/assets/logo.png" alt="EmailLift logo" width="128" height="128" />

# EmailLift

**Extract clean email lists from any text - free, private, on the web and fully offline in the Android app.**

Paste messy text or drop in a file. EmailLift finds every email address, removes duplicates,
filters and formats the list, and gives you a clean result to copy or download.
Nothing you paste is uploaded. There is no account, no tracking, and no server processing.

[![Live site](https://img.shields.io/badge/Live-emaillift.vercel.app-0066cc?style=for-the-badge)](https://emaillift.vercel.app)
[![Free](https://img.shields.io/badge/Price-Free-16a34a?style=for-the-badge)](https://emaillift.vercel.app)
[![Privacy](https://img.shields.io/badge/Processing-100%25%20in%20browser-111827?style=for-the-badge)](#privacy)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?style=for-the-badge&logo=typescript&logoColor=white)](#tech-stack)
[![Vite](https://img.shields.io/badge/Vite-7-646cff?style=for-the-badge&logo=vite&logoColor=white)](#tech-stack)
[![Android app](https://img.shields.io/badge/Android%20app-Full%20offline-16a34a?style=for-the-badge&logo=android&logoColor=white)](https://github.com/SudiptoKumar/EmailLift/releases/tag/app-v1.0.1)

[**Try EmailLift**](https://emaillift.vercel.app) · [**Download Android app**](https://github.com/SudiptoKumar/EmailLift/releases/tag/app-v1.0.1) · [Privacy](https://emaillift.vercel.app/privacy) · [Terms](https://emaillift.vercel.app/terms)

</div>

---

## Screenshots

<div align="center">

|                                                                 Desktop                                                                  |                                                                 Phone                                                                  |
| :--------------------------------------------------------------------------------------------------------------------------------------: | :------------------------------------------------------------------------------------------------------------------------------------: |
| <img src=".github/assets/screenshot-desktop.png" alt="EmailLift on desktop with Gmail and Yahoo provider filter selected" width="640" /> | <img src=".github/assets/screenshot-phone.png" alt="EmailLift on a phone with Gmail and Yahoo provider filter selected" width="220" /> |

</div>

## Why EmailLift?

Most email extractors upload your text to a server, hide the good features behind a paywall,
or destroy your input the moment you click Extract. EmailLift does the opposite:

- **Private by design** — extraction runs locally with a Web Worker for large inputs. Your text never leaves the tab.
- **Your input is safe** — source text is never overwritten, empty results keep your text, and clearing asks first.
- **Correct, not just fast** — case-insensitive deduplication, plus-addressing kept distinct, input order preserved by default.
- **Clean Apple-like interface** — one tool, first screen, no clutter, no ads, works from small phones to large desktops.
- **Provider logo filter** — tap Gmail + Yahoo (or any mix of the 8 providers) and only those addresses stay.
- **Quality controls** — correct only unambiguous known-provider domain typos, hide exact role addresses and curated disposable domains, and maintain a local suppression list.
- **Auto presets** — All, Clean, Personal, and Business instantly configure quality, Refine, provider, and free-mail filters; manual changes are identified as Custom.
- **Invalid review** — inspect distinct malformed email-like candidates from Extract input without changing which valid addresses are extracted.

## Features

| Area                   | What you get                                                                                                                                             |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Extract**            | Paste text, drag and drop, or import `.txt`, `.csv`, and `.md` files (multiple files append)                                                             |
| **Deduplicate**        | Case-insensitive, first-seen spelling kept, `name+tag@` treated as its own address                                                                       |
| **Provider filter**    | One-tap logo chips for Gmail, Yahoo, Outlook, Hotmail, iCloud, Proton, AOL, and Live — multi-select, none selected means all                             |
| **Compare new vs old** | Upload up to 10 files, tap square tiles to mark multiple NEW (unselected = OLD), pasted text counts as NEW — output only unique emails in NEW not in OLD |
| **Refine**             | Last tile in the logo strip — when on, rejects any domain with more than one dot (`@gmail.com.de`, `@yahoo.co.kr`)                                       |
| **Smart rescue**       | Junk letters glued after a known domain are trimmed (`ana@gmail.comnow` → `ana@gmail.com`)                                                               |
| **Quality**            | Optional known-domain typo correction, exact role-address filtering, and a bundled disposable-domain filter — all local and switchable                   |
| **Auto presets**       | All, Clean, Personal, and Business configure quality, Refine, provider, and free-mail filters; Custom tracks manual changes                              |
| **Suppression**        | Exclude exact email addresses or whole domains from both Extract and Compare output, with session-only entries and local file import                     |
| **Invalid review**     | Review case-insensitively deduplicated malformed candidates from Extract input, with the list capped until expanded                                      |
| **Filter**             | Contains, domain, and exclude filters; optional obfuscated-address recognition (`name [at] site [dot] com`), off by default                              |
| **Format**             | Comma, pipe, colon, semicolon, tab, new line, or a custom separator; group-by-N blank lines                                                              |
| **Sort & group**       | Input order, A–Z, Z–A, group by domain, optional lowercase output                                                                                        |
| **Export**             | Copy with feedback, select all, download `.txt` or `.csv`                                                                                                |
| **Insights**           | Found / unique / duplicates / invalid / domain counts, plus a domain summary                                                                             |
| **Scale**              | Up to 5 MiB input and 100,000 addresses; large jobs run in a Web Worker so the page stays responsive                                                     |

## How it works

1. **Paste or import** — drop in any text that contains email addresses.
2. **Extract** — EmailLift finds, validates, and deduplicates the addresses locally.
3. **Filter by provider** — tap provider logos above the output to keep only Gmail, Yahoo, Outlook, Hotmail, iCloud, Proton, AOL, or Live addresses.
4. **Choose a preset** — apply All, Clean, Personal, or Business, then make any manual changes under Custom.
5. **Refine quality** — optionally fix a narrowly recognized provider-domain typo, hide role/disposable addresses, or suppress exact emails and domains.
6. **Copy or download** — format the final list your way and export it as TXT or CSV.

## Privacy

- All processing happens in your browser. Pasted and imported content is not uploaded.
- Quality settings and suppression entries stay in the current page session; they are not saved to browser storage or sent to a server.
- No account, no database, no analytics, no third-party requests at runtime.
- Strict Content Security Policy and security headers on every page.
- Read the full [Privacy](https://emaillift.vercel.app/privacy) and [Terms](https://emaillift.vercel.app/terms) pages.

EmailLift checks address syntax only. It does not verify that a mailbox exists,
and it should only be used with lists you have a legitimate reason to process.

## Tech stack

- **Vite 7 + strict TypeScript** - no framework, one shared codebase for website and app
- **Capacitor Android** - exact same UI bundled in the APK, full offline, no internet permission
- **Custom CSS design tokens** — Apple-like light interface, Lucide-style icons, Inter (self-hosted)
- **Web Worker** — extraction above 200 KiB or 5,000 lines runs off the main thread
- **Vercel** — static hosting with strict CSP, HSTS, and immutable caching for hashed assets
- **Quality gates** — ESLint, Stylelint, Prettier, TypeScript, unit tests, and a token/security audit in one `verify` command

## Getting started

Requirements: Node.js 22.12+ and npm 10+.

```bash
git clone https://github.com/SudiptoKumar/EmailLift.git
cd EmailLift
npm install
npm run dev
```

Vite prints the local development URL. No environment variables or credentials are needed.

## Scripts

| Command             | Purpose                                                 |
| ------------------- | ------------------------------------------------------- |
| `npm run dev`       | Start the local development server                      |
| `npm run build`     | Production build into `dist/`                           |
| `npm run verify`    | Full gate: format, lint, typecheck, tests, audit, build |
| `npm test`          | Unit tests (extractor, limits, worker)                  |
| `npm run typecheck` | TypeScript strict check                                 |
| `npm run app:sync`  | Build web assets and sync them into the Android app     |

## Limits

| Limit                    | Value                              |
| ------------------------ | ---------------------------------- |
| Combined input           | 5 MiB                              |
| Valid email occurrences  | 100,000                            |
| Initial output rendering | 500 addresses (Show all available) |
| Domain summary rendering | 10 domains (expandable)            |
| Custom separator         | 8 characters                       |
| Group size               | 2–500 addresses                    |

## Project structure

```text
EmailLift/
├── index.html            # Tool page
├── privacy/  terms/      # Legal pages
├── public/               # White At icons, provider logos, manifest, robots.txt, sitemap.xml, fonts
├── src/
│   ├── extractor.ts      # Extraction, dedupe, filtering, formatting
│   ├── providers.ts      # Provider logo filter definitions
│   ├── quality.ts        # Conservative typo correction, role/disposable and suppression rules
│   ├── main.ts           # Interface and interactions
│   ├── worker.ts         # Web Worker for large inputs
│   ├── tokens.css        # Design tokens
│   └── styles.css        # Component styles
├── android/              # Capacitor Android app, same UI, full offline
├── capacitor.config.ts   # App id and bundled web directory
├── tests/                # Unit tests
└── vercel.json           # Headers, CSP, caching, routing
```

## Author

Built by **Sudipto Kumar (Karn)** — [GitHub](https://github.com/SudiptoKumar) · [X](https://x.com/SudiptoKarn) · [Portfolio](https://sudiptokumar.vercel.app)

If EmailLift saves you time, a star on this repository helps other people find it. ⭐

<div align="center">

**[emaillift.vercel.app](https://emaillift.vercel.app)** — extract, clean, export. Privately.

</div>
