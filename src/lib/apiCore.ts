import { isDiagnostic } from './diagnosticEvents.ts';
import { slimFeedArticle } from './feedRefresh.ts';
import {
  hasPaywallMarkup,
  hasRobotsNoArchiveOrNoAi,
  isPublisherOptedOut,
  OPENNEWS_USER_AGENT,
} from './publisherPolicy.ts';
import { isSafeHttpUrl } from './publicHttpUrl.ts';
import {
  buildFallbackFeedCandidates,
  detectFeedFormat,
  extractAlternateFeeds,
  normalizeDiscoverUrl,
  resolveYouTubeChannelFeed,
  type DiscoveredFeedItem,
} from './feedDiscovery.ts';
import { isReasoningModel } from './aiConfig.ts';
import { parseFeedPayload, repairTruncatedFeedXml } from './rssParser.ts';
import { ensureWavBytes, isOpenAIChatAudioModel } from './ttsClient.ts';
import type { NewsArticle, NewsSource } from '../types/news.ts';

/** Browser-Kennung nur für den einmaligen 403-Fallback beim Feed-Abruf (Issue #260). */
export const BROWSER_RETRY_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export const MAX_RESPONSE_BYTES = 4 * 1024 * 1024;
export const DEFAULT_ARTICLE_MAX_BYTES = 1 * 1024 * 1024;
export const MAX_TRANSCRIPT_BYTES = 512 * 1024;
export const MAX_TTS_BYTES = 10 * 1024 * 1024;
export const MAX_JSON_BODY_BYTES = 128 * 1024;
export const MAX_AI_PROMPT_CHARS = 60_000;
export const MAX_AI_MODEL_CHARS = 120;
export const SAFE_MODEL_RE = /^[A-Za-z0-9._:/-]+$/;

export class ArticleExtractHttpError extends Error {
  readonly status: number;
  readonly retryAfterSeconds?: number;

  constructor(status: number, message: string, retryAfterSeconds?: number) {
    super(message);
    this.name = 'ArticleExtractHttpError';
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export const RATE_LIMIT_GENERAL = { windowMs: 60_000, limit: 65 } as const;
export const RATE_LIMIT_AI = { windowMs: 60_000, limit: 10 } as const;
export const RATE_LIMIT_TTS = { windowMs: 60_000, limit: 20 } as const;
export const RATE_LIMIT_FEED_FORCE = { windowMs: 60_000, limit: 6 } as const;

export const RATE_LIMIT_FALLBACK_GENERAL = { windowMs: 60_000, limit: 30 } as const;
export const RATE_LIMIT_FALLBACK_AI = { windowMs: 60_000, limit: 5 } as const;
export const RATE_LIMIT_FALLBACK_TTS = { windowMs: 60_000, limit: 10 } as const;
export const RATE_LIMIT_FALLBACK_FEED_FORCE = { windowMs: 60_000, limit: 3 } as const;

export interface ExtractedArticlePayload {
  paragraphs: string[];
  headingIndexes: number[];
  ogImage?: string;
  unavailable?: boolean;
  blockedWall?: boolean;
  optOut?: boolean;
}

export interface ApiResult {
  status: number;
  headers?: Record<string, string>;
  body: unknown;
  kind: 'json' | 'text' | 'bytes' | 'empty';
}

export interface PublicFetchOptions extends RequestInit {
  httpsOnly?: boolean;
  onRedirect?: (nextUrl: string) => void;
}

export interface ApiRuntimeDeps {
  fetchPublic: (url: string, init?: PublicFetchOptions) => Promise<Response>;
  readPublicText: (
    response: Response,
    maxBytes?: number,
    options?: { truncateOnLimit?: boolean },
  ) => Promise<string>;
  extractArticle?: (
    response: Response,
    finalUrl: string,
    articleTitle?: string,
  ) => Promise<ExtractedArticlePayload>;
  diagnosticsEnabled?: boolean;
  optOutDomainsCsv?: string;
}

export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetSeconds: number;
}

export interface RateLimiter {
  check(key: string, now?: number): Promise<RateLimitDecision> | RateLimitDecision;
}

export function createSlidingWindowLimiter(options: {
  windowMs: number;
  limit: number;
  maxKeys?: number;
}): RateLimiter {
  const { windowMs, limit, maxKeys = 5000 } = options;
  const buckets = new Map<string, number[]>();

  return {
    check(rawKey: string, now = Date.now()): RateLimitDecision {
      const key = rawKey || 'anonymous';
      const cutoff = now - windowMs;
      const existing = buckets.get(key) ?? [];
      const active = existing.filter((ts) => ts > cutoff);

      if (active.length >= limit) {
        const oldest = active[0] ?? now;
        const resetMs = Math.max(1000, oldest + windowMs - now);
        buckets.delete(key);
        buckets.set(key, active);
        return {
          allowed: false,
          limit,
          remaining: 0,
          resetSeconds: Math.ceil(resetMs / 1000),
        };
      }

      active.push(now);
      buckets.delete(key);
      buckets.set(key, active);
      while (buckets.size > maxKeys) {
        const oldestKey = buckets.keys().next().value;
        if (oldestKey === undefined) break;
        buckets.delete(oldestKey);
      }

      return {
        allowed: true,
        limit,
        remaining: Math.max(0, limit - active.length),
        resetSeconds: Math.ceil(windowMs / 1000),
      };
    },
  };
}

export function redactSecrets(input: string, apiKey?: string): string {
  if (!input) return '';
  let redacted = input
    .replace(/\bAIza[A-Za-z0-9_-]{10,}\b/g, '[REDACTED]')
    .replace(/\bsk-(?:proj-|ant-|or-|live-|test-)?[A-Za-z0-9_-]{10,}\b/g, '[REDACTED]')
    .replace(/\bsk_[A-Za-z0-9_-]{10,}\b/g, '[REDACTED]')
    .replace(/\bgsk_[A-Za-z0-9_-]{10,}\b/g, '[REDACTED]')
    .replace(/\bmistral-[A-Za-z0-9_-]{8,}\b/g, '[REDACTED]')
    .replace(/\bBearer\s+[A-Za-z0-9._:/+=-]{8,}/gi, 'Bearer [REDACTED]');
  const trimmedKey = apiKey?.trim();
  if (trimmedKey && trimmedKey.length >= 6) {
    redacted = redacted.split(trimmedKey).join('[REDACTED]');
  }
  return redacted;
}

function safeUpstreamErrorMessage(raw: unknown, fallback: string, apiKey: string): string {
  const text = typeof raw === 'string' && raw.trim() ? raw.trim().slice(0, 300) : fallback;
  return redactSecrets(text, apiKey);
}

function readHeaderValue(
  headers: Headers | Record<string, string | string[] | undefined>,
  name: string,
): string {
  if (typeof (headers as Headers).get === 'function') {
    return (headers as Headers).get(name) ?? '';
  }
  const lower = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lower) {
      return Array.isArray(v) ? (v[0] ?? '') : (v ?? '');
    }
  }
  return '';
}

