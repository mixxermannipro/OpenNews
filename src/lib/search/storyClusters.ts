import type { NewsArticle } from '../../types/news';

const STOP_WORDS = new Set([
  'aber', 'auch', 'eine', 'einer', 'einen', 'einem', 'eines', 'nach', 'über', 'unter',
  'wird', 'werden', 'wurde', 'wurden', 'sind', 'waren', 'dass', 'mehr', 'neue', 'neuer',
  'neues', 'neuen', 'sich', 'nicht', 'noch', 'schon', 'sehr', 'heute', 'gestern', 'morgen',
  'jahr', 'jahre', 'jahren', 'monat', 'woche', 'tage', 'menschen', 'deutschland', 'berlin',
  'macht', 'zeigt', 'gibt', 'geht', 'kommt', 'will', 'wollen', 'soll', 'sollen', 'kann',
  'können', 'könnte', 'muss', 'müssen', 'wegen', 'gegen', 'durch', 'beim', 'diesem', 'dieser',
  'dieses', 'diese', 'alle', 'alles', 'viele', 'erste', 'ersten', 'weiter', 'wieder', 'immer',
  'doch', 'jetzt', 'laut', 'bericht', 'meldet', 'sagt', 'warnt', 'fordert', 'prüft', 'plant',
  'diskutiert', 'streit', 'debatte', 'warum', 'wieso', 'wie', 'what', 'this', 'that', 'with',
  'from', 'after', 'have', 'will', 'more', 'about', 'into', 'over', 'says', 'amid', 'year',
  // FR / ES / IT / PT
  'dans', 'avec', 'pour', 'plus', 'sont', 'cette', 'tout', 'mais', 'comme', 'entre', 'apres', 'avant', 'aussi', 'sans', 'etre',
  'para', 'como', 'pero', 'todo', 'esta', 'este', 'sobre', 'cuando', 'donde', 'desde', 'hasta', 'tambien', 'tiene', 'puede', 'tras',
  'della', 'dello', 'delle', 'degli', 'nella', 'sulla', 'dalla', 'sono', 'stato', 'stata', 'hanno', 'anche', 'questo', 'questa', 'dopo', 'prima',
  'pelo', 'pela', 'mais', 'muito', 'esse', 'essa', 'foram', 'pode', 'ainda', 'depois', 'antes', 'tambem',
]);
const SHORT_ENTITIES = new Set([
  'usa', 'ezb', 'spd', 'cdu', 'csu', 'afd', 'fdp', 'who', 'uno', 'fbi', 'cia', 'bmw', 'g7', 'g20', 'co2',
  'eu', 'ki', 'ai', 'uk', 'un', 'nato',
]);
const TOKEN_SYNONYMS: Record<string, string> = {
  us: 'usa',
  ki: 'ai',
  ia: 'ai',
};
const COMPOUND_STEM_PREFIXES = [
  'tarif', 'klima', 'preis', 'strom', 'rente', 'streik', 'steuer', 'schul', 'markt', 'sport', 'krieg', 'fried', 'cyber', 'stadt', 'staat',
  'wahl', 'daten', 'bahn', 'haushalt', 'flucht', 'asyl', 'zoll', 'zins', 'buerger', 'burger', 'energie', 'heiz', 'krank', 'pflege',
];
const GENERIC_NEWS_TOKENS = new Set([
  'deutschland', 'berlin', 'europa', 'prozent', 'euro', 'million', 'milliard', 'polizei', 'gericht', 'minister',
  'regierung', 'partei', 'kritik', 'streit', 'debatte', 'reform', 'gesetz', 'planung', 'plan', 'entscheid',
  'forderung', 'warnung', 'bericht', 'studie', 'umfrage', 'aktuell', 'sicherheit', 'wirtschaft', 'politik',
  'unternehmen', 'kunden', 'verbraucher', 'arbeit', 'leben', 'geschichte', 'frage', 'antwort', 'folgen',
]);
const SAME_CAT_WINDOW = 36 * 60 * 60_000;
const CROSS_CAT_WINDOW = 24 * 60 * 60_000;
const MAX_BUCKET = 48;

interface InternalCluster {
  lead: NewsArticle;
  timestamp: number;
  headline: string;
  words: string[];
  wordSet: Set<string>;
  summaryWordSet: Set<string>;
  reports: NewsArticle[];
}

