import assert from 'node:assert/strict';
import test from 'node:test';
import { extractEmails } from '../src/extractor.ts';

test('collects requested malformed email-like candidates without changing valid extraction', () => {
  const input =
    'valid@gmail.com bad@ ana@@gmail.com ana@gmail @gmail.com ' +
    'ana@.com ana@gmail..com ana @gmail.com';
  const result = extractEmails(input);
  assert.deepEqual(result.emails, ['valid@gmail.com']);
  assert.deepEqual(result.invalidCandidates, [
    'bad@',
    'ana@@gmail.com',
    'ana@gmail',
    '@gmail.com',
    'ana@.com',
    'ana@gmail..com',
    'ana @gmail.com',
  ]);
  assert.equal(result.invalid, 7);
});

test('invalid candidate list retains occurrences for statistics while UI can deduplicate it', () => {
  const result = extractEmails('bad@ BAD@ good@gmail.com');
  assert.equal(result.invalid, 2);
  assert.deepEqual(result.invalidCandidates, ['bad@', 'BAD@']);
  const unique = new Map();
  for (const candidate of result.invalidCandidates) {
    if (!unique.has(candidate.toLowerCase())) unique.set(candidate.toLowerCase(), candidate);
  }
  assert.deepEqual([...unique.values()], ['bad@']);
});

test('does not report valid addresses as invalid candidates', () => {
  const result = extractEmails('one@example.com two+tag@gmail.com');
  assert.deepEqual(result.emails, ['one@example.com', 'two+tag@gmail.com']);
  assert.deepEqual(result.invalidCandidates, []);
  assert.equal(result.invalid, 0);
});

test('new malformed candidates are included in the Compare candidate limit', () => {
  assert.throws(
    () => extractEmails('bad@ bad@ bad@', { maxCandidates: 2 }),
    /More than 100,000 email candidates/,
  );
});
