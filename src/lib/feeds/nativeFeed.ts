import { CapacitorHttp } from '@capacitor/core';
import type { FeedResult, NewsArticle, NewsSource } from '../../types/news';
import { parseFeedPayload, repairTruncatedFeedXml } from './rssParser';
import { publicHttpUrl } from '../api/publicHttpUrl';
export { publicHttpUrl };
import {
  buildFallbackFeedCandidates,
  detectFeedFormat,
  extractAlternateFeeds,
  isFeedPayloadLike,
  normalizeDiscoverUrl,
  resolveYouTubeChannelFeed,
  type DiscoveredFeedItem,
} from './feedDiscovery';
import { parseRetryAfterSeconds } from '../api/retryAfter';
import { hasPaywallMarkup, hasRobotsNoArchiveOrNoAi, isPublisherOptedOut } from '../api/publisherPolicy';

type DiscoveredFeed = DiscoveredFeedItem;

const NATIVE_FEED_TRUNCATE_CHARS = 1_800_000;
const nativeFeedValidators = new Map<string, { etag?: string; lastModified?: string; rawText: string }>();

export interface NativeHttpResponse {
  status: number;
  text: string;
  headers: Record<string, string>;
}

/** HTTP failure from the native fetcher, keeping status + Retry-After for classification. */
export class NativeHttpError extends Error {
  readonly status: number;
  readonly retryAfterSeconds?: number;

