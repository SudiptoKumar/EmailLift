import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const root = new URL('../', import.meta.url);
const html = readFileSync(new URL('index.html', root), 'utf8');
const providers = [
  ['gmail', 'Gmail'],
  ['yahoo', 'Yahoo'],
  ['outlook', 'Outlook'],
  ['hotmail', 'Hotmail'],
  ['icloud', 'iCloud'],
  ['proton', 'Proton'],
  ['aol', 'AOL'],
  ['live', 'Live'],
];

test('all eight provider controls use local decorative SVGs and retain accessible labels', () => {
  assert.deepEqual(
    readdirSync(new URL('public/providers/', root)).sort(),
    providers.map(([id]) => id + '.svg').sort(),
  );
  for (const [id, label] of providers) {
    const block = html.match(new RegExp(`data-provider="${id}"[\\s\\S]*?</button>`))?.[0] ?? '';
    assert.ok(block.includes(`aria-label="${label}"`));
    assert.ok(block.includes(`title="${label}"`));
    assert.ok(block.includes('aria-pressed="false"'));
    assert.ok(block.includes(`src="/providers/${id}.svg"`));
    assert.match(block, /alt=""\s+aria-hidden="true"/);
    assert.match(block, /class="provider-check"[\s\S]*?aria-hidden="true"/);
  }
});

test('provider SVGs contain only self-contained vector artwork', () => {
  for (const [id] of providers) {
    const svg = readFileSync(new URL(`public/providers/${id}.svg`, root), 'utf8');
    assert.match(svg, /<svg\b/);
    if (id === 'hotmail') assert.match(svg, /width="480" height="480"/);
    else assert.match(svg, /viewBox="/);
    assert.doesNotMatch(
      svg,
      /<(?:script|foreignObject|image|use)\b|<!DOCTYPE|\bon\w+\s*=|\bhref\s*=/i,
    );
    for (const match of svg.matchAll(/url\(([^)]+)\)/g)) {
      assert.ok(match[1].startsWith('#'));
    }
  }
});

test('Hotmail is exactly the supplied SVG, with no obsolete PNG or footer credit', () => {
  const svg = readFileSync(new URL('public/providers/hotmail.svg', root));
  assert.equal(
    createHash('sha256').update(svg).digest('hex'),
    'd9292ae70db9e2b06087f71c40e945e7eecd616a32d839cf5a89d40fa07a96c7',
  );
  assert.doesNotMatch(html, /hotmail\.png|Hotmail icon by Icons8|icons8\.com/);
});

test('clear button is outside the scroll track and names both strip filters', () => {
  const heading = html.match(/class="output-heading-meta">([\s\S]*?)<\/div>/)?.[1] ?? '';
  assert.match(heading, /id="clear-providers"/);
  assert.match(heading, /aria-label="Clear provider and quality filters"/);
  assert.match(heading, /\bhidden\b/);
  const track = html.match(/class="provider-scroll">([\s\S]*?)<\/div>/)?.[1] ?? '';
  assert.equal((track.match(/data-provider=/g) ?? []).length, 8);
  assert.doesNotMatch(track, /id="clear-providers"/);
});
