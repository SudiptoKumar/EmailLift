import assert from 'node:assert/strict';
import test from 'node:test';
import {
  compareSources,
  CompareEngine,
  validateCompareInput,
  MAX_COMPARE_FILES,
} from '../src/compare.ts';
import {
  extractEmails,
  filterEmails,
  formatEmails,
  MAX_EMAILS,
  MAX_INPUT_BYTES,
} from '../src/extractor.ts';

const source = (text, isNew) => ({ isNew, result: extractEmails(text) });
const file = (id, name, text, isNew = false) => ({ id, file: new File([text], name), isNew });
const request = (
  files,
  paste = '',
  pasteIsNew = true,
  action = 'compare',
  recognizeObfuscated = false,
) => ({
  id: 1,
  files,
  paste,
  pasteIsNew,
  action,
  recognizeObfuscated,
});
const fixture = [
  file(1, 'old-a.csv', 'email,name\nALICE@example.com,A\nbob@gmail.com,B\nsame@outlook.com,C'),
  file(2, 'old-b.txt', 'existing@yahoo.com\nCase@icloud.com'),
  file(
    3,
    'new-a.txt',
    'alice@example.com\nfresh@gmail.com\nFRESH@GMAIL.COM\nnew+tag@gmail.com\ncase@icloud.com\nbad..name@gmail.com',
    true,
  ),
  file(
    4,
    'new-b.csv',
    'fresh@gmail.com\nexisting@yahoo.com\nnew@gmail.com\nunique@proton.me',
    true,
  ),
];
const fixturePaste = 'Bob@gmail.com\nsame@outlook.com\nnew@gmail.com\nonly@aol.com';
const expected = [
  'fresh@gmail.com',
  'new+tag@gmail.com',
  'new@gmail.com',
  'unique@proton.me',
  'only@aol.com',
];

test('approved multi-file and paste fixture returns exact output, counts and order', async () => {
  const outcome = await new CompareEngine().process(request(fixture, fixturePaste));
  assert.deepEqual(outcome.comparison.result.emails, expected);
  assert.deepEqual(outcome.comparison.metrics, {
    found: 13,
    duplicates: 3,
    alreadyOld: 5,
    newUnique: 5,
    invalidNew: 1,
    invalidOld: 0,
  });
  assert.deepEqual(
    outcome.files.map((entry) => entry.count),
    [3, 2, 5, 4],
  );
  assert.equal(
    outcome.comparison.metrics.found -
      outcome.comparison.metrics.duplicates -
      outcome.comparison.metrics.alreadyOld,
    outcome.comparison.metrics.newUnique,
  );
});

test('all NEW, preserve first spelling and distinct plus tags', () => {
  const outcome = compareSources([
    source('Case@gmail.com case@gmail.com case+tag@gmail.com', true),
  ]);
  assert.deepEqual(outcome.result.emails, ['Case@gmail.com', 'case+tag@gmail.com']);
  assert.equal(outcome.metrics.duplicates, 1);
  assert.equal(outcome.metrics.alreadyOld, 0);
});

test('no NEW selected rejects instead of producing an old list', () => {
  assert.throws(() => compareSources([source('one@example.com', false)]), /Select a NEW/);
  assert.throws(() => compareSources([]), /Select a NEW/);
});

test('paste can be OLD, excludes verified matches, and matches case', async () => {
  const outcome = await new CompareEngine().process(
    request([file(1, 'n.txt', 'one@example.com\ntwo@example.com', true)], 'ONE@example.com', false),
  );
  assert.deepEqual(outcome.comparison.result.emails, ['two@example.com']);
  assert.equal(outcome.comparison.metrics.alreadyOld, 1);
});

test('paste-only NEW is a standalone source', async () => {
  const outcome = await new CompareEngine().process(
    request([], 'One@example.com one@example.com', true),
  );
  assert.deepEqual(outcome.comparison.result.emails, ['One@example.com']);
  assert.equal(outcome.comparison.metrics.duplicates, 1);
});

test('OLD duplicates exclude once and malformed candidates have separate counts', () => {
  const outcome = compareSources([
    source('case@example.com bad..old@example.com', false),
    source('CASE@example.com', false),
    source('case@example.com case@example.com bad..new@example.com', true),
  ]);
  assert.deepEqual(outcome.result.emails, []);
  assert.deepEqual(outcome.metrics, {
    found: 2,
    duplicates: 1,
    alreadyOld: 1,
    newUnique: 0,
    invalidNew: 1,
    invalidOld: 1,
  });
});

test('empty NEW file yields zero rather than an error', async () => {
  const outcome = await new CompareEngine().process(request([file(1, 'empty.txt', '', true)]));
  assert.equal(outcome.comparison.metrics.newUnique, 0);
  assert.equal(outcome.comparison.metrics.found, 0);
});

test('file import deduplicates exact bytes, retains first role; names alone do not dedupe', async () => {
  const engine = new CompareEngine();
  const files = [
    file(1, 'same.txt', 'one@example.com'),
    file(2, 'different.txt', 'one@example.com', true),
    file(3, 'same.txt', 'two@example.com', true),
  ];
  const outcome = await engine.process(request(files));
  assert.equal(outcome.skipped, 1);
  assert.deepEqual(
    outcome.files.map((entry) => entry.id),
    [1, 3],
  );
  assert.deepEqual(outcome.comparison.result.emails, ['two@example.com']);
});

