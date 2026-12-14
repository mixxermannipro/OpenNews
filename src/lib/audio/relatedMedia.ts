import type { NewsArticle } from '../../types/news';
import { getArticleMedia, type PlayableMedia } from '../reader/articleMedia';

export interface RelatedMediaLink {
  article: NewsArticle;
  media: PlayableMedia;
  score: number;
  sharedTerms: string[];
}

const STOPWORDS = new Set([
  'der', 'die', 'das', 'ein', 'eine', 'einer', 'einem', 'einen', 'und', 'oder', 'aber', 'doch', 'nicht',
  'mit', 'von', 'vom', 'für', 'fuer', 'auf', 'aus', 'bei', 'nach', 'über', 'ueber', 'unter', 'durch',
  'gegen', 'ohne', 'zum', 'zur', 'im', 'in', 'am', 'an', 'als', 'wie', 'was', 'wer', 'wo', 'wann', 'warum',
  'sich', 'ist', 'sind', 'war', 'waren', 'wird', 'werden', 'hat', 'haben', 'kann', 'können', 'will', 'soll',
  'muss', 'neue', 'neuen', 'neuer', 'neues', 'mehr', 'sehr', 'auch', 'noch', 'schon', 'jetzt', 'heute',
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over', 'after', 'about', 'what', 'when',
  'where', 'why', 'how', 'who', 'will', 'have', 'has', 'had', 'are', 'was', 'were', 'been', 'being',
  'les', 'des', 'une', 'pour', 'dans', 'avec', 'sur', 'par', 'plus', 'mais', 'elle', 'nous', 'vous',
  'los', 'las', 'una', 'para', 'con', 'por', 'sobre', 'como', 'pero', 'más', 'mas', 'entre', 'todo',
  'gli', 'del', 'della', 'delle', 'degli', 'con', 'per', 'sul', 'sulla', 'che', 'come', 'più', 'dopo',
  'com', 'para', 'por', 'uma', 'uns', 'das', 'dos', 'mais', 'como', 'sobre', 'após', 'apos', 'video',
  'shorts', 'podcast', 'news', 'live', 'tagesschau', 'zdfheute', 'bbc', 'guardian', 'spiegel',
]);

function extractTopicTokens(article: Pick<NewsArticle, 'title' | 'summary' | 'keywords'>): Set<string> {
  const raw = `${article.title} ${article.title} ${(article.keywords ?? []).join(' ')} ${(article.summary ?? '').slice(0, 220)}`;
  const normalized = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  const tokens = new Set<string>();
  for (const word of normalized.split(/\s+/)) {
    if (word.length < 4 || STOPWORDS.has(word)) continue;
    tokens.add(word);
  }
  return tokens;
}

/**
 * Intelligently links an article to relevant Video, Short/Clip, or Podcast items on the same topic.
 */
export function findRelatedMediaForArticle(
  article: NewsArticle,
  mediaPool: NewsArticle[],
  maxItems = 3,
): RelatedMediaLink[] {
  const targetTokens = extractTopicTokens(article);
  if (targetTokens.size === 0) return [];

  const targetTime = Date.parse(article.publishedAt) || Date.now();
  const seenUrls = new Set<string>();
  const matches: RelatedMediaLink[] = [];

  for (const candidate of mediaPool) {
    if (candidate.id === article.id || candidate.link === article.link) continue;
    const playable = getArticleMedia(candidate)[0];
    if (!playable) continue;
    if (seenUrls.has(playable.url)) continue;

    const candidateTokens = extractTopicTokens(candidate);
    if (candidateTokens.size === 0) continue;

    const shared: string[] = [];
    for (const token of targetTokens) {
      if (candidateTokens.has(token)) {
        shared.push(token);
      } else if (token.length >= 6) {
        const stem = token.slice(0, 6);
        for (const other of candidateTokens) {
          if (other.length >= 6 && other.startsWith(stem)) {
            shared.push(token);
            break;
          }
        }
      }
    }

    if (shared.length < 2) continue;

    const hoursApart = Math.abs(targetTime - (Date.parse(candidate.publishedAt) || targetTime)) / 3_600_000;
    if (hoursApart > 24 * 14) continue;

    const recencyBonus = Math.max(0, 1.5 - hoursApart / 48);
    const categoryBonus = candidate.category === article.category ? 1.2 : 0;
    const score = shared.length * 2.5 + recencyBonus + categoryBonus;

    seenUrls.add(playable.url);
    matches.push({
      article: candidate,
      media: playable,
      score,
      sharedTerms: shared.slice(0, 4),
    });
  }

  return matches
    .sort((a, b) => b.score - a.score)
    .slice(0, maxItems);
}

