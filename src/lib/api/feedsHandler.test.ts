import assert from 'node:assert/strict';
import test from 'node:test';
import { FEED_FETCH_TIMEOUT_MS, handleFeedsFetch, type FeedCacheEntry } from './feedsHandler';
import type { ApiRuntimeDeps } from './types';
import { parseFeedPayload } from '../feeds/rssParser';
import type { NewsArticle, NewsSource } from '../../types/news';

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

test('warm cache hit with pre-parsed articles skips XML re-parsing and matches uncached output', async () => {
  const url = 'https://parsed-cache.example/feed.xml';
  const cache = new Map<string, FeedCacheEntry>();
  let parseCalls = 0;
  let fetchCalls = 0;

  const deps = depsWith(async () => {
    fetchCalls += 1;
    return new Response(RSS, {
      status: 200,
      headers: {
        'Content-Type': 'application/rss+xml',
        ETag: '"v1"',
        'Last-Modified': 'Wed, 25 Dec 2026 10:00:00 GMT',
      },
    });
  });

  const options = {
    parseFeed: (rawText: string, src: NewsSource) => {
      parseCalls += 1;
      return parseFeedPayload(rawText, src);
    },
    getCachedEntry: (key: string) => cache.get(key),
    onParsedFeed: (
      key: string,
      articles: NewsArticle[],
      src: NewsSource,
      validators?: { etag?: string; lastModified?: string },
    ) => {
      cache.set(key, {
        articles,
        sourceId: src.id,
        sourceName: src.name,
        sourceShortCode: src.shortCode,
        sourceColor: src.accentColor,
        sourceCategory: src.category,
        fresh: true,
        etag: validators?.etag,
        lastModified: validators?.lastModified,
        fetchedAt: Date.now(),
      });
    },
  };

  const first = await fetchStatuses([source('parsed-src', url)], deps, options);
  const second = await fetchStatuses([source('parsed-src', url)], deps, options);

  assert.equal(fetchCalls, 1);
  assert.equal(parseCalls, 1);
  assert.equal(cache.get(url)?.rawText, undefined);
  assert.deepEqual(second.articles, first.articles);
  assert.deepEqual(second.feedStatuses, first.feedStatuses);
});

test('304 Not Modified reuses pre-parsed articles without re-parsing and refreshes validators and fetchedAt', async () => {
  const url = 'https://parsed-304.example/feed.xml';
  const cache = new Map<string, FeedCacheEntry>();
  let parseCalls = 0;
  let upstreamStatus = 200;
  let upstreamEtag = '"v1"';
  let upstreamLastModified = 'Wed, 25 Dec 2026 10:00:00 GMT';
  const oldFetchedAt = Date.now() - 10 * 60_000;

  const deps = depsWith(async () => {
    if (upstreamStatus === 304) {
      return new Response(null, {
        status: 304,
        headers: { ETag: upstreamEtag, 'Last-Modified': upstreamLastModified },
      });
    }
    return new Response(RSS, {
      status: 200,
      headers: {
        'Content-Type': 'application/rss+xml',
        ETag: upstreamEtag,
        'Last-Modified': upstreamLastModified,
      },
    });
  });

  const options = {
    parseFeed: (rawText: string, src: NewsSource) => {
      parseCalls += 1;
      return parseFeedPayload(rawText, src);
    },
    getCachedEntry: (key: string) => cache.get(key),
    onParsedFeed: (
      key: string,
      articles: NewsArticle[],
      src: NewsSource,
      validators?: { etag?: string; lastModified?: string },
    ) => {
      cache.set(key, {
        articles,
        sourceId: src.id,
        sourceName: src.name,
        sourceShortCode: src.shortCode,
        sourceColor: src.accentColor,
        sourceCategory: src.category,
        fresh: true,
        etag: validators?.etag,
        lastModified: validators?.lastModified,
        fetchedAt: oldFetchedAt,
      });
    },
    onNotModified: (key: string, validators?: { etag?: string; lastModified?: string }) => {
      const existing = cache.get(key);
      if (existing) {
        cache.set(key, {
          ...existing,
          fresh: true,
          fetchedAt: Date.now(),
          etag: validators?.etag ?? existing.etag,
          lastModified: validators?.lastModified ?? existing.lastModified,
        });
      }
    },
  };

  const first = await fetchStatuses([source('p304', url)], deps, options);
  assert.equal(parseCalls, 1);

  const entry = cache.get(url);
  assert.ok(entry);
  cache.set(url, { ...entry, fresh: false });
  upstreamStatus = 304;
  upstreamEtag = '"v2"';
  upstreamLastModified = 'Wed, 25 Dec 2026 12:00:00 GMT';

  const second = await fetchStatuses([source('p304', url)], deps, options);
  assert.equal(parseCalls, 1);
  assert.deepEqual(second.articles, first.articles);
  assert.equal(second.feedStatuses[0].ok, true);
  assert.equal((second.feedStatuses[0] as { notModified?: boolean }).notModified, true);
  assert.equal((second.feedStatuses[0] as { etag?: string }).etag, '"v2"');

  const updated = cache.get(url);
  assert.ok(updated);
  assert.equal(updated.etag, '"v2"');
  assert.equal(updated.lastModified, 'Wed, 25 Dec 2026 12:00:00 GMT');
  assert.ok((updated.fetchedAt ?? 0) > oldFetchedAt);
});

