import type { AppLanguage, NewsArticle, NewsSource } from '../../types/news';
import { isLikelyPaywalledArticle } from '../api/publisherPolicy';

export interface PerspectiveItem {
  article: NewsArticle;
  region?: string;
  language?: AppLanguage;
  isPaywalled: boolean;
  isCurrent: boolean;
  focusTerms: string[];
}

export interface PerspectiveComparison {
  sourceCount: number;
  freeCount: number;
  paywalledCount: number;
  regions: string[];
  languages: AppLanguage[];
  items: PerspectiveItem[];
}

const STOPWORDS = new Set([
  // DE
  'aber', 'alle', 'allem', 'allen', 'aller', 'alles', 'also', 'auch', 'auf', 'aus', 'bei', 'beim',
  'bis', 'damit', 'dann', 'das', 'dass', 'dem', 'den', 'der', 'des', 'dessen', 'die', 'dies',
  'diese', 'diesem', 'diesen', 'dieser', 'dieses', 'doch', 'durch', 'eine', 'einem', 'einen',
  'einer', 'eines', 'erst', 'etwa', 'für', 'gegen', 'gibt', 'habe', 'haben', 'hat', 'hatte',
  'hier', 'hinter', 'ihre', 'ihrem', 'ihren', 'ihrer', 'ihres', 'immer', 'jahr', 'jahre',
  'jahren', 'jetzt', 'kann', 'kein', 'keine', 'keinen', 'keiner', 'können', 'mehr', 'mein',
  'mich', 'mit', 'muss', 'nach', 'neue', 'neuen', 'neuer', 'neues', 'nicht', 'noch', 'nun',
  'nur', 'oder', 'ohne', 'sehr', 'sein', 'seine', 'seinem', 'seinen', 'seiner', 'seit', 'sich',
  'sie', 'sind', 'soll', 'sollen', 'sowie', 'über', 'unter', 'vom', 'von', 'vor', 'wann', 'war',
  'waren', 'warum', 'was', 'wegen', 'weil', 'weit', 'weiter', 'wenn', 'wer', 'werden', 'wie',
  'wieder', 'will', 'wird', 'wir', 'wohl', 'worden', 'wurde', 'wurden', 'zum', 'zur', 'zwei',
  // EN
  'about', 'after', 'again', 'against', 'all', 'also', 'and', 'any', 'are', 'been', 'before',
  'between', 'both', 'but', 'can', 'could', 'did', 'does', 'doing', 'down', 'during', 'each',
  'for', 'from', 'further', 'had', 'has', 'have', 'having', 'her', 'here', 'hers', 'him',
  'his', 'how', 'into', 'its', 'just', 'more', 'most', 'new', 'not', 'now', 'off', 'once',
  'only', 'other', 'our', 'out', 'over', 'own', 'same', 'she', 'should', 'some', 'such',
  'than', 'that', 'the', 'their', 'theirs', 'them', 'then', 'there', 'these', 'they', 'this',
  'those', 'through', 'under', 'until', 'very', 'was', 'were', 'what', 'when', 'where', 'which',
  'while', 'who', 'why', 'will', 'with', 'would', 'your',
  // FR/ES/IT/PT common
  'avec', 'dans', 'pour', 'sans', 'sous', 'sur', 'vers', 'cette', 'mais', 'plus', 'tout',
  'como', 'para', 'pero', 'sobre', 'entre', 'desde', 'hasta', 'esta', 'este', 'esto', 'unos',
  'come', 'dalla', 'della', 'delle', 'degli', 'nella', 'nelle', 'questo', 'questa', 'sono',
  'como', 'entre', 'mais', 'para', 'pela', 'pelo', 'sobre', 'tudo', 'uma', 'uns', 'você',
]);

function tokenizeDistinctiveTerms(article: NewsArticle): Map<string, string> {
  const raw = `${article.title} ${article.summary ?? ''}`;
  const tokens = raw.match(/\p{L}[\p{L}\p{N}-]{3,}/gu) ?? [];
  const terms = new Map<string, string>();
  for (const token of tokens) {
    const clean = token.replace(/^-+|-+$/g, '');
    if (clean.length < 4) continue;
    const norm = clean.toLowerCase();
    if (STOPWORDS.has(norm)) continue;
    if (!terms.has(norm)) {
      terms.set(norm, clean);
    }
  }
  return terms;
}

/**
 * Builds a zero-API multi-source perspective comparison for an article cluster.
 * Deduplicates by sourceId (preferring free/open-access reports), summarizes access/region
 * diversity, and extracts up to 3 distinctive focus terms per outlet.
 */
export function buildPerspectiveComparison(
  currentArticle: NewsArticle,
  perspectiveArticles: readonly NewsArticle[],
  sources: readonly NewsSource[] = [],
): PerspectiveComparison {
  const sourcesById = new Map(sources.map(s => [s.id, s]));
  const pool = [currentArticle, ...perspectiveArticles];
  const bySource = new Map<string, NewsArticle>();

  for (const item of pool) {
    const key = item.sourceId || item.sourceName;
    const existing = bySource.get(key);
    if (!existing) {
      bySource.set(key, item);
      continue;
    }
    if (item.id === currentArticle.id) {
      bySource.set(key, item);
      continue;
    }
    if (existing.id === currentArticle.id) continue;
    const itemPaywalled = isLikelyPaywalledArticle(item);
    const existingPaywalled = isLikelyPaywalledArticle(existing);
    if (existingPaywalled && !itemPaywalled) {
      bySource.set(key, item);
    }
  }

  const deduped = [...bySource.values()];
  const docFreq = new Map<string, number>();
  const termsByArticleId = new Map<string, Map<string, string>>();

  for (const item of deduped) {
    const terms = tokenizeDistinctiveTerms(item);
    termsByArticleId.set(item.id, terms);
    for (const norm of terms.keys()) {
      docFreq.set(norm, (docFreq.get(norm) ?? 0) + 1);
    }
  }

  const items: PerspectiveItem[] = deduped.map(item => {
    const src = sourcesById.get(item.sourceId);
    const isPaywalled = isLikelyPaywalledArticle(item);
    const terms = termsByArticleId.get(item.id) ?? new Map<string, string>();
    const focusTerms: string[] = [];

    if (deduped.length >= 2) {
      for (const [norm, original] of terms.entries()) {
        if ((docFreq.get(norm) ?? 0) === 1) {
          focusTerms.push(original);
          if (focusTerms.length >= 3) break;
        }
      }
    }

    return {
      article: item,
      region: src?.region,
      language: src?.language,
      isPaywalled,
      isCurrent: item.id === currentArticle.id,
      focusTerms,
    };
  });

  items.sort((a, b) => {
    if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
    if (a.isPaywalled !== b.isPaywalled) return a.isPaywalled ? 1 : -1;
    return Date.parse(b.article.publishedAt) - Date.parse(a.article.publishedAt);
  });

  const regions: string[] = [];
  const languages: AppLanguage[] = [];
  let freeCount = 0;
  let paywalledCount = 0;

  for (const item of items) {
    if (item.isPaywalled) paywalledCount += 1;
    else freeCount += 1;
    if (item.region && !regions.includes(item.region)) regions.push(item.region);
    if (item.language && !languages.includes(item.language)) languages.push(item.language);
  }

  return {
    sourceCount: items.length,
    freeCount,
    paywalledCount,
    regions,
    languages,
    items,
  };
}