/**
 * Enforces Same-Origin protection on `/api/*`.
 * - `/api/health` is public unless an explicit foreign `Origin` is sent.
 * - All other endpoints require a matching `Origin` OR `Sec-Fetch-Site: same-origin`
 *   (when no `Origin` header is present, e.g. same-origin GET requests in browsers).
 */
export function checkApiOrigin(
  headers: Headers | Record<string, string | string[] | undefined>,
  requestUrl: string,
  configuredOrigin?: string,
  pathnameOverride?: string,
): { status: 403; error: string } | null {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(requestUrl);
  } catch {
    return { status: 403, error: 'Diese Herkunft ist nicht erlaubt.' };
  }
  const pathname = pathnameOverride ?? parsedUrl.pathname;
  const origin = readHeaderValue(headers, 'origin').trim();
  const site = readHeaderValue(headers, 'sec-fetch-site').trim().toLowerCase();
  let expected = parsedUrl.origin;
  if (configuredOrigin?.trim()) {
    const trimmed = configuredOrigin.trim();
    try {
      expected = new URL(trimmed).origin;
    } catch {
      expected = trimmed.replace(/\/+$/, '');
    }
  }

  if (pathname === '/api/health') {
    if (origin && origin !== expected && (configuredOrigin || site !== 'same-origin')) {
      return { status: 403, error: 'Diese Herkunft ist nicht erlaubt.' };
    }
    return null;
  }

  if (origin) {
    if (origin === expected) return null;
    if (!configuredOrigin && site === 'same-origin') return null;
    return { status: 403, error: 'Diese Herkunft ist nicht erlaubt.' };
  }

  if (site === 'same-origin') {
    return null;
  }

  return { status: 403, error: 'Diese Herkunft ist nicht erlaubt.' };
}

export function rateLimitHeaders(decision: RateLimitDecision): Record<string, string> {
  return {
    'RateLimit-Limit': String(decision.limit),
    'RateLimit-Remaining': String(decision.remaining),
    'RateLimit-Reset': String(decision.resetSeconds),
    ...(decision.allowed ? {} : { 'Retry-After': String(decision.resetSeconds) }),
  };
}

const SENSITIVE_REDIRECT_HEADERS = [
  'authorization',
  'proxy-authorization',
  'x-api-key',
  'x-goog-api-key',
  'xi-api-key',
  'cookie',
];

export function sanitizeRedirectHeaders(
  headers: HeadersInit | undefined,
  fromUrl: string,
  toUrl: string,
): Headers {
  const next = new Headers(headers);
  try {
    if (new URL(fromUrl).origin !== new URL(toUrl).origin) {
      for (const name of SENSITIVE_REDIRECT_HEADERS) {
        next.delete(name);
      }
    }
  } catch {
    for (const name of SENSITIVE_REDIRECT_HEADERS) {
      next.delete(name);
    }
  }
  return next;
}

