import assert from 'node:assert/strict';
import test from 'node:test';
import { downloadFilename } from '../src/download-name.ts';

test('download filename uses app name and local year month date hour minute second', () => {
  assert.equal(
    downloadFilename('txt', new Date(2026, 11, 22, 7, 25, 59)),
    'emaillift-20261222072559.txt',
  );
  assert.equal(
    downloadFilename('csv', new Date(2027, 0, 2, 3, 4, 5)),
    'emaillift-20270102030405.csv',
  );
});
