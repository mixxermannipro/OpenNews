import type { AppLanguage, NewsArticle, NewsSource, PersonalizationProfile } from '../../../types/news';
import {
  isAudioPodcastSource,
  isVideoSource,
  matchesUserRegionOrLanguage,
  normalizeRegionCode,
  type ContentFormat,
  type UserRegion,
} from '../../i18n/regionFormat';
import { inferArticleFormat, PERSONALIZATION_DAY_MS, type LearnedFormat } from './profileMutations';

export interface StaleSourceSuggestion {
  source: NewsSource;
  daysSinceLastOpen: number;
  neverOpened: boolean;
}

export function getStaleSubscribedSources(
  sources: readonly NewsSource[],
  profile: PersonalizationProfile,
  options: { nowMs?: number; staleDays?: number; limit?: number } = {},
): StaleSourceSuggestion[] {
  const nowMs = options.nowMs ?? Date.now();
  const staleDays = options.staleDays ?? 21;
  const limit = options.limit ?? 5;
  const cutoffMs = nowMs - staleDays * PERSONALIZATION_DAY_MS;
  const dismissed = new Set(profile.dismissedUnsubscribeIds ?? []);
  const lastOpenedMap = profile.sourceLastOpenedAt ?? {};
  const firstSeenMap = profile.sourceFirstSeenAt ?? {};

  const suggestions: StaleSourceSuggestion[] = [];
  for (const source of sources) {
    if (!source.subscribed || dismissed.has(source.id)) continue;
    const lastOpened = lastOpenedMap[source.id];
    const firstSeen = firstSeenMap[source.id];
    const referenceTs = lastOpened ?? firstSeen;
    if (!referenceTs || referenceTs > cutoffMs) continue;
    const daysSinceLastOpen = Math.max(staleDays, Math.floor((nowMs - referenceTs) / PERSONALIZATION_DAY_MS));
    suggestions.push({
      source,
      daysSinceLastOpen,
      neverOpened: lastOpened === undefined,
    });
  }

  suggestions.sort((a, b) => b.daysSinceLastOpen - a.daysSinceLastOpen || a.source.name.localeCompare(b.source.name));
  return suggestions.slice(0, limit);
}

export interface RecommendedSource {
  source: NewsSource;
  score: number;
  matchedTopic?: string;
}

export function recommendSourcesForYou(
  sources: readonly NewsSource[],
  profile: PersonalizationProfile,
  prefs: {
    region?: UserRegion;
    contentLanguages?: readonly AppLanguage[];
    preferredFormats?: readonly ContentFormat[];
  } = {},
  limit = 6,
): RecommendedSource[] {
  const formats = new Set<ContentFormat>(prefs.preferredFormats ?? ['text', 'audio', 'video', 'radio']);
  const topicWeights = profile.topicWeights ?? {};
  const regionWeights = profile.regionWeights ?? {};
  const formatWeights = profile.formatWeights ?? {};

  const candidates: RecommendedSource[] = [];
  for (const source of sources) {
    if (source.subscribed) continue;
    const isVid = isVideoSource(source);
    const isAud = isAudioPodcastSource(source);
    const isTxt = source.format !== 'podcast';
    const formatAllowed = (isTxt && formats.has('text'))
      || (isAud && formats.has('audio'))
      || (isVid && formats.has('video'));
    if (!formatAllowed) continue;

    const matchesLocale = matchesUserRegionOrLanguage(source, {
      region: prefs.region,
      contentLanguages: prefs.contentLanguages,
    });
    if (!matchesLocale) continue;

    const topicW = topicWeights[source.category] ?? 0;
    const regionCode = normalizeRegionCode(source.region);
    const regionW = regionCode ? (regionWeights[regionCode] ?? 0) : 0;
    const learnedFmt: LearnedFormat = isVid ? 'video' : isAud ? 'audio' : 'text';
    const fmtW = formatWeights[learnedFmt] ?? 0;

    let score = 0;
    if (source.recommended) score += 3;
    if (prefs.region && prefs.region !== 'INT' && regionCode === prefs.region) score += 2.5;
    score += 2.5 * Math.tanh(topicW / 4);
    score += 1.2 * Math.tanh(regionW / 4);
    score += 1.0 * Math.tanh(fmtW / 4);

    candidates.push({
      source,
      score: Number(score.toFixed(2)),
      ...(topicW >= 1 ? { matchedTopic: source.category } : {}),
    });
  }

  candidates.sort((a, b) => b.score - a.score || a.source.name.localeCompare(b.source.name));
  return candidates.slice(0, limit);
}

export interface ScoredArticle {
  article: NewsArticle;
  score: number;
  reason?: string;
}

