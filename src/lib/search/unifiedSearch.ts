import type { AppLanguage, NewsSource } from '../../types/news';
import type { RadioStation } from '../audio/radioCatalog';
import {
  CATEGORY_SEARCH_SYNONYMS,
  consonantSkeleton,
  damerauLevenshtein,
  foldToLatin,
  hasNonLatinLetters,
  LANGUAGE_ALIASES,
  REGION_ALIASES,
  tokenizeForSearch,
  TYPE_SEARCH_ALIASES,
  typoBudget,
} from './textTransliteration.ts';

export type UnifiedResultType = 'radio' | 'news' | 'podcast' | 'video' | 'custom';

interface IndexedWord {
  /** Folded Latin token with German digraphs collapsed (ae->a, oe->o, ue->u). */
  word: string;
  skeleton: string;
  /** Word came from a non-Latin alias; compared by consonant skeleton as well. */
  transliterated: boolean;
}

export interface UnifiedEntry {
  type: UnifiedResultType;
  id: string;
  name: string;
  subtitle: string;
  language: AppLanguage;
  region?: string;
  nameWords: IndexedWord[];
  aliasWords: IndexedWord[];
  otherWords: IndexedWord[];
  joinedName: string;
  joinedAliases: string[];
  boost: number;
  source?: NewsSource;
  station?: RadioStation;
}

export interface UnifiedResult {
  type: UnifiedResultType;
  id: string;
  name: string;
  subtitle: string;
  score: number;
  source?: NewsSource;
  station?: RadioStation;
}

export interface UnifiedSearchOutcome {
  results: UnifiedResult[];
  /** Closest known name when nothing matched ("Meintest du …?"). */
  suggestion?: string;
}

interface PreparedQuery {
  tokens: string[];
  skeletons: string[];
  nonLatin: boolean;
  joined: string;
}

export function collapseGermanDigraphs(folded: string): string {
  return folded.replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');
}

function indexWords(values: readonly string[]): IndexedWord[] {
  const byWord = new Map<string, IndexedWord>();
  for (const value of values) {
    const transliterated = hasNonLatinLetters(value);
    for (const token of tokenizeForSearch(value)) {
      const word = collapseGermanDigraphs(token);
      const existing = byWord.get(word);
      if (existing) {
        if (transliterated) existing.transliterated = true;
      } else {
        byWord.set(word, { word, skeleton: consonantSkeleton(word), transliterated });
      }
    }
  }
  return [...byWord.values()];
}

function joinValues(values: readonly string[]): string[] {
  const joined: string[] = [];
  for (const value of values) {
    const compact = tokenizeForSearch(value).map(collapseGermanDigraphs).join('');
    if (compact.length >= 2) joined.push(compact);
  }
  return joined;
}

function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function sourceResultType(source: NewsSource): UnifiedResultType {
  if (source.isCustom) return 'custom';
  if (source.tags?.includes('video')) return 'video';
  if (source.format === 'podcast') return 'podcast';
  return 'news';
}

export function buildSourceEntry(source: NewsSource): UnifiedEntry {
  const type = sourceResultType(source);
  const nameWords = indexWords([source.name]);
  const rawAliases = [source.shortCode, ...(source.aliases ?? [])];
  const langTerms = LANGUAGE_ALIASES[source.language] ?? [source.language];
  const regionTerms = source.region ? (REGION_ALIASES[source.region] ?? [source.region]) : [];
  const categoryTerms = CATEGORY_SEARCH_SYNONYMS[source.category] ?? source.category;
  return {
    type,
    id: source.id,
    name: source.name,
    subtitle: source.description,
    language: source.language,
    region: source.region,
    nameWords,
    aliasWords: indexWords(rawAliases),
    otherWords: indexWords([
      domainOf(source.url),
      source.description,
      ...(source.tags ?? []),
      ...TYPE_SEARCH_ALIASES[type],
      ...langTerms,
      ...regionTerms,
      categoryTerms,
    ]),
    joinedName: nameWords.map((entry) => entry.word).join(''),
    joinedAliases: joinValues(rawAliases),
    boost: (source.recommended ? 6 : 0) + (source.subscribed ? 3 : 0),
    source,
  };
}

export function buildRadioEntry(station: RadioStation): UnifiedEntry {
  const nameWords = indexWords([station.name]);
  const rawAliases = [station.shortCode, ...(station.aliases ?? [])];
  const langTerms = LANGUAGE_ALIASES[station.language] ?? [station.language];
  const regionTerms = REGION_ALIASES[station.region] ?? [station.region];
  return {
    type: 'radio',
    id: station.id,
    name: station.name,
    subtitle: station.subtitle,
    language: station.language,
    region: station.region,
    nameWords,
    aliasWords: indexWords(rawAliases),
    otherWords: indexWords([
      station.region,
      station.subtitle,
      ...station.keywords,
      ...TYPE_SEARCH_ALIASES.radio,
      ...langTerms,
      ...regionTerms,
    ]),
    joinedName: nameWords.map((entry) => entry.word).join(''),
    joinedAliases: joinValues(rawAliases),
    boost: Math.max(0, 100 - station.popularityRank) / 10,
    station,
  };
}

