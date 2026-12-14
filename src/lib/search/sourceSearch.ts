import type { AppLanguage, NewsCategory, NewsSource } from '../../types/news';
import {
  CATEGORY_SEARCH_SYNONYMS,
  consonantSkeleton,
  damerauLevenshtein,
  foldToLatin,
  hasNonLatinLetters,
  LANGUAGE_ALIASES,
  REGION_ALIASES,
  typoBudget,
} from './textTransliteration.ts';

export type SourceTypeFilter = 'all' | 'news' | 'podcast' | 'custom';

export interface SourceSearchFilters {
  query?: string;
  language?: 'all' | AppLanguage;
  category?: 'all' | Exclude<NewsCategory, 'Alle' | 'Für dich'>;
  type?: SourceTypeFilter;
  onlySubscribed?: boolean;
  locale?: string;
}

/**
 * Normalizes text for Unicode-, accent-, umlaut- and transliteration-aware search.
 * Maps e.g. "Süddeutsche" -> "suddeutsche" and transliterates Cyrillic/Greek/Arabic to Latin.
 */
export function normalizeSearchText(input: string): string {
  return foldToLatin(input)
    .replace(/[^\p{L}\p{N}.]+/gu, ' ')
    .trim();
}

function foldGermanDigraphs(normalized: string): string {
  return normalized
    .replace(/ae/g, 'a')
    .replace(/oe/g, 'o')
    .replace(/ue/g, 'u');
}

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return url.toLowerCase();
  }
}

function categorySearchTerms(category: NewsSource['category']): string {
  return CATEGORY_SEARCH_SYNONYMS[category] ?? normalizeSearchText(category);
}

function fuzzyWordMatch(token: string, words: readonly string[]): number {
  const budget = typoBudget(token.length);
  if (budget <= 0 || token.length < 4) return 0;
  let best = 0;
  for (const word of words) {
    if (word.length < 4) continue;
    const effective = word.length <= 5 ? Math.min(budget, 1) : budget;
    const dist = damerauLevenshtein(token, word, effective);
    if (dist <= effective && dist < Math.min(token.length, word.length) - 1) {
      best = Math.max(best, 56 - dist * 10);
    }
  }
  return best;
}

