import assert from 'node:assert/strict';
import test from 'node:test';
import { handleDiagnosticsPost } from './diagnosticsHandler';

test('accepts a single allowlisted event and logs only event + hour', () => {
  const logged: string[] = [];
  const original = console.info;
  console.info = (...args: unknown[]) => { logged.push(args.map(String).join(' ')); };
  try {
    const result = handleDiagnosticsPost({ event: 'app-error' }, true);
    assert.equal(result.status, 204);
    assert.equal(logged.length, 1);
    assert.ok(logged[0].includes('"app-error"'), logged[0]);
  } finally {
    console.info = original;
  }
});

test('rejects bodies carrying extra fields such as a (placeholder) API key, without logging', () => {
  const logged: string[] = [];
  const original = console.info;
  console.info = (...args: unknown[]) => { logged.push(args.map(String).join(' ')); };
  try {
    const result = handleDiagnosticsPost(
      { event: 'app-error', apiKey: 'sk-test-placeholder-1234567890' },
      true,
    );
    assert.equal(result.status, 400);
    assert.deepEqual(logged, []);
  } finally {
    console.info = original;
  }
});

test('rejects unknown events and stays off when disabled', () => {
  assert.equal(handleDiagnosticsPost({ event: 'free-text sk-test-placeholder-1234567890' }, true).status, 400);
  assert.equal(handleDiagnosticsPost({ event: 'app-error' }, false).status, 404);
  assert.equal(handleDiagnosticsPost(null, true).status, 400);
});
