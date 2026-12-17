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
  const tokenAuditSource = source
    .replace(/<meta\s+name="theme-color"\s+content="#[0-9a-f]{6}"\s*\/>/gi, '')
    .replace(/"(?:theme_color|background_color)"\s*:\s*"#[0-9a-f]{6}"/gi, '');
  if (relativePath !== tokenFile && /#[0-9a-f]{3,8}\b/i.test(tokenAuditSource)) {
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

const seoPageExpectations = [
  {
    file: 'index.html',
    title: 'Email Extractor — Extract Emails from Text Free | EmailLift',
    canonical: 'https://emaillift.vercel.app/',
  },
  {
    file: 'privacy/index.html',
    title: 'Privacy Policy — EmailLift',
    canonical: 'https://emaillift.vercel.app/privacy',
  },
  {
    file: 'terms/index.html',
    title: 'Terms of Use — EmailLift',
    canonical: 'https://emaillift.vercel.app/terms',
  },
];

for (const page of seoPageExpectations) {
  const html = await readFile(join(root, page.file), 'utf8');
  const title = html.match(/<title>(.*?)<\/title>/s)?.[1] ?? '';
  const description = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i)?.[1] ?? '';
  const robots = html.match(/<meta\s+name="robots"\s+content="([^"]*)"/i)?.[1] ?? '';
  const canonical = html.match(/<link\s+rel="canonical"\s+href="([^"]*)"/i)?.[1] ?? '';
  const themeColor = html.match(/<meta\s+name="theme-color"\s+content="([^"]*)"/i)?.[1] ?? '';
  if (title !== page.title) failures.push(`Unexpected SEO title: ${page.file}`);
  if (description.length < 140 || description.length > 160) {
    failures.push(
      `SEO description must be 140–160 characters: ${page.file} (${description.length})`,
    );
  }
  if (!robots.includes('index') || !robots.includes('follow')) {
    failures.push(`Public page must be indexable: ${page.file}`);
  }
  if (canonical !== page.canonical) failures.push(`Canonical URL mismatch: ${page.file}`);
  if (themeColor.toLowerCase() !== '#0066cc')
    failures.push(`Theme color must match brand blue: ${page.file}`);
  if (!html.includes('og:image:alt') || !html.includes('twitter:image:alt')) {
    failures.push(`Social image alt metadata missing: ${page.file}`);
  }
  if (!html.includes('/favicon-48.png') || !html.includes('/favicon-96.png')) {
    failures.push(`Google-size PNG favicon links missing: ${page.file}`);
  }
}

const notFoundHtml = await readFile(join(root, '404.html'), 'utf8');
if (!/name="robots" content="noindex,follow"/i.test(notFoundHtml)) {
  failures.push('404 page must remain noindex,follow.');
}
if (!notFoundHtml.includes('/favicon-48.png')) {
  failures.push('404 page favicon set is incomplete.');
}

const homeHtml = await readFile(join(root, 'index.html'), 'utf8');
const jsonLdSource = homeHtml.match(
  /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
)?.[1];
let graph = [];
try {
  const parsed = JSON.parse(jsonLdSource ?? '{}');
  graph = parsed['@graph'] ?? [parsed];
} catch {
  failures.push('Homepage JSON-LD is invalid JSON.');
}
const nodeTypes = new Set(graph.map((node) => node['@type']));
if (
  !nodeTypes.has('WebSite') ||
  !nodeTypes.has('SoftwareApplication') ||
  !nodeTypes.has('FAQPage')
) {
  failures.push('Homepage JSON-LD must include WebSite, SoftwareApplication, and FAQPage.');
}
const softwareNode = graph.find((node) => node['@type'] === 'SoftwareApplication');
if (!softwareNode?.logo || !softwareNode?.image || !Array.isArray(softwareNode?.featureList)) {
  failures.push('SoftwareApplication JSON-LD must include logo, image, and real featureList.');
}
if (softwareNode?.offers?.price !== '0') {
  failures.push('SoftwareApplication offer must describe the free tool.');
}
if (graph.some((node) => node.aggregateRating || node.review || node.reviews)) {
  failures.push('Fake ratings/reviews are prohibited in JSON-LD.');
}

