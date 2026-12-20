import assert from 'node:assert/strict';
import test from 'node:test';
import { CompareEngine } from '../src/compare.ts';
import { extractEmails, filterEmails } from '../src/extractor.ts';
import {
  applyComparisonTypoFix,
  applyQualitySettings,
  DEFAULT_QUALITY_SETTINGS,
  fixKnownDomainTypo,
  isDisposableEmail,
  isRoleEmail,
  isSuppressed,
  parseSuppressionList,
} from '../src/quality.ts';

const settings = (overrides = {}) => ({ ...DEFAULT_QUALITY_SETTINGS, ...overrides });

test('corrects only unambiguous known-domain transpositions, missing and extra letters', () => {
  assert.deepEqual(fixKnownDomainTypo('ana@gmial.com'), {
    email: 'ana@gmail.com',
    fixed: true,
  });
  assert.deepEqual(fixKnownDomainTypo('ana@gmal.com'), {
    email: 'ana@gmail.com',
    fixed: true,
  });
  assert.deepEqual(fixKnownDomainTypo('ana@gmaill.com'), {
    email: 'ana@gmail.com',
    fixed: true,
  });
  assert.deepEqual(fixKnownDomainTypo('ana@gmail.con'), {
    email: 'ana@gmail.com',
    fixed: true,
  });
  assert.deepEqual(fixKnownDomainTypo('ana@gmail.cm'), {
    email: 'ana@gmail.com',
    fixed: true,
  });
  assert.deepEqual(fixKnownDomainTypo('ana@gmail.co'), {
    email: 'ana@gmail.com',
    fixed: true,
  });
});

test('leaves custom, ambiguous, substituted and unrelated domains unchanged', () => {
  for (const email of [
    'ana@company.com',
    'ana@company.co',
    'ana@gma.com',
    'ana@gnail.com',
    'ana@gmail.company',
    'ana@sub.gmail.com',
    'ana@yahoo.co.uk',
  ]) {
    assert.deepEqual(fixKnownDomainTypo(email), { email, fixed: false });
  }
});

test('fixes and deduplicates before suppression and downstream filtering', () => {
  const source = extractEmails(
    'ana@gmial.com ANA@gmail.com info@company.com bob@mailinator.com cara@yahoo.com',
  );
  const output = applyQualitySettings(
    source,
    settings({ hideRoleEmails: true, hideDisposable: true }),
  );
  assert.deepEqual(output.result.emails, ['ana@gmail.com', 'cara@yahoo.com']);
  assert.deepEqual(output.counts, {
    fixed: 1,
    suppressionRemoved: 0,
    roleHidden: 1,
    disposableHidden: 1,
  });
  assert.deepEqual(
    [output.result.found, output.result.unique, output.result.duplicates],
    [3, 2, 1],
  );
});

test('quality fix can be disabled without changing original extracted addresses', () => {
  const source = extractEmails('ana@gmial.com');
  const output = applyQualitySettings(source, settings({ fixDomainTypos: false }));
  assert.deepEqual(output.result.emails, ['ana@gmial.com']);
  assert.equal(output.counts.fixed, 0);
});

test('deduplicates addresses that collide after a domain correction', () => {
  const source = extractEmails('ana@gmial.com ana@gmail.com ANA@GMAIL.COM');
  const output = applyQualitySettings(source, settings());
  assert.deepEqual(output.result.emails, ['ana@gmail.com']);
  assert.deepEqual(
    [output.result.found, output.result.unique, output.result.duplicates],
    [3, 1, 2],
  );
  assert.equal(output.counts.fixed, 1);
});

test('role filtering is exact, case-insensitive and plus-tag aware', () => {
  for (const email of ['info@company.com', 'INFO+tag@company.com', 'support@company.com']) {
    assert.equal(isRoleEmail(email), true);
  }
  for (const email of ['info.team@company.com', 'myinfo@company.com', 'person+info@company.com']) {
    assert.equal(isRoleEmail(email), false);
  }
  const result = applyQualitySettings(
    extractEmails('info@company.com INFO+tag@company.com person@company.com'),
    settings({ fixDomainTypos: false, hideRoleEmails: true }),
  );
  assert.deepEqual(result.result.emails, ['person@company.com']);
  assert.equal(result.counts.roleHidden, 2);
});

