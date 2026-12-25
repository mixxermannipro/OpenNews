import {
  buildFallbackFeedCandidates,
  detectFeedFormat,
  extractAlternateFeeds,
  isFeedPayloadLike,
  normalizeDiscoverUrl,
  resolveYouTubeChannelFeed,
  type DiscoveredFeedItem,
} from '../feeds/feedDiscovery.ts';
import { mapWithConcurrency as runWithConcurrency, slimFeedArticle } from '../feeds/feedRefresh.ts';
import { isSafeHttpUrl } from './publicHttpUrl.ts';
import { OPENNEWS_USER_AGENT } from './publisherPolicy.ts';
import { parseFeedPayload, repairTruncatedFeedXml } from '../feeds/rssParser.ts';
import type { NewsArticle, NewsSource } from '../../types/news.ts';
import { parseRetryAfterSeconds } from './retryAfter.ts';
import { BROWSER_RETRY_USER_AGENT, type ApiResult, type ApiRuntimeDeps } from './types.ts';

export type FeedErrorKind = 'timeout' | 'rate-limited' | 'http' | 'network' | 'invalid';

/** Per-feed timeout on the server; tuned against the client batch timeout
 *  (FEED_BATCH_TIMEOUT_MS) so slow batches do not time out client-side. */
export const FEED_FETCH_TIMEOUT_MS = 4_500;

function classifyFetchError(error: unknown): FeedErrorKind {
  if (error instanceof Error && (error.name === 'TimeoutError' || /timeout|timed out/i.test(error.message))) {
    return 'timeout';
  }
  return 'network';
}

export { runWithConcurrency };

export interface FeedCacheEntry {
  rawText?: string;
  articles?: NewsArticle[];
  /** Source fields bound when `articles` were parsed. */
  sourceId?: string;
  sourceName?: string;
  sourceShortCode?: string;
  sourceColor?: string;
  sourceCategory?: NewsSource['category'];
  etag?: string;
  lastModified?: string;
  fresh: boolean;
  /** When this payload was fetched successfully (ms epoch); drives the stale display. */
  fetchedAt?: number;
}

type FeedParser = (rawText: string, source: NewsSource) => NewsArticle[];

function rebindCachedArticles(
  articles: NewsArticle[],
  entry: FeedCacheEntry,
  source: NewsSource,
): NewsArticle[] | undefined {
  if (entry.sourceId !== undefined && entry.sourceId !== source.id) {
    return undefined;
  }
  const needsName = entry.sourceName !== undefined && entry.sourceName !== source.name;
  const needsShortCode = entry.sourceShortCode !== undefined && entry.sourceShortCode !== source.shortCode;
  const needsColor = entry.sourceColor !== undefined && entry.sourceColor !== source.accentColor;
  const needsCategory = entry.sourceCategory !== undefined && entry.sourceCategory !== source.category;
  if (!needsName && !needsShortCode && !needsColor && !needsCategory) {
    return articles;
  }
  return articles.map((article) => ({
    ...article,
    ...(needsName ? { sourceName: source.name } : {}),
    ...(needsShortCode ? { sourceShortCode: source.shortCode } : {}),
    ...(needsColor ? { sourceColor: source.accentColor } : {}),
    ...(needsCategory && article.category === entry.sourceCategory ? { category: source.category } : {}),
  }));
}

function resolveCachedArticles(
  entry: FeedCacheEntry | undefined,
  source: NewsSource,
  parseFeed: FeedParser,
): NewsArticle[] | undefined {
  if (!entry) return undefined;
  if (entry.articles !== undefined) {
    const rebound = rebindCachedArticles(entry.articles, entry, source);
    if (rebound !== undefined) return rebound;
  }
  if (entry.rawText !== undefined) {
    return parseFeed(entry.rawText, source).map(slimFeedArticle);
  }
  return undefined;
}

interface FeedFetchOutcome {
  sourceId: string;
  ok: boolean;
  count: number;
  notModified?: boolean;
  etag?: string;
  lastModified?: string;
  errorKind?: FeedErrorKind;
  status?: number;
  retryAfterSeconds?: number;
  stale?: boolean;
  lastSuccessAt?: number;
  articles: NewsArticle[];
}