export function buildUnifiedIndex(
  sources: readonly NewsSource[],
  stations: readonly RadioStation[] = [],
): UnifiedEntry[] {
  return [...stations.map(buildRadioEntry), ...sources.map(buildSourceEntry)];
}

function matchWord(
  token: string,
  tokenSkeleton: string,
  tokenNonLatin: boolean,
  entry: IndexedWord,
  extra: number,
  allowFuzzy = true,
): number {
  const { word } = entry;
  if (word === token) return 100;
  if (word.startsWith(token)) return token.length >= 2 ? 84 : 60;
  if (token.length >= 3 && word.includes(token)) return 58;
  if ((tokenNonLatin || entry.transliterated) && tokenSkeleton.length >= 2 && entry.skeleton.length >= 2) {
    if (entry.skeleton === tokenSkeleton) return 80;
    if (tokenSkeleton.length >= 3 && entry.skeleton.startsWith(tokenSkeleton)) return 66;
  }
  if (!allowFuzzy) return 0;
  const baseBudget = word.length <= 5 ? Math.min(typoBudget(token.length), 1) : typoBudget(token.length);
  const budget = baseBudget + extra;
  if (budget > 0 && token.length >= 4 && word.length >= 4) {
    const minLen = Math.min(token.length, word.length);
    const full = damerauLevenshtein(token, word, budget);
    if (full <= budget && full < minLen - 1) return 70 - full * 10;
    if (word.length > token.length) {
      const prefix = damerauLevenshtein(token, word.slice(0, token.length), budget);
      if (prefix <= budget && prefix < token.length - 1) return 62 - prefix * 10;
    }
  }
  return 0;
}

function scoreToken(
  entry: UnifiedEntry,
  token: string,
  tokenSkeleton: string,
  nonLatinQuery: boolean,
  extra: number,
): number {
  let best = 0;
  for (const word of entry.nameWords) {
    best = Math.max(best, matchWord(token, tokenSkeleton, nonLatinQuery, word, extra));
  }
  for (const word of entry.aliasWords) {
    const val = matchWord(token, tokenSkeleton, nonLatinQuery, word, extra);
    if (val > 0) best = Math.max(best, val - 2);
  }
  if (token.length >= 3 && entry.joinedName.includes(token)) {
    best = Math.max(best, entry.joinedName.startsWith(token) ? 88 : 60);
  }
  if (token.length >= 3 && entry.joinedAliases.some((alias) => alias === token)) {
    best = Math.max(best, 96);
  }
  if (best >= 80) return best;
  for (const word of entry.otherWords) {
    const value = matchWord(token, tokenSkeleton, nonLatinQuery, word, 0, false);
    if (value > 0) best = Math.max(best, Math.round(value * 0.35));
  }
  return best;
}

function matchConcatenatedPhrase(entry: UnifiedEntry, joinedQuery: string, extra: number): number {
  if (entry.joinedName === joinedQuery) return 98;
  if (entry.joinedAliases.some((alias) => alias === joinedQuery)) return 96;
  if (entry.joinedName.startsWith(joinedQuery) || entry.joinedAliases.some((alias) => alias.startsWith(joinedQuery))) {
    return 86;
  }
  if (entry.joinedName.includes(joinedQuery) || entry.joinedAliases.some((alias) => alias.includes(joinedQuery))) {
    return 66;
  }
  const budget = typoBudget(joinedQuery.length) + extra;
  if (budget > 0 && entry.joinedName.length >= 4) {
    const dist = damerauLevenshtein(joinedQuery, entry.joinedName, budget);
    if (dist <= budget && dist < Math.min(joinedQuery.length, entry.joinedName.length) - 1) {
      return 74 - dist * 10;
    }
  }
  return 0;
}

function prepareQuery(query: string): PreparedQuery {
  const tokens = tokenizeForSearch(query).map((token) => collapseGermanDigraphs(foldToLatin(token)));
  return {
    tokens,
    skeletons: tokens.map(consonantSkeleton),
    nonLatin: hasNonLatinLetters(query),
    joined: tokens.join(''),
  };
}

