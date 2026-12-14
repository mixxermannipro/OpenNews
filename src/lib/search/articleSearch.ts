import type { NewsArticle, NewsCategory } from '../../types/news';
import { getArticleMedia } from '../reader/articleMedia';
import { isAdvertorial, isPromotionalNoise } from '../feeds/newsFeed';
import { foldSearchText } from './textSearch';

export type ArticleSearchSort = 'relevance' | 'newest';
export type ArticleMatchField = 'title' | 'summary' | 'body' | 'keyword' | 'source' | 'author';

export interface HighlightSegment {
  text: string;
  match: boolean;
}

export interface ArticleSearchHit {
  article: NewsArticle;
  score: number;
  publishedMs: number;
  matchField: ArticleMatchField;
  snippet: string;
  snippetSegments: HighlightSegment[];
}

interface IndexedArticleEntry {
  article: NewsArticle;
  publishedMs: number;
  titleNorm: string;
  titleWords: Set<string>;
  summaryNorm: string;
  summaryWords: Set<string>;
  bodyRaw: string;
  bodyNorm: string;
  bodyWords: Set<string>;
  keywordsRaw: string;
  keywordsNorm: string;
  keywordsWords: Set<string>;
  sourceNorm: string;
  sourceWords: Set<string>;
  authorNorm: string;
  authorWords: Set<string>;
  categoryNorm: string;
  combined: string;
  combinedWords: Set<string>;
  hasMedia: boolean;
  isPromo: boolean;
}

export interface ArticleSearchIndex {
  entries: IndexedArticleEntry[];
}

export interface ArticleSearchOptions {
  sort?: ArticleSearchSort;
  category?: NewsCategory;
  mediaOnly?: boolean;
  nowMs?: number;
  dislikedIds?: readonly string[];
  limit?: number;
}

export function normalizeArticleSearchText(value: string): string {
  return foldSearchText(value)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function splitWordSet(norm: string): Set<string> {
  return new Set(norm ? norm.split(' ').filter(Boolean) : []);
}

function matchesToken(norm: string, words: Set<string>, token: string): boolean {
  if (!norm) return false;
  if (token.length <= 2) return words.has(token);
  if (words.has(token)) return true;
  return norm.includes(token);
}

/**
 * Builds a pre-normalized full-text search index over all feed articles and
 * optional offline-saved full texts so keystroke search runs in a few milliseconds.
 */
export function buildArticleSearchIndex(
  articles: readonly NewsArticle[],
  offlineTextByLink?: Readonly<Record<string, string>>,
): ArticleSearchIndex {
  const entries: IndexedArticleEntry[] = [];
  for (const article of articles) {
    if (isAdvertorial(article)) continue;
    const offlineBody = offlineTextByLink?.[article.link] ?? '';
    const bodyRaw = offlineBody && offlineBody.length > article.paragraphs.join(' ').length
      ? offlineBody
      : article.paragraphs.join(' ');
    const titleNorm = normalizeArticleSearchText(article.title);
    const summaryNorm = normalizeArticleSearchText(article.summary);
    const bodyNorm = normalizeArticleSearchText(bodyRaw);
    const keywordsRaw = article.keywords.join(', ');
    const keywordsNorm = normalizeArticleSearchText(keywordsRaw);
    const sourceNorm = normalizeArticleSearchText(article.sourceName);
    const authorNorm = normalizeArticleSearchText(article.author ?? '');
    const categoryNorm = normalizeArticleSearchText(article.category);
    const combined = `${titleNorm} ${summaryNorm} ${bodyNorm} ${authorNorm} ${sourceNorm} ${categoryNorm} ${keywordsNorm}`.trim();
    const publishedMs = Date.parse(article.publishedAt) || 0;

    entries.push({
      article,
      publishedMs,
      titleNorm,
      titleWords: splitWordSet(titleNorm),
      summaryNorm,
      summaryWords: splitWordSet(summaryNorm),
      bodyRaw,
      bodyNorm,
      bodyWords: splitWordSet(bodyNorm),
      keywordsRaw,
      keywordsNorm,
      keywordsWords: splitWordSet(keywordsNorm),
      sourceNorm,
      sourceWords: splitWordSet(sourceNorm),
      authorNorm,
      authorWords: splitWordSet(authorNorm),
      categoryNorm,
      combined,
      combinedWords: splitWordSet(combined),
      hasMedia: getArticleMedia(article).length > 0,
      isPromo: isPromotionalNoise(article),
    });
  }
  return { entries };
}

function buildFoldMap(raw: string): { folded: string; toRawIndex: number[] } {
  let folded = '';
  const toRawIndex: number[] = [];
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    const mapped = foldSearchText(ch);
    for (let k = 0; k < mapped.length; k++) {
      folded += mapped[k];
      toRawIndex.push(i);
    }
  }
  return { folded, toRawIndex };
}