export async function handleFeedsFetch(
  body: Record<string, unknown> | null,
  deps: ApiRuntimeDeps,
  options: {
    signal?: AbortSignal;
    concurrency?: number;
    onSourceResult?: (source: NewsSource, response: Response, articles: NewsArticle[]) => void;
    getCached?: (source: NewsSource) => NewsArticle[] | undefined;
    getCachedRaw?: (normalizedUrl: string) => string | undefined;
    getCachedEntry?: (normalizedUrl: string) => FeedCacheEntry | undefined;
    onRawFeed?: (normalizedUrl: string, rawText: string, validators?: { etag?: string; lastModified?: string }) => void;
    onParsedFeed?: (
      normalizedUrl: string,
      articles: NewsArticle[],
      source: NewsSource,
      validators?: { etag?: string; lastModified?: string },
    ) => void;
    onNotModified?: (
      normalizedUrl: string,
      validators?: { etag?: string; lastModified?: string },
    ) => void;
    parseFeed?: FeedParser;
  } = {},
): Promise<ApiResult> {
  const feeds = Array.isArray(body?.feeds) ? (body.feeds as Array<NewsSource & { etag?: string; lastModified?: string }>) : [];
  if (feeds.length === 0) {
    return { status: 200, body: { articles: [], feedStatuses: [] }, kind: 'json' };
  }

  const parseFeed = options.parseFeed ?? parseFeedPayload;
  const limitedFeeds = feeds.slice(0, 20);
  const concurrency = Math.max(1, Math.min(options.concurrency ?? 5, 5));
  const results = await runWithConcurrency(
    limitedFeeds,
    concurrency,
    async (source): Promise<FeedFetchOutcome> => {
      if (options.signal?.aborted) {
        return {
          sourceId: typeof source?.id === 'string' ? source.id : 'unknown',
          ok: false,
          count: 0,
          articles: [] as NewsArticle[],
        };
      }
      if (
        !source
        || typeof source !== 'object'
        || typeof source.id !== 'string'
        || typeof source.url !== 'string'
        || !isSafeHttpUrl(source.url)
      ) {
        return {
          sourceId: typeof source?.id === 'string' ? source.id : 'unknown',
          ok: false,
          count: 0,
          articles: [] as NewsArticle[],
        };
      }
      const normalizedUrl = new URL(source.url).href;
      const rawCachedEntry = options.getCachedEntry?.(normalizedUrl);
      // Do not reuse parsed-only cache entries (or their ETag/Last-Modified)
      // for a different sourceId, because article IDs and sourceId are bound to it.
      const cachedEntry =
        rawCachedEntry
        && rawCachedEntry.rawText === undefined
        && rawCachedEntry.articles !== undefined
        && rawCachedEntry.sourceId !== undefined
        && rawCachedEntry.sourceId !== source.id
          ? undefined
          : rawCachedEntry;
      if (cachedEntry?.fresh) {
        const articles = resolveCachedArticles(cachedEntry, source, parseFeed);
        if (articles !== undefined) {
          return {
            sourceId: source.id,
            ok: true,
            count: articles.length,
            etag: cachedEntry.etag,
            lastModified: cachedEntry.lastModified,
            articles,
          };
        }
      }
      const cachedRaw = options.getCachedRaw?.(normalizedUrl);
      if (cachedRaw !== undefined) {
        const articles = parseFeed(cachedRaw, source).map(slimFeedArticle);
        return { sourceId: source.id, ok: true, count: articles.length, articles };
      }
      const cached = options.getCached?.(source);
      if (cached) {
        return { sourceId: source.id, ok: true, count: cached.length, articles: cached };
      }

      // One bad feed must not lose its last good content: on any upstream
      // failure we serve the (possibly stale) cached payload and say so,
      // instead of reporting an empty failure while good articles exist.
      const failure = (
        errorKind: FeedErrorKind,
        extra: { status?: number; retryAfterSeconds?: number } = {},
      ) => {
        const articles = resolveCachedArticles(cachedEntry, source, parseFeed);
        if (articles && articles.length) {
          return {
            sourceId: source.id,
            ok: false,
            count: articles.length,
            stale: true,
            errorKind,
            ...(cachedEntry?.fetchedAt ? { lastSuccessAt: cachedEntry.fetchedAt } : {}),
            ...extra,
            articles,
          };
        }
        return { sourceId: source.id, ok: false, count: 0, errorKind, ...extra, articles: [] as NewsArticle[] };
      };

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), FEED_FETCH_TIMEOUT_MS);
      const onOuterAbort = () => controller.abort();
      options.signal?.addEventListener('abort', onOuterAbort, { once: true });
      try {
        const headers: Record<string, string> = {
          'User-Agent': OPENNEWS_USER_AGENT,
          Accept: 'application/rss+xml, application/atom+xml, application/feed+json, application/xml, text/xml, */*',
          'Accept-Language': 'de-DE,de;q=0.9,en-US;q=0.8,en;q=0.7',
        };
        const ifNoneMatch = cachedEntry?.etag || (typeof source.etag === 'string' ? source.etag.trim() : '');
        const ifModifiedSince = cachedEntry?.lastModified || (typeof source.lastModified === 'string' ? source.lastModified.trim() : '');
        if (ifNoneMatch) headers['If-None-Match'] = ifNoneMatch;
        if (ifModifiedSince) headers['If-Modified-Since'] = ifModifiedSince;

        let response = await deps.fetchPublic(source.url, {
          signal: controller.signal,
          headers,
        });
        // Issue #260: Manche Verlage blockieren unsere Kennung mit 403, antworten aber auf Browser-UA
        if (response.status === 403) {
          await response.body?.cancel().catch(() => {});
          response = await deps.fetchPublic(source.url, {
            signal: controller.signal,
            headers: { ...headers, 'User-Agent': BROWSER_RETRY_USER_AGENT },
          });
        }
        if (response.status === 304) {
          await response.body?.cancel();
          const nextEtag = response.headers.get('etag')?.trim() || cachedEntry?.etag || ifNoneMatch || undefined;
          const nextLastModified =
            response.headers.get('last-modified')?.trim() || cachedEntry?.lastModified || ifModifiedSince || undefined;
          options.onNotModified?.(normalizedUrl, { etag: nextEtag, lastModified: nextLastModified });
          const cachedArticles = resolveCachedArticles(cachedEntry, source, parseFeed);
          if (cachedArticles !== undefined) {
            return {
              sourceId: source.id,
              ok: true,
              count: cachedArticles.length,
              notModified: true,
              etag: nextEtag,
              lastModified: nextLastModified,
              articles: cachedArticles,
            };
          }
          return {
            sourceId: source.id,
            ok: true,
            count: 0,
            notModified: true,
            etag: nextEtag,
            lastModified: nextLastModified,
            articles: [] as NewsArticle[],
          };
        }
        if (!response.ok) {
          await response.body?.cancel();
          const retryAfterSeconds = parseRetryAfterSeconds(response.headers.get('retry-after'));
          return failure(response.status === 429 ? 'rate-limited' : 'http', {
            status: response.status,
            ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
          });
        }
        const rawText = repairTruncatedFeedXml(
          await deps.readPublicText(response, 1_800_000, { truncateOnLimit: true }),
        );
        const articles = parseFeed(rawText, source).map(slimFeedArticle);
        // A 200 that is not a feed at all (HTML error page, empty body, …) is
        // "invalid data", distinct from a valid feed with no new items. Do
        // not cache it or hand it to onSourceResult consumers.
        if (articles.length === 0 && !isFeedPayloadLike(rawText, response.headers.get('content-type') || '')) {
          return failure('invalid', { status: response.status });
        }
        const etag = response.headers.get('etag')?.trim() || undefined;
        const lastModified = response.headers.get('last-modified')?.trim() || undefined;
        options.onParsedFeed?.(normalizedUrl, articles, source, { etag, lastModified });
        options.onRawFeed?.(normalizedUrl, rawText, { etag, lastModified });
        options.onSourceResult?.(source, response, articles);
        return {
          sourceId: source.id,
          ok: true,
          count: articles.length,
          etag,
          lastModified,
          articles,
        };
      } catch (error) {
        const timedOutByUs = controller.signal.aborted && !options.signal?.aborted;
        return failure(timedOutByUs ? 'timeout' : classifyFetchError(error));
      } finally {
        clearTimeout(timeout);
        options.signal?.removeEventListener('abort', onOuterAbort);
      }
    },
  );

  const allArticles = results.flatMap((r) => r.articles);
  const feedStatuses = results.map(({
    sourceId, ok, count, notModified, etag, lastModified, errorKind, status, retryAfterSeconds, stale, lastSuccessAt,
  }) => ({
    sourceId,
    ok,
    count,
    ...(notModified ? { notModified: true } : {}),
    ...(etag ? { etag } : {}),
    ...(lastModified ? { lastModified } : {}),
    ...(errorKind ? { errorKind } : {}),
    ...(status !== undefined ? { status } : {}),
    ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
    ...(stale ? { stale: true } : {}),
    ...(lastSuccessAt !== undefined ? { lastSuccessAt } : {}),
  }));
  return {
    status: 200,
    headers: { 'Cache-Control': 'no-store' },
    body: { articles: allArticles, feedStatuses },
    kind: 'json',
  };
}

