import { isSafeHttpUrl } from './publicHttpUrl.ts';
import {
  hasPaywallMarkup,
  hasRobotsNoArchiveOrNoAi,
  isPublisherOptedOut,
  OPENNEWS_USER_AGENT,
} from './publisherPolicy.ts';
import {
  ArticleExtractHttpError,
  DEFAULT_ARTICLE_MAX_BYTES,
  MAX_TRANSCRIPT_BYTES,
  type ApiResult,
  type ApiRuntimeDeps,
} from './types.ts';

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
      || !/^(text\/(vtt|plain|srt)|application\/(x-subrip|octet-stream|json|srt))(;|$)/i.test(type)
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