function findBestMatchRange(raw: string, tokens: readonly string[]): { start: number; end: number } | null {
  if (!raw || tokens.length === 0) return null;
  const { folded, toRawIndex } = buildFoldMap(raw);
  if (!folded) return null;

  for (const token of tokens) {
    if (!token) continue;
    const idx = folded.indexOf(token);
    if (idx >= 0) {
      const rawStart = toRawIndex[idx] ?? 0;
      const rawEnd = (toRawIndex[Math.min(idx + token.length - 1, toRawIndex.length - 1)] ?? rawStart) + 1;
      return { start: rawStart, end: rawEnd };
    }
  }
  return null;
}

/**
 * Splits a text snippet into plain and matched segments for safe React highlighting
 * (umlaut- and case-insensitive, without raw HTML injection).
 */
export function highlightSnippetSegments(text: string, tokens: readonly string[]): HighlightSegment[] {
  const cleanTokens = [...new Set(tokens.filter(t => t.length >= 2))].sort((a, b) => b.length - a.length);
  if (!text || cleanTokens.length === 0) return text ? [{ text, match: false }] : [];

  const { folded, toRawIndex } = buildFoldMap(text);
  const ranges: Array<{ start: number; end: number }> = [];

  for (const token of cleanTokens) {
    let from = 0;
    while (from < folded.length) {
      const idx = folded.indexOf(token, from);
      if (idx < 0) break;
      const start = toRawIndex[idx] ?? 0;
      const end = (toRawIndex[Math.min(idx + token.length - 1, toRawIndex.length - 1)] ?? start) + 1;
      ranges.push({ start, end });
      from = idx + token.length;
    }
  }

  if (ranges.length === 0) return [{ text, match: false }];
  ranges.sort((a, b) => a.start - b.start || b.end - a.end);

  const merged: Array<{ start: number; end: number }> = [];
  for (const range of ranges) {
    const prev = merged[merged.length - 1];
    if (!prev || range.start > prev.end) {
      merged.push({ ...range });
    } else if (range.end > prev.end) {
      prev.end = range.end;
    }
  }

  const segments: HighlightSegment[] = [];
  let cursor = 0;
  for (const { start, end } of merged) {
    if (start > cursor) {
      segments.push({ text: text.slice(cursor, start), match: false });
    }
    if (end > start) {
      segments.push({ text: text.slice(start, end), match: true });
    }
    cursor = Math.max(cursor, end);
  }
  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), match: false });
  }
  return segments;
}

function extractContextSnippet(raw: string, tokens: readonly string[], maxLength = 170): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  if (cleaned.length <= maxLength) return cleaned;

  const match = findBestMatchRange(cleaned, tokens);
  if (!match) return `${cleaned.slice(0, maxLength - 1).trimEnd()}…`;

  const half = Math.floor((maxLength - (match.end - match.start)) / 2);
  let start = Math.max(0, match.start - Math.max(36, half));
  let end = Math.min(cleaned.length, start + maxLength);

  if (start > 0) {
    const spaceAfter = cleaned.indexOf(' ', start);
    if (spaceAfter > start && spaceAfter < match.start) {
      start = spaceAfter + 1;
    }
  }
  if (end < cleaned.length) {
    const spaceBefore = cleaned.lastIndexOf(' ', end);
    if (spaceBefore > match.end) {
      end = spaceBefore;
    }
  }

  const prefix = start > 0 ? '…' : '';
  const suffix = end < cleaned.length ? '…' : '';
  return `${prefix}${cleaned.slice(start, end).trim()}${suffix}`;
}

