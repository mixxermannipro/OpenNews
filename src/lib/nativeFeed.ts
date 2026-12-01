import { CapacitorHttp } from '@capacitor/core';
import type { FeedResult, NewsArticle, NewsSource } from '../types/news';
import { parseFeedPayload, repairTruncatedFeedXml } from './rssParser';
import { isSafeHttpUrl } from './publicHttpUrl';
import { hasPaywallMarkup, hasRobotsNoArchiveOrNoAi, isPublisherOptedOut } from './publisherPolicy';

type FeedFormat = 'rss' | 'atom' | 'json';
type DiscoveredFeed = { name: string; url: string; format: FeedFormat };

const NATIVE_FEED_TRUNCATE_CHARS = 1_800_000;
const nativeFeedValidators = new Map<string, { etag?: string; lastModified?: string; rawText: string }>();

export function publicHttpUrl(value: string): string | null {
  if (!isSafeHttpUrl(value)) return null;
  const url = new URL(value);
  url.hash = '';
  return url.toString();
}

export interface NativeHttpResponse {
  status: number;
  text: string;
  headers: Record<string, string>;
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
  if (response.status < 200 || response.status >= 300) throw new Error(`HTTP ${response.status}`);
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
        onResult?.({ sourceId: source.id, ok: true, count: articles.length });
      } catch {
        if (!signal.aborted) onResult?.(failure);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(5, sources.length) }, worker));
}

/** Discover a site's public RSS/Atom/JSON links without an Express backend. */
export async function discoverNativeFeeds(query: string): Promise<DiscoveredFeed[]> {
  const input = query.trim();
  if (!/^https?:\/\//i.test(input) && !/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(input)) return [];
  const url = publicHttpUrl(/^https?:\/\//i.test(input) ? input : `https://${input}`);
  if (!url) return [];
  const text = await getNativeText(url);
  const domain = new URL(url).hostname.replace(/^www\./, '');
  const xml = text.trimStart().replace(/^<\?xml[^?]*\?>\s*/i, '');
  const format: FeedFormat | undefined = /^<feed[\s>]/i.test(xml) ? 'atom'
    : /^<(rss|rdf:RDF)[\s>]/i.test(xml) ? 'rss'
    : /"version"\s*:\s*"https?:\/\/jsonfeed\.org\//i.test(xml) && xml.startsWith('{') ? 'json'
    : undefined;
  if (format) return [{ name: domain, url, format }];
  const document = new DOMParser().parseFromString(text, 'text/html');
  const found: DiscoveredFeed[] = [];
  for (const link of [...document.querySelectorAll('link[rel~="alternate"][href]')]) {
    const type = (link.getAttribute('type') || '').toLowerCase();
    if (!/(rss|atom|xml|feed\+json|json)/.test(type)) continue;
    const href = link.getAttribute('href');
    if (!href) continue;
    let resolved: string | null;
    try {
      resolved = publicHttpUrl(new URL(href, url).toString());
    } catch {
      continue;
    }
    if (!resolved || found.some(item => item.url === resolved)) continue;
    found.push({
      name: link.getAttribute('title') || domain,
      url: resolved,
      format: type.includes('json') ? 'json' : type.includes('atom') ? 'atom' : 'rss',
    });
  }
  return found.slice(0, 6);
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
  const { extractArticle, preStripHtml } = await import('./articleExtraction');
  const cleanHtml = preStripHtml(rawHtml);
  const extracted = extractArticle(new DOMParser().parseFromString(cleanHtml, 'text/html'), target, articleTitle);
  return extracted.paragraphs.length > 0 ? extracted : { ...extracted, unavailable: true };
}