function scorePreparedEntry(entry: UnifiedEntry, prepared: PreparedQuery, extra = 0): number {
  const { tokens, skeletons, nonLatin, joined } = prepared;
  if (!tokens.length) return 0;

  let phraseScore = 0;
  if (tokens.length >= 2 && joined.length >= 4) {
    phraseScore = matchConcatenatedPhrase(entry, joined, extra);
  }

  let total = 0;
  let allMatched = true;
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    const skeleton = skeletons[i];
    let value = scoreToken(entry, token, skeleton, nonLatin, extra);
    if (value === 0 && nonLatin && skeleton.length >= 2) {
      for (const word of [...entry.nameWords, ...entry.aliasWords]) {
        if (word.skeleton === skeleton) value = Math.max(value, 74);
        else if (skeleton.length >= 3 && word.skeleton.startsWith(skeleton)) value = Math.max(value, 62);
      }
    }
    if (value === 0) {
      allMatched = false;
      break;
    }
    total += value;
  }

  if (phraseScore > 0) {
    const tokenAvg = allMatched ? total / tokens.length : 0;
    return Math.max(phraseScore, tokenAvg) + entry.boost;
  }
  if (!allMatched) return 0;
  return total / tokens.length + entry.boost;
}

/** Scores one entry for a query (0 = no match). All query tokens must match unless concatenated phrase matches. */
export function scoreEntry(entry: UnifiedEntry, query: string, extra = 0): number {
  return scorePreparedEntry(entry, prepareQuery(query), extra);
}

export function searchUnified(
  index: readonly UnifiedEntry[],
  query: string,
  options: {
    limit?: number;
    types?: readonly UnifiedResultType[];
    language?: AppLanguage;
    playCounts?: Readonly<Record<string, number>>;
    allowSuggestion?: boolean;
  } = {},
): UnifiedSearchOutcome {
  const { limit = 20, types, language, playCounts = {}, allowSuggestion = true } = options;
  const prepared = prepareQuery(query);
  if (!prepared.tokens.length) return { results: [] };
  const pool = types ? index.filter((entry) => types.includes(entry.type)) : index;

  const run = (q: PreparedQuery, extra: number): UnifiedResult[] => {
    const hits: UnifiedResult[] = [];
    for (const entry of pool) {
      const baseScore = scorePreparedEntry(entry, q, extra);
      if (baseScore > 0) {
        const playBoost = Math.min(playCounts[entry.id] ?? 0, 50) * 0.25;
        const langBoost = language && entry.language === language ? 2 : 0;
        hits.push({
          type: entry.type,
          id: entry.id,
          name: entry.name,
          subtitle: entry.subtitle,
          score: baseScore + playBoost + langBoost,
          source: entry.source,
          station: entry.station,
        });
      }
    }
    return hits.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  };

  const results = run(prepared, 0);
  if (results.length > 0) return { results: results.slice(0, limit) };
  if (!allowSuggestion) return { results: [] };

  let relaxed = run(prepared, 1);
  if (relaxed.length === 0 && prepared.tokens.length > 1) {
    for (const token of prepared.tokens) {
      if (token.length < 3) continue;
      relaxed = run(prepareQuery(token), 1);
      if (relaxed.length > 0) break;
    }
  }
  return { results: [], suggestion: relaxed[0]?.name };
}

/**
 * Purely local suggestions shown when the search input is empty:
 * recently/frequently played items first, then popular stations & recommended sources matching language.
 */
export function getEmptySearchSuggestions(
  index: readonly UnifiedEntry[],
  options: {
    language?: AppLanguage;
    playCounts?: Readonly<Record<string, number>>;
    limit?: number;
  } = {},
): UnifiedResult[] {
  const { language = 'de', playCounts = {}, limit = 6 } = options;
  const toResult = (entry: UnifiedEntry, score: number): UnifiedResult => ({
    type: entry.type,
    id: entry.id,
    name: entry.name,
    subtitle: entry.subtitle,
    score,
    source: entry.source,
    station: entry.station,
  });

  const played = index
    .filter((entry) => (playCounts[entry.id] ?? 0) > 0)
    .sort((a, b) => (playCounts[b.id] ?? 0) - (playCounts[a.id] ?? 0) || b.boost - a.boost)
    .map((entry) => toResult(entry, playCounts[entry.id] ?? 1));

  const seen = new Set(played.slice(0, limit).map((item) => item.id));
  const picked: UnifiedResult[] = played.slice(0, limit);

  const candidates = [...index].sort((a, b) => {
    const aLang = a.language === language ? 1 : 0;
    const bLang = b.language === language ? 1 : 0;
    if (bLang !== aLang) return bLang - aLang;
    if (b.boost !== a.boost) return b.boost - a.boost;
    return a.name.localeCompare(b.name);
  });

  for (const entry of candidates) {
    if (picked.length >= limit) break;
    if (seen.has(entry.id)) continue;
    seen.add(entry.id);
    picked.push(toResult(entry, entry.boost));
  }

  return picked;
}