const PRIOR_COVERAGE_GENERIC = new Set([
  'deutschland', 'deutsch', 'deutsche', 'deutschen', 'berlin', 'europa', 'europaeische', 'welt', 'land', 'laender',
  'stadt', 'prozent', 'euro', 'dollar', 'millionen', 'milliarden', 'jahr', 'jahre', 'jahren', 'monat', 'monate',
  'woche', 'wochen', 'tage', 'tagen', 'gestern', 'morgen', 'menschen', 'kinder', 'frauen', 'maenner', 'leute',
  'politik', 'politiker', 'regierung', 'bundesregierung', 'minister', 'ministerium', 'partei', 'parteien',
  'wirtschaft', 'unternehmen', 'markt', 'kosten', 'preise', 'geld', 'arbeit', 'leben', 'zeit', 'ende', 'anfang',
  'erste', 'ersten', 'weitere', 'weiteren', 'weniger', 'immer', 'wieder', 'sagt', 'sagte', 'fordert', 'fordert',
  'warnt', 'plant', 'kritik', 'streit', 'debatte', 'bericht', 'berichte', 'studie', 'meldung', 'meldungen',
  'aktuell', 'aktuelle', 'update', 'audio', 'artikel', 'thema', 'frage', 'fragen', 'antwort', 'antworten',
  'groesse', 'grosse', 'grossen', 'kleine', 'kleinen', 'viele', 'vielen', 'einige', 'alle', 'alles', 'dabei',
  'wegen', 'gegen', 'beim', 'dieser', 'diese', 'diesem', 'dieses', 'worden', 'wurde', 'wurden', 'koennte',
  'sollen', 'wollen', 'muessen', 'gibt', 'geht', 'macht', 'zeigt', 'kommt', 'bleibt', 'steht', 'sehen',
  'germany', 'europe', 'world', 'people', 'years', 'percent', 'government', 'minister', 'report', 'today',
]);

function extractHeadlineDistinctiveTokens(title: string): Set<string> {
  const normalized = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/ß/g, 'ss')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  const tokens = new Set<string>();
  for (const word of normalized.split(/\s+/)) {
    if (word.length < 4 || STOPWORDS.has(word) || PRIOR_COVERAGE_GENERIC.has(word)) continue;
    if (/^20\d{2}$/.test(word)) continue;
    tokens.add(word);
  }
  return tokens;
}

function tokensShareRoot(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length >= 6 && b.length >= 6) {
    const [short, long] = a.length <= b.length ? [a, b] : [b, a];
    if (long.startsWith(short.slice(0, 6)) && short.length >= 6) return true;
    if (long.length >= 9 && short.length >= 6 && long.includes(short)) return true;
  }
  return false;
}

/**
 * Finds earlier genuinely related articles from the local archive to power
 * local "What happened so far" ("Was bisher geschah") context without false positives.
 */
export function findPriorCoverage(
  article: NewsArticle,
  allArticles: NewsArticle[],
  maxItems = 4,
): NewsArticle[] {
  const targetTitleTokens = extractHeadlineDistinctiveTokens(article.title);
  if (targetTitleTokens.size < 2) return [];
  const targetAllTokens = extractTopicTokens(article);
  const targetTime = Date.parse(article.publishedAt) || Date.now();
  const MAX_AGE_MS = 30 * 24 * 60 * 60_000;
  const MIN_GAP_MS = 15 * 60_000;

  return allArticles
    .filter(other => {
      if (other.id === article.id || other.link === article.link) return false;
      const otherTime = Date.parse(other.publishedAt) || 0;
      if (!otherTime || otherTime > targetTime) return false;
      const ageDiff = targetTime - otherTime;
      if (ageDiff < MIN_GAP_MS || ageDiff > MAX_AGE_MS) return false;
      return true;
    })
    .map(other => {
      const otherTitleTokens = extractHeadlineDistinctiveTokens(other.title);
      if (otherTitleTokens.size === 0) return null;

      let titleHits = 0;
      let longSpecificHits = 0;
      const matchedOther = new Set<string>();
      for (const token of targetTitleTokens) {
        for (const cand of otherTitleTokens) {
          if (matchedOther.has(cand)) continue;
          if (tokensShareRoot(token, cand)) {
            matchedOther.add(cand);
            titleHits++;
            if (Math.min(token.length, cand.length) >= 6) longSpecificHits++;
            break;
          }
        }
      }

      if (titleHits < 2) return null;
      const minTitleSize = Math.min(targetTitleTokens.size, otherTitleTokens.size);
      const titleRatio = titleHits / Math.max(1, minTitleSize);
      const sameCategory = other.category === article.category;

      // Require strong topical coherence: either >= 3 distinctive title tokens,
      // or 2 distinctive title tokens with at least one specific (>= 6 char) anchor & good overlap ratio.
      const strongMatch =
        titleHits >= 3
        || (titleHits >= 2 && longSpecificHits >= 1 && titleRatio >= 0.34 && (sameCategory || longSpecificHits >= 2));

      if (!strongMatch) return null;

      const otherAllTokens = extractTopicTokens(other);
      let extraOverlap = 0;
      for (const token of targetAllTokens) {
        if (!PRIOR_COVERAGE_GENERIC.has(token) && otherAllTokens.has(token)) extraOverlap++;
      }

      const score = titleHits * 3 + longSpecificHits * 1.5 + Math.min(4, extraOverlap * 0.4) + (sameCategory ? 1 : 0);
      return { article: other, score, time: Date.parse(other.publishedAt) || 0 };
    })
    .filter((item): item is { article: NewsArticle; score: number; time: number } => item !== null)
    .sort((a, b) => (Math.abs(b.score - a.score) > 0.01 ? b.score - a.score : b.time - a.time))
    .slice(0, maxItems)
    .map(item => item.article);
}