test('pre-parsed stale cache serves fallback on upstream failure without re-parsing and guards mismatched sourceId', async () => {
  const url = 'https://parsed-stale.example/feed.xml';
  const cache = new Map<string, FeedCacheEntry>();
  const fetchedAt = Date.now() - 3_600_000;
  let parseCalls = 0;
  let failUpstream = false;
  let seenIfNoneMatch: string | null = null;

  const deps: ApiRuntimeDeps = {
    fetchPublic: async (_url, init) => {
      seenIfNoneMatch = new Headers(init?.headers).get('if-none-match');
      if (failUpstream) return new Response('down', { status: 502 });
      return new Response(RSS, {
        status: 200,
        headers: { 'Content-Type': 'application/rss+xml', ETag: '"stale-v1"' },
      });
    },
    readPublicText: async (response: Response) => response.text(),
  };

  const options = {
    parseFeed: (rawText: string, src: NewsSource) => {
      parseCalls += 1;
      return parseFeedPayload(rawText, src);
    },
    getCachedEntry: (key: string) => cache.get(key),
    onParsedFeed: (
      key: string,
      articles: NewsArticle[],
      src: NewsSource,
      validators?: { etag?: string; lastModified?: string },
    ) => {
      cache.set(key, {
        articles,
        sourceId: src.id,
        sourceName: src.name,
        sourceShortCode: src.shortCode,
        sourceColor: src.accentColor,
        sourceCategory: src.category,
        fresh: false,
        etag: validators?.etag,
        lastModified: validators?.lastModified,
        fetchedAt,
      });
    },
  };

  const first = await fetchStatuses([source('src-a', url)], deps, options);
  assert.equal(parseCalls, 1);

  // Stale fallback for the same source reuses cached parsed articles with 0 re-parses.
  failUpstream = true;
  const staleRes = await fetchStatuses([source('src-a', url)], deps, options);
  assert.equal(parseCalls, 1);
  assert.equal(staleRes.feedStatuses[0].ok, false);
  assert.equal(staleRes.feedStatuses[0].stale, true);
  assert.equal(staleRes.feedStatuses[0].lastSuccessAt, fetchedAt);
  assert.deepEqual(staleRes.articles, first.articles);

  // Renamed metadata for the same sourceId rebinds without re-parsing.
  const entry = cache.get(url);
  assert.ok(entry);
  cache.set(url, { ...entry, fresh: true });
  const renamed = { ...source('src-a', url), name: 'Umbenannt', shortCode: 'U', accentColor: '#f00', category: 'Europa' as const };
  const reboundRes = await fetchStatuses([renamed], deps, options);
  assert.equal(parseCalls, 1);
  assert.equal((reboundRes.articles[0] as unknown as NewsArticle).sourceName, 'Umbenannt');
  assert.equal((reboundRes.articles[0] as unknown as NewsArticle).sourceShortCode, 'U');
  assert.equal((reboundRes.articles[0] as unknown as NewsArticle).sourceColor, '#f00');
  assert.equal((reboundRes.articles[0] as unknown as NewsArticle).category, 'Europa');

  // A different sourceId sharing the URL must not send src-a's ETag or receive src-a's articles.
  failUpstream = false;
  seenIfNoneMatch = 'unset';
  const otherRes = await fetchStatuses([source('src-b', url)], deps, options);
  assert.equal(seenIfNoneMatch, null);
  assert.equal(parseCalls, 2);
  assert.equal((otherRes.articles[0] as unknown as NewsArticle).sourceId, 'src-b');
});
