import assert from 'node:assert/strict';
import test from 'node:test';
import { parseRetryAfterSeconds } from './retryAfter';

test('parses delta-seconds', () => {
  assert.equal(parseRetryAfterSeconds('120'), 120);
  assert.equal(parseRetryAfterSeconds('0'), 0);
  assert.equal(parseRetryAfterSeconds(' 45 '), 45);
});

test('parses HTTP-date relative to now and clamps past dates to 0', () => {
  const now = Date.parse('2026-12-15T06:00:00Z');
  const future = new Date(now + 90_000).toUTCString();
  const parsed = parseRetryAfterSeconds(future, now);
  assert.ok(parsed !== undefined && parsed > 80 && parsed <= 90, String(parsed));
  assert.equal(parseRetryAfterSeconds(new Date(now - 5_000).toUTCString(), now), 0);
});

test('rejects garbage and clamps absurd values', () => {
  assert.equal(parseRetryAfterSeconds('soon'), undefined);
  assert.equal(parseRetryAfterSeconds('-10'), undefined);
  assert.equal(parseRetryAfterSeconds(''), undefined);
  assert.equal(parseRetryAfterSeconds(null), undefined);
  assert.equal(parseRetryAfterSeconds(undefined), undefined);
  assert.equal(parseRetryAfterSeconds('999999999'), 86_400);
});
