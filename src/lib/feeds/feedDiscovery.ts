import type { FeedFormat } from '../../types/news';

export interface DiscoveredFeedItem {
  name: string;
  url: string;
  format: 'rss' | 'atom' | 'json';
}

export const FALLBACK_FEED_PATHS = ['/feed', '/rss.xml', '/atom.xml', '/feed.json'] as const;

export function normalizeDiscoverUrl(rawQueryInput: string): string | null {
  const rawQuery = rawQueryInput.trim();
  if (!rawQuery) return null;
  const looksLikeUrlOrDomain =
    /^https?:\/\//i.test(rawQuery) || /^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(rawQuery);
  if (!looksLikeUrlOrDomain) return null;
  return /^https?:\/\//i.test(rawQuery) ? rawQuery : `https://${rawQuery}`;
}

export function detectFeedFormat(contentType: string, body: string): 'rss' | 'atom' | 'json' | null {
  const trimmed = body.trimStart().replace(/^<\?xml[^?]*\?>\s*/i, '');
  if (/^<feed[\s>]/i.test(trimmed)) return 'atom';
  if (/^<(rss|rdf:RDF)[\s>]/i.test(trimmed)) return 'rss';
  if (
    (/feed\+json/i.test(contentType) || /"version"\s*:\s*"https?:\/\/jsonfeed\.org\//i.test(trimmed)) &&
    trimmed.startsWith('{')
  ) {
    return 'json';
  }
  if (/xml|rss|atom/i.test(contentType) && /<(rss|feed|rdf:RDF)\b/i.test(trimmed)) {
    return /<feed\b/i.test(trimmed) ? 'atom' : 'rss';
  }
  return null;
}

/**
 * True when a response body plausibly is a feed (RSS/Atom/JSON Feed).
 * Used to distinguish "invalid data" (HTML error page, empty body) from a
 * valid feed that simply has no new items.
 */
export function isFeedPayloadLike(rawText: string, contentType = ''): boolean {
  if (!rawText.trim()) return false;
  if (detectFeedFormat(contentType, rawText)) return true;
  const trimmed = rawText.trimStart();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as { items?: unknown };
      return Array.isArray(parsed?.items);
    } catch {
      return false;
    }
  }
  return /<(item|entry|channel)\b/i.test(rawText);
}

function decodeAttrEntities(value: string): string {
  return value
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
    .trim();
}

function readTagAttr(tag: string, attrName: string): string {
  const re = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const match = tag.match(re);
  return decodeAttrEntities(match?.[1] ?? match?.[2] ?? match?.[3] ?? '');
}

/**
 * Extracts RSS/Atom/JSON alternate links from HTML, resolving relative URLs
 * against the final response URL and matching multi-token rel attributes.
 */
export function extractAlternateFeeds(
  html: string,
  baseUrl: string,
  validateUrl: (url: string) => string | null,
): DiscoveredFeedItem[] {
  let hostLabel = '';
  try {
    hostLabel = new URL(baseUrl).hostname.replace(/^www\./, '');
  } catch {
    hostLabel = 'Feed';
  }

  const found: DiscoveredFeedItem[] = [];
  const linkTags = html.match(/<link\b[^>]*>/gi) ?? [];

  for (const tag of linkTags) {
    const rel = readTagAttr(tag, 'rel').toLowerCase();
    const relTokens = rel.split(/\s+/).filter(Boolean);
    if (!relTokens.includes('alternate')) continue;

    const type = readTagAttr(tag, 'type').toLowerCase();
    if (!type || type.includes('oembed')) continue;
    if (!/(rss|atom|xml|feed\+json|json)/.test(type)) continue;

    const href = readTagAttr(tag, 'href');
    if (!href) continue;

    let resolved: string | null = null;
    try {
      const candidate = new URL(href, baseUrl).toString();
      resolved = validateUrl(candidate);
    } catch {
      continue;
    }
    if (!resolved || found.some(item => item.url === resolved)) continue;

    const title = readTagAttr(tag, 'title') || hostLabel;
    const format: 'rss' | 'atom' | 'json' = type.includes('json')
      ? 'json'
      : type.includes('atom')
        ? 'atom'
        : 'rss';

    found.push({ name: title, url: resolved, format });
  }

  return found.slice(0, 6);
}

/**
 * Resolves a YouTube channel or @handle URL (and optional page HTML) to its public videos XML feed.
 */
export function resolveYouTubeChannelFeed(rawUrl: string, html?: string): DiscoveredFeedItem | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  if (host !== 'youtube.com' && host !== 'm.youtube.com') return null;

  const directMatch = parsed.pathname.match(/^\/channel\/(UC[a-zA-Z0-9_-]{10,})/);
  if (directMatch?.[1]) {
    return {
      name: 'YouTube',
      url: `https://www.youtube.com/feeds/videos.xml?channel_id=${directMatch[1]}`,
      format: 'atom',
    };
  }

  if (!html) return null;
  const canonicalMatch = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']https?:\/\/(?:www\.)?youtube\.com\/channel\/(UC[a-zA-Z0-9_-]{10,})["']/i);
  const jsonIdMatch =
    html.match(/"channelId"\s*:\s*"(UC[a-zA-Z0-9_-]{10,})"/) ??
    html.match(/"externalId"\s*:\s*"(UC[a-zA-Z0-9_-]{10,})"/);
  const channelId = canonicalMatch?.[1] ?? jsonIdMatch?.[1];
  if (!channelId) return null;

  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  const rawTitle = titleMatch?.[1]?.replace(/\s*-\s*YouTube\s*$/i, '').trim();
  const handle = parsed.pathname.match(/^\/(@[^/]+)/)?.[1];

  return {
    name: rawTitle || handle || 'YouTube',
    url: `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`,
    format: 'atom',
  };
}

export function buildFallbackFeedCandidates(
  baseUrl: string,
  validateUrl: (url: string) => string | null,
): string[] {
  let origin: string;
  try {
    origin = new URL(baseUrl).origin;
  } catch {
    return [];
  }
  const out: string[] = [];
  for (const path of FALLBACK_FEED_PATHS) {
    const safe = validateUrl(`${origin}${path}`);
    if (safe && !out.includes(safe)) out.push(safe);
  }
  return out;
}

export function formatToSourceFormat(format: 'rss' | 'atom' | 'json'): FeedFormat {
  return format;
}
