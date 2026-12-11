import type { AISummaryResult, AppLanguage, NewsArticle, NewsSource, PersonalizationProfile } from '../types/news';
import {
  isAudioPodcastSource,
  isVideoSource,
  matchesUserRegionOrLanguage,
  normalizeRegionCode,
  type ContentFormat,
  type UserRegion,
} from './regionFormat';

export type LearnedFormat = 'text' | 'audio' | 'video' | 'radio' | 'clips';

export function createDefaultProfile(): PersonalizationProfile {
  return {
    likedIds: [],
    dislikedIds: [],
    bookmarkedIds: [],
    readIds: [],
    topicWeights: {},
    sourceWeights: {},
    keywordWeights: {},
    readingSecondsByTopic: {},
    readingSecondsBySource: {},
    totalReadingSeconds: 0,
    formatWeights: {},
    regionWeights: {},
    sourceLastOpenedAt: {},
    sourceFirstSeenAt: {},
    dismissedUnsubscribeIds: [],
  };
}

export function normalizeProfile(raw: Partial<PersonalizationProfile> | null | undefined): PersonalizationProfile {
  const base = createDefaultProfile();
  if (!raw) return base;
  return {
    ...base,
    ...raw,
    topicWeights: raw.topicWeights || {},
    sourceWeights: raw.sourceWeights || {},
    keywordWeights: raw.keywordWeights || {},
    readingSecondsByTopic: raw.readingSecondsByTopic || {},
    readingSecondsBySource: raw.readingSecondsBySource || {},
    totalReadingSeconds: typeof raw.totalReadingSeconds === 'number' ? raw.totalReadingSeconds : 0,
    formatWeights: raw.formatWeights || {},
    regionWeights: raw.regionWeights || {},
    sourceLastOpenedAt: raw.sourceLastOpenedAt || {},
    sourceFirstSeenAt: raw.sourceFirstSeenAt || {},
    dismissedUnsubscribeIds: Array.isArray(raw.dismissedUnsubscribeIds) ? raw.dismissedUnsubscribeIds : [],
  };
}

const WEIGHT_HALF_LIFE_MS = 21 * 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function weightUpdateTime() {
  const hour = 60 * 60 * 1000;
  return Math.floor(Date.now() / hour) * hour;
}

export function inferArticleFormat(article: NewsArticle, source?: NewsSource): LearnedFormat {
  const media = article.media ?? [];
  if (media.some(m => (m.type === 'video' || m.type === 'youtube') && m.portrait)) {
    return 'clips';
  }
  if (article.videoUrl || article.youtubeId || media.some(m => m.type === 'video' || m.type === 'youtube')) {
    return 'video';
  }
  if (article.audioUrl || media.some(m => m.type === 'audio')) {
    return 'audio';
  }
  if (source) {
    if (isVideoSource(source)) return 'video';
    if (isAudioPodcastSource(source)) return 'audio';
  }
  return 'text';
}

export function decayProfileWeights(profile: PersonalizationProfile, now = Date.now()): PersonalizationProfile {
  if (profile.weightsUpdatedAt === undefined) return { ...profile, weightsUpdatedAt: now };
  if (now <= profile.weightsUpdatedAt) return profile;
  const factor = 2 ** (-(now - profile.weightsUpdatedAt) / WEIGHT_HALF_LIFE_MS);
  const decay = (weights: Record<string, number> | undefined) => Object.fromEntries(
    Object.entries(weights ?? {}).map(([key, value]) => [key, value * factor]).filter(([, value]) => Math.abs(Number(value)) >= 0.01)
  );
  return {
    ...profile,
    weightsUpdatedAt: now,
    topicWeights: decay(profile.topicWeights),
    sourceWeights: decay(profile.sourceWeights),
    keywordWeights: decay(profile.keywordWeights),
    formatWeights: decay(profile.formatWeights),
    regionWeights: decay(profile.regionWeights),
  };
}

export function resetProfileWeights(profile: PersonalizationProfile): PersonalizationProfile {
  return {
    ...profile,
    topicWeights: {},
    sourceWeights: {},
    keywordWeights: {},
    formatWeights: {},
    regionWeights: {},
    sourceLastOpenedAt: {},
    sourceFirstSeenAt: {},
    dismissedUnsubscribeIds: [],
    weightsUpdatedAt: weightUpdateTime(),
  };
}