test('disposable filtering includes listed domains and subdomains but excludes alias services', () => {
  assert.equal(isDisposableEmail('a@mailinator.com'), true);
  assert.equal(isDisposableEmail('a@sub.mailinator.com'), true);
  assert.equal(isDisposableEmail('a@simplelogin.co'), false);
  assert.equal(isDisposableEmail('a@sub.simplelogin.co'), false);
  const result = applyQualitySettings(
    extractEmails('a@mailinator.com b@sub.yopmail.com c@simplelogin.co d@gmail.com'),
    settings({ fixDomainTypos: false, hideDisposable: true }),
  );
  assert.deepEqual(result.result.emails, ['c@simplelogin.co', 'd@gmail.com']);
  assert.equal(result.counts.disposableHidden, 2);
});

test('suppression parser supports exact email and whole-domain entries, case-insensitively', () => {
  const rules = parseSuppressionList(
    'Old@Company.com\n@company.com\ncompetitor.com\n"unsubscribed@yahoo.com"\nemail',
  );
  assert.equal(isSuppressed('old@company.com', rules), true);
  assert.equal(isSuppressed('new@company.com', rules), true);
  assert.equal(isSuppressed('new@competitor.com', rules), true);
  assert.equal(isSuppressed('unsubscribed@YAHOO.COM', rules), true);
  assert.equal(isSuppressed('new@sub.company.com', rules), false);
  assert.equal(isSuppressed('new@yahoo.com', rules), false);
});

test('suppression applies live before role and disposable filters and reports distinct removed count', () => {
  const source = extractEmails(
    'cara@yahoo.com info@company.com user@mailinator.com keep@gmail.com',
  );
  const output = applyQualitySettings(
    source,
    settings({
      fixDomainTypos: false,
      hideRoleEmails: true,
      hideDisposable: true,
      suppressionText: 'cara@yahoo.com\n@company.com',
    }),
  );
  assert.deepEqual(output.result.emails, ['keep@gmail.com']);
  assert.equal(output.counts.suppressionRemoved, 2);
  assert.equal(output.counts.roleHidden, 0);
  assert.equal(output.counts.disposableHidden, 1);
});

test('typo correction is applied to NEW and OLD before Compare subtraction', async () => {
  const engine = new CompareEngine();
  const { comparison } = await engine.process({
    id: 1,
    files: [
      { id: 1, isNew: false, file: new File(['ana@gmail.com'], 'old.txt') },
      { id: 2, isNew: true, file: new File(['ana@gmial.com fresh@gmail.com'], 'new.txt') },
    ],
    paste: '',
    pasteIsNew: true,
    recognizeObfuscated: false,
    action: 'compare',
  });
  assert.ok(comparison);
  const corrected = applyComparisonTypoFix(comparison, true);
  assert.deepEqual(corrected.comparison.result.emails, ['fresh@gmail.com']);
  assert.equal(corrected.comparison.metrics.alreadyOld, 1);
  assert.equal(corrected.comparison.metrics.newUnique, 1);
  assert.equal(corrected.fixed, 1);
  const unchanged = applyComparisonTypoFix(comparison, false);
  assert.deepEqual(unchanged.comparison.result.emails, ['ana@gmial.com', 'fresh@gmail.com']);
  assert.equal(unchanged.fixed, 0);
});

test('all three quality switches reproduce the approved fixture', () => {
  const source = extractEmails(
    'ana@gmial.com info@company.com bob@mailinator.com cara@yahoo.com bad@ ana@@gmail.com',
  );
  const output = applyQualitySettings(
    source,
    settings({ hideRoleEmails: true, hideDisposable: true }),
  );
  assert.deepEqual(output.result.emails, ['ana@gmail.com', 'cara@yahoo.com']);
  assert.deepEqual(output.counts, {
    fixed: 1,
    suppressionRemoved: 0,
    roleHidden: 1,
    disposableHidden: 1,
  });
  assert.equal(source.invalid, 2);
  assert.deepEqual(source.invalidCandidates, ['bad@', 'ana@@gmail.com']);
});

