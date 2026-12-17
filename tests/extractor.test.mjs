import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ExtractionLimitError,
  MAX_EMAILS,
  MAX_INPUT_BYTES,
  extractEmails,
  filterEmails,
  formatEmails,
  getUtf8ByteLength,
  isValidEmail,
  shouldUseWorker,
} from '../src/extractor.ts';

test('extracts addresses from plain text, angle brackets, and mailto links', () => {
  const result = extractEmails('Contact <jane@example.com> or mailto:alex@example.org.');
  assert.deepEqual(result.emails, ['jane@example.com', 'alex@example.org']);
  assert.equal(result.found, 2);
});

test('preserves plus tags as distinct addresses', () => {
  const result = extractEmails('jane+work@gmail.com jane@gmail.com jane+sales@gmail.com');
  assert.deepEqual(result.emails, [
    'jane+work@gmail.com',
    'jane@gmail.com',
    'jane+sales@gmail.com',
  ]);
  assert.equal(result.unique, 3);
});

test('deduplicates without case sensitivity and keeps the first-seen spelling', () => {
  const result = extractEmails('ANA@Example.com ana@example.com Ana@EXAMPLE.COM');
  assert.deepEqual(result.emails, ['ANA@Example.com']);
  assert.equal(result.found, 3);
  assert.equal(result.duplicates, 2);
});

test('preserves input order by default', () => {
  const result = extractEmails('zeta@example.com alpha@example.com middle@example.com');
  assert.deepEqual(result.emails, ['zeta@example.com', 'alpha@example.com', 'middle@example.com']);
});

test('supports subdomains and multi-part public suffixes', () => {
  const result = extractEmails('first.last+tag@mail.sub.example.co.uk second@news.example.org');
  assert.deepEqual(result.emails, [
    'first.last+tag@mail.sub.example.co.uk',
    'second@news.example.org',
  ]);
});

test('rejects malformed candidates and reports invalid count', () => {
  const result = extractEmails(
    'good@example.com bad@invalid_domain bad@localhost broken..name@example.com',
  );
  assert.deepEqual(result.emails, ['good@example.com']);
  assert.equal(result.invalid, 3);
});

test('does not turn obfuscated text into addresses by default', () => {
  const result = extractEmails('jane[at]example[dot]com and alex(at)example(dot)org');
  assert.deepEqual(result.emails, []);
});

test('recognizes explicit obfuscation only when opted in', () => {
  const result = extractEmails('jane[at]example[dot]com alex(at)mail(dot)example(dot)org', {
    recognizeObfuscated: true,
  });
  assert.deepEqual(result.emails, ['jane@example.com', 'alex@mail.example.org']);
});

test('obfuscation opt-in avoids ordinary prose false positives', () => {
  const result = extractEmails('Please look at the sample dot com page and visit us at home.', {
    recognizeObfuscated: true,
  });
  assert.deepEqual(result.emails, []);
});

test('validates practical address syntax and rejects malformed domains', () => {
  assert.equal(isValidEmail('a+b_c-d@example.co.uk'), true);
  assert.equal(isValidEmail('a..b@example.com'), false);
  assert.equal(isValidEmail('a@example'), false);
  assert.equal(isValidEmail('a@exa_mple.com'), false);
  assert.equal(isValidEmail('.a@example.com'), false);
});

test('domain counts are lowercase and remain in first-seen order', () => {
  const result = extractEmails('a@EXAMPLE.com b@other.net c@example.COM');
  assert.deepEqual(result.domains, [
    { domain: 'example.com', count: 2 },
    { domain: 'other.net', count: 1 },
  ]);
});

test('filters combine contains, domain, and exclude case-insensitively', () => {
  const emails = ['Ana@gmail.com', 'ana@outlook.com', 'bob@gmail.com', 'team+one@gmail.com'];
  const result = filterEmails(emails, {
    contains: 'ana',
    domain: 'gmail',
    exclude: 'old',
    sort: 'none',
    groupByDomain: false,
  });
  assert.deepEqual(result, ['Ana@gmail.com']);
});

