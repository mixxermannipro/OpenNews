import assert from 'node:assert/strict';
import test from 'node:test';
import { redactSecrets } from './redactSecrets';

const PLACEHOLDER = 'sk-test-placeholder-1234567890';

test('redacts known key formats (existing behaviour)', () => {
  assert.equal(redactSecrets(`failed ${PLACEHOLDER} end`), 'failed [REDACTED] end');
  assert.equal(
    redactSecrets('upstream 401 for Bearer abcdefghijklmnop token'),
    'upstream 401 for Bearer [REDACTED] token',
  );
});

test('redacts labelled key assignments and query parameters', () => {
  const labeled = redactSecrets(`x-api-key: ${PLACEHOLDER} apiKey=${PLACEHOLDER} password=hunter2secret`);
  assert.ok(!labeled.includes(PLACEHOLDER), labeled);
  assert.ok(!labeled.includes('hunter2secret'), labeled);

  const url = redactSecrets(`GET https://example.org/feed?key=${PLACEHOLDER}&lang=de&access_token=tok-abcdefgh-123456 failed`);
  assert.ok(!url.includes(PLACEHOLDER), url);
  assert.ok(!url.includes('tok-abcdefgh-123456'), url);
  assert.ok(url.includes('lang=de'), url);
});

test('redacts the exact configured key even in unknown formats', () => {
  const custom = 'custom-format-987654321';
  const out = redactSecrets(`odd format: ${custom} here`, custom);
  assert.ok(!out.includes(custom), out);
});

test('leaves ordinary text untouched', () => {
  assert.equal(redactSecrets('Feed konnte nicht geladen werden (Quelle 12)'), 'Feed konnte nicht geladen werden (Quelle 12)');
});