export function scoreArticle(
  article: NewsArticle,
  profile: PersonalizationProfile,
  subscribedSourceIds: Set<string>,
  nowMs: number = Date.now(),
  interestDecayHours = 72,
  lookupSets?: { dislikedIds: Set<string>; readIds: Set<string>; sourcesById?: Map<string, NewsSource> },
): ScoredArticle {
  const isDisliked = lookupSets ? lookupSets.dislikedIds.has(article.id) : profile.dislikedIds.includes(article.id);
  if (isDisliked) {
    return { article, score: -100, reason: 'Weniger davon' };
  }

  const parsedPublishedMs = Date.parse(article.publishedAt);
  const publishedMs = Number.isNaN(parsedPublishedMs) ? nowMs : parsedPublishedMs;
  const ageHours = Math.max(0, (nowMs - publishedMs) / (1000 * 60 * 60));
  const freshness = 12 * Math.exp(-ageHours / 20);
  const topicScore = 3 * Math.tanh((profile.topicWeights[article.category] ?? 0) / 6);
  const sourceScore = 1.5 * Math.tanh((profile.sourceWeights[article.sourceId] ?? 0) / 4);
  const source = lookupSets?.sourcesById?.get(article.sourceId);
  const format = inferArticleFormat(article, source);
  const formatScore = 1.0 * Math.tanh(((profile.formatWeights ?? {})[format] ?? 0) / 4);
  const regionCode = normalizeRegionCode(source?.region);
  const regionScore = regionCode
    ? 1.0 * Math.tanh(((profile.regionWeights ?? {})[regionCode] ?? 0) / 4)
    : 0;
  let keywordWeight = 0;
  let positiveKeywords = 0;
  let negativeKeywords = 0;
  const seenKeywords = new Set<string>();
  for (const keyword of article.keywords) {
    const w = profile.keywordWeights[keyword] ?? 0;
    keywordWeight += w;
    if (!seenKeywords.has(keyword)) {
      seenKeywords.add(keyword);
      if (w > 0) positiveKeywords += Math.min(1, w);
      else if (w < 0) negativeKeywords += Math.min(1, -w);
    }
  }
  const keywordScore = 1.5 * Math.tanh(keywordWeight / 4);
  const interest = topicScore + sourceScore + keywordScore + formatScore + regionScore;
  const specificInterest = Math.max(0, Math.min(3, positiveKeywords * 0.9 - negativeKeywords * 0.5));
  const breakingBonus = article.isBreaking ? 14 * Math.exp(-ageHours / 12) : 0;
  const isRead = lookupSets ? lookupSets.readIds.has(article.id) : profile.readIds.includes(article.id);
  const totalScore = freshness + breakingBonus
    + (interest + specificInterest) * Math.exp(-ageHours / interestDecayHours)
    + (subscribedSourceIds.has(article.sourceId) ? 0.5 : 0)
    - (isRead ? 3 : 0);

  let reason: string | undefined;
  if (breakingBonus >= 4) {
    reason = 'Eilmeldung';
  } else if (topicScore >= 1.2) {
    reason = `Passt zu deinem Interesse an ${article.category}`;
  } else if (sourceScore >= 0.9 || keywordScore >= 0.75 || formatScore >= 0.65 || regionScore >= 0.65) {
    reason = 'Passt zu deinen Interessen';
  }

  return { article, score: Number(totalScore.toFixed(2)), reason };
}

export function rankArticlesForYou(
  articles: NewsArticle[],
  profile: PersonalizationProfile,
  sources: NewsSource[],
  nowMs: number = Date.now(),
  diversify = true,
  interestDecayHours = 72,
): ScoredArticle[] {
  const subscribedIds = new Set(sources.filter((s) => s.subscribed).map((s) => s.id));
  const sourcesById = new Map(sources.map((s) => [s.id, s]));
  const lookupSets = {
    dislikedIds: new Set(profile.dislikedIds),
    readIds: new Set(profile.readIds),
    sourcesById,
  };
  const ranked = articles
    .map((a) => scoreArticle(a, profile, subscribedIds, nowMs, interestDecayHours, lookupSets))
    .filter((entry) => entry.score > -50)
    .sort((a, b) => b.score - a.score || b.article.publishedAt.localeCompare(a.article.publishedAt)
      || a.article.id.localeCompare(b.article.id));

  return diversify ? diversifyArticles(ranked) : ranked;
}

