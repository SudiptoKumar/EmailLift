import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');

test('quality tiles follow Refine and use accessible inline SVG buttons', () => {
  const strip = html.match(/class="provider-scroll">([\s\S]*?)<\/div>/)?.[1] ?? '';
  const buttons = [...strip.matchAll(/<button[\s\S]*?<\/button>/g)].map((match) => match[0]);
  assert.equal(buttons.length, 13);
  assert.match(buttons[9], /id="refine-toggle"/);
  assert.match(buttons[10], /data-quality="fixDomainTypos"/);
  assert.match(buttons[11], /data-quality="hideRoleEmails"/);
  assert.match(buttons[12], /data-quality="hideDisposable"/);
  for (const button of buttons.slice(10)) {
    assert.match(button, /class="provider-chip quality-chip"/);
    assert.match(button, /aria-label=/);
    assert.match(button, /title=/);
    assert.match(button, /aria-pressed=/);
    assert.match(button, /<svg/);
    assert.doesNotMatch(button, /<img|emoji/i);
  }
});

test('Format and filters contains quality, suppression, and invalid sections before formatting', () => {
  const quality = html.indexOf('id="quality-title"');
  const suppression = html.indexOf('id="suppression-title"');
  const invalid = html.indexOf('id="invalid-title"');
  const format = html.indexOf('id="format-title"');
  assert.ok(quality > 0 && suppression > quality && invalid > suppression && format > invalid);
  assert.match(html, /id="suppression-file-input"[\s\S]*?multiple/);
  assert.match(html, /id="suppression-text"/);
  assert.match(html, /id="suppression-clear"/);
  assert.match(html, /id="invalid-list" hidden/);
  assert.match(html, /id="show-all-invalid-button"/);
});

test('quality state is preserved by mode and the output clear control clears all three tiles', () => {
  assert.match(main, /quality:\s*\{ \.\.\.qualitySettings \}/);
  assert.match(
    main,
    /qualitySettings = \{ \.\.\.\(state\?\.quality \?\? DEFAULT_QUALITY_SETTINGS\) \}/,
  );
  assert.match(
    main,
    /clearProvidersButton\.addEventListener\('click',[\s\S]*?applyPreset\('all'\)/,
  );
  assert.match(main, /function applyPreset[\s\S]*?suppressionText/);
  assert.match(
    main,
    /function clearAllData\(\): void[\s\S]*?qualitySettings = \{ \.\.\.DEFAULT_QUALITY_SETTINGS \}/,
  );
});

test('quality and invalid lists have compact token-based styling and explicit hidden states', () => {
  assert.match(css, /\.quality-settings-list/);
  assert.match(css, /\.suppression-input/);
  assert.match(css, /\.suppression-removed-row/);
  assert.match(css, /\.invalid-item/);
  assert.match(css, /\.invalid-section\[hidden\]/);
  assert.match(css, /\.invalid-list\[hidden\]/);
  assert.doesNotMatch(css, /linear-gradient\s*\(|backdrop-filter\s*:/i);
});
