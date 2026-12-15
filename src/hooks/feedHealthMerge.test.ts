import assert from 'node:assert/strict';
import test from 'node:test';
import { applyFeedResultsToHealth } from '../lib/feeds/feedHealthMerge';
import type { FeedHealth } from '../types/news';

const URL_A = 'https://a.example/feed.xml';

function previous(): Record<string, FeedHealth> {
  return {
    a: { url: URL_A, checkedAt: 100, lastSuccess: 90, consecutiveFailures: 2, count: 3, ok: false },
  };
}

test('success resets failures and stamps lastSuccess', () => {
  const next = applyFeedResultsToHealth(previous(), [{ sourceId: 'a', ok: true, count: 5 }], { a: URL_A }, 200);
  assert.equal(next.a.ok, true);
  assert.equal(next.a.consecutiveFailures, 0);
  assert.equal(next.a.lastSuccess, 200);
  assert.equal(next.a.lastErrorKind, undefined);
});

test('failure keeps lastSuccess and records kind/status/retry-after', () => {
  const next = applyFeedResultsToHealth(
    previous(),
    [{ sourceId: 'a', ok: false, count: 0, errorKind: 'rate-limited', status: 429, retryAfterSeconds: 120 }],
    { a: URL_A },
    200,
  );
  assert.equal(next.a.ok, false);
  assert.equal(next.a.consecutiveFailures, 3);
  assert.equal(next.a.lastSuccess, 90);
  assert.equal(next.a.lastErrorKind, 'rate-limited');
  assert.equal(next.a.lastStatus, 429);
  assert.equal(next.a.retryAfterSeconds, 120);
});

test('stale result uses the server last-success time for the served payload', () => {
  const next = applyFeedResultsToHealth(
    previous(),
    [{ sourceId: 'a', ok: false, count: 3, stale: true, errorKind: 'http', status: 503, lastSuccessAt: 80 }],
    { a: URL_A },
    200,
  );
  assert.equal(next.a.stale, true);
  assert.equal(next.a.lastSuccess, 90); // client's newer success wins for display
  assert.equal(next.a.count, 3);
});

test('stale result without prior client success uses server lastSuccessAt', () => {
  const next = applyFeedResultsToHealth(
    {},
    [{ sourceId: 'a', ok: false, count: 2, stale: true, errorKind: 'timeout', lastSuccessAt: 150 }],
    { a: URL_A },
    200,
  );
  assert.equal(next.a.lastSuccess, 150);
});

test('results for unknown or URL-changed sources are ignored', () => {
  const next = applyFeedResultsToHealth(
    previous(),
    [
      { sourceId: 'a', ok: true, count: 1 },
      { sourceId: 'ghost', ok: true, count: 1 },
    ],
    { a: 'https://a.example/other.xml' },
    200,
  );
  // URL changed: previous health for the old URL is dropped, not merged.
  assert.equal(next.a.url, 'https://a.example/other.xml');
  assert.equal(next.ghost, undefined);
});
