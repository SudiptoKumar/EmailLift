import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');

const presetNames = ['all', 'clean', 'personal', 'business', 'custom'];

test('preset icon in app icon strip and chips at top of Format & filters, no Output preset box', () => {
  const providerRow = html.indexOf('class="provider-bar"');
  const presetIcon = html.indexOf('id="preset-menu-button"');
  const gmail = html.indexOf('data-provider="gmail"');
  const settingsRow = html.indexOf('class="preset-row preset-row--settings"');
  const qualitySection = html.indexOf('id="quality-title"');
  assert.ok(providerRow > 0 && presetIcon > providerRow && presetIcon < gmail);
  assert.ok(settingsRow > 0 && settingsRow < qualitySection);
  assert.equal([...html.matchAll(/class="preset-row"/g)].length, 0);
  assert.equal([...html.matchAll(/data-preset=/g)].length, 5);
  assert.equal([...html.matchAll(/data-preset-menu=/g)].length, 5);
});

test('settings row and icon menu expose the five named native buttons', () => {
  for (const name of presetNames) {
    assert.equal([...html.matchAll(new RegExp(`data-preset="${name}"`, 'g'))].length, 1);
    assert.equal([...html.matchAll(new RegExp(`data-preset-menu="${name}"`, 'g'))].length, 1);
  }
  assert.match(html, /data-preset="custom"[\s\S]*?>\s*Custom\s*<\/button>/);
});

test('preset state is derived and saved per mode through FilterOptions', () => {
  assert.match(main, /function activePreset\(\): PresetId[\s\S]*?identifyPreset/);
  assert.match(main, /hideFreeMail,/);
  assert.match(main, /hideFreeMail = state\?\.filters\.hideFreeMail \?\? false/);
  assert.match(main, /quality:\s*\{ \.\.\.qualitySettings \}/);
  assert.match(main, /filters: getFilterOptions\(\)/);
  assert.match(main, /hideFreeMail = state\?\.filters\.hideFreeMail \?\? false/);
});

test('Custom remains focusable and its click is intentionally a no-op', () => {
  assert.match(main, /if \(!preset \|\| preset === 'custom'\) return/);
  assert.match(
    main,
    /qualitySettings = \{\s*\.\.\.qualitySettings,[\s\S]*?fixDomainTypos: state\.fixDomainTypos/,
  );
  assert.match(main, /hideFreeMail = state\.hideFreeMail/);
  assert.match(html, /class="preset-chip preset-chip--custom"[\s\S]*?data-preset="custom"/);
});

test('preset chips have 44-pixel token minimum, visible focus and hidden scrollbars', () => {
  assert.match(css, /\.preset-chip\s*\{[\s\S]*?min-height:\s*var\(--control-min\)/);
  assert.match(
    css,
    /\.preset-row\s*\{[^}]*grid-template-columns:\s*repeat\(5, minmax\(0, 1fr\)\)/s,
  );
  assert.match(css, /\.preset-chip:focus-visible/);
  assert.match(css, /\.preset-chip--custom\[aria-pressed='true'\]/);
  assert.doesNotMatch(css, /linear-gradient\s*\(|backdrop-filter\s*:/i);
});

test('All preset and output clear preserve suppression and all non-preset controls', () => {
  const applyPreset = main.match(/function applyPreset\([\s\S]*?\n}\n/)?.[0] ?? '';
  assert.match(applyPreset, /qualitySettings = \{\s*\.\.\.qualitySettings/);
  assert.doesNotMatch(
    applyPreset,
    /suppressionText\.value|containsFilter\.value|domainFilter\.value|excludeFilter\.value/,
  );
  assert.match(
    main,
    /clearProvidersButton\.addEventListener\('click',[\s\S]*?applyPreset\('all'\)/,
  );
  const clearAll = main.match(/function clearAllData\(\): void[\s\S]*?\n}\n/)?.[0] ?? '';
  assert.match(clearAll, /hideFreeMail = false/);
  assert.match(clearAll, /qualitySettings = \{ \.\.\.DEFAULT_QUALITY_SETTINGS \}/);
});
