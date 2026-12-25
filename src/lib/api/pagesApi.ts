import type { NewsArticle, NewsSource } from '../../types/news.ts';
import {
  checkApiOrigin,
  createSlidingWindowLimiter,
  fetchPublicWithRedirects,
  handleAiProxy,
  handleArticleExtract,
  handleDiagnosticsPost,
  handleFeedsDiscover,
  handleFeedsFetch,
  handleMediaTranscript,
  handleTtsProxy,
  MAX_JSON_BODY_BYTES,
  MAX_RESPONSE_BYTES,
  RATE_LIMIT_AI,
  RATE_LIMIT_FALLBACK_AI,
  RATE_LIMIT_FALLBACK_FEED_FORCE,
  RATE_LIMIT_FALLBACK_GENERAL,
  RATE_LIMIT_FALLBACK_TTS,
  RATE_LIMIT_FEED_FORCE,
  RATE_LIMIT_GENERAL,
  RATE_LIMIT_TTS,
  rateLimitHeaders,
  readPublicTextFromResponse,
  type ApiResult,
  type ApiRuntimeDeps,
  type ExtractedArticlePayload,
  type RateLimitDecision,
  type RateLimiter,
} from './index.ts';

export type { ExtractedArticlePayload } from './index.ts';

export interface CloudflareRateLimitBinding {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface PagesApiEnv {
  OPENNEWS_DIAGNOSTICS?: string;
  OPENNEWS_ORIGIN?: string;
  OPENNEWS_OPTOUT_DOMAINS?: string;
  OPENNEWS_TRUST_XFF?: string;
  RATE_LIMIT_API?: CloudflareRateLimitBinding;
  RATE_LIMIT_AI?: CloudflareRateLimitBinding;
  RATE_LIMIT_TTS?: CloudflareRateLimitBinding;
  RATE_LIMIT_FEED_FORCE?: CloudflareRateLimitBinding;
}

export interface PagesApiDeps {
  fetchImpl?: typeof fetch;
  extractArticle?: (
    response: Response,
    finalUrl: string,
    articleTitle?: string,
  ) => Promise<ExtractedArticlePayload>;
  parseFeed?: (rawText: string, source: NewsSource) => NewsArticle[];
  rateLimiters?: {
    general?: RateLimiter;
    ai?: RateLimiter;
    tts?: RateLimiter;
    feedForce?: RateLimiter;
  };
  disableRateLimit?: boolean;
}

const RATE_LIMIT_BINDING_NAMES = [
  'RATE_LIMIT_API',
  'RATE_LIMIT_AI',
  'RATE_LIMIT_TTS',
  'RATE_LIMIT_FEED_FORCE',
] as const;

let defaultGeneralLimiter = createSlidingWindowLimiter(RATE_LIMIT_FALLBACK_GENERAL);
let defaultAiLimiter = createSlidingWindowLimiter(RATE_LIMIT_FALLBACK_AI);
let defaultTtsLimiter = createSlidingWindowLimiter(RATE_LIMIT_FALLBACK_TTS);
let defaultFeedForceLimiter = createSlidingWindowLimiter(RATE_LIMIT_FALLBACK_FEED_FORCE);
let warnedMissingRateLimitBindings = false;

export function getRateLimitBindingStatus(env: PagesApiEnv): {
  mode: 'bindings' | 'partial-fallback' | 'memory-fallback';
  fallbackActive: boolean;
  missingBindings: string[];
} {
  const missingBindings = RATE_LIMIT_BINDING_NAMES.filter((name) => !env[name]);
  const mode =
    missingBindings.length === 0
      ? 'bindings'
      : missingBindings.length === RATE_LIMIT_BINDING_NAMES.length
        ? 'memory-fallback'
        : 'partial-fallback';
  return {
    mode,
    fallbackActive: missingBindings.length > 0,
    missingBindings: [...missingBindings],
  };
}

export function resetRateLimitStateForTests(): void {
  warnedMissingRateLimitBindings = false;
  defaultGeneralLimiter = createSlidingWindowLimiter(RATE_LIMIT_FALLBACK_GENERAL);
  defaultAiLimiter = createSlidingWindowLimiter(RATE_LIMIT_FALLBACK_AI);
  defaultTtsLimiter = createSlidingWindowLimiter(RATE_LIMIT_FALLBACK_TTS);
  defaultFeedForceLimiter = createSlidingWindowLimiter(RATE_LIMIT_FALLBACK_FEED_FORCE);
}

interface PagesFeedCacheEntry {
  articles: NewsArticle[];
  sourceId: string;
  sourceName: string;
  sourceShortCode: string;
  sourceColor: string;
  sourceCategory: NewsSource['category'];
  fetchedAt: number;
  etag?: string;
  lastModified?: string;
}

const PAGES_FEED_CACHE_TTL_MS = 3 * 60_000;
const MAX_PAGES_FEED_CACHE_ENTRIES = 120;
const pagesFeedCache = new Map<string, PagesFeedCacheEntry>();

function touchPagesFeedCache(key: string, entry: PagesFeedCacheEntry): void {
  if (pagesFeedCache.has(key)) pagesFeedCache.delete(key);
  pagesFeedCache.set(key, entry);
  while (pagesFeedCache.size > MAX_PAGES_FEED_CACHE_ENTRIES) {
    const oldest = pagesFeedCache.keys().next().value;
    if (oldest !== undefined) pagesFeedCache.delete(oldest);
    else break;
  }
}

export function clearPagesFeedCache(): void {
  pagesFeedCache.clear();
}

function jsonResponse(data: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  });
}