const stripMarkup = (value) =>
  value
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const visibleFaq = [...homeHtml.matchAll(/<details class="faq-item">([\s\S]*?)<\/details>/g)].map(
  (match) => {
    const question =
      match[1].match(/<summary class="faq-summary">([\s\S]*?)<\/summary>/)?.[1] ?? '';
    const answer = match[1].match(/<p class="faq-answer">([\s\S]*?)<\/p>/)?.[1] ?? '';
    return { question: stripMarkup(question), answer: stripMarkup(answer) };
  },
);
const faqNode = graph.find((node) => node['@type'] === 'FAQPage');
const structuredFaq = (faqNode?.mainEntity ?? []).map((item) => ({
  question: item.name,
  answer: item.acceptedAnswer?.text,
}));
if (JSON.stringify(visibleFaq) !== JSON.stringify(structuredFaq)) {
  failures.push('FAQPage JSON-LD must exactly match visible FAQ questions and answers.');
}

const manifest = JSON.parse(await readFile(join(root, 'public/manifest.webmanifest'), 'utf8'));
if (
  manifest.theme_color.toLowerCase() !== '#0066cc' ||
  manifest.background_color.toLowerCase() !== '#ffffff'
) {
  failures.push('Manifest theme/background colors do not match the icon and page.');
}
if (
  !manifest.icons.some((icon) => icon.purpose === 'any' && icon.sizes === '192x192') ||
  !manifest.icons.some((icon) => icon.purpose === 'maskable' && icon.sizes === '192x192') ||
  !manifest.icons.some((icon) => icon.purpose === 'any' && icon.sizes === '512x512') ||
  !manifest.icons.some((icon) => icon.purpose === 'maskable' && icon.sizes === '512x512')
) {
  failures.push('Manifest must include 192/512 any and maskable icons.');
}
const requiredIconFiles = [
  'public/favicon.svg',
  'public/favicon.ico',
  'public/favicon-48.png',
  'public/favicon-96.png',
  'public/favicon-192.png',
  'public/apple-touch-icon.png',
  'public/logo.svg',
  'public/og-image.svg',
  'public/og-image.png',
  'public/icons/icon-192.png',
  'public/icons/icon-512.png',
  'public/icons/icon-192-maskable.png',
  'public/icons/icon-512-maskable.png',
];
for (const path of requiredIconFiles) {
  try {
    await readFile(join(root, path));
  } catch {
    failures.push(`Required SEO/icon asset missing: ${path}`);
  }
}
const sitemapSource = await readFile(join(root, 'public/sitemap.xml'), 'utf8');
const sitemapUrls = [...sitemapSource.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]);
if (sitemapUrls.length !== 3 || !sitemapSource.includes('<lastmod>2026-12-18</lastmod>')) {
  failures.push('Sitemap must contain exactly three public URLs with the real lastmod date.');
}
const robotsSource = await readFile(join(root, 'public/robots.txt'), 'utf8');
if (!robotsSource.includes('Sitemap: https://emaillift.vercel.app/sitemap.xml')) {
  failures.push('robots.txt must reference the canonical sitemap.');
}
findings.push(
  'SEO metadata, JSON-LD/visible FAQ parity, sitemap, robots, manifest, and icon assets checked',
);

const masterLogo = await readFile(join(root, 'public/logo.svg'), 'utf8');
for (const iconPath of ['public/favicon.svg', 'public/icons/icon-maskable.svg']) {
  const iconSource = await readFile(join(root, iconPath), 'utf8');
  if (iconSource !== masterLogo)
    failures.push(`${iconPath} must be byte-identical to public/logo.svg.`);
}
for (const pagePath of ['index.html', 'privacy/index.html', 'terms/index.html', '404.html']) {
  const pageSource = await readFile(join(root, pagePath), 'utf8');
  if (!pageSource.includes('<img src="/logo.svg"'))
    failures.push(`Final White At mark missing from header: ${pagePath}`);
  if (pageSource.includes('EmailLift blue email icon') || pageSource.includes('arrow brand icon')) {
    failures.push(`Outdated brand image description remains: ${pagePath}`);
  }
}
const appIconSource = await readFile(join(root, 'src/icons.ts'), 'utf8');
if (/\bmail\s*:/.test(appIconSource) || /'mail'/.test(appIconSource)) {
  failures.push('Rejected mail glyph remains in the app icon registry.');
}
const ogSvgSource = await readFile(join(root, 'public/og-image.svg'), 'utf8');
if (!ogSvgSource.includes('data:image/svg+xml;base64,')) {
  failures.push('OG artwork must embed the supplied master logo.');
}
findings.push('White At master identity, header usage, and OG logo embedding checked');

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