test('sorting is explicit and stable when disabled', () => {
  const emails = ['z@example.com', 'a@example.com', 'm@example.com'];
  assert.deepEqual(
    filterEmails(emails, {
      contains: '',
      domain: '',
      exclude: '',
      sort: 'none',
      groupByDomain: false,
    }),
    emails,
  );
  assert.deepEqual(
    filterEmails(emails, {
      contains: '',
      domain: '',
      exclude: '',
      sort: 'az',
      groupByDomain: false,
    }),
    ['a@example.com', 'm@example.com', 'z@example.com'],
  );
  assert.deepEqual(
    filterEmails(emails, {
      contains: '',
      domain: '',
      exclude: '',
      sort: 'za',
      groupByDomain: false,
    }),
    ['z@example.com', 'm@example.com', 'a@example.com'],
  );
});

test('domain grouping is separate and keeps first-seen domain order', () => {
  const emails = ['one@z.example', 'two@a.example', 'three@z.example', 'four@a.example'];
  const result = filterEmails(emails, {
    contains: '',
    domain: '',
    exclude: '',
    sort: 'none',
    groupByDomain: true,
  });
  assert.deepEqual(result, ['one@z.example', 'three@z.example', 'two@a.example', 'four@a.example']);
});

test('formats all supported separators', () => {
  const emails = ['a@example.com', 'b@example.com'];
  const base = { customSeparator: ' / ', groupSize: null, lowercase: false };
  assert.equal(
    formatEmails(emails, { ...base, separator: 'comma' }),
    'a@example.com, b@example.com',
  );
  assert.equal(
    formatEmails(emails, { ...base, separator: 'pipe' }),
    'a@example.com | b@example.com',
  );
  assert.equal(
    formatEmails(emails, { ...base, separator: 'colon' }),
    'a@example.com: b@example.com',
  );
  assert.equal(
    formatEmails(emails, { ...base, separator: 'newline' }),
    'a@example.com\nb@example.com',
  );
  assert.equal(
    formatEmails(emails, { ...base, separator: 'semicolon' }),
    'a@example.com; b@example.com',
  );
  assert.equal(formatEmails(emails, { ...base, separator: 'tab' }), 'a@example.com\tb@example.com');
  assert.equal(
    formatEmails(emails, { ...base, separator: 'other' }),
    'a@example.com / b@example.com',
  );
});

test('group-by-N separates batches with a blank line', () => {
  const result = formatEmails(['a@example.com', 'b@example.com', 'c@example.com'], {
    separator: 'newline',
    customSeparator: '',
    groupSize: 2,
    lowercase: false,
  });
  assert.equal(result, 'a@example.com\nb@example.com\n\nc@example.com');
});

test('lowercase formatting does not alter stored extraction values', () => {
  const result = extractEmails('ANA@Example.com');
  const formatted = formatEmails(result.emails, {
    separator: 'newline',
    customSeparator: '',
    groupSize: null,
    lowercase: true,
  });
  assert.equal(formatted, 'ana@example.com');
  assert.deepEqual(result.emails, ['ANA@Example.com']);
});

test('enforces the 5 MiB input cap without truncation', () => {
  const oversized = 'x'.repeat(MAX_INPUT_BYTES + 1);
  assert.throws(() => extractEmails(oversized), ExtractionLimitError);
  assert.equal(getUtf8ByteLength('a'.repeat(MAX_INPUT_BYTES)), MAX_INPUT_BYTES);
});

test('enforces the 100,000 valid-address cap', () => {
  const addresses = Array.from(
    { length: MAX_EMAILS + 1 },
    (_, index) => `user${index}@example.com`,
  ).join(' ');
  assert.throws(() => extractEmails(addresses), ExtractionLimitError);
});

test('worker threshold is strictly above 200 KiB or above 5,000 lines', () => {
  assert.equal(shouldUseWorker(200 * 1024, 5000), false);
  assert.equal(shouldUseWorker(200 * 1024 + 1, 1), true);
  assert.equal(shouldUseWorker(1, 5001), true);
});