function stemToken(raw: string): string {
  const folded = raw
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/ß/g, 'ss');
  if (folded.length < 5 || /\d/.test(folded)) return folded;
  const stripped = folded.replace(
    /(?:ungen|ung|heiten|keiten|ischer|ische|ischen|isches|amiento|amientos|azione|azioni|ations|ation|aciones|acion|acoes|acao|ements|ement|imenti|imento|menti|mento|idades|idade|idad|iques|ique|ioni|ione|ites|ite|icas|icos|ica|ico|ern|en|es|te|ten|as|os|s|e|a|o)$/,
    '',
  );
  return stripped.length >= 4 ? stripped : folded;
}

function extractTokens(title: string): { headline: string; words: string[]; wordSet: Set<string> } {
  const normalized = title.normalize('NFKC').replace(/(\d)\.(\d{3})\b/g, '$1$2').toLowerCase();
  const rawTokens = normalized.match(/[\p{L}\p{N}]+/gu) ?? [];
  const headline = rawTokens.length >= 2 ? rawTokens.join(' ') : '';
  const wordSet = new Set<string>();
  for (const token of rawTokens) {
    const canonical = TOKEN_SYNONYMS[token] ?? token;
    if (SHORT_ENTITIES.has(canonical)) {
      wordSet.add(canonical);
      continue;
    }
    if (/^\d{2,5}$/.test(canonical)) {
      if (!/^202\d$/.test(canonical)) wordSet.add(canonical);
      continue;
    }
    if (canonical.length >= 4 && !STOP_WORDS.has(canonical)) {
      wordSet.add(stemToken(canonical));
    }
  }
  return { headline, words: [...wordSet], wordSet };
}

function withinEditDistance(a: string, b: string, maxDist: number): boolean {
  if (Math.abs(a.length - b.length) > maxDist) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      curr.push(val);
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return false;
    prev = curr;
  }
  return prev[b.length] <= maxDist;
}

function isCompoundMatch(a: string, b: string): boolean {
  if (a.length < 5 || b.length < 5 || /\d/.test(a) || /\d/.test(b)) return false;
  if (a.slice(0, 6) === b.slice(0, 6) && Math.min(a.length, b.length) >= 7) return true;
  if (COMPOUND_STEM_PREFIXES.some(prefix => a.startsWith(prefix) && b.startsWith(prefix))) return true;
  const [shorter, longer] = a.length <= b.length ? [a, b] : [b, a];
  if (longer.length >= 8 && shorter.length >= 5 && longer.includes(shorter)) return true;
  if (shorter.length >= 7 && a.slice(0, 4) === b.slice(0, 4)) {
    return withinEditDistance(a, b, shorter.length >= 10 ? 2 : 1);
  }
  return false;
}

function isSpecificEntityToken(token: string): boolean {
  if (GENERIC_NEWS_TOKENS.has(token)) return false;
  if (SHORT_ENTITIES.has(token)) return true;
  if (/^\d{3,}$/.test(token)) return true;
  return token.length >= 5;
}

function measureOverlap(
  aWords: string[],
  bWords: string[],
  bSet: Set<string>,
): { overlap: number; distinctive: number; specific: number; compoundHits: number } {
  let overlap = 0;
  let distinctive = 0;
  let specific = 0;
  let compoundHits = 0;
  const usedB = new Set<string>();
  for (const a of aWords) {
    if (bSet.has(a) && !usedB.has(a)) {
      usedB.add(a);
      overlap++;
      if (a.length >= 5 || /^\d{3,}$/.test(a)) distinctive++;
      if (isSpecificEntityToken(a)) specific++;
      continue;
    }
    if (a.length < 5) continue;
    for (const b of bWords) {
      if (usedB.has(b)) continue;
      if (isCompoundMatch(a, b)) {
        usedB.add(b);
        overlap++;
        distinctive++;
        if (isSpecificEntityToken(a) && isSpecificEntityToken(b)) specific++;
        compoundHits++;
        break;
      }
    }
  }
  return { overlap, distinctive, specific, compoundHits };
}

function countSummarySupport(aSummary: Set<string>, bTitle: Set<string>, bSummary: Set<string>, aTitle: Set<string>): number {
  let hits = 0;
  const seen = new Set<string>();
  for (const token of aSummary) {
    if (!isSpecificEntityToken(token) || seen.has(token)) continue;
    if (bTitle.has(token) || bSummary.has(token)) {
      seen.add(token);
      hits++;
    }
  }
  for (const token of bSummary) {
    if (!isSpecificEntityToken(token) || seen.has(token)) continue;
    if (aTitle.has(token)) {
      seen.add(token);
      hits++;
    }
  }
  return hits;
}