export function adjustTopicWeight(
  profile: PersonalizationProfile,
  topic: string,
  delta: number,
): PersonalizationProfile {
  return {
    ...profile,
    topicWeights: adjustWeight(profile.topicWeights, topic, delta),
    weightsUpdatedAt: weightUpdateTime(),
  };
}

export function removeTopicWeight(profile: PersonalizationProfile, topic: string): PersonalizationProfile {
  if (!(topic in profile.topicWeights)) return profile;
  const next = { ...profile.topicWeights };
  delete next[topic];
  return { ...profile, topicWeights: next, weightsUpdatedAt: weightUpdateTime() };
}

export function adjustSourceWeight(
  profile: PersonalizationProfile,
  sourceId: string,
  delta: number,
): PersonalizationProfile {
  return {
    ...profile,
    sourceWeights: adjustWeight(profile.sourceWeights, sourceId, delta),
    weightsUpdatedAt: weightUpdateTime(),
  };
}

export function removeSourceWeight(profile: PersonalizationProfile, sourceId: string): PersonalizationProfile {
  if (!(sourceId in profile.sourceWeights)) return profile;
  const next = { ...profile.sourceWeights };
  delete next[sourceId];
  return { ...profile, sourceWeights: next, weightsUpdatedAt: weightUpdateTime() };
}

function adjustWeight(map: Record<string, number> | undefined, key: string, delta: number): Record<string, number> {
  const next = { ...(map ?? {}) };
  const val = Math.round(((next[key] ?? 0) + delta) * 100) / 100;
  if (Math.abs(val) < 0.05) {
    delete next[key];
  } else {
    next[key] = Math.max(-15, Math.min(30, val));
  }
  return next;
}

export function recordFormatInteraction(
  profile: PersonalizationProfile,
  format: LearnedFormat,
  delta: number,
  options: { region?: string; sourceId?: string; nowMs?: number } = {},
): PersonalizationProfile {
  if (!Number.isFinite(delta) || delta === 0) return profile;
  const decayed = decayProfileWeights(profile, weightUpdateTime());
  const regionCode = normalizeRegionCode(options.region);
  const nextFormatWeights = adjustWeight(decayed.formatWeights, format, delta);
  const nextRegionWeights = regionCode
    ? adjustWeight(decayed.regionWeights, regionCode, delta * 0.7)
    : (decayed.regionWeights ?? {});
  const nextSourceWeights = options.sourceId
    ? adjustWeight(decayed.sourceWeights, options.sourceId, delta * 0.6)
    : decayed.sourceWeights;
  const nextLastOpened = options.sourceId && delta > 0
    ? { ...(decayed.sourceLastOpenedAt ?? {}), [options.sourceId]: options.nowMs ?? Date.now() }
    : (decayed.sourceLastOpenedAt ?? {});

  return {
    ...decayed,
    formatWeights: nextFormatWeights,
    regionWeights: nextRegionWeights,
    sourceWeights: nextSourceWeights,
    sourceLastOpenedAt: nextLastOpened,
  };
}

/**
 * Records a gentle negative signal when a user skips a clip or story quickly.
 * Never removes or blocks the source; simply teaches local ranking preferences.
 */
export function recordArticleSkip(
  profile: PersonalizationProfile,
  article: NewsArticle,
  source?: NewsSource,
): PersonalizationProfile {
  const decayed = decayProfileWeights(profile, weightUpdateTime());
  const format = inferArticleFormat(article, source);
  const regionCode = normalizeRegionCode(source?.region);
  return {
    ...decayed,
    topicWeights: adjustWeight(decayed.topicWeights, article.category, -0.35),
    sourceWeights: adjustWeight(decayed.sourceWeights, article.sourceId, -0.45),
    formatWeights: adjustWeight(decayed.formatWeights, format, -0.5),
    regionWeights: regionCode
      ? adjustWeight(decayed.regionWeights, regionCode, -0.25)
      : (decayed.regionWeights ?? {}),
  };
}

