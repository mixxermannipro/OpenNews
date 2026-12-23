import assert from 'node:assert/strict';
import test from 'node:test';
import { FEED_FETCH_TIMEOUT_MS, handleFeedsFetch, type FeedCacheEntry } from './feedsHandler';
import type { ApiRuntimeDeps } from './types';
import type { NewsSource } from '../../types/news';

type FeedStatus = {
  sourceId: string;
  ok: boolean;
  count: number;
  errorKind?: string;
  status?: number;
  retryAfterSeconds?: number;
  stale?: boolean;
  lastSuccessAt?: number;
};

const RSS = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>T</title><item><title>Hallo</title><link>https://example.org/1</link></item></channel></rss>`;
const EMPTY_RSS = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>T</title></channel></rss>`;

function source(id: string, url: string): NewsSource {
  return {
    id, name: id, url, format: 'rss', category: 'Politik', description: '',
    language: 'de', subscribed: true, accentColor: '#000', shortCode: 'T',
  } as NewsSource;
}

function depsWith(fetchImpl: (url: string) => Promise<Response>): ApiRuntimeDeps {
  return {
    fetchPublic: (url: string) => fetchImpl(url),
    readPublicText: async (response: Response) => response.text(),
  };
}

async function fetchStatuses(
  feeds: NewsSource[],
  deps: ApiRuntimeDeps,
  options: Parameters<typeof handleFeedsFetch>[2] = {},
) {
  const result = await handleFeedsFetch({ feeds }, deps, options);
  const body = result.body as { articles: Array<{ title: string }>; feedStatuses: FeedStatus[] };
  return body;
}

test('429 is classified rate-limited with Retry-After, other feeds still succeed', async () => {
  const deps = depsWith(async (url) => {
    if (url.includes('limited')) {
      return new Response('slow down', { status: 429, headers: { 'Retry-After': '120' } });
    }
    return new Response(RSS, { status: 200, headers: { 'Content-Type': 'application/rss+xml' } });
  });
  const body = await fetchStatuses(
    [source('limited', 'https://limited.example/feed.xml'), source('good', 'https://good.example/feed.xml')],
    deps,
  );
  const limited = body.feedStatuses.find(s => s.sourceId === 'limited');
  const good = body.feedStatuses.find(s => s.sourceId === 'good');
  assert.equal(limited?.ok, false);
  assert.equal(limited?.errorKind, 'rate-limited');
  assert.equal(limited?.status, 429);
  assert.equal(limited?.retryAfterSeconds, 120);
  assert.equal(good?.ok, true);
  assert.equal(body.articles.length, 1);
});

test('Retry-After HTTP-date is converted to seconds', async () => {
  const retryDate = new Date(Date.now() + 90_000).toUTCString();
  const deps = depsWith(async () => new Response('slow down', { status: 503, headers: { 'Retry-After': retryDate } }));
  const body = await fetchStatuses([source('date-src', 'https://date.example/feed.xml')], deps);
  const status = body.feedStatuses[0];
  assert.equal(status.ok, false);
  assert.equal(status.status, 503);
  assert.ok((status.retryAfterSeconds ?? 0) > 60 && (status.retryAfterSeconds ?? 999) <= 90, JSON.stringify(status));
});

test('per-feed timeout is tuned below the client batch timeout', () => {
  // Client batches allow FEED_BATCH_TIMEOUT_MS (18s); a single feed must
  // give up well before that at concurrency 5.
  assert.equal(FEED_FETCH_TIMEOUT_MS, 4_500);
});

test('timeouts and network errors are classified distinctly', async () => {
  const timeoutDeps = depsWith(async () => {
    throw new DOMException('Request timeout', 'TimeoutError');
  });
  const timeoutBody = await fetchStatuses([source('slow', 'https://slow.example/feed.xml')], timeoutDeps);
  assert.equal(timeoutBody.feedStatuses[0].errorKind, 'timeout');

  const networkDeps = depsWith(async () => {
    throw new TypeError('fetch failed');
  });
  const networkBody = await fetchStatuses([source('down', 'https://down.example/feed.xml')], networkDeps);
  assert.equal(networkBody.feedStatuses[0].errorKind, 'network');
});

test('200 with non-feed body is invalid data, valid empty feed is ok with 0 (no new items)', async () => {
  const htmlDeps = depsWith(async () => new Response('<html><body>Bitte warten…</body></html>', { status: 200, headers: { 'Content-Type': 'text/html' } }));
  const htmlBody = await fetchStatuses([source('html', 'https://html.example/feed')], htmlDeps);
  assert.equal(htmlBody.feedStatuses[0].ok, false);
  assert.equal(htmlBody.feedStatuses[0].errorKind, 'invalid');

  const emptyDeps = depsWith(async () => new Response(EMPTY_RSS, { status: 200, headers: { 'Content-Type': 'application/rss+xml' } }));
  const emptyBody = await fetchStatuses([source('empty', 'https://empty.example/feed.xml')], emptyDeps);
  assert.equal(emptyBody.feedStatuses[0].ok, true);
  assert.equal(emptyBody.feedStatuses[0].count, 0);
});

test('stale cache is served on upstream failure with last-success timestamp, other feeds unaffected', async () => {
  const fetchedAt = Date.now() - 3_600_000;
  const cache = new Map<string, FeedCacheEntry>();
  const url = 'https://stale.example/feed.xml';
  cache.set(url, { rawText: RSS, fresh: false, fetchedAt });

  let failing = false;
  const deps = depsWith(async (u) => {
    if (failing && u.includes('stale')) return new Response('bad gateway', { status: 503 });
    return new Response(RSS, { status: 200, headers: { 'Content-Type': 'application/rss+xml' } });
  });
  const options = {
    getCachedEntry: (key: string) => cache.get(key),
    onRawFeed: (key: string, rawText: string, validators?: { etag?: string; lastModified?: string }) => {
      cache.set(key, { rawText, fresh: true, etag: validators?.etag, lastModified: validators?.lastModified, fetchedAt: Date.now() });
    },
  };

  // Prime the cache.
  const first = await fetchStatuses([source('stale-src', url)], deps, options);
  assert.equal(first.feedStatuses[0].ok, true);
  // Make the entry stale, then let the upstream fail.
  cache.set(url, { rawText: RSS, fresh: false, fetchedAt });
  failing = true;
  const second = await fetchStatuses(
    [source('stale-src', url), source('good-2', 'https://good2.example/feed.xml')],
    deps,
    options,
  );
  const stale = second.feedStatuses.find(s => s.sourceId === 'stale-src');
  assert.equal(stale?.ok, false);
  assert.equal(stale?.stale, true);
  assert.equal(stale?.errorKind, 'http');
  assert.equal(stale?.status, 503);
  assert.equal(stale?.lastSuccessAt, fetchedAt);
  assert.equal(stale?.count, 1);
  assert.equal(second.articles[0].title, 'Hallo');
  assert.equal(second.feedStatuses.find(s => s.sourceId === 'good-2')?.ok, true);
});