function indexKeysFor(words: string[]): string[] {
  const keys: string[] = [];
  for (const word of words) {
    keys.push(word);
    if (word.length >= 7 && !/^\d+$/.test(word)) {
      keys.push(`p:${word.slice(0, 6)}`);
      if (word.length >= 9) {
        keys.push(`s5:${word.slice(-5)}`);
      }
      const root = COMPOUND_STEM_PREFIXES.find(prefix => word.startsWith(prefix));
      if (root) keys.push(`r:${root}`);
    }
  }
  return keys;
}

export function clusterStories(articles: NewsArticle[]) {
  const clusters: InternalCluster[] = [];
  const byHeadline = new Map<string, number[]>();
  const byToken = new Map<string, number[]>();

  for (const article of articles) {
    const { headline, words, wordSet } = extractTokens(article.title);
    const summaryWordSet = article.summary ? extractTokens(article.summary.slice(0, 240)).wordSet : new Set<string>();
    const timestamp = Date.parse(article.publishedAt);

    let matchIndex = -1;

    if (headline && Number.isFinite(timestamp)) {
      const exactMatches = byHeadline.get(headline);
      if (exactMatches) {
        for (const idx of exactMatches) {
          const cluster = clusters[idx];
          if (Number.isFinite(timestamp - cluster.timestamp) && Math.abs(timestamp - cluster.timestamp) <= SAME_CAT_WINDOW) {
            matchIndex = idx;
            break;
          }
        }
      }
    }

    if (matchIndex < 0 && words.length >= 3 && Number.isFinite(timestamp)) {
      const candidates = new Set<number>();
      for (const key of indexKeysFor(words)) {
        const list = byToken.get(key);
        if (!list || list.length > MAX_BUCKET) continue;
        for (const idx of list) candidates.add(idx);
      }

      let bestScore = -Infinity;
      for (const idx of candidates) {
        const cluster = clusters[idx];
        if (cluster.words.length < 3) continue;
        const delta = Math.abs(timestamp - cluster.timestamp);
        const sameCategory = cluster.lead.category === article.category;
        if (!Number.isFinite(delta) || delta > (sameCategory ? SAME_CAT_WINDOW : CROSS_CAT_WINDOW)) continue;

        const { overlap, distinctive, specific, compoundHits } = measureOverlap(words, cluster.words, cluster.wordSet);
        if (overlap < 2) continue;
        const minSize = Math.min(words.length, cluster.words.length);
        const maxSize = Math.max(words.length, cluster.words.length);

        let matched = sameCategory
          ? (overlap >= 4 && (overlap / maxSize >= 0.5 || (distinctive >= 2 && overlap / minSize >= 0.55)))
            || (overlap >= 3 && distinctive >= 1 && overlap / minSize >= 0.6 && overlap / maxSize >= 0.35)
            || (overlap === 2 && compoundHits >= 2 && delta <= 12 * 3_600_000)
          : (overlap >= 4 && distinctive >= 2 && overlap / minSize >= 0.55)
            || (overlap >= 3 && distinctive >= 2 && overlap / minSize >= 0.65 && overlap / maxSize >= 0.4)
            || (overlap >= 2 && compoundHits >= 2 && delta <= 12 * 3_600_000);

        // Deduplicate same-day multi-source stories with 2 specific entities + corroborating overlap
        if (!matched && specific >= 2 && delta <= 18 * 3_600_000) {
          const summarySupport = countSummarySupport(summaryWordSet, cluster.wordSet, cluster.summaryWordSet, wordSet);
          if (
            (sameCategory && (overlap / minSize >= 0.5 || summarySupport >= 1))
            || (!sameCategory && overlap >= 2 && (summarySupport >= 2 || (overlap >= 3 && overlap / minSize >= 0.5)))
          ) {
            matched = true;
          }
        }

        if (matched) {
          const candidateScore = overlap * 2 + distinctive + specific * 0.5 + (sameCategory ? 1 : 0) - delta / (12 * 3_600_000);
          if (candidateScore > bestScore) {
            bestScore = candidateScore;
            matchIndex = idx;
          }
        }
      }
    }

    if (matchIndex >= 0) {
      clusters[matchIndex].reports.push(article);
    } else {
      const idx = clusters.length;
      clusters.push({ lead: article, headline, words, wordSet, summaryWordSet, timestamp, reports: [article] });
      if (headline) {
        const list = byHeadline.get(headline);
        if (list) list.push(idx);
        else byHeadline.set(headline, [idx]);
      }
      if (words.length >= 3) {
        for (const key of indexKeysFor(words)) {
          const list = byToken.get(key);
          if (list) list.push(idx);
          else byToken.set(key, [idx]);
        }
      }
    }
  }

  return clusters.map(({ lead, reports }) => ({ lead, reports }));
}