  constructor(status: number, retryAfterSeconds?: number) {
    super(`HTTP ${status}`);
    this.name = 'NativeHttpError';
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

function classifyNativeError(error: unknown): { errorKind: FeedResult['errorKind']; status?: number; retryAfterSeconds?: number } {
  if (error instanceof NativeHttpError) {
    return {
      errorKind: error.status === 429 ? 'rate-limited' : 'http',
      status: error.status,
      retryAfterSeconds: error.retryAfterSeconds,
    };
  }
  const message = error instanceof Error ? error.message : String(error ?? '');
  const httpMatch = /^HTTP (\d{3})$/.exec(message.trim());
  if (httpMatch) {
    const status = Number(httpMatch[1]);
    return { errorKind: status === 429 ? 'rate-limited' : 'http', status };
  }
  if (/timeout|timed out/i.test(message)) return { errorKind: 'timeout' };
  return { errorKind: 'network' };
}

async function getNativeResponse(
  url: string,
  timeout = 6500,
  extraHeaders?: Record<string, string>,
): Promise<NativeHttpResponse> {
  const response = await CapacitorHttp.get({
    url,
    connectTimeout: timeout,
    readTimeout: timeout,
    responseType: 'text',
    headers: {
      Accept: 'application/rss+xml,application/atom+xml,application/feed+json,application/xml,text/xml,text/html,*/*',
      ...extraHeaders,
    },
  });
  const headers: Record<string, string> = {};
  if (response.headers && typeof response.headers === 'object') {
    for (const [k, v] of Object.entries(response.headers)) {
      headers[k.toLowerCase()] = String(v);
    }
  }
  if (response.status === 304) {
    return { status: 304, text: '', headers };
  }
  if (response.status < 200 || response.status >= 300) {
    throw new NativeHttpError(response.status, parseRetryAfterSeconds(headers['retry-after']));
  }
  const text = typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
  return { status: response.status, text, headers };
}

async function getNativeText(url: string, timeout = 6500): Promise<string> {
  const cached = nativeFeedValidators.get(url);
  const condHeaders: Record<string, string> = {};
  if (cached?.etag) condHeaders['If-None-Match'] = cached.etag;
  if (cached?.lastModified) condHeaders['If-Modified-Since'] = cached.lastModified;
  const resp = await getNativeResponse(url, timeout, condHeaders);
  if (resp.status === 304 && cached) {
    return cached.rawText;
  }
  const etag = resp.headers['etag'];
  const lastModified = resp.headers['last-modified'];
  if (etag || lastModified) {
    nativeFeedValidators.set(url, { etag, lastModified, rawText: resp.text });
    if (nativeFeedValidators.size > 120) {
      const oldest = nativeFeedValidators.keys().next().value;
      if (oldest !== undefined) nativeFeedValidators.delete(oldest);
    }
  }
  return resp.text;
}

/** RSS requests happen on-device; no external proxy or server is required. */
export async function fetchNativeFeeds(
  sources: NewsSource[],
  onArticles: (articles: NewsArticle[]) => void,
  signal: AbortSignal,
  loadText = getNativeText,
  onResult?: (result: FeedResult) => void,
): Promise<void> {
  let next = 0;
  async function worker() {
    while (!signal.aborted && next < sources.length) {
      const source = sources[next++];
      const url = publicHttpUrl(source.url);
      const failure = { sourceId: source.id, ok: false, count: 0 };
      if (!url) { onResult?.(failure); continue; }
      try {
        const raw = await loadText(url);
        if (signal.aborted) continue;
        const content = raw.length > NATIVE_FEED_TRUNCATE_CHARS
          ? repairTruncatedFeedXml(raw.slice(0, NATIVE_FEED_TRUNCATE_CHARS))
          : raw;
        const articles = parseFeedPayload(content, source);
        if (articles.length) onArticles(articles);
        if (articles.length === 0 && !isFeedPayloadLike(content)) {
          onResult?.({ ...failure, errorKind: 'invalid' });
        } else {
          onResult?.({ sourceId: source.id, ok: true, count: articles.length });
        }
      } catch (error) {
        if (!signal.aborted) onResult?.({ ...failure, ...classifyNativeError(error) });
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(5, sources.length) }, worker));
}

/** Discover a site's public RSS/Atom/JSON links without an Express backend. */
export async function discoverNativeFeeds(
  query: string,
  loadText = getNativeText,
): Promise<DiscoveredFeed[]> {
  const normalized = normalizeDiscoverUrl(query);
  if (!normalized) return [];
  const url = publicHttpUrl(normalized);
  if (!url) return [];

  const directYouTube = resolveYouTubeChannelFeed(url);
  if (directYouTube) return [directYouTube];

  const text = await loadText(url, 6500);
  const domain = new URL(url).hostname.replace(/^www\./, '');
  const directFormat = detectFeedFormat('', text);
  if (directFormat) return [{ name: domain, url, format: directFormat }];

  const youtubeFeed = resolveYouTubeChannelFeed(url, text);
  if (youtubeFeed) return [youtubeFeed];

  const found = extractAlternateFeeds(text, url, publicHttpUrl);
  if (found.length > 0) return found;

  const fallbackUrls = buildFallbackFeedCandidates(url, publicHttpUrl);
  const probed = await Promise.all(
    fallbackUrls.map(async (candidateUrl): Promise<DiscoveredFeed | null> => {
      try {
        const probeText = await loadText(candidateUrl, 3000);
        const fmt = detectFeedFormat('', probeText);
        return fmt ? { name: domain, url: candidateUrl, format: fmt } : null;
      } catch {
        return null;
      }
    }),
  );
  return probed.filter((item): item is DiscoveredFeed => Boolean(item)).slice(0, 6);
}

/** Best-effort HTML article extraction for the native standalone reader (server-parity policy checks). */
export async function extractNativeArticle(
  url: string,
  articleTitle?: string,
  optOutDomainsCsv?: string,
  loadResponse = getNativeResponse,
): Promise<{ paragraphs: string[]; headingIndexes?: number[]; ogImage?: string; unavailable?: boolean; blockedWall?: boolean }> {
  const target = publicHttpUrl(url);
  if (!target) return { paragraphs: [], unavailable: true };
  if (isPublisherOptedOut(target, optOutDomainsCsv)) {
    return { paragraphs: [], headingIndexes: [], unavailable: true };
  }
  const resp = await loadResponse(target, 7000);
  const rawHtml = resp.text;
  if (!rawHtml || rawHtml.length > 4_000_000) return { paragraphs: [], unavailable: true };
  const headers = new Headers(resp.headers);
  if (hasRobotsNoArchiveOrNoAi(headers, rawHtml)) {
    return { paragraphs: [], headingIndexes: [], unavailable: true };
  }
  if (hasPaywallMarkup(rawHtml)) {
    return { paragraphs: [], headingIndexes: [], unavailable: true, blockedWall: true };
  }
  const { extractArticle, preStripHtml } = await import('../reader/articleExtraction');
  const cleanHtml = preStripHtml(rawHtml);
  const extracted = extractArticle(new DOMParser().parseFromString(cleanHtml, 'text/html'), target, articleTitle);
  return extracted.paragraphs.length > 0 ? extracted : { ...extracted, unavailable: true };
}