export function diversifyArticles(
  ranked: ScoredArticle[],
  capSources = false,
  fourthSlot?: (entry: ScoredArticle) => boolean,
): ScoredArticle[] {
  const pool = [...ranked];
  const selected: ScoredArticle[] = [];
  let lastSourceId = '';
  while (pool.length) {
    const bySource = new Map<string, number>();
    const byTopic = new Map<string, number>();
    const adjustedScore = ({ article, score }: ScoredArticle) =>
      score
      - (capSources ? 4 : 2) * (bySource.get(article.sourceId) ?? 0)
      - 3 * (byTopic.get(article.category) ?? 0)
      - (article.sourceId === lastSourceId ? 1.2 : 0);
    for (let slot = 0; slot < 12 && pool.length; slot++) {
      let best = -1;
      let bestScore = -Infinity;
      const eligible = (entry: ScoredArticle) => !capSources || (bySource.get(entry.article.sourceId) ?? 0) < 2;
      const isBreakoutSlot = selected.length === 3 || (selected.length >= 12 && (selected.length - 3) % 9 === 0);
      const recentWindow = selected.slice(-8);
      const reserve = isBreakoutSlot && fourthSlot && !recentWindow.some(fourthSlot)
        ? pool.findIndex(entry => eligible(entry) && fourthSlot(entry)) : -1;
      for (let i = 0; i < pool.length && reserve < 0; i++) {
        if (pool[i].score < bestScore) break;
        if (!eligible(pool[i])) continue;
        const score = adjustedScore(pool[i]);
        if (score > bestScore) {
          best = i;
          bestScore = score;
        }
      }
      if (reserve >= 0) best = reserve;
      if (best < 0) break;
      const [entry] = pool.splice(best, 1);
      selected.push(reserve >= 0 ? { ...entry, reason: 'Wichtiges Thema außerhalb deiner Interessen' } : entry);
      const { sourceId, category } = entry.article;
      lastSourceId = sourceId;
      bySource.set(sourceId, (bySource.get(sourceId) ?? 0) + 1);
      byTopic.set(category, (byTopic.get(category) ?? 0) + 1);
    }
  }
  return selected;
}

const RANKING_REASON_MAP: Record<string, Record<string, string>> = {
  Eilmeldung: {
    de: 'Eilmeldung',
    en: 'Breaking news',
    fr: 'Dernière minute',
    es: 'Última hora',
    it: 'Ultime notizie',
    pt: 'Última hora',
  },
  'Passt zu deinen Interessen': {
    de: 'Passt zu deinen Interessen',
    en: 'Matches your interests',
    fr: 'Correspond à vos centres d’intérêt',
    es: 'Coincide con tus intereses',
    it: 'In linea con i tuoi interessi',
    pt: 'Combina com seus interesses',
  },
  'Wichtiges Thema außerhalb deiner Interessen': {
    de: 'Wichtiges Thema außerhalb deiner Interessen',
    en: 'Important topic outside your usual interests',
    fr: 'Sujet important hors de vos thèmes habituels',
    es: 'Tema importante fuera de tus intereses habituales',
    it: 'Tema importante fuori dai tuoi interessi abituali',
    pt: 'Tema importante fora dos seus interesses habituais',
  },
  'Von mehreren Quellen berichtet': {
    de: 'Von mehreren Quellen berichtet',
    en: 'Reported by multiple sources',
    fr: 'Couvert par plusieurs sources',
    es: 'Cubierto por varias fuentes',
    it: 'Riportato da più fonti',
    pt: 'Noticiado por várias fontes',
  },
  'Weniger davon': {
    de: 'Weniger davon',
    en: 'Less like this',
    fr: 'Moins de ce genre',
    es: 'Menos como esto',
    it: 'Meno contenuti simili',
    pt: 'Menos disso',
  },
};

const TOPIC_INTEREST_TEMPLATES: Record<string, (cat: string) => string> = {
  de: cat => `Passt zu deinem Interesse an ${cat}`,
  en: cat => `Matches your interest in ${cat}`,
  fr: cat => `Correspond à votre intérêt pour ${cat}`,
  es: cat => `Coincide con tu interés en ${cat}`,
  it: cat => `In linea con il tuo interesse per ${cat}`,
  pt: cat => `Combina com seu interesse em ${cat}`,
};

export function localizeRankingReason(
  reason: string | undefined,
  lang: string = 'de',
  categoryLabel?: (category: string) => string,
): string | undefined {
  if (!reason) return undefined;
  const direct = RANKING_REASON_MAP[reason]?.[lang];
  if (direct) return direct;
  const topicPrefix = 'Passt zu deinem Interesse an ';
  if (reason.startsWith(topicPrefix)) {
    const rawCategory = reason.slice(topicPrefix.length);
    const localizedCategory = categoryLabel ? categoryLabel(rawCategory) : rawCategory;
    const format = TOPIC_INTEREST_TEMPLATES[lang] ?? TOPIC_INTEREST_TEMPLATES.de;
    return format(localizedCategory);
  }
  return reason;
}