export function scoreSourceMatch(source: NewsSource, rawQuery: string): number {
  const normalizedQuery = normalizeSearchText(rawQuery);
  if (!normalizedQuery) return 1;
  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  if (!tokens.length) return 1;

  const nonLatinQuery = hasNonLatinLetters(rawQuery);
  const name = normalizeSearchText(source.name);
  const nameFolded = foldGermanDigraphs(name);
  const nameWords = nameFolded.split(/\s+/).filter(Boolean);
  const aliases = (source.aliases ?? []).map((alias) => normalizeSearchText(alias)).filter(Boolean);
  const aliasesFolded = aliases.map(foldGermanDigraphs);
  const aliasWords = aliasesFolded.flatMap((alias) => alias.split(/\s+/).filter(Boolean));
  const shortCode = normalizeSearchText(source.shortCode);
  const domain = extractDomain(source.url);
  const description = normalizeSearchText(source.description);
  const descriptionFolded = foldGermanDigraphs(description);
  const categories = categorySearchTerms(source.category);
  const langTerms = normalizeSearchText((LANGUAGE_ALIASES[source.language] ?? [source.language]).join(' '));
  const regionTerms = source.region
    ? normalizeSearchText((REGION_ALIASES[source.region] ?? [source.region]).join(' '))
    : '';
  const tags = source.tags ? normalizeSearchText(source.tags.join(' ')) : '';
  const format = source.format.toLowerCase();

  let totalScore = 0;

  for (const token of tokens) {
    const foldedToken = foldGermanDigraphs(token);
    let tokenScore = 0;

    if (name === token || nameFolded === foldedToken) {
      tokenScore = 120;
    } else if (aliases.includes(token) || aliasesFolded.includes(foldedToken)) {
      tokenScore = 110;
    } else if (name.startsWith(token) || nameFolded.startsWith(foldedToken)) {
      tokenScore = 90;
    } else if (aliases.some(a => a.startsWith(token)) || aliasesFolded.some(a => a.startsWith(foldedToken))) {
      tokenScore = 86;
    } else if (nameWords.some(word => word.startsWith(token) || word.startsWith(foldedToken))) {
      tokenScore = 76;
    } else if (aliasWords.some(word => word.startsWith(token) || word.startsWith(foldedToken))) {
      tokenScore = 74;
    } else if (nonLatinQuery) {
      const tokenSkel = consonantSkeleton(foldedToken);
      if (
        tokenSkel.length >= 2 &&
        [...nameWords, ...aliasWords].some(w => {
          const skel = consonantSkeleton(w);
          return skel === tokenSkel || (tokenSkel.length >= 3 && skel.startsWith(tokenSkel));
        })
      ) {
        tokenScore = 72;
      }
    }

    if (tokenScore === 0) {
      if (name.includes(token) || nameFolded.includes(foldedToken)) {
        tokenScore = 62;
      } else if (aliases.some(a => a.includes(token)) || aliasesFolded.some(a => a.includes(foldedToken))) {
        tokenScore = 60;
      } else if (shortCode === token) {
        tokenScore = 60;
      } else if (domain.includes(token)) {
        tokenScore = 54;
      } else if (categories.includes(token) || categories.includes(foldedToken)) {
        tokenScore = 44;
      } else if (langTerms.split(' ').some(w => w === token || w.startsWith(token))) {
        tokenScore = 40;
      } else if (regionTerms && regionTerms.split(' ').some(w => w === token || w.startsWith(token))) {
        tokenScore = 38;
      } else if (tags.includes(token) || tags.includes(foldedToken)) {
        tokenScore = 34;
      } else if (description.includes(token) || descriptionFolded.includes(foldedToken)) {
        tokenScore = 24;
      } else if (format === token || (token === 'video' && (format === 'podcast' || tags.includes('video')))) {
        tokenScore = 20;
      } else {
        tokenScore = Math.max(fuzzyWordMatch(foldedToken, nameWords), fuzzyWordMatch(foldedToken, aliasWords));
      }
    }

    if (tokenScore === 0) return 0;
    totalScore += tokenScore;
  }

  if (source.recommended) totalScore += 6;
  if (source.subscribed) totalScore += 3;
  return totalScore;
}

export function searchAndFilterSources(
  sources: NewsSource[],
  filters: SourceSearchFilters = {},
): NewsSource[] {
  const {
    query = '',
    language = 'all',
    category = 'all',
    type = 'all',
    onlySubscribed = false,
    locale = 'de',
  } = filters;

  const trimmed = query.trim();
  const candidates: Array<{ source: NewsSource; score: number }> = [];

  for (const source of sources) {
    if (onlySubscribed && !source.subscribed) continue;
    if (language !== 'all' && source.language !== language) continue;
    if (category !== 'all' && source.category !== category) continue;
    if (type === 'custom' && !source.isCustom) continue;
    if (type === 'podcast' && source.format !== 'podcast' && !source.tags?.includes('video')) continue;
    if (type === 'news' && source.format === 'podcast') continue;

    const score = trimmed ? scoreSourceMatch(source, trimmed) : 1;
    if (score > 0) {
      candidates.push({ source, score });
    }
  }

  candidates.sort((a, b) => {
    if (trimmed && b.score !== a.score) return b.score - a.score;
    if (!trimmed) {
      if (a.source.subscribed !== b.source.subscribed) return a.source.subscribed ? -1 : 1;
      if (Boolean(a.source.recommended) !== Boolean(b.source.recommended)) {
        return a.source.recommended ? -1 : 1;
      }
    }
    return a.source.name.localeCompare(b.source.name, locale, { sensitivity: 'base', numeric: true });
  });

  return candidates.map(entry => entry.source);
}