test('inspect runs before role selection and returns counts without output', async () => {
  const outcome = await new CompareEngine().process(
    request([file(1, 'old.txt', 'one@example.com\none@example.com')], '', true, 'inspect'),
  );
  assert.deepEqual(outcome.files, [{ id: 1, count: 2 }]);
  assert.equal(outcome.comparison, null);
});

test('cached files can be reassigned without stale comparison and settings reparse', async () => {
  const engine = new CompareEngine();
  const entry = file(1, 'contacts.txt', 'one@example.com two [at] example [dot] com');
  const original = await engine.process(request([entry], 'one@example.com', true));
  assert.deepEqual(original.comparison.result.emails, []);
  const reassigned = await engine.process(
    request([{ ...entry, isNew: true }], '', true, 'compare', true),
  );
  assert.deepEqual(reassigned.comparison.result.emails, ['one@example.com', 'two@example.com']);
});

test('CSV UTF-8 BOM, quoted cells and multiline extra columns', async () => {
  const outcome = await new CompareEngine().process(
    request([
      file(
        1,
        'q.CSV',
        '\uFEFFname,email,notes\r\n"First","First@example.com","note\r\nOther@example.org"',
        true,
      ),
    ]),
  );
  assert.deepEqual(outcome.comparison.result.emails, ['First@example.com', 'Other@example.org']);
});

test('invalid encoding and unsupported extensions reject', async () => {
  const engine = new CompareEngine();
  await assert.rejects(
    engine.process(request([file(1, 'bad.txt', new Uint8Array([0xff]), true)])),
    /UTF-8/,
  );
  await assert.rejects(
    engine.process(request([file(2, 'bad.md', 'one@example.com', true)])),
    /CSV or TXT/,
  );
});

test('ten files accepted, eleven rejected', () => {
  const files = Array.from({ length: MAX_COMPARE_FILES }, (_, id) =>
    file(id, `${id}.txt`, String(id)),
  );
  assert.doesNotThrow(() => validateCompareInput(files, ''));
  assert.throws(() => validateCompareInput([...files, file(20, '11.txt', 'one')], ''), /10 files/);
});

test('individual and combined bytes enforce approved limit inclusive', () => {
  const atLimit = file(1, 'full.txt', 'x'.repeat(MAX_INPUT_BYTES));
  assert.doesNotThrow(() => validateCompareInput([atLimit], ''));
  assert.throws(() => validateCompareInput([atLimit], 'x'), /Combined/);
  assert.throws(
    () => validateCompareInput([file(1, 'large.txt', 'x'.repeat(MAX_INPUT_BYTES + 1))], ''),
    /Each file/,
  );
  assert.throws(() => validateCompareInput([], 'é'.repeat(MAX_INPUT_BYTES / 2 + 1)), /Combined/);
});

test('candidate cap includes invalid addresses, across sources and exact boundary', () => {
  const half = extractEmails('a@b.co\n'.repeat(MAX_EMAILS / 2), { maxCandidates: MAX_EMAILS });
  const invalid = extractEmails('a@b\n'.repeat(MAX_EMAILS / 2), { maxCandidates: MAX_EMAILS });
  const valid = compareSources([
    { isNew: true, result: half },
    { isNew: false, result: invalid },
  ]);
  assert.equal(valid.metrics.invalidOld, MAX_EMAILS / 2);
  assert.throws(
    () =>
      compareSources([
        { isNew: true, result: half },
        { isNew: false, result: invalid },
        source('a@b.co', false),
      ]),
    /100,000/,
  );
  assert.throws(
    () => extractEmails('a@b\n'.repeat(MAX_EMAILS + 1), { maxCandidates: MAX_EMAILS }),
    /100,000/,
  );
});

test('final output reuses filters and formatting without modifying comparison metrics', async () => {
  const { comparison } = await new CompareEngine().process(request(fixture, fixturePaste));
  const filtered = filterEmails(comparison.result.emails, {
    contains: '',
    domain: '',
    exclude: '',
    sort: 'az',
    groupByDomain: false,
    providers: ['gmail'],
  });
  assert.deepEqual(filtered, ['fresh@gmail.com', 'new+tag@gmail.com', 'new@gmail.com']);
  assert.equal(comparison.metrics.newUnique, 5);
  assert.equal(
    formatEmails(filtered, {
      separator: 'semicolon',
      customSeparator: '',
      groupSize: null,
      lowercase: true,
    }),
    'fresh@gmail.com; new+tag@gmail.com; new@gmail.com',
  );
});

test('worker protocol returns an actual comparison and reports bad source limits', async () => {
  const handlers = new Map();
  const responses = [];
  globalThis.self = {
    addEventListener(type, handler) {
      handlers.set(type, handler);
    },
    postMessage(value) {
      responses.push(value);
    },
  };
  try {
    await import('../src/compare-worker.ts');
    handlers.get('message')({ data: request([], 'one@example.com') });
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(responses[0].ok, true);
    assert.deepEqual(responses[0].outcome.comparison.result.emails, ['one@example.com']);
    handlers.get('message')({ data: { ...request([], '', true), id: 2 } });
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(responses[1].id, 2);
    assert.equal(responses[1].ok, false);
  } finally {
    delete globalThis.self;
  }
});