export function recordSourceSubscriptions(
  profile: PersonalizationProfile,
  sourceIds: readonly string[],
  nowMs: number = Date.now(),
): PersonalizationProfile {
  const existing = profile.sourceFirstSeenAt ?? {};
  let changed = false;
  const next = { ...existing };
  for (const id of sourceIds) {
    if (!next[id]) {
      next[id] = nowMs;
      changed = true;
    }
  }
  if (!changed) return profile;
  return { ...profile, sourceFirstSeenAt: next };
}

export function toggleArticleLike(
  profile: PersonalizationProfile,
  article: NewsArticle,
  source?: NewsSource,
): PersonalizationProfile {
  profile = decayProfileWeights(profile, weightUpdateTime());
  const alreadyLiked = profile.likedIds.includes(article.id);
  const wasDisliked = profile.dislikedIds.includes(article.id);
  const topicDelta = alreadyLiked ? -3 : wasDisliked ? 5.5 : 3;
  const sourceDelta = alreadyLiked ? -3 : wasDisliked ? 4.5 : 3;
  const keywordDelta = alreadyLiked ? -1 : wasDisliked ? 2.2 : 1;
  const formatDelta = alreadyLiked ? -1.2 : wasDisliked ? 2.0 : 1.2;
  const regionDelta = alreadyLiked ? -1.0 : wasDisliked ? 1.6 : 1.0;

  const topicWeights = adjustWeight(profile.topicWeights, article.category, topicDelta);
  const sourceWeights = adjustWeight(profile.sourceWeights, article.sourceId, sourceDelta);
  const format = inferArticleFormat(article, source);
  const formatWeights = adjustWeight(profile.formatWeights, format, formatDelta);
  const regionCode = normalizeRegionCode(source?.region);
  const regionWeights = regionCode
    ? adjustWeight(profile.regionWeights, regionCode, regionDelta)
    : (profile.regionWeights ?? {});
  let keywordWeights = { ...profile.keywordWeights };
  for (const kw of article.keywords.slice(0, 6)) {
    keywordWeights = adjustWeight(keywordWeights, kw, keywordDelta);
  }

  return {
    ...profile,
    likedIds: alreadyLiked
      ? profile.likedIds.filter((id) => id !== article.id)
      : [article.id, ...profile.likedIds],
    dislikedIds: alreadyLiked
      ? profile.dislikedIds
      : profile.dislikedIds.filter((id) => id !== article.id),
    topicWeights,
    sourceWeights,
    keywordWeights,
    formatWeights,
    regionWeights,
  };
}

export function toggleArticleDislike(
  profile: PersonalizationProfile,
  article: NewsArticle,
  source?: NewsSource,
): PersonalizationProfile {
  profile = decayProfileWeights(profile, weightUpdateTime());
  const alreadyDisliked = profile.dislikedIds.includes(article.id);
  const wasLiked = profile.likedIds.includes(article.id);
  const topicDelta = alreadyDisliked ? 2.5 : wasLiked ? -5.5 : -2.5;
  const sourceDelta = alreadyDisliked ? 1.5 : wasLiked ? -4.5 : -1.5;
  const keywordDelta = alreadyDisliked ? 1.2 : wasLiked ? -2.2 : -1.2;
  const formatDelta = alreadyDisliked ? 0.8 : wasLiked ? -2.0 : -0.8;
  const regionDelta = alreadyDisliked ? 0.6 : wasLiked ? -1.6 : -0.6;

  let keywordWeights = { ...profile.keywordWeights };
  for (const kw of article.keywords.slice(0, 6)) {
    keywordWeights = adjustWeight(keywordWeights, kw, keywordDelta);
  }

  const topicWeights = adjustWeight(profile.topicWeights, article.category, topicDelta);
  const sourceWeights = adjustWeight(profile.sourceWeights, article.sourceId, sourceDelta);
  const format = inferArticleFormat(article, source);
  const formatWeights = adjustWeight(profile.formatWeights, format, formatDelta);
  const regionCode = normalizeRegionCode(source?.region);
  const regionWeights = regionCode
    ? adjustWeight(profile.regionWeights, regionCode, regionDelta)
    : (profile.regionWeights ?? {});

  return {
    ...profile,
    dislikedIds: alreadyDisliked
      ? profile.dislikedIds.filter((id) => id !== article.id)
      : [article.id, ...profile.dislikedIds].slice(0, 400),
    likedIds: alreadyDisliked
      ? profile.likedIds
      : profile.likedIds.filter((id) => id !== article.id),
    keywordWeights,
    topicWeights,
    sourceWeights,
    formatWeights,
    regionWeights,
  };
}