function resolveSnippetAndField(
  entry: IndexedArticleEntry,
  tokens: readonly string[],
): { matchField: ArticleMatchField; snippet: string } {
  const inBody = tokens.some(t => matchesToken(entry.bodyNorm, entry.bodyWords, t));
  const inSummary = tokens.some(t => matchesToken(entry.summaryNorm, entry.summaryWords, t));
  const inTitle = tokens.some(t => matchesToken(entry.titleNorm, entry.titleWords, t));
  const inKeyword = tokens.some(t => matchesToken(entry.keywordsNorm, entry.keywordsWords, t));
  const inSource = tokens.some(t => matchesToken(entry.sourceNorm, entry.sourceWords, t));
  const inAuthor = tokens.some(t => matchesToken(entry.authorNorm, entry.authorWords, t));

  // Prefer showing the informative context where the term occurs
  if (inTitle && inSummary) {
    return { matchField: 'title', snippet: extractContextSnippet(entry.article.summary, tokens) };
  }
  if (inTitle && inBody) {
    return { matchField: 'title', snippet: extractContextSnippet(entry.bodyRaw, tokens) };
  }
  if (inTitle) {
    return {
      matchField: 'title',
      snippet: extractContextSnippet(entry.article.summary || entry.article.title, tokens),
    };
  }
  if (inSummary) {
    return { matchField: 'summary', snippet: extractContextSnippet(entry.article.summary, tokens) };
  }
  if (inBody) {
    return { matchField: 'body', snippet: extractContextSnippet(entry.bodyRaw, tokens) };
  }
  if (inKeyword) {
    return { matchField: 'keyword', snippet: extractContextSnippet(entry.keywordsRaw, tokens) };
  }
  if (inAuthor && entry.article.author) {
    return { matchField: 'author', snippet: entry.article.author };
  }
  if (inSource) {
    return {
      matchField: 'source',
      snippet: extractContextSnippet(entry.article.summary || entry.article.sourceName, tokens),
    };
  }
  return {
    matchField: 'summary',
    snippet: extractContextSnippet(entry.article.summary || entry.bodyRaw || entry.article.title, tokens),
  };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Executes a fast ranked full-text search over a pre-built ArticleSearchIndex,
 * returning matching articles with highlighted context snippets showing where
 * the query appears.
 */
export function searchIndexedArticles(
  index: ArticleSearchIndex,
  query: string,
  options: ArticleSearchOptions = {},
): ArticleSearchHit[] {
  const normalizedQuery = normalizeArticleSearchText(query);
  if (!normalizedQuery) return [];
  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];

  const {
    sort = 'relevance',
    category = 'Alle',
    mediaOnly = false,
    nowMs = Date.now(),
    dislikedIds = [],
    limit,
  } = options;
  const dislikedSet = new Set(dislikedIds);
  const phraseRe = tokens.length > 1 ? new RegExp(`(?:^|\\s)${escapeRegExp(normalizedQuery)}(?:$|\\s)`) : null;

  const hits: ArticleSearchHit[] = [];

  for (const entry of index.entries) {
    if (dislikedSet.has(entry.article.id)) continue;
    if (category !== 'Alle' && entry.article.category !== category) continue;
    if (mediaOnly && !entry.hasMedia) continue;

    if (!tokens.every(token => matchesToken(entry.combined, entry.combinedWords, token))) continue;

    let score = 0;
    if (phraseRe ? phraseRe.test(entry.titleNorm) : entry.titleWords.has(normalizedQuery)) {
      score += 60;
    } else if (phraseRe && (phraseRe.test(entry.summaryNorm) || phraseRe.test(entry.bodyNorm))) {
      score += 30;
    }

    for (const token of tokens) {
      if (matchesToken(entry.titleNorm, entry.titleWords, token)) score += 28;
      if (matchesToken(entry.sourceNorm, entry.sourceWords, token)) score += 18;
      if (matchesToken(entry.authorNorm, entry.authorWords, token)) score += 14;
      if (matchesToken(entry.keywordsNorm, entry.keywordsWords, token)) score += 14;
      if (matchesToken(entry.summaryNorm, entry.summaryWords, token)) score += 10;
      if (matchesToken(entry.bodyNorm, entry.bodyWords, token)) score += 8;
      if (entry.categoryNorm.includes(token)) score += 6;
    }

    const ageHours = entry.publishedMs > 0 ? Math.max(0, (nowMs - entry.publishedMs) / 3_600_000) : 72;
    score += Math.max(0, 12 - ageHours / 12);
    if (entry.isPromo) score -= 25;

    const { matchField, snippet } = resolveSnippetAndField(entry, tokens);
    hits.push({
      article: entry.article,
      score,
      publishedMs: entry.publishedMs,
      matchField,
      snippet,
      snippetSegments: highlightSnippetSegments(snippet, tokens),
    });
  }

  if (sort === 'newest') {
    hits.sort((a, b) => b.publishedMs - a.publishedMs || b.score - a.score);
  } else {
    hits.sort((a, b) => b.score - a.score || b.publishedMs - a.publishedMs);
  }

  return typeof limit === 'number' && limit > 0 ? hits.slice(0, limit) : hits;
}
