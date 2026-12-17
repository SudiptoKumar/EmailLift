import assert from 'node:assert/strict';
import test from 'node:test';
import { getLimitPresentation } from '../src/limits.ts';

test('result limit is hidden when there are zero results', () => {
  assert.deepEqual(getLimitPresentation(0, 500, 'results'), {
    visible: false,
    label: '',
  });
});

test('result limit is hidden when results fit within the render limit', () => {
  assert.deepEqual(getLimitPresentation(3, 500, 'results'), {
    visible: false,
    label: '',
  });
});

test('result limit appears only above the render limit with an accurate count', () => {
  assert.deepEqual(getLimitPresentation(501, 500, 'results'), {
    visible: true,
    label: 'Showing first 500 of 501 results',
  });
});

test('expanded result limit reports all results', () => {
  assert.deepEqual(getLimitPresentation(501, 500, 'results', true), {
    visible: true,
    label: 'Showing all 501 results',
  });
});

test('domain limit is hidden when there are three domains', () => {
  assert.deepEqual(getLimitPresentation(3, 10, 'domains'), {
    visible: false,
    label: '',
  });
});

test('domain limit appears only above ten with an accurate count', () => {
  assert.deepEqual(getLimitPresentation(12, 10, 'domains'), {
    visible: true,
    label: 'Showing first 10 of 12 domains',
  });
});

test('expanded domain limit reports all domains', () => {
  assert.deepEqual(getLimitPresentation(12, 10, 'domains', true), {
    visible: true,
    label: 'Showing all 12 domains',
  });
});