export async function fetchPublicWithRedirects(
  rawUrl: string,
  options: PublicFetchOptions = {},
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const { httpsOnly, onRedirect, ...fetchInit } = options;
  let url = rawUrl;
  let requestHeaders = new Headers(fetchInit.headers);
  const signal = fetchInit.signal ?? AbortSignal.timeout(10_000);
  for (let redirects = 0; redirects <= 5; redirects++) {
    if (!isSafeHttpUrl(url)) throw new Error('Invalid public URL');
    if (httpsOnly && !url.startsWith('https://')) throw new Error('HTTPS required');
    const response = await fetchImpl(url, {
      ...fetchInit,
      headers: requestHeaders,
      redirect: 'manual',
      signal,
    });
    const location = response.headers.get('location');
    const method = (fetchInit.method || 'GET').toUpperCase();
    if (method === 'POST' || !location || ![301, 302, 303, 307, 308].includes(response.status)) {
      if (!response.url) {
        try {
          Object.defineProperty(response, 'url', { value: url, configurable: true });
        } catch {
          // Ignore read-only Response.url
        }
      }
      return response;
    }
    await response.body?.cancel();
    const nextUrl = new URL(location, url).href;
    onRedirect?.(nextUrl);
    requestHeaders = sanitizeRedirectHeaders(requestHeaders, url, nextUrl);
    url = nextUrl;
  }
  throw new Error('Too many redirects');
}

function detectCharset(bytes: Uint8Array, contentType?: string | null): string {
  const headerMatch = contentType?.match(/charset\s*=\s*["']?([^"'\s;]+)/i);
  if (headerMatch?.[1]) return headerMatch[1].trim().toLowerCase();
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 1024));
  const xmlMatch = head.match(/<\?xml[^>]+encoding\s*=\s*["']([^"']+)["']/i);
  if (xmlMatch?.[1]) return xmlMatch[1].trim().toLowerCase();
  const metaCharset = head.match(/<meta[^>]+charset\s*=\s*["']?([^"'\s/>;]+)/i);
  if (metaCharset?.[1]) return metaCharset[1].trim().toLowerCase();
  return 'utf-8';
}

export function decodeBytesWithCharset(bytes: Uint8Array, contentType?: string | null): string {
  const charset = detectCharset(bytes, contentType);
  if (charset && charset !== 'utf-8' && charset !== 'utf8') {
    try {
      return new TextDecoder(charset).decode(bytes);
    } catch {
      // Fallback to UTF-8 if charset label is unsupported.
    }
  }
  return new TextDecoder('utf-8').decode(bytes);
}

export async function readPublicTextFromResponse(
  response: Response,
  maxBytes = MAX_RESPONSE_BYTES,
  options: { truncateOnLimit?: boolean } = {},
): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      if (bytes + value.byteLength > maxBytes) {
        if (options.truncateOnLimit) {
          const remaining = maxBytes - bytes;
          if (remaining > 0) {
            chunks.push(value.subarray(0, remaining));
            bytes += remaining;
          }
          break;
        }
        throw new Error('Response exceeds size limit');
      }
      bytes += value.byteLength;
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  const combined = new Uint8Array(bytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return decodeBytesWithCharset(combined, response.headers.get('content-type'));
}

export async function readAudioBytesLimited(
  response: Response,
  maxBytes = MAX_TTS_BYTES,
): Promise<Uint8Array> {
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array(0);
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      if (bytes + value.byteLength > maxBytes) {
        throw new Error('Audio response exceeds size limit');
      }
      bytes += value.byteLength;
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  const combined = new Uint8Array(bytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return combined;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

async function safeParseJson<T extends Record<string, unknown>>(
  resp: Response,
  readText: ApiRuntimeDeps['readPublicText'],
  apiKey?: string,
): Promise<T> {
  const raw = await readText(resp);
  if (!raw.trim()) return {} as T;
  try {
    const parsed = JSON.parse(raw);
    return (parsed && typeof parsed === 'object' ? parsed : {}) as T;
  } catch {
    return {
      error: {
        message: redactSecrets(raw.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200), apiKey),
      },
    } as unknown as T;
  }
}

export function handleDiagnosticsPost(body: Record<string, unknown> | null, enabled: boolean): ApiResult {
  if (!enabled) return { status: 404, body: null, kind: 'empty' };
  if (!body || !isDiagnostic(body.event) || Object.keys(body).length !== 1) {
    return { status: 400, body: null, kind: 'empty' };
  }
  console.info(JSON.stringify({ event: body.event, hour: Math.floor(Date.now() / 3_600_000) }));
  return { status: 204, body: null, kind: 'empty' };
}

export async function runWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const workerCount = Math.max(1, Math.min(limit, items.length));
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIndex < items.length) {
        const current = nextIndex++;
        results[current] = await worker(items[current], current);
      }
    }),
  );
  return results;
}