/**
 * Explicit "Weniger davon" swipe action: hides the article and teaches the local
 * ranking algorithm to down-rank its topic, keywords, and gently its source.
 */
export function dismissArticleLessLikeThis(
  profile: PersonalizationProfile,
  article: NewsArticle,
  source?: NewsSource,
): PersonalizationProfile {
  if (profile.dislikedIds.includes(article.id)) return profile;
  return toggleArticleDislike(profile, article, source);
}

export function toggleArticleBookmark(
  profile: PersonalizationProfile,
  article: NewsArticle,
  source?: NewsSource,
): PersonalizationProfile {
  profile = decayProfileWeights(profile, weightUpdateTime());
  const alreadySaved = profile.bookmarkedIds.includes(article.id);
  const delta = alreadySaved ? -1.5 : 1.5;
  const format = inferArticleFormat(article, source);
  const regionCode = normalizeRegionCode(source?.region);

  return {
    ...profile,
    bookmarkedIds: alreadySaved
      ? profile.bookmarkedIds.filter((id) => id !== article.id)
      : [article.id, ...profile.bookmarkedIds],
    topicWeights: adjustWeight(profile.topicWeights, article.category, delta),
    sourceWeights: adjustWeight(profile.sourceWeights, article.sourceId, delta),
    formatWeights: adjustWeight(profile.formatWeights, format, delta * 0.6),
    regionWeights: regionCode
      ? adjustWeight(profile.regionWeights, regionCode, delta * 0.5)
      : (profile.regionWeights ?? {}),
  };
}

export function recordArticleRead(
  profile: PersonalizationProfile,
  article: NewsArticle,
  source?: NewsSource,
  nowMs: number = Date.now(),
): PersonalizationProfile {
  const alreadyRead = profile.readIds.includes(article.id);
  const nextLastOpened = {
    ...(profile.sourceLastOpenedAt ?? {}),
    [article.sourceId]: nowMs,
  };
  const nextDismissed = (profile.dismissedUnsubscribeIds ?? []).filter(id => id !== article.sourceId);
  if (alreadyRead) {
    return {
      ...profile,
      sourceLastOpenedAt: nextLastOpened,
      dismissedUnsubscribeIds: nextDismissed,
    };
  }
  const regionCode = normalizeRegionCode(source?.region);
  const format = inferArticleFormat(article, source);
  return {
    ...profile,
    readIds: [article.id, ...profile.readIds].slice(0, 600),
    sourceLastOpenedAt: nextLastOpened,
    dismissedUnsubscribeIds: nextDismissed,
    formatWeights: adjustWeight(profile.formatWeights, format, 0.25),
    regionWeights: regionCode
      ? adjustWeight(profile.regionWeights, regionCode, 0.2)
      : (profile.regionWeights ?? {}),
  };
}

export function recordReadingDuration(
  profile: PersonalizationProfile,
  article: NewsArticle,
  seconds: number,
  source?: NewsSource,
): PersonalizationProfile {
  const clamped = Math.max(0, Math.min(600, Math.round(seconds)));
  if (!Number.isFinite(clamped) || clamped < 3) return profile;

  profile = decayProfileWeights(profile, weightUpdateTime());

  // Passive reading is a small signal, even when a reader stays open for minutes.
  const expectedSeconds = Math.max(20, article.readingTimeMin * 60);
  const weightDelta = Math.min(0.5, clamped / expectedSeconds * 0.5);
  const keywordDelta = Math.min(0.2, weightDelta * 0.4);
  const nextTopicSecs = {
    ...profile.readingSecondsByTopic,
    [article.category]: (profile.readingSecondsByTopic[article.category] ?? 0) + clamped,
  };
  const nextSourceSecs = {
    ...profile.readingSecondsBySource,
    [article.sourceId]: (profile.readingSecondsBySource[article.sourceId] ?? 0) + clamped,
  };
  let keywordWeights = { ...profile.keywordWeights };
  if (keywordDelta >= 0.05) {
    for (const kw of article.keywords.slice(0, 6)) {
      keywordWeights = adjustWeight(keywordWeights, kw, keywordDelta);
    }
  }

  const format = inferArticleFormat(article, source);
  const regionCode = normalizeRegionCode(source?.region);

  return {
    ...profile,
    readingSecondsByTopic: nextTopicSecs,
    readingSecondsBySource: nextSourceSecs,
    totalReadingSeconds: (profile.totalReadingSeconds ?? 0) + clamped,
    topicWeights: adjustWeight(profile.topicWeights, article.category, weightDelta),
    sourceWeights: adjustWeight(profile.sourceWeights, article.sourceId, weightDelta * 0.8),
    keywordWeights,
    formatWeights: adjustWeight(profile.formatWeights, format, weightDelta * 0.5),
    regionWeights: regionCode
      ? adjustWeight(profile.regionWeights, regionCode, weightDelta * 0.5)
      : (profile.regionWeights ?? {}),
  };
}

