import { spawnSync } from 'node:child_process';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const temporaryOutput = join(root, '.offline-ts');
const output = join(root, 'dist');

const compiler = spawnSync(
  'tsc',
  ['--noEmit', 'false', '--outDir', temporaryOutput, '--rootDir', 'src'],
  { cwd: root, stdio: 'inherit' },
);

if (compiler.status !== 0) process.exit(compiler.status ?? 1);

await rm(output, { recursive: true, force: true });
await mkdir(join(output, 'assets'), { recursive: true });
await mkdir(join(output, 'privacy'), { recursive: true });
await mkdir(join(output, 'terms'), { recursive: true });

const htmlFiles = [
  ['index.html', 'index.html'],
  ['privacy/index.html', 'privacy/index.html'],
  ['terms/index.html', 'terms/index.html'],
  ['404.html', '404.html'],
];

for (const [source, destination] of htmlFiles) {
  let html = await readFile(join(root, source), 'utf8');
  html = html
    .replaceAll('/src/tokens.css', '/assets/tokens.css')
    .replaceAll('/src/styles.css', '/assets/styles.css')
    .replaceAll('/src/main.ts', '/assets/main.js');
  await writeFile(join(output, destination), html);
}

const compiledFiles = await readdir(temporaryOutput);
for (const filename of compiledFiles) {
  if (!filename.endsWith('.js')) continue;
  let source = await readFile(join(temporaryOutput, filename), 'utf8');
  source = source
    .replace(/new URL\('\.\/(worker|compare-worker)\.ts'/g, "new URL('./$1.js'")
    .replace(/(from\s+['"])(\.\.?\/[^'"]+)(['"])/g, (_match, before, specifier, after) => {
      const hasExtension = /\.[a-z0-9]+$/i.test(specifier);
      return `${before}${hasExtension ? specifier : `${specifier}.js`}${after}`;
    });
  await writeFile(join(output, 'assets', filename), source);
}

await cp(join(root, 'src/tokens.css'), join(output, 'assets/tokens.css'));
await cp(join(root, 'src/styles.css'), join(output, 'assets/styles.css'));
await cp(join(root, 'public'), output, { recursive: true });
await rm(temporaryOutput, { recursive: true, force: true });

const fileCount = (await readdir(output, { recursive: true })).length;
process.stdout.write(`Offline static build created at dist/ (${fileCount} filesystem entries).\n`);
