import assert from 'node:assert/strict';
import test from 'node:test';
import { extractEmails, filterEmails, summarizeFiltered } from '../src/extractor.ts';
import { countLabel, matchesProvider, PROVIDER_IDS } from '../src/providers.ts';

const base = { contains: '', domain: '', exclude: '', sort: 'none', groupByDomain: false };
const source = [
  'first@GMAIL.com',
  'second@yahoo.co.uk',
  'third@outlook.com',
  'one@hotmail.com',
  'two@icloud.com',
  'three@proton.me',
  'four@aol.com',
  'five@live.com',
  'other@example.com',
  'first@gmail.com',
].join('\n');
const result = extractEmails(source);

test('all eight providers are exposed in order', () => {
  assert.deepEqual(PROVIDER_IDS, [
    'gmail',
    'yahoo',
    'outlook',
    'hotmail',
    'icloud',
    'proton',
    'aol',
    'live',
  ]);
});

test('provider aliases and case-normalized domains match', () => {
  const aliases = {
    gmail: ['gmail.com', 'googlemail.com'],
    yahoo: ['yahoo.com', 'yahoo.co.uk', 'yahoo.fr', 'yahoo.com.au'],
    outlook: ['outlook.com'],
    hotmail: ['hotmail.com'],
    icloud: ['icloud.com', 'me.com', 'mac.com'],
    proton: ['proton.me', 'protonmail.com'],
    aol: ['aol.com'],
    live: ['live.com', 'msn.com'],
  };
  for (const [provider, domains] of Object.entries(aliases)) {
    for (const domain of domains)
      assert.equal(matchesProvider(domain.toUpperCase(), provider), true);
  }
});

test('exact-domain matching rejects prefixes, suffixes and lookalikes', () => {
  for (const domain of ['gmail.com.evil.com', 'fakegmail.com', 'mail.gmail.com']) {
    assert.equal(matchesProvider(domain, 'gmail'), false);
  }
  for (const domain of [
    'notyahoo.com',
    'yahoo.com.evil.com',
    'mail.yahoo.co.uk',
    'yahoo.evil.com',
  ]) {
    assert.equal(matchesProvider(domain, 'yahoo'), false);
  }
  assert.equal(matchesProvider('hotmail.com', 'outlook'), false);
  assert.equal(matchesProvider('outlook.com', 'live'), false);
});

test('empty provider selection retains all including unlisted domains', () => {
  assert.deepEqual(filterEmails(result.emails, { ...base, providers: [] }), result.emails);
});

test('multiple selected providers use OR and preserve input order', () => {
  assert.deepEqual(filterEmails(result.emails, { ...base, providers: ['yahoo', 'gmail'] }), [
    'first@GMAIL.com',
    'second@yahoo.co.uk',
  ]);
});

test('provider filtering combines with contains/domain/exclude using AND', () => {
  const emails = [
    'ana@gmail.com',
    'ana-old@yahoo.fr',
    'ana@yahoo.co.uk',
    'bob@gmail.com',
    'ana@outlook.com',
  ];
  assert.deepEqual(
    filterEmails(emails, {
      ...base,
      providers: ['gmail', 'yahoo'],
      contains: 'ANA',
      domain: 'yahoo',
      exclude: 'old',
    }),
    ['ana@yahoo.co.uk'],
  );
});

test('filtered counts include duplicate occurrences and matching invalid candidates only', () => {
  const original = extractEmails(
    'One@gmail.com one@GMAIL.COM two@yahoo.com bad..name@gmail.com bad..name@yahoo.com',
  );
  const options = { ...base, providers: ['gmail'] };
  const filtered = filterEmails(original.emails, options);
  const summary = summarizeFiltered(original, filtered, options);
  assert.deepEqual(
    [summary.found, summary.unique, summary.duplicates, summary.invalid],
    [2, 1, 1, 1],
  );
  assert.deepEqual(summary.domains, [{ domain: 'gmail.com', count: 1 }]);
  assert.equal(original.found, 3);
  assert.equal(original.invalid, 2);
});

test('filtered summary matches original extraction counts when filters are cleared', () => {
  const summary = summarizeFiltered(result, result.emails, base);
  assert.deepEqual(summary, result);
});

test('filtered summary preserves domain order independently of sorting', () => {
  const options = { ...base, sort: 'za', providers: ['gmail', 'yahoo'] };
  const filtered = filterEmails(result.emails, options);
  assert.deepEqual(
    summarizeFiltered(result, filtered, options).domains.map((item) => item.domain),
    ['gmail.com', 'yahoo.co.uk'],
  );
});

test('singular, plural and zero grammar', () => {
  assert.equal(countLabel(1, 'email'), '1 email');
  assert.equal(countLabel(0, 'email'), '0 emails');
  assert.equal(countLabel(2, 'email'), '2 emails');
  assert.equal(countLabel(1, 'address', 'addresses') + ' ready.', '1 address ready.');
  assert.equal(
    countLabel(1, 'unique address', 'unique addresses') + ' extracted.',
    '1 unique address extracted.',
  );
  assert.equal(countLabel(1000, 'address', 'addresses'), '1,000 addresses');
});
