import assert from 'node:assert/strict';
import test from 'node:test';
import { extractEmails, filterEmails, summarizeFiltered } from '../src/extractor.ts';
import { PROVIDER_IDS, isFreeMailDomain } from '../src/providers.ts';
import { getPresetState, identifyPreset } from '../src/presets.ts';
import { applyQualitySettings } from '../src/quality.ts';

const base = { contains: '', domain: '', exclude: '', sort: 'none', groupByDomain: false };
const state = (preset) => getPresetState(preset);

test('All preset clears quality, Refine, provider and free-mail filters', () => {
  assert.deepEqual(state('all'), {
    fixDomainTypos: false,
    hideRoleEmails: false,
    hideDisposable: false,
    refine: false,
    providers: [],
    hideFreeMail: false,
  });
  assert.equal(identifyPreset(state('all')), 'all');
});

test('Clean preset enables all three quality controls and Refine only', () => {
  assert.deepEqual(state('clean'), {
    fixDomainTypos: true,
    hideRoleEmails: true,
    hideDisposable: true,
    refine: true,
    providers: [],
    hideFreeMail: false,
  });
  assert.equal(identifyPreset(state('clean')), 'clean');
});

test('Personal preset selects all eight providers with OR semantics', () => {
  const personal = state('personal');
  assert.deepEqual(personal.providers, PROVIDER_IDS);
  assert.equal(identifyPreset(personal), 'personal');
  const result = extractEmails('a@gmail.com b@yahoo.com c@company.com');
  assert.deepEqual(filterEmails(result.emails, { ...base, providers: personal.providers }), [
    'a@gmail.com',
    'b@yahoo.com',
  ]);
});

test('Business preset excludes free-mail domains without selecting provider chips', () => {
  const business = state('business');
  assert.deepEqual(business.providers, []);
  assert.equal(business.hideFreeMail, true);
  assert.equal(identifyPreset(business), 'business');
  const result = extractEmails('a@gmail.com b@yahoo.co.uk c@company.com d@zoho.com e@custom.org');
  assert.deepEqual(
    filterEmails(result.emails, {
      ...base,
      providers: business.providers,
      hideFreeMail: business.hideFreeMail,
    }),
    ['c@company.com', 'e@custom.org'],
  );
});

test('free-mail matching uses exact domains and Yahoo regional domains', () => {
  for (const domain of [
    'gmail.com',
    'googlemail.com',
    'yahoo.com',
    'yahoo.co.uk',
    'ymail.com',
    'outlook.com',
    'hotmail.com',
    'live.com',
    'msn.com',
    'icloud.com',
    'me.com',
    'mac.com',
    'proton.me',
    'protonmail.com',
    'aol.com',
    'gmx.de',
    'gmx.at',
    'gmx.ch',
    'gmx.fr',
    'zoho.com',
    'zoho.eu',
    'zoho.in',
    'mail.com',
    'yandex.ru',
    'yandex.by',
    'yandex.kz',
    'yandex.ua',
    'yandex.com.tr',
    'qq.com',
    '163.com',
    '126.com',
  ])
    assert.equal(isFreeMailDomain(domain), true, domain);
  for (const domain of ['company.com', 'fakegmail.com', 'gmail.com.evil.com', 'mail.yahoo.co.uk']) {
    assert.equal(isFreeMailDomain(domain), false, domain);
  }
});

test('manual changes become Custom; restoring an exact preset re-identifies it', () => {
  const clean = state('clean');
  assert.equal(identifyPreset({ ...clean, hideRoleEmails: false }), 'custom');
  assert.equal(identifyPreset({ ...clean, providers: ['gmail'] }), 'custom');
  assert.equal(identifyPreset({ ...clean, refine: false }), 'custom');
  assert.equal(identifyPreset({ ...clean, hideFreeMail: true }), 'custom');
  assert.equal(identifyPreset({ ...clean }), 'clean');
});

test('approved six-address fixture produces exact All, Clean, Personal and Business results', () => {
  const source = extractEmails(
    [
      'ana@gmial.com',
      'info@company.com',
      'bob@mailinator.com',
      'cara@yahoo.com',
      'dan@company.com',
      'eve@gmail.com.de',
    ].join(' '),
  );
  const run = (preset) => {
    const config = state(preset);
    const quality = applyQualitySettings(source, {
      fixDomainTypos: config.fixDomainTypos,
      hideRoleEmails: config.hideRoleEmails,
      hideDisposable: config.hideDisposable,
      suppressionText: '',
    });
    return filterEmails(quality.result.emails, {
      ...base,
      providers: config.providers,
      refine: config.refine,
      hideFreeMail: config.hideFreeMail,
    });
  };
  assert.deepEqual(run('all'), [
    'ana@gmial.com',
    'info@company.com',
    'bob@mailinator.com',
    'cara@yahoo.com',
    'dan@company.com',
    'eve@gmail.com.de',
  ]);
  assert.deepEqual(run('clean'), ['ana@gmail.com', 'cara@yahoo.com', 'dan@company.com']);
  assert.deepEqual(run('personal'), ['ana@gmail.com', 'cara@yahoo.com']);
  assert.deepEqual(run('business'), ['info@company.com', 'dan@company.com']);
});

test('manual role toggle after Clean becomes Custom and restores role output', () => {
  const source = extractEmails(
    [
      'ana@gmial.com',
      'info@company.com',
      'bob@mailinator.com',
      'cara@yahoo.com',
      'dan@company.com',
      'eve@gmail.com.de',
    ].join(' '),
  );
  const clean = state('clean');
  const changed = { ...clean, hideRoleEmails: false };
  assert.equal(identifyPreset(changed), 'custom');
  const quality = applyQualitySettings(source, {
    fixDomainTypos: changed.fixDomainTypos,
    hideRoleEmails: changed.hideRoleEmails,
    hideDisposable: changed.hideDisposable,
    suppressionText: '',
  });
  assert.deepEqual(
    filterEmails(quality.result.emails, {
      ...base,
      providers: changed.providers,
      refine: changed.refine,
      hideFreeMail: changed.hideFreeMail,
    }),
    ['ana@gmail.com', 'info@company.com', 'cara@yahoo.com', 'dan@company.com'],
  );
});

test('free-mail exclusion intersects provider selection using AND', () => {
  const result = extractEmails('a@gmail.com b@company.com c@yahoo.com');
  const options = { ...base, providers: ['gmail', 'yahoo'], hideFreeMail: true };
  const filtered = filterEmails(result.emails, options);
  assert.deepEqual(filtered, []);
  assert.equal(summarizeFiltered(result, filtered, options).unique, 0);
});

test('v9 default state remains Custom on first load and after full Clear', () => {
  assert.equal(
    identifyPreset({
      fixDomainTypos: true,
      hideRoleEmails: false,
      hideDisposable: false,
      refine: false,
      providers: [],
      hideFreeMail: false,
    }),
    'custom',
  );
});