export interface StaleSourceSuggestion {
  source: NewsSource;
  daysSinceLastOpen: number;
  neverOpened: boolean;
}

/**
 * Finds subscribed sources that have not been opened for at least `staleDays` (default 21).
 * Suggestions are strictly advisory — never automatically unsubscribed.
 */
export function getStaleSubscribedSources(
  sources: readonly NewsSource[],
  profile: PersonalizationProfile,
  options: { nowMs?: number; staleDays?: number; limit?: number } = {},
): StaleSourceSuggestion[] {
  const nowMs = options.nowMs ?? Date.now();
  const staleDays = options.staleDays ?? 21;
  const limit = options.limit ?? 5;
  const cutoffMs = nowMs - staleDays * DAY_MS;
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
    const daysSinceLastOpen = Math.max(staleDays, Math.floor((nowMs - referenceTs) / DAY_MS));
    suggestions.push({
      source,
      daysSinceLastOpen,
      neverOpened: lastOpened === undefined,
    });
  }

  suggestions.sort((a, b) => b.daysSinceLastOpen - a.daysSinceLastOpen || a.source.name.localeCompare(b.source.name));
  return suggestions.slice(0, limit);
}

export function dismissUnsubscribeSuggestion(
  profile: PersonalizationProfile,
  sourceId: string,
): PersonalizationProfile {
  const existing = profile.dismissedUnsubscribeIds ?? [];
  if (existing.includes(sourceId)) return profile;
  return {
    ...profile,
    dismissedUnsubscribeIds: [...existing, sourceId].slice(-200),
  };
}

export interface RecommendedSource {
  source: NewsSource;
  score: number;
  matchedTopic?: string;
}

