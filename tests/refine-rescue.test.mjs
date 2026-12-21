import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { CompareEngine } from '../src/compare.ts';
import { extractEmails, filterEmails, summarizeFiltered, formatEmails } from '../src/extractor.ts';
import { rescueGluedDomain } from '../src/rescue.ts';

const filter = {
  contains: '',
  domain: '',
  exclude: '',
  sort: 'none',
  groupByDomain: false,
};
const multiDot = ['ana@gmail.com.de', 'ana@yahoo.co.kr', 'ana@mail.yahoo.com'];
const oneDot = ['ana@gmail.com', 'ana@proton.me', 'ana@cafe.net'];
const mixed = [...multiDot, ...oneDot];

test('Refine off preserves multiple-dot domains; Refine alone counts domain dots only', () => {
  const result = extractEmails(mixed.join('\n'));
  assert.deepEqual(result.emails, mixed);
  assert.deepEqual(filterEmails(result.emails, filter), mixed);
  assert.deepEqual(filterEmails(result.emails, { ...filter, refine: false }), mixed);
  assert.deepEqual(filterEmails(result.emails, { ...filter, refine: true }), oneDot);
  assert.deepEqual(
    filterEmails(['first.last+tag@gmail.com', 'ana@localhost', 'ana@a.b.c.d'], {
      ...filter,
      refine: true,
    }),
    ['first.last+tag@gmail.com'],
  );
});

test('Refine intersects provider OR and existing text and domain filters', () => {
  const options = { ...filter, refine: true, providers: ['gmail', 'yahoo'] };
  assert.deepEqual(filterEmails([...mixed, 'bob@yahoo.com', 'zoe@yahoo.co.uk'], options), [
    'ana@gmail.com',
    'bob@yahoo.com',
  ]);
  assert.deepEqual(filterEmails(mixed, { ...options, providers: ['gmail'] }), ['ana@gmail.com']);
  assert.deepEqual(filterEmails(mixed, { ...options, exclude: 'ana' }), []);
  assert.deepEqual(filterEmails(mixed, { ...options, domain: 'yahoo' }), []);
});

test('all eight exact provider domains rescue glued ASCII letters', () => {
  const domains = [
    'gmail.com',
    'yahoo.com',
    'outlook.com',
    'hotmail.com',
    'icloud.com',
    'proton.me',
    'aol.com',
    'live.com',
  ];
  assert.deepEqual(
    extractEmails(domains.map((domain) => 'ana@' + domain + 'now').join('\n')).emails,
    domains.map((domain) => 'ana@' + domain),
  );
});

test('all supported common suffixes rescue unknown alphabetic tails, longest prefix wins', () => {
  const suffixes = ['com', 'net', 'org', 'io', 'me', 'co', 'edu', 'gov'];
  const expected = suffixes.map((suffix) => 'ana@cafe.' + suffix);
  assert.deepEqual(
    extractEmails(expected.map((email) => email + 'zzjunk').join('\n')).emails,
    expected,
  );
  assert.equal(rescueGluedDomain('ana@cafe.comnow'), 'ana@cafe.com');
  assert.equal(rescueGluedDomain('ANA@CAFE.COMnow'), 'ANA@CAFE.COM');
});

test('registered extensions and ambiguous alternatives remain unchanged', () => {
  const emails = [
    'ana@cafe.company',
    'ana@gmail.company',
    'ana@proton.men',
    'ana@cafe.menow',
    'ana@cafe.network',
    'ana@cafe.organic',
    'ana@cafe.education',
    'ana@cafe.contact',
    'ana@cafe.media',
    'ana@cafe.comput',
    'ana@cafe.companyjunk',
    'ana@cafe.coffeehouse',
    'ana@cafe.info',
    'ana@cafe.xyz',
    'ana@cafe.com2',
    'ana@cafe.com-now',
    'ana@cafe.com.de',
  ];
  assert.deepEqual(extractEmails(emails.join(' ')).emails, emails);
  for (const email of emails) assert.equal(rescueGluedDomain(email), email);
});

test('all 39 potentially ambiguous longer registered suffixes are protected', () => {
  const labels = (
    'coach codes coffee college cologne commbank community company compare computer comsec ' +
    'condos construction consulting contact contractors cooking cool coop corsica country coupon ' +
    'coupons courses education med media meet melbourne meme memorial men menu merck merckmsd ' +
    'netbank netflix network organic'
  ).split(' ');
  assert.equal(labels.length, 39);
  for (const label of labels) {
    assert.equal(rescueGluedDomain('x@cafe.' + label), 'x@cafe.' + label);
    assert.equal(rescueGluedDomain('x@cafe.' + label + 'junk'), 'x@cafe.' + label + 'junk');
  }
});