export function toResponse(result: ApiResult, extraHeaders?: Record<string, string>): Response {
  const headers = { ...extraHeaders, ...result.headers };
  if (result.kind === 'empty') {
    return new Response(null, { status: result.status, headers });
  }
  if (result.kind === 'text') {
    return new Response(String(result.body ?? ''), {
      status: result.status,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        ...headers,
      },
    });
  }
  if (result.kind === 'bytes') {
    const bytes = result.body instanceof Uint8Array ? result.body : new Uint8Array(0);
    return new Response(bytes.slice().buffer, {
      status: result.status,
      headers: {
        'X-Content-Type-Options': 'nosniff',
        ...headers,
      },
    });
  }
  return jsonResponse(result.body, result.status, headers);
}

type JsonBodyResult =
  | { ok: true; value: Record<string, unknown> }
  | { ok: false; status: 400 | 413; error: string };

async function readJsonBody(request: Request, maxBytes = MAX_JSON_BODY_BYTES): Promise<JsonBodyResult> {
  const rawLength = request.headers.get('content-length');
  const declaredLength = rawLength !== null && /^\d+$/.test(rawLength.trim()) ? Number(rawLength.trim()) : null;
  if (declaredLength !== null && declaredLength > maxBytes) {
    await request.body?.cancel().catch(() => {});
    return { ok: false, status: 413, error: 'Anfrage ist zu groß.' };
  }

  let bytes: Uint8Array;
  try {
    if (request.body) {
      const reader = request.body.getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!value) continue;
          if (total + value.byteLength > maxBytes) {
            await reader.cancel().catch(() => {});
            return { ok: false, status: 413, error: 'Anfrage ist zu groß.' };
          }
          total += value.byteLength;
          chunks.push(value);
        }
      } finally {
        reader.releaseLock();
      }
      bytes = new Uint8Array(total);
      let offset = 0;
      for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.byteLength;
      }
    } else {
      const buf = await request.arrayBuffer();
      if (buf.byteLength > maxBytes) {
        return { ok: false, status: 413, error: 'Anfrage ist zu groß.' };
      }
      bytes = new Uint8Array(buf);
    }
  } catch {
    return { ok: false, status: 400, error: 'Ungültige JSON-Anfrage.' };
  }

  try {
    const raw = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, status: 400, error: 'Ungültige JSON-Anfrage.' };
    }
    return { ok: true, value: parsed as Record<string, unknown> };
  } catch {
    return { ok: false, status: 400, error: 'Ungültige JSON-Anfrage.' };
  }
}

function resolveClientKey(request: Request, trustXff = false): string {
  const cfIp = request.headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;
  if (trustXff) {
    const xff = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
    if (xff) return xff;
  }
  return 'anonymous';
}

async function enforceLimit(
  binding: CloudflareRateLimitBinding | undefined,
  fallback: RateLimiter,
  key: string,
  spec: { limit: number; windowMs: number },
  errorMessage: string,
): Promise<{ response?: Response; headers: Record<string, string> }> {
  let decision: RateLimitDecision;
  if (binding) {
    const res = await binding.limit({ key });
    decision = {
      allowed: res.success,
      limit: spec.limit,
      remaining: res.success ? Math.max(0, spec.limit - 1) : 0,
      resetSeconds: Math.ceil(spec.windowMs / 1000),
    };
  } else {
    decision = await fallback.check(key);
  }
  const headers = rateLimitHeaders(decision);
  if (!decision.allowed) {
    return {
      response: jsonResponse({ error: errorMessage }, 429, headers),
      headers,
    };
  }
  return { headers };
}