/**
 * Recommends new unsubscribed sources ("Für dich") based on chosen country/languages,
 * preferred formats, and locally learned topic, region, and format weights.
 */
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

  const publishedMs = Date.parse(article.publishedAt) || nowMs;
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
  ranked: ScoredArticle[], capSources = false,
  fourthSlot?: (entry: ScoredArticle) => boolean,
): ScoredArticle[] {
  const pool = [...ranked];
  const selected: ScoredArticle[] = [];
  let lastSourceId = '';
  // Mix each page of recommendations. Consider other topics even if one source
  // supplies most of the initial candidates, and gently avoid back-to-back repeats.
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

function normalizeSentenceCompare(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function sentencesTooSimilar(a: string, b: string): boolean {
  const na = normalizeSentenceCompare(a);
  const nb = normalizeSentenceCompare(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.length >= 24 && nb.length >= 24 && (na.includes(nb) || nb.includes(na))) return true;
  const setA = new Set(na.split(' ').filter(w => w.length >= 4));
  const setB = new Set(nb.split(' ').filter(w => w.length >= 4));
  if (setA.size < 3 || setB.size < 3) return false;
  let shared = 0;
  for (const w of setA) if (setB.has(w)) shared++;
  return shared / Math.min(setA.size, setB.size) >= 0.72;
}

export function generateLocalExtractiveSummary(article: NewsArticle, lang: string = 'de'): AISummaryResult {
  const segmenter = new Intl.Segmenter(lang, { granularity: 'sentence' });
  const split = (text: string) =>
    [...segmenter.segment(text)]
      .map(item => item.segment.replace(/\s+/g, ' ').trim())
      .filter(s => s.length >= 28 && !/^(?:Foto|Bild|Stand|Quelle|Video|Audio)\s*:/i.test(s));

  const teaser = (article.summary ?? '').trim();
  const title = (article.title ?? '').trim();
  const bodyParagraphs = (article.paragraphs ?? [])
    .map(p => p.trim())
    .filter(p => p.length >= 28 && !sentencesTooSimilar(p, title));

  const bodySentences = bodyParagraphs.flatMap(p => split(p));
  const distinctBodySentences = bodySentences.filter(
    sentence => !sentencesTooSimilar(sentence, title) && (!teaser || !sentencesTooSimilar(sentence, teaser)),
  );

  // Deduplicate near-identical body sentences
  const uniqueBody: string[] = [];
  for (const s of distinctBodySentences) {
    if (!uniqueBody.some(existing => sentencesTooSimilar(existing, s))) {
      uniqueBody.push(s);
    }
  }

  // If we have genuine full-article body content beyond the teaser, score & pick key facts
  if (uniqueBody.length >= 2) {
    const titleTerms = new Set(
      normalizeSentenceCompare(title)
        .split(' ')
        .filter(w => w.length >= 4),
    );
    const freq = new Map<string, number>();
    for (const s of uniqueBody) {
      for (const w of new Set(normalizeSentenceCompare(s).split(' ').filter(t => t.length >= 5))) {
        freq.set(w, (freq.get(w) ?? 0) + 1);
      }
    }

    const scored = uniqueBody.map((sentence, idx) => {
      const words = normalizeSentenceCompare(sentence).split(' ').filter(Boolean);
      const uniqueWords = new Set(words.filter(w => w.length >= 4));
      let topicScore = 0;
      for (const w of uniqueWords) {
        if (titleTerms.has(w)) topicScore += 1.6;
        const f = freq.get(w) ?? 0;
        if (f >= 2) topicScore += Math.min(2, f * 0.45);
      }
      const hasFigures = /\b\d+(?:[.,]\d+)?\s*(?:%|Prozent|Euro|Millionen|Milliarden|Menschen|Jahre|Grad|Kilometer)?\b/i.test(sentence) ? 1.1 : 0;
      const lengthBonus = sentence.length >= 60 && sentence.length <= 210 ? 1.2 : sentence.length > 260 ? -0.8 : 0.2;
      const positionBonus = idx === 0 ? 0.6 : idx < 4 ? 0.4 : idx >= uniqueBody.length - 2 ? 0.35 : 0.1;
      const quotePenalty = /^[„"«]/.test(sentence) ? -0.4 : 0;
      return { sentence, idx, score: topicScore + hasFigures + lengthBonus + positionBonus + quotePenalty };
    });

    const picked = scored
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .sort((a, b) => a.idx - b.idx)
      .map(item => item.sentence);

    return {
      bullets: picked,
      mode: 'local',
      isPreviewOnly: false,
      providerLabel: 'Lokale Textanalyse',
      generatedAt: new Date().toISOString(),
    };
  }

  // Only teaser/short text available: honestly mark as preview-only so UI can label it "Vorschau"
  const fallbackText = bodyParagraphs.join(' ').trim() || teaser || title;
  const fallbackSentences = split(fallbackText);
  const bullets = [...new Set(fallbackSentences)].slice(0, 3);
  return {
    bullets: bullets.length ? bullets : [fallbackText || title],
    mode: 'local',
    isPreviewOnly: true,
    providerLabel: 'Lokale Vorschau',
    generatedAt: new Date().toISOString(),
  };
}

export function formatRelativeTimeDe(isoDate: string, nowMs: number = Date.now()): string {
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return 'Gerade eben';
  const diffMin = Math.max(1, Math.floor((nowMs - ts) / 60000));
  if (diffMin < 60) return `Vor ${diffMin} Min.`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Vor ${diffHours} Std.`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Gestern';
  return `Vor ${diffDays} Tagen`;
}

export function getTimeGreetingDe(date: Date = new Date()): string {
  const h = date.getHours();
  if (h >= 5 && h < 11) return 'Guten Morgen';
  if (h >= 11 && h < 18) return 'Guten Tag';
  return 'Guten Abend';
}