export async function handleFeedsDiscover(rawQueryInput: string, deps: ApiRuntimeDeps): Promise<ApiResult> {
  const normalizedUrl = normalizeDiscoverUrl(rawQueryInput);
  if (!normalizedUrl || !isSafeHttpUrl(normalizedUrl)) {
    return { status: 200, body: { discovered: [] }, kind: 'json' };
  }

  const directYouTube = resolveYouTubeChannelFeed(normalizedUrl);
  if (directYouTube) {
    return { status: 200, body: { discovered: [directYouTube] }, kind: 'json' };
  }

  const validatePublicUrl = (candidate: string): string | null => (isSafeHttpUrl(candidate) ? candidate : null);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const resp = await deps.fetchPublic(normalizedUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': OPENNEWS_USER_AGENT,
        Accept: 'text/html,application/rss+xml,application/atom+xml,application/feed+json,application/xml,text/xml',
      },
    });
    if (!resp.ok) {
      await resp.body?.cancel();
      return { status: 200, body: { discovered: [] }, kind: 'json' };
    }

    const contentType = resp.headers.get('content-type') || '';
    const finalUrl = resp.url && isSafeHttpUrl(resp.url) ? resp.url : normalizedUrl;
    const body = await deps.readPublicText(resp);
    const discovered: DiscoveredFeedItem[] = [];

    const directFormat = detectFeedFormat(contentType, body);
    if (directFormat) {
      const hostName = new URL(finalUrl).hostname.replace(/^www\./, '');
      discovered.push({ name: hostName, url: finalUrl, format: directFormat });
    } else {
      const youtubeFeed = resolveYouTubeChannelFeed(finalUrl, body);
      if (youtubeFeed) {
        discovered.push(youtubeFeed);
      } else {
        discovered.push(...extractAlternateFeeds(body, finalUrl, validatePublicUrl));
      }
      if (discovered.length === 0) {
        const fallbackCandidates = buildFallbackFeedCandidates(finalUrl, validatePublicUrl);
        const hostLabel = new URL(finalUrl).hostname.replace(/^www\./, '');
        const probed = await Promise.all(
          fallbackCandidates.map(async (candidateUrl): Promise<DiscoveredFeedItem | null> => {
            const probeController = new AbortController();
            const onOuterAbort = () => probeController.abort();
            if (controller.signal.aborted) {
              probeController.abort();
            } else {
              controller.signal.addEventListener('abort', onOuterAbort, { once: true });
            }
            const probeTimer = setTimeout(() => probeController.abort(), 3000);
            try {
              const probeResp = await deps.fetchPublic(candidateUrl, {
                signal: probeController.signal,
                headers: {
                  'User-Agent': OPENNEWS_USER_AGENT,
                  Accept: 'application/rss+xml,application/atom+xml,application/feed+json,application/xml,text/xml',
                },
              });
              if (!probeResp.ok) {
                await probeResp.body?.cancel();
                return null;
              }
              const probeCt = probeResp.headers.get('content-type') || '';
              const probeBody = await deps.readPublicText(probeResp, 256_000, { truncateOnLimit: true });
              const fmt = detectFeedFormat(probeCt, probeBody);
              if (!fmt) return null;
              const resolvedUrl = probeResp.url && isSafeHttpUrl(probeResp.url) ? probeResp.url : candidateUrl;
              return { name: hostLabel, url: resolvedUrl, format: fmt };
            } catch {
              return null;
            } finally {
              clearTimeout(probeTimer);
              controller.signal.removeEventListener('abort', onOuterAbort);
            }
          }),
        );
        for (const item of probed) {
          if (item) discovered.push(item);
        }
      }
    }

    const unique = discovered.filter(
      (item, idx, arr) => arr.findIndex((x) => x.url === item.url) === idx,
    );
    return { status: 200, body: { discovered: unique.slice(0, 6) }, kind: 'json' };
  } catch {
    return { status: 200, body: { discovered: [] }, kind: 'json' };
  } finally {
    clearTimeout(timeout);
  }
}