/**
 * Handles all `/api/*` requests for OpenNews on Cloudflare Pages Functions.
 */
export async function handlePagesApiRequest(
  request: Request,
  env: PagesApiEnv = {},
  deps: PagesApiDeps = {},
): Promise<Response> {
  const originError = checkApiOrigin(request.headers, request.url, env.OPENNEWS_ORIGIN);
  if (originError) {
    return jsonResponse({ error: originError.error }, 403);
  }

  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();
  const bindingStatus = getRateLimitBindingStatus(env);

  if (!deps.disableRateLimit && !deps.rateLimiters && bindingStatus.fallbackActive && !warnedMissingRateLimitBindings) {
    warnedMissingRateLimitBindings = true;
    console.warn(
      `[OpenNews] Cloudflare Rate-Limit-Bindings fehlen (${bindingStatus.missingBindings.join(', ')}). Strenger In-Memory-Fallback pro Isolate aktiv.`,
    );
  }

  if (path === '/api/health' && method === 'GET') {
    return jsonResponse({
      ok: true,
      service: 'OpenNews',
      runtime: 'cloudflare-pages',
      rateLimit: {
        mode: bindingStatus.mode,
        fallbackActive: bindingStatus.fallbackActive,
        missingBindings: bindingStatus.missingBindings,
      },
    });
  }

  let limitHeaders: Record<string, string> = {};
  const clientKey = resolveClientKey(request, env.OPENNEWS_TRUST_XFF === '1');
  if (!deps.disableRateLimit) {
    const generalResult = await enforceLimit(
      env.RATE_LIMIT_API,
      deps.rateLimiters?.general ?? defaultGeneralLimiter,
      `api:${clientKey}`,
      env.RATE_LIMIT_API ? RATE_LIMIT_GENERAL : RATE_LIMIT_FALLBACK_GENERAL,
      'Zu viele Anfragen. Bitte versuche es gleich erneut.',
    );
    if (generalResult.response) return generalResult.response;
    limitHeaders = generalResult.headers;

    if (path === '/api/ai/proxy' && method === 'POST') {
      const aiResult = await enforceLimit(
        env.RATE_LIMIT_AI,
        deps.rateLimiters?.ai ?? defaultAiLimiter,
        `ai:${clientKey}`,
        env.RATE_LIMIT_AI ? RATE_LIMIT_AI : RATE_LIMIT_FALLBACK_AI,
        'Zu viele KI-Anfragen. Bitte versuche es gleich erneut.',
      );
      if (aiResult.response) return aiResult.response;
      limitHeaders = aiResult.headers;
    }

    if (path === '/api/tts/proxy' && method === 'POST') {
      const ttsResult = await enforceLimit(
        env.RATE_LIMIT_TTS,
        deps.rateLimiters?.tts ?? defaultTtsLimiter,
        `tts:${clientKey}`,
        env.RATE_LIMIT_TTS ? RATE_LIMIT_TTS : RATE_LIMIT_FALLBACK_TTS,
        'Zu viele Vorlese-Anfragen. Bitte versuche es gleich erneut.',
      );
      if (ttsResult.response) return ttsResult.response;
      limitHeaders = ttsResult.headers;
    }
  }

  const fetchImpl = deps.fetchImpl ?? fetch;
  const runtimeDeps: ApiRuntimeDeps = {
    fetchPublic: (target, init) => fetchPublicWithRedirects(target, init, fetchImpl),
    readPublicText: (resp, maxBytes = MAX_RESPONSE_BYTES, opts) =>
      readPublicTextFromResponse(resp, maxBytes, opts),
    extractArticle: deps.extractArticle,
    diagnosticsEnabled: env.OPENNEWS_DIAGNOSTICS === '1',
    optOutDomainsCsv: env.OPENNEWS_OPTOUT_DOMAINS,
  };

  if (path === '/api/diagnostics' && method === 'GET') {
    return jsonResponse(
      { enabled: env.OPENNEWS_DIAGNOSTICS === '1' },
      200,
      { 'Cache-Control': 'no-store', ...limitHeaders },
    );
  }

  if (path === '/api/diagnostics' && method === 'POST') {
    const parsed = await readJsonBody(request);
    if (!parsed.ok) return jsonResponse({ error: parsed.error }, parsed.status, limitHeaders);
    return toResponse(handleDiagnosticsPost(parsed.value, env.OPENNEWS_DIAGNOSTICS === '1'), limitHeaders);
  }

  if (path === '/api/feeds/fetch' && method === 'POST') {
    const parsed = await readJsonBody(request);
    if (!parsed.ok) return jsonResponse({ error: parsed.error }, parsed.status, limitHeaders);
    const forceRefresh = parsed.value.force === true;
    if (forceRefresh && !deps.disableRateLimit) {
      const forceResult = await enforceLimit(
        env.RATE_LIMIT_FEED_FORCE,
        deps.rateLimiters?.feedForce ?? defaultFeedForceLimiter,
        `feed-force:${clientKey}`,
        env.RATE_LIMIT_FEED_FORCE ? RATE_LIMIT_FEED_FORCE : RATE_LIMIT_FALLBACK_FEED_FORCE,
        'Zu viele erzwungene Feed-Aktualisierungen. Bitte versuche es gleich erneut.',
      );
      if (forceResult.response) return forceResult.response;
      limitHeaders = forceResult.headers;
    }
    const now = Date.now();
    return toResponse(
      await handleFeedsFetch(parsed.value, runtimeDeps, {
        signal: request.signal,
        parseFeed: deps.parseFeed,
        getCachedEntry: (normalizedUrl) => {
          const cached = pagesFeedCache.get(normalizedUrl);
          if (!cached) return undefined;
          return {
            articles: cached.articles,
            sourceId: cached.sourceId,
            sourceName: cached.sourceName,
            sourceShortCode: cached.sourceShortCode,
            sourceColor: cached.sourceColor,
            sourceCategory: cached.sourceCategory,
            etag: cached.etag,
            lastModified: cached.lastModified,
            fresh: !forceRefresh && now - cached.fetchedAt < PAGES_FEED_CACHE_TTL_MS,
            fetchedAt: cached.fetchedAt,
          };
        },
        onParsedFeed: (normalizedUrl, articles, source, validators) => {
          touchPagesFeedCache(normalizedUrl, {
            articles,
            sourceId: source.id,
            sourceName: source.name,
            sourceShortCode: source.shortCode,
            sourceColor: source.accentColor,
            sourceCategory: source.category,
            fetchedAt: Date.now(),
            etag: validators?.etag,
            lastModified: validators?.lastModified,
          });
        },
        onNotModified: (normalizedUrl, validators) => {
          const existing = pagesFeedCache.get(normalizedUrl);
          if (existing) {
            touchPagesFeedCache(normalizedUrl, {
              ...existing,
              fetchedAt: Date.now(),
              etag: validators?.etag ?? existing.etag,
              lastModified: validators?.lastModified ?? existing.lastModified,
            });
          }
        },
      }),
      limitHeaders,
    );
  }

  if (path === '/api/feeds/discover' && method === 'GET') {
    return toResponse(await handleFeedsDiscover(String(url.searchParams.get('q') || ''), runtimeDeps), limitHeaders);
  }

  if (path === '/api/media/transcript' && method === 'GET') {
    return toResponse(await handleMediaTranscript(url.searchParams.get('url') || '', runtimeDeps), limitHeaders);
  }

  if (path === '/api/article/extract' && method === 'GET') {
    const targetUrl = String(url.searchParams.get('url') || '');
    const articleTitle = String(url.searchParams.get('title') || '').trim().slice(0, 300) || undefined;
    return toResponse(await handleArticleExtract(targetUrl, articleTitle, runtimeDeps), limitHeaders);
  }

  if (path === '/api/ai/proxy' && method === 'POST') {
    const parsed = await readJsonBody(request);
    if (!parsed.ok) return jsonResponse({ error: parsed.error }, parsed.status, limitHeaders);
    return toResponse(await handleAiProxy(parsed.value, runtimeDeps), limitHeaders);
  }

  if (path === '/api/tts/proxy' && method === 'POST') {
    const parsed = await readJsonBody(request);
    if (!parsed.ok) return jsonResponse({ error: parsed.error }, parsed.status, limitHeaders);
    return toResponse(await handleTtsProxy(parsed.value, runtimeDeps), limitHeaders);
  }

  return jsonResponse({ error: 'Not found' }, 404, { 'Cache-Control': 'no-store', ...limitHeaders });
}