test('quality rules run before Refine and provider filters without changing filter semantics', () => {
  const source = extractEmails('ana@gmial.com cara@yahoo.com bob@mailinator.com info@company.com');
  const quality = applyQualitySettings(
    source,
    settings({ hideRoleEmails: true, hideDisposable: true }),
  );
  const output = filterEmails(quality.result.emails, {
    providers: ['gmail', 'yahoo'],
    refine: true,
    contains: '',
    domain: '',
    exclude: '',
    sort: 'none',
    groupByDomain: false,
  });
  assert.deepEqual(output, ['ana@gmail.com', 'cara@yahoo.com']);
});

test('defaults match the approved preview without hiding role or disposable addresses', () => {
  assert.deepEqual(DEFAULT_QUALITY_SETTINGS, {
    fixDomainTypos: true,
    hideRoleEmails: false,
    hideDisposable: false,
    suppressionText: '',
  });
});

test('every approved role local part is hidden exactly, including plus-tag bases', () => {
  const roles = [
    'info',
    'support',
    'sales',
    'contact',
    'hello',
    'admin',
    'office',
    'team',
    'booking',
    'bookings',
    'owner',
    'webmaster',
    'postmaster',
    'abuse',
    'noreply',
    'no-reply',
    'donotreply',
    'marketing',
    'hr',
    'jobs',
    'careers',
    'billing',
    'help',
    'service',
    'enquiries',
    'inquiries',
    'reception',
    'reservations',
    'orders',
    'returns',
    'privacy',
    'legal',
    'security',
    'press',
    'media',
    'partners',
    'affiliates',
    'newsletter',
    'subscribe',
    'unsubscribe',
  ];
  for (const local of roles) {
    assert.equal(isRoleEmail(`${local.toUpperCase()}+campaign@company.com`), true, local);
    assert.equal(isRoleEmail(`person${local}@company.com`), false, local);
  }
});

test('every bundled disposable domain and its subdomain are hidden; SimpleLogin stays excluded', () => {
  const domains = [
    'mailinator.com',
    'guerrillamail.com',
    'guerrillamailblock.com',
    'sharklasers.com',
    'grr.la',
    'pokemail.net',
    'spam4.me',
    'bccto.me',
    'chogmail.com',
    'tempmail.com',
    'temp-mail.org',
    '10minutemail.com',
    'yopmail.com',
    'throwawaymail.com',
    'getnada.com',
    'nada.email',
    'maildrop.cc',
    'fakeinbox.com',
    'mintemail.com',
    'trashmail.com',
    'mytemp.email',
    'emailondeck.com',
    'mohmal.com',
    'tempinbox.com',
    'spamgourmet.com',
    'mailnesia.com',
    'dispostable.com',
    'inboxkitten.com',
    'deadaddress.com',
    'mailcatch.com',
    'tempemail.co',
    'tempmailo.com',
    'moakt.com',
    'tmpmail.org',
    'tmpeml.com',
    'disposablemail.com',
    'mailtemp.info',
    'tempail.com',
    'guerrillamail.info',
    'guerrillamail.net',
    'guerrillamail.org',
    'guerrillamail.de',
    'spam.la',
    'meltmail.com',
    'tempemail.net',
    'fakemailgenerator.com',
    'emailfake.com',
    'generator.email',
    'temp-mail.io',
    'minuteinbox.com',
    'harakirimail.com',
    'incognitomail.org',
  ];
  for (const domain of domains) {
    assert.equal(isDisposableEmail(`user@${domain}`), true, domain);
    assert.equal(isDisposableEmail(`user@sub.${domain}`), true, `sub.${domain}`);
  }
  assert.equal(isDisposableEmail('user@simplelogin.co'), false);
  assert.equal(isDisposableEmail('user@sub.simplelogin.co'), false);
});