export interface FeedCacheEntry {
  rawText: string;
  etag?: string;
  lastModified?: string;
  fresh: boolean;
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
    onNotModified?: (normalizedUrl: string) => void;
  } = {},
): Promise<ApiResult> {
  const feeds = Array.isArray(body?.feeds) ? (body.feeds as Array<NewsSource & { etag?: string; lastModified?: string }>) : [];
  if (feeds.length === 0) {
    return { status: 200, body: { articles: [], feedStatuses: [] }, kind: 'json' };
  }

  const limitedFeeds = feeds.slice(0, 20);
  const concurrency = Math.max(1, Math.min(options.concurrency ?? 5, 5));
  const results = await runWithConcurrency(
    limitedFeeds,
    concurrency,
    async (source) => {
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
      const cachedEntry = options.getCachedEntry?.(normalizedUrl);
      if (cachedEntry?.fresh) {
        const articles = parseFeedPayload(cachedEntry.rawText, source).map(slimFeedArticle);
        return {
          sourceId: source.id,
          ok: true,
          count: articles.length,
          etag: cachedEntry.etag,
          lastModified: cachedEntry.lastModified,
          articles,
        };
      }
      const cachedRaw = options.getCachedRaw?.(normalizedUrl);
      if (cachedRaw !== undefined) {
        const articles = parseFeedPayload(cachedRaw, source).map(slimFeedArticle);
        return { sourceId: source.id, ok: true, count: articles.length, articles };
      }
      const cached = options.getCached?.(source);
      if (cached) {
        return { sourceId: source.id, ok: true, count: cached.length, articles: cached };
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5500);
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
        // Issue #260: Manche Verlage (z. B. Les Échos) blockieren unsere eigene
        // Kennung mit 403, antworten aber auf eine Browser-Kennung. Einmal mit
        // Browser-Kennung wiederholen, bevor die Quelle als ausgefallen gilt.
        if (response.status === 403) {
          await response.body?.cancel().catch(() => {});
          response = await deps.fetchPublic(source.url, {
            signal: controller.signal,
            headers: { ...headers, 'User-Agent': BROWSER_RETRY_USER_AGENT },
          });
        }
        if (response.status === 304) {
          await response.body?.cancel();
          options.onNotModified?.(normalizedUrl);
          if (cachedEntry?.rawText !== undefined) {
            const articles = parseFeedPayload(cachedEntry.rawText, source).map(slimFeedArticle);
            return {
              sourceId: source.id,
              ok: true,
              count: articles.length,
              notModified: true,
              etag: response.headers.get('etag') || cachedEntry.etag,
              lastModified: response.headers.get('last-modified') || cachedEntry.lastModified,
              articles,
            };
          }
          return {
            sourceId: source.id,
            ok: true,
            count: 0,
            notModified: true,
            etag: response.headers.get('etag') || ifNoneMatch || undefined,
            lastModified: response.headers.get('last-modified') || ifModifiedSince || undefined,
            articles: [] as NewsArticle[],
          };
        }
        if (!response.ok) {
          await response.body?.cancel();
          return { sourceId: source.id, ok: false, count: 0, articles: [] as NewsArticle[] };
        }
        const rawText = repairTruncatedFeedXml(
          await deps.readPublicText(response, 1_800_000, { truncateOnLimit: true }),
        );
        const etag = response.headers.get('etag')?.trim() || undefined;
        const lastModified = response.headers.get('last-modified')?.trim() || undefined;
        options.onRawFeed?.(normalizedUrl, rawText, { etag, lastModified });
        const articles = parseFeedPayload(rawText, source).map(slimFeedArticle);
        options.onSourceResult?.(source, response, articles);
        return {
          sourceId: source.id,
          ok: true,
          count: articles.length,
          etag,
          lastModified,
          articles,
        };
      } catch {
        return { sourceId: source.id, ok: false, count: 0, articles: [] as NewsArticle[] };
      } finally {
        clearTimeout(timeout);
        options.signal?.removeEventListener('abort', onOuterAbort);
      }
    },
  );

  const allArticles = results.flatMap((r) => r.articles);
  const feedStatuses = results.map(({ sourceId, ok, count, notModified, etag, lastModified }) => ({
    sourceId,
    ok,
    count,
    ...(notModified ? { notModified: true } : {}),
    ...(etag ? { etag } : {}),
    ...(lastModified ? { lastModified } : {}),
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

export async function handleMediaTranscript(targetUrl: string, deps: ApiRuntimeDeps): Promise<ApiResult> {
  if (!targetUrl.startsWith('https://') || !isSafeHttpUrl(targetUrl)) {
    return { status: 400, body: null, kind: 'empty' };
  }
  try {
    const response = await deps.fetchPublic(targetUrl, {
      signal: AbortSignal.timeout(6000),
      httpsOnly: true,
    });
    const type = response.headers.get('content-type') || '';
    const finalUrl = response.url || targetUrl;
    if (
      !response.ok
      || !finalUrl.startsWith('https://')
      || !/^(text\/(vtt|plain)|application\/(x-subrip|octet-stream))(;|$)/i.test(type)
    ) {
      await response.body?.cancel();
      return { status: 502, body: null, kind: 'empty' };
    }
    const text = await deps.readPublicText(response, MAX_TRANSCRIPT_BYTES);
    return {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
      body: text,
      kind: 'text',
    };
  } catch {
    return { status: 502, body: null, kind: 'empty' };
  }
}

export async function handleArticleExtract(
  targetUrl: string,
  articleTitle: string | undefined,
  deps: ApiRuntimeDeps,
): Promise<ApiResult> {
  if (!isSafeHttpUrl(targetUrl)) {
    return { status: 400, headers: { 'Cache-Control': 'no-store' }, body: { error: 'Ungültige Artikel-URL' }, kind: 'json' };
  }
  if (isPublisherOptedOut(targetUrl, deps.optOutDomainsCsv)) {
    return {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
      body: { paragraphs: [], headingIndexes: [], unavailable: true, optOut: true },
      kind: 'json',
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  let optedOut = false;
  try {
    const resp = await deps.fetchPublic(targetUrl, {
      signal: controller.signal,
      onRedirect: (nextUrl) => {
        if (isPublisherOptedOut(nextUrl, deps.optOutDomainsCsv)) {
          optedOut = true;
          throw new Error('PUBLISHER_OPTOUT');
        }
      },
      headers: {
        'User-Agent': OPENNEWS_USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'de-DE,de;q=0.9,en-US;q=0.8,en;q=0.7',
      },
    });
    const finalUrl = resp.url || targetUrl;
    if (optedOut || isPublisherOptedOut(finalUrl, deps.optOutDomainsCsv)) {
      await resp.body?.cancel();
      return {
        status: 200,
        headers: { 'Cache-Control': 'no-store' },
        body: { paragraphs: [], headingIndexes: [], unavailable: true, optOut: true },
        kind: 'json',
      };
    }
    const contentType = resp.headers.get('content-type') || '';
    if (!resp.ok || (contentType && !/^(?:text\/(?:html|plain)|application\/xhtml\+xml)\b/i.test(contentType))) {
      await resp.body?.cancel();
      return {
        status: 200,
        headers: { 'Cache-Control': 'no-store' },
        body: { paragraphs: [], headingIndexes: [], unavailable: true },
        kind: 'json',
      };
    }
    if (hasRobotsNoArchiveOrNoAi(resp.headers, '')) {
      await resp.body?.cancel();
      return {
        status: 200,
        headers: { 'Cache-Control': 'no-store' },
        body: { paragraphs: [], headingIndexes: [], unavailable: true },
        kind: 'json',
      };
    }

    if (deps.extractArticle) {
      const extracted = await deps.extractArticle(resp, finalUrl, articleTitle);
      return {
        status: 200,
        headers: { 'Cache-Control': 'no-store' },
        body: extracted,
        kind: 'json',
      };
    }

    const rawLength = resp.headers.get('content-length');
    const declaredLength = rawLength !== null && /^\d+$/.test(rawLength.trim()) ? Number(rawLength.trim()) : null;
    if (declaredLength !== null && declaredLength > DEFAULT_ARTICLE_MAX_BYTES) {
      await resp.body?.cancel().catch(() => {});
      throw new ArticleExtractHttpError(413, 'Artikel-HTML überschreitet das Größenlimit.');
    }

    let rawHtml: string;
    try {
      rawHtml = await deps.readPublicText(resp, DEFAULT_ARTICLE_MAX_BYTES);
    } catch (err) {
      if (err instanceof Error && /exceeds size limit/i.test(err.message)) {
        throw new ArticleExtractHttpError(413, 'Artikel-HTML überschreitet das Größenlimit.');
      }
      throw err;
    }
    if (hasRobotsNoArchiveOrNoAi(resp.headers, rawHtml)) {
      return {
        status: 200,
        headers: { 'Cache-Control': 'no-store' },
        body: { paragraphs: [], headingIndexes: [], unavailable: true },
        kind: 'json',
      };
    }
    if (hasPaywallMarkup(rawHtml)) {
      return {
        status: 200,
        headers: { 'Cache-Control': 'no-store' },
        body: { paragraphs: [], headingIndexes: [], unavailable: true, blockedWall: true },
        kind: 'json',
      };
    }

    return {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
      body: { paragraphs: [], headingIndexes: [], unavailable: true },
      kind: 'json',
    };
  } catch (err) {
    if (err instanceof ArticleExtractHttpError) {
      return {
        status: err.status,
        headers: {
          'Cache-Control': 'no-store',
          ...(err.retryAfterSeconds ? { 'Retry-After': String(err.retryAfterSeconds) } : {}),
        },
        body: {
          error: err.message,
          paragraphs: [],
          headingIndexes: [],
          unavailable: true,
        },
        kind: 'json',
      };
    }
    if (optedOut) {
      return {
        status: 200,
        headers: { 'Cache-Control': 'no-store' },
        body: { paragraphs: [], headingIndexes: [], unavailable: true, optOut: true },
        kind: 'json',
      };
    }
    return {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
      body: { paragraphs: [], headingIndexes: [], unavailable: true },
      kind: 'json',
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function handleAiProxy(
  body: Record<string, unknown> | null,
  deps: ApiRuntimeDeps,
): Promise<ApiResult> {
  const provider = String(body?.provider || 'google');
  const apiKey = String(body?.apiKey || '').trim();
  const model = typeof body?.model === 'string' ? body.model.trim() : '';
  const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
  const customEndpoint = String(body?.customEndpoint || '').trim();
  const expectJson = body?.expectJson === true;
  const noStore = { 'Cache-Control': 'no-store' };

  if (!prompt || !model) {
    return { status: 400, headers: noStore, body: { error: 'Modell oder Prompt fehlt.' }, kind: 'json' };
  }
  if (prompt.length > MAX_AI_PROMPT_CHARS) {
    return {
      status: 400,
      headers: noStore,
      body: { error: 'Der Prompt überschreitet die maximal erlaubte Länge.' },
      kind: 'json',
    };
  }
  if (model.length > MAX_AI_MODEL_CHARS || !SAFE_MODEL_RE.test(model)) {
    return { status: 400, headers: noStore, body: { error: 'Ungültiger Modellname.' }, kind: 'json' };
  }
  if (!apiKey) {
    return {
      status: 400,
      headers: noStore,
      body: { error: 'Bitte hinterlege deinen API-Key in den Einstellungen.' },
      kind: 'json',
    };
  }
  if (!['google', 'anthropic', 'openai', 'mistral', 'custom'].includes(provider)) {
    return { status: 400, headers: noStore, body: { error: 'Unbekannter KI-Anbieter.' }, kind: 'json' };
  }
  if (provider === 'custom' && (!isSafeHttpUrl(customEndpoint) || new URL(customEndpoint).protocol !== 'https:')) {
    return {
      status: 400,
      headers: noStore,
      body: { error: 'Der eigene KI-Endpunkt benötigt eine öffentliche HTTPS-Adresse.' },
      kind: 'json',
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);

  try {
    if (provider === 'google') {
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      const resp = await deps.fetchPublic(apiUrl, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            ...(expectJson ? { responseMimeType: 'application/json' } : {}),
          },
        }),
      });
      const json = await safeParseJson<{
        error?: { message?: string };
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      }>(resp, deps.readPublicText, apiKey);
      if (!resp.ok) {
        return {
          status: resp.status,
          headers: noStore,
          body: { error: safeUpstreamErrorMessage(json.error?.message, 'Google AI Studio Fehler', apiKey) },
          kind: 'json',
        };
      }
      const text = json.candidates?.[0]?.content?.parts?.find(part => typeof part.text === 'string')?.text || '';
      return {
        status: 200,
        headers: noStore,
        body: { text },
        kind: 'json',
      };
    }

    if (provider === 'anthropic') {
      const resp = await deps.fetchPublic('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model,
          max_tokens: 1024,
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      const json = await safeParseJson<{
        error?: { message?: string };
        content?: Array<{ type?: string; text?: string }>;
      }>(resp, deps.readPublicText, apiKey);
      if (!resp.ok) {
        return {
          status: resp.status,
          headers: noStore,
          body: { error: safeUpstreamErrorMessage(json.error?.message, 'Anthropic Fehler', apiKey) },
          kind: 'json',
        };
      }
      const textBlock = json.content?.find(part => part.type === 'text')?.text ?? json.content?.[0]?.text ?? '';
      return {
        status: 200,
        headers: noStore,
        body: { text: textBlock },
        kind: 'json',
      };
    }

    const endpoint =
      provider === 'openai'
        ? 'https://api.openai.com/v1/chat/completions'
        : provider === 'mistral'
          ? 'https://api.mistral.ai/v1/chat/completions'
          : customEndpoint;

    const openaiPayload: Record<string, unknown> = {
      model,
      messages: [{ role: 'user', content: prompt }],
    };
    if (!isReasoningModel(model)) {
      openaiPayload.temperature = 0.3;
    }
    if (expectJson && (provider === 'openai' || provider === 'mistral')) {
      openaiPayload.response_format = { type: 'json_object' };
    }

    const resp = await deps.fetchPublic(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify(openaiPayload),
    });
    const json = await safeParseJson<{
      error?: { message?: string };
      choices?: Array<{ message?: { content?: string } }>;
    }>(resp, deps.readPublicText, apiKey);
    if (!resp.ok) {
      return {
        status: resp.status,
        headers: noStore,
        body: { error: safeUpstreamErrorMessage(json.error?.message, 'KI-Provider Fehler', apiKey) },
        kind: 'json',
      };
    }
    return {
      status: 200,
      headers: noStore,
      body: { text: json.choices?.[0]?.message?.content || '' },
      kind: 'json',
    };
  } catch {
    return {
      status: 502,
      headers: noStore,
      body: { error: 'Verbindung zum KI-Anbieter fehlgeschlagen' },
      kind: 'json',
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function handleTtsProxy(
  body: Record<string, unknown> | null,
  deps: ApiRuntimeDeps,
): Promise<ApiResult> {
  const provider = String(body?.provider || 'google');
  const apiKey = String(body?.apiKey || '').trim();
  const model = typeof body?.model === 'string' ? body.model.trim() : '';
  const voice = typeof body?.voice === 'string' ? body.voice.trim() : '';
  const stylePrompt = typeof body?.stylePrompt === 'string' ? body.stylePrompt.trim().slice(0, 300) : '';
  const customEndpoint = String(body?.customEndpoint || '').trim();
  const text = typeof body?.text === 'string' ? body.text.replace(/\s+/g, ' ').trim() : '';
  const rawSpeed = Number(body?.speed);
  const speed = Number.isFinite(rawSpeed) ? Math.max(0.75, Math.min(1.6, rawSpeed)) : 1;
  const noStore = { 'Cache-Control': 'no-store' };

  if (!text || text.length > 3000) {
    return {
      status: 400,
      headers: noStore,
      body: { error: 'Der Vorlesetext fehlt oder ist zu lang (max. 3.000 Zeichen).' },
      kind: 'json',
    };
  }
  if (!['google', 'openai', 'elevenlabs', 'custom'].includes(provider)) {
    return { status: 400, headers: noStore, body: { error: 'Unbekannter Vorlese-Anbieter.' }, kind: 'json' };
  }
  if (model && (model.length > 120 || !SAFE_MODEL_RE.test(model))) {
    return { status: 400, headers: noStore, body: { error: 'Ungültiges TTS-Modell.' }, kind: 'json' };
  }
  if (!apiKey && provider !== 'custom') {
    return {
      status: 400,
      headers: noStore,
      body: { error: 'Bitte hinterlege einen API-Key für den gewählten Vorlese-Anbieter.' },
      kind: 'json',
    };
  }
  if (provider === 'custom' && (!isSafeHttpUrl(customEndpoint) || new URL(customEndpoint).protocol !== 'https:')) {
    return {
      status: 400,
      headers: noStore,
      body: { error: 'Der eigene TTS-Endpunkt benötigt eine öffentliche HTTPS-Adresse.' },
      kind: 'json',
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);

  try {
    if (provider === 'google') {
      const targetModel = (model || 'gemini-3.8-flash-lite-tts').replace(/^models\//, '');
      const voiceName = /^[A-Za-z0-9_-]{2,40}$/.test(voice) ? voice : 'Kore';
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent`;
      const promptText = stylePrompt ? `${stylePrompt}\n\n${text}` : text;
      const resp = await deps.fetchPublic(apiUrl, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: promptText }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName } },
            },
          },
        }),
      });
      if (!resp.ok) {
        await resp.body?.cancel();
        const msg =
          resp.status === 401 || resp.status === 403
            ? 'API-Key ungültig oder ohne Berechtigung.'
            : resp.status === 429
              ? 'Anbieter-Kontingent erreicht (429). Bitte später erneut versuchen.'
              : `Google TTS Fehler (${resp.status})`;
        return { status: resp.status, headers: noStore, body: { error: msg }, kind: 'json' };
      }
      const raw = await deps.readPublicText(resp, Math.ceil(MAX_TTS_BYTES * 1.4));
      const parsed = JSON.parse(raw) as {
        candidates?: Array<{ content?: { parts?: Array<{ inlineData?: { data?: string } }> } }>;
      };
      const base64Audio = parsed.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        return {
          status: 502,
          headers: noStore,
          body: { error: 'Google AI Studio hat keine Audiodaten zurückgegeben.' },
          kind: 'json',
        };
      }
      const rawAudioBytes = base64ToUint8Array(base64Audio);
      if (rawAudioBytes.byteLength > MAX_TTS_BYTES) {
        return {
          status: 502,
          headers: noStore,
          body: { error: 'Die erzeugte Audiodatei ist zu groß.' },
          kind: 'json',
        };
      }
      const wavBytes = ensureWavBytes(rawAudioBytes, 24000);
      return {
        status: 200,
        headers: { 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store' },
        body: wavBytes,
        kind: 'bytes',
      };
    }

    if (provider === 'elevenlabs') {
      const safeVoice = /^[A-Za-z0-9_-]{8,64}$/.test(voice) ? voice : '21m00Tcm4TlvDq8ikWAM';
      const resp = await deps.fetchPublic(
        `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(safeVoice)}`,
        {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            Accept: 'audio/mpeg',
            'xi-api-key': apiKey,
          },
          body: JSON.stringify({
            text,
            model_id: model || 'eleven_flash_v2_5',
          }),
        },
      );
      if (!resp.ok) {
        await resp.body?.cancel();
        const msg =
          resp.status === 401 || resp.status === 403
            ? 'API-Key ungültig oder ohne Berechtigung.'
            : resp.status === 429
              ? 'Anbieter-Kontingent erreicht (429). Bitte später erneut versuchen.'
              : `ElevenLabs Fehler (${resp.status})`;
        return {
          status: resp.status,
          headers: noStore,
          body: { error: msg },
          kind: 'json',
        };
      }
      const audio = await readAudioBytesLimited(resp);
      return {
        status: 200,
        headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' },
        body: audio,
        kind: 'bytes',
      };
    }

    if (provider === 'openai') {
      const targetModel = model || 'gpt-audio-1.5';
      const useChatAudio = isOpenAIChatAudioModel(targetModel);
      const endpoint = useChatAudio
        ? 'https://api.openai.com/v1/chat/completions'
        : 'https://api.openai.com/v1/audio/speech';
      const systemInstruction = stylePrompt
        ? `Read the user's text aloud verbatim without adding or omitting words. Style: ${stylePrompt}`
        : 'Read the user\'s text aloud verbatim without adding or omitting anything.';
      const requestBody = useChatAudio
        ? {
            model: targetModel,
            modalities: ['text', 'audio'],
            audio: { voice: voice || 'sage', format: 'mp3' },
            messages: [
              { role: 'system', content: systemInstruction },
              { role: 'user', content: text },
            ],
          }
        : {
            model: targetModel,
            input: text,
            voice: voice || 'sage',
            speed,
            response_format: 'mp3',
          };
      const resp = await deps.fetchPublic(endpoint, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(requestBody),
      });
      if (!resp.ok) {
        await resp.body?.cancel();
        const msg =
          resp.status === 401 || resp.status === 403
            ? 'API-Key ungültig oder ohne Berechtigung.'
            : resp.status === 429
              ? 'Anbieter-Kontingent erreicht (429). Bitte später erneut versuchen.'
              : `TTS-Anbieter Fehler (${resp.status})`;
        return { status: resp.status, headers: noStore, body: { error: msg }, kind: 'json' };
      }
      if (useChatAudio) {
        const raw = await deps.readPublicText(resp, Math.ceil(MAX_TTS_BYTES * 1.4));
        const parsed = JSON.parse(raw) as {
          choices?: Array<{ message?: { audio?: { data?: string } } }>;
        };
        const base64Audio = parsed.choices?.[0]?.message?.audio?.data;
        if (!base64Audio) {
          return {
            status: 502,
            headers: noStore,
            body: { error: 'OpenAI hat keine Audiodaten zurückgegeben.' },
            kind: 'json',
          };
        }
        const rawAudioBytes = base64ToUint8Array(base64Audio.replace(/\s+/g, ''));
        if (rawAudioBytes.byteLength > MAX_TTS_BYTES) {
          return {
            status: 502,
            headers: noStore,
            body: { error: 'Die erzeugte Audiodatei ist zu groß.' },
            kind: 'json',
          };
        }
        return {
          status: 200,
          headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' },
          body: rawAudioBytes,
          kind: 'bytes',
        };
      }
      const contentType = resp.headers.get('content-type') || 'audio/mpeg';
      const audio = await readAudioBytesLimited(resp);
      return {
        status: 200,
        headers: {
          'Content-Type': /^audio\//i.test(contentType) ? contentType : 'audio/mpeg',
          'Cache-Control': 'no-store',
        },
        body: audio,
        kind: 'bytes',
      };
    }

    const endpoint = customEndpoint;
    const targetModel = model || 'kokoro';
    const resp = await deps.fetchPublic(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: targetModel,
        input: text,
        voice: voice || 'alloy',
        speed,
        response_format: 'mp3',
      }),
    });
    if (!resp.ok) {
      await resp.body?.cancel();
      const msg =
        resp.status === 401 || resp.status === 403
          ? 'API-Key ungültig oder ohne Berechtigung.'
          : resp.status === 429
            ? 'Anbieter-Kontingent erreicht (429). Bitte später erneut versuchen.'
            : `TTS-Anbieter Fehler (${resp.status})`;
      return { status: resp.status, headers: noStore, body: { error: msg }, kind: 'json' };
    }
    const contentType = resp.headers.get('content-type') || 'audio/mpeg';
    const audio = await readAudioBytesLimited(resp);
    return {
      status: 200,
      headers: {
        'Content-Type': /^audio\//i.test(contentType) ? contentType : 'audio/mpeg',
        'Cache-Control': 'no-store',
      },
      body: audio,
      kind: 'bytes',
    };
  } catch {
    return {
      status: 502,
      headers: noStore,
      body: { error: 'Sprachausgabe beim Anbieter fehlgeschlagen.' },
      kind: 'json',
    };
  } finally {
    clearTimeout(timeout);
  }
}
