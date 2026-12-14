import type { NewsArticle, NewsCategory } from '../../types/news';
import { distinctArticles } from '../feeds/newsFeed';
import { foldSearchText } from './textSearch';

export type SmartFeedCategory = Exclude<NewsCategory, 'Alle' | 'Für dich'>;

export interface SmartFeed {
  id: string;
  name: string;
  sourceIds: string[];
  categories: SmartFeedCategory[];
  includeKeywords: string[];
  excludeKeywords: string[];
  unreadOnly: boolean;
  breakingOnly: boolean;
  offlineOnly: boolean;
  createdAt: string;
}

export interface SmartFeedEvaluationContext {
  readIds?: ReadonlySet<string> | readonly string[];
  offlineLinks?: ReadonlySet<string> | readonly string[];
  mutedSourceIds?: ReadonlySet<string> | readonly string[];
}

export const SMART_FEEDS_STORAGE_KEY = 'opennews_smart_feeds';
const MAX_SMART_FEEDS = 24;

const VALID_CATEGORIES = new Set<SmartFeedCategory>([
  'Politik', 'Wirtschaft', 'Technologie', 'Wissenschaft', 'Europa', 'Gesellschaft', 'Kultur', 'Sport',
]);

function normalizeKeywordList(items: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const trimmed = raw.trim().slice(0, 60);
    if (!trimmed) continue;
    const key = foldSearchText(trimmed);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
    if (out.length >= 20) break;
  }
  return out;
}

export function parseKeywordInput(input: string): string[] {
  return normalizeKeywordList(input.split(/[,;\n]+/));
}

export function createSmartFeed(draft: {
  id?: string;
  name: string;
  sourceIds?: readonly string[];
  categories?: readonly SmartFeedCategory[];
  includeKeywords?: readonly string[];
  excludeKeywords?: readonly string[];
  unreadOnly?: boolean;
  breakingOnly?: boolean;
  offlineOnly?: boolean;
  createdAt?: string;
}): SmartFeed {
  const name = draft.name.trim().slice(0, 64) || 'Smart-Feed';
  const id = draft.id?.trim() || `sf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  return {
    id,
    name,
    sourceIds: [...new Set((draft.sourceIds ?? []).filter(Boolean))].slice(0, 80),
    categories: [...new Set((draft.categories ?? []).filter(c => VALID_CATEGORIES.has(c)))],
    includeKeywords: normalizeKeywordList(draft.includeKeywords ?? []),
    excludeKeywords: normalizeKeywordList(draft.excludeKeywords ?? []),
    unreadOnly: Boolean(draft.unreadOnly),
    breakingOnly: Boolean(draft.breakingOnly),
    offlineOnly: Boolean(draft.offlineOnly),
    createdAt: draft.createdAt ?? new Date().toISOString(),
  };
}

export function sanitizeSmartFeeds(raw: unknown): SmartFeed[] {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const result: SmartFeed[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    if (typeof rec.id !== 'string' || !rec.id.trim() || typeof rec.name !== 'string' || !rec.name.trim()) continue;
    if (seenIds.has(rec.id)) continue;
    seenIds.add(rec.id);
    result.push(createSmartFeed({
      id: rec.id,
      name: rec.name,
      sourceIds: Array.isArray(rec.sourceIds) ? rec.sourceIds.filter((s): s is string => typeof s === 'string') : [],
      categories: Array.isArray(rec.categories)
        ? rec.categories.filter((c): c is SmartFeedCategory => typeof c === 'string' && VALID_CATEGORIES.has(c as SmartFeedCategory))
        : [],
      includeKeywords: Array.isArray(rec.includeKeywords)
        ? rec.includeKeywords.filter((k): k is string => typeof k === 'string')
        : [],
      excludeKeywords: Array.isArray(rec.excludeKeywords)
        ? rec.excludeKeywords.filter((k): k is string => typeof k === 'string')
        : [],
      unreadOnly: Boolean(rec.unreadOnly),
      breakingOnly: Boolean(rec.breakingOnly),
      offlineOnly: Boolean(rec.offlineOnly),
      createdAt: typeof rec.createdAt === 'string' ? rec.createdAt : new Date(0).toISOString(),
    }));
    if (result.length >= MAX_SMART_FEEDS) break;
  }
  return result;
}

function toSet(input?: ReadonlySet<string> | readonly string[]): ReadonlySet<string> {
  if (!input) return new Set<string>();
  return input instanceof Set ? input : new Set(input);
}

function articleMatchesKeyword(foldedHaystack: string, keyword: string): boolean {
  const folded = foldSearchText(keyword).replace(/[^a-z0-9]+/g, ' ').trim();
  if (!folded) return false;
  return foldedHaystack.includes(folded);
}

/**
 * Evaluates a user-defined Smart-Feed against a list of articles, returning
 * matching articles sorted newest-first without duplicates.
 */
export function evaluateSmartFeed(
  feed: SmartFeed,
  articles: readonly NewsArticle[],
  context: SmartFeedEvaluationContext = {},
): NewsArticle[] {
  const readSet = toSet(context.readIds);
  const offlineSet = toSet(context.offlineLinks);
  const mutedSet = toSet(context.mutedSourceIds);
  const sourceFilter = feed.sourceIds.length > 0 ? new Set(feed.sourceIds) : null;
  const categoryFilter = feed.categories.length > 0 ? new Set(feed.categories) : null;

  const matched = articles.filter(article => {
    if (mutedSet.has(article.sourceId)) return false;
    if (sourceFilter && !sourceFilter.has(article.sourceId)) return false;
    if (categoryFilter && !categoryFilter.has(article.category as SmartFeedCategory)) return false;
    if (feed.unreadOnly && readSet.has(article.id)) return false;
    if (feed.breakingOnly && !article.isBreaking) return false;
    if (feed.offlineOnly && !offlineSet.has(article.link)) return false;

    if (feed.includeKeywords.length > 0 || feed.excludeKeywords.length > 0) {
      const hay = foldSearchText(
        `${article.title} ${article.summary} ${article.paragraphs.join(' ')} ${article.keywords.join(' ')} ${article.sourceName}`,
      ).replace(/[^a-z0-9]+/g, ' ');

      if (feed.excludeKeywords.some(kw => articleMatchesKeyword(hay, kw))) {
        return false;
      }
      if (feed.includeKeywords.length > 0 && !feed.includeKeywords.some(kw => articleMatchesKeyword(hay, kw))) {
        return false;
      }
    }

    return true;
  });

  return distinctArticles(
    [...matched].sort((a, b) => (Date.parse(b.publishedAt) || 0) - (Date.parse(a.publishedAt) || 0)),
  );
}
