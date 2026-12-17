import assert from 'node:assert/strict';
import test from 'node:test';

function createWorkerScope() {
  let messageHandler = null;
  const responses = [];
  return {
    responses,
    addEventListener(type, handler) {
      assert.equal(type, 'message');
      messageHandler = handler;
    },
    postMessage(message) {
      responses.push(message);
    },
    dispatch(data) {
      assert.equal(typeof messageHandler, 'function');
      messageHandler({ data });
    },
  };
}

test('worker returns extracted results through its message channel', async () => {
  const scope = createWorkerScope();
  globalThis.self = scope;
  await import(`../src/worker.ts?worker-test=${Date.now()}`);
  scope.dispatch({
    id: 41,
    text: 'First@example.com first@example.com second+tag@example.org',
    options: { recognizeObfuscated: false },
  });
  assert.equal(scope.responses.length, 1);
  assert.equal(scope.responses[0].id, 41);
  assert.equal(scope.responses[0].ok, true);
  assert.deepEqual(scope.responses[0].result.emails, [
    'First@example.com',
    'second+tag@example.org',
  ]);
  delete globalThis.self;
});

test('worker returns a clear error when an input exceeds the limit', async () => {
  const scope = createWorkerScope();
  globalThis.self = scope;
  await import(`../src/worker.ts?worker-error-test=${Date.now()}`);
  scope.dispatch({
    id: 42,
    text: 'x'.repeat(5 * 1024 * 1024 + 1),
    options: { recognizeObfuscated: false },
  });
  assert.equal(scope.responses.length, 1);
  assert.equal(scope.responses[0].id, 42);
  assert.equal(scope.responses[0].ok, false);
  assert.match(scope.responses[0].message, /5 MiB/);
  delete globalThis.self;
});
