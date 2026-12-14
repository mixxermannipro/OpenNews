import type { NewsArticle, NewsSource, PersonalizationProfile } from '../../../types/news';
import {
  isAudioPodcastSource,
  isVideoSource,
  normalizeRegionCode,
} from '../../i18n/regionFormat';

export type LearnedFormat = 'text' | 'audio' | 'video' | 'radio' | 'clips';

const WEIGHT_HALF_LIFE_MS = 21 * 24 * 60 * 60 * 1000;
export const PERSONALIZATION_DAY_MS = 24 * 60 * 60 * 1000;

function weightUpdateTime() {
  const hour = 60 * 60 * 1000;
  return Math.floor(Date.now() / hour) * hour;
}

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
  const decayed = decayProfileWeights(profile, nowMs);
  return {
    ...decayed,
    readIds: [article.id, ...decayed.readIds].slice(0, 600),
    sourceLastOpenedAt: nextLastOpened,
    dismissedUnsubscribeIds: nextDismissed,
    formatWeights: adjustWeight(decayed.formatWeights, format, 0.25),
    regionWeights: regionCode
      ? adjustWeight(decayed.regionWeights, regionCode, 0.2)
      : (decayed.regionWeights ?? {}),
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
