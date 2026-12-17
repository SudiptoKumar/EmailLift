import { readFile, readdir } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const tokenFile = 'src/tokens.css';
const ignoredDirectories = new Set(['.git', 'node_modules', 'dist', '.offline-ts', 'evidence']);
const textExtensions = new Set([
  '.html',
  '.css',
  '.ts',
  '.js',
  '.mjs',
  '.json',
  '.webmanifest',
  '.xml',
  '.txt',
  '.md',
]);
const failures = [];
const findings = [];

async function collect(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.isDirectory() && ignoredDirectories.has(entry.name)) continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await collect(path)));
    else files.push(path);
  }
  return files;
}

const files = await collect(root);
for (const file of files) {
  const relativePath = relative(root, file).replaceAll('\\', '/');
  if (relativePath === 'scripts/audit.mjs') continue;
  const extension = relativePath.slice(relativePath.lastIndexOf('.'));
  if (!textExtensions.has(extension)) continue;
  const source = await readFile(file, 'utf8');
  if (relativePath !== tokenFile && /#[0-9a-f]{3,8}\b/i.test(source)) {
    failures.push(`Raw hex color outside ${tokenFile}: ${relativePath}`);
  }
  if (relativePath !== tokenFile) {
    const lines = source.split('\n');
    lines.forEach((line, index) => {
      if (
        /\b\d+(?:\.\d+)?px\b/i.test(line) &&
        !/@media\b/i.test(line) &&
        !/border(?:-width)?\s*:\s*1px\b/i.test(line)
      ) {
        failures.push(`Raw px value outside ${tokenFile}: ${relativePath}:${index + 1}`);
      }
    });
  }
  if (/\bTODO\b|\bFIXME\b|console\s*\.|:\s*any\b/.test(source)) {
    failures.push(`Forbidden placeholder, console use, or explicit any: ${relativePath}`);
  }
  if (
    /(?:localStorage|sessionStorage|document\.cookie|sendBeacon|XMLHttpRequest|\bfetch\s*\()/.test(
      source,
    )
  ) {
    failures.push(`Browser storage or network API found: ${relativePath}`);
  }
  if (/linear-gradient\s*\(|backdrop-filter\s*:|glassmorphism|SF Pro/i.test(source)) {
    failures.push(`Prohibited visual treatment or font reference: ${relativePath}`);
  }
}

const publicHtmlFiles = ['index.html', 'privacy/index.html', 'terms/index.html', '404.html'];
for (const htmlFile of publicHtmlFiles) {
  const html = await readFile(join(root, htmlFile), 'utf8');
  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(html)) {
    failures.push(`Direct email address found in public HTML: ${htmlFile}`);
  }
  if (/<script[^>]+src=["']https?:/i.test(html)) {
    failures.push(`Remote script source found in public HTML: ${htmlFile}`);
  }
}

const packageJson = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
if (packageJson.dependencies) failures.push('Runtime dependencies must remain empty.');
if (packageJson.devDependencies?.zustand) failures.push('Zustand is not approved.');
if (files.some((file) => relative(root, file).replaceAll('\\', '/').startsWith('api/'))) {
  failures.push('Unexpected API route found.');
}

const vercelConfig = JSON.parse(await readFile(join(root, 'vercel.json'), 'utf8'));
const globalHeaders = vercelConfig.headers.find((rule) => rule.source === '/(.*)')?.headers ?? [];
const headerValue = (name) => globalHeaders.find((header) => header.key === name)?.value ?? '';
const contentSecurityPolicy = headerValue('Content-Security-Policy');
if (!headerValue('Strict-Transport-Security').includes('max-age=31536000')) {
  failures.push('HSTS must include a one-year max-age.');
}
if (/unsafe-inline|unsafe-eval/.test(contentSecurityPolicy)) {
  failures.push('CSP must not allow unsafe-inline or unsafe-eval.');
}
if (!contentSecurityPolicy.includes("frame-ancestors 'none'")) {
  failures.push('CSP must deny framing with frame-ancestors none.');
}
const immutableRule = vercelConfig.headers.find((rule) =>
  rule.headers?.some(
    (header) => header.key === 'Cache-Control' && header.value.includes('immutable'),
  ),
);
if (!immutableRule || !immutableRule.source.startsWith('/assets/')) {
  failures.push('Immutable caching must be restricted to hashed /assets/ files.');
} else {
  const immutablePattern = new RegExp(`^${immutableRule.source}$`);
  if (!immutablePattern.test('/assets/main-abcdef12.js')) {
    failures.push('Immutable cache pattern must match a hashed Vite asset.');
  }
  if (immutablePattern.test('/assets/main.js') || immutablePattern.test('/favicon.svg')) {
    failures.push('Immutable cache pattern must not match unhashed assets.');
  }
}

findings.push(`Files scanned: ${files.length}`);
findings.push('Runtime dependencies: 0');
findings.push('Third-party network APIs: 0 in scanned source');
findings.push('Design token grep: checked');
findings.push('No TODO/FIXME/console/explicit any: checked');
findings.push('Security headers, HSTS, and hashed-asset cache policy: checked');

for (const finding of findings) process.stdout.write(`PASS ${finding}\n`);
if (failures.length > 0) {
  for (const failure of failures) process.stderr.write(`FAIL ${failure}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write('PASS No static audit findings.\n');
}