test('local part, punctuation and case are preserved; rescued addresses deduplicate', () => {
  const input =
    'contactana@gmail.com mail:ana@gmail.com. (ANA@GMAIL.COMnow),ana@yahoo.comjunk; ana@gmail.com';
  const result = extractEmails(input);
  assert.deepEqual(result.emails, ['contactana@gmail.com', 'ana@gmail.com', 'ana@yahoo.com']);
  assert.equal(result.found, 5);
  assert.equal(result.duplicates, 2);
  assert.equal(result.invalid, 0);
});

test('does not rescue ambiguous adjacent at-sign or Unicode letters or malformed local part', () => {
  assert.equal(rescueGluedDomain('ana@gmail.comnow', '@'), 'ana@gmail.comnow');
  assert.equal(rescueGluedDomain('ana@gmail.comnow', 'é'), 'ana@gmail.comnow');
  assert.equal(extractEmails('bad..name@gmail.comnow').invalid, 1);
  assert.equal(
    extractEmails('bad..name@gmail.comnow').invalidCandidates[0],
    'bad..name@gmail.comnow',
  );
});

test('rescue happens before Refine and provider matching, stats and formatted exports reconcile', () => {
  const result = extractEmails('ana@gmail.comnow ANA@GMAIL.COM ana@mail.yahoo.com ana@cafe.net');
  const options = { ...filter, refine: true, providers: ['gmail'] };
  const emails = filterEmails(result.emails, options);
  const summary = summarizeFiltered(result, emails, options);
  assert.deepEqual(emails, ['ana@gmail.com']);
  assert.equal(summary.found, 2);
  assert.equal(summary.duplicates, 1);
  assert.equal(summary.unique, 1);
  assert.equal(
    formatEmails(emails, { separator: 'newline', lowercase: false, groupSize: null }),
    'ana@gmail.com',
  );
});

test('rescue precedes Compare subtraction on both NEW and OLD, Refine only filters final output', async () => {
  const files = [
    { id: 1, isNew: false, file: new File(['ANA@gmail.comnow\nold@cafe.net'], 'old.csv') },
    {
      id: 2,
      isNew: true,
      file: new File(
        ['ana@gmail.com\nnew@gmail.comnow\nNEW@gmail.com\nana@yahoo.co.kr\nana@cafe.net'],
        'new.txt',
      ),
    },
  ];
  const { comparison } = await new CompareEngine().process({
    id: 1,
    files,
    paste: 'other@proton.mezzjunk old@cafe.net',
    pasteIsNew: true,
    recognizeObfuscated: false,
    action: 'compare',
  });
  assert.deepEqual(comparison.metrics, {
    found: 7,
    duplicates: 1,
    alreadyOld: 2,
    newUnique: 4,
    invalidNew: 0,
    invalidOld: 0,
  });
  const expected = ['new@gmail.com', 'ana@yahoo.co.kr', 'ana@cafe.net', 'other@proton.me'];
  assert.deepEqual(comparison.result.emails, expected);
  assert.deepEqual(filterEmails(expected, { ...filter, refine: true }), [
    'new@gmail.com',
    'ana@cafe.net',
    'other@proton.me',
  ]);
  assert.deepEqual(filterEmails(expected, { ...filter, refine: true, providers: ['gmail'] }), [
    'new@gmail.com',
  ]);
  assert.deepEqual(comparison.result.emails, expected);
  assert.equal(comparison.metrics.newUnique, 4);
});

test('inline Refine button is last, shares chip/check styles and has accessible toggle markup', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const strip = html.match(/class="provider-scroll">([\s\S]*?)<\/div>/)[1];
  const buttons = [...strip.matchAll(/<button[\s\S]*?<\/button>/g)].map((match) => match[0]);
  assert.equal(buttons.length, 13);
  assert.match(buttons[0], /id="preset-menu-button"/);
  assert.match(buttons[8], /data-provider="live"/);
  const last = buttons[9];
  for (const attribute of [
    'id="refine-toggle"',
    'class="provider-chip"',
    'type="button"',
    'aria-label="Refine"',
    'title="Refine"',
    'aria-pressed="false"',
    'class="provider-check"',
  ]) {
    assert.ok(last.includes(attribute));
  }
  assert.match(last, /<svg/);
  assert.doesNotMatch(last, /<img|\bdata-provider=|\btabindex=/);
  assert.match(buttons[10], /data-quality="fixDomainTypos"/);
  assert.match(buttons[11], /data-quality="hideRoleEmails"/);
  assert.match(buttons[12], /data-quality="hideDisposable"/);
});
