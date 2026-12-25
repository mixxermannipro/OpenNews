import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { triggerHaptic } from '../lib/platform/haptics';
import {
  adjustSourceWeight,
  adjustTopicWeight,
  createDefaultProfile,
  decayProfileWeights,
  dismissArticleLessLikeThis,
  dismissUnsubscribeSuggestion,
  normalizeProfile,
  recordArticleRead,
  recordArticleSkip,
  recordReadingDuration,
  removeSourceWeight,
  removeTopicWeight,
  resetProfileWeights,
  toggleArticleBookmark,
  toggleArticleDislike,
  toggleArticleLike,
} from '../lib/search/personalization';
import type { AppPreferences } from '../lib/storage/preferences';
import type { NewsArticle, NewsSource, PersonalizationProfile } from '../types/news';
import { useLocalStorage } from './useLocalStorage';

export interface LessLikeThisUndoPatch {
  articleId: string;
  wasLiked: boolean;
  wasDisliked: boolean;
  siblingIds?: string[];
  previouslyLikedSiblingIds?: string[];
  previouslyDislikedSiblingIds?: string[];
  topicDiff: Record<string, number>;
  sourceDiff: Record<string, number>;
  keywordDiff: Record<string, number>;
  formatDiff: Record<string, number>;
  regionDiff: Record<string, number>;
}

function resolveSiblingIds(leadId: string, candidateIds?: readonly string[]): string[] {
  if (!candidateIds?.length) return [];
  const unique = new Set<string>();
  for (const id of candidateIds) {
    if (id && id !== leadId) unique.add(id);
  }
  return [...unique];
}

function applyClusterDislikeIds(
  profile: PersonalizationProfile,
  leadId: string,
  siblingIds: readonly string[],
): PersonalizationProfile {
  const uniqueSiblings = resolveSiblingIds(leadId, siblingIds);
  if (uniqueSiblings.length === 0) return profile;
  const siblingSet = new Set(uniqueSiblings);
  const existingDisliked = new Set(profile.dislikedIds);
  const newSiblings = uniqueSiblings.filter(id => !existingDisliked.has(id));
  const hasLikedSibling = profile.likedIds.some(id => siblingSet.has(id));
  if (newSiblings.length === 0 && !hasLikedSibling) return profile;

  const dislikedIds = newSiblings.length > 0
    ? [leadId, ...newSiblings, ...profile.dislikedIds.filter(id => id !== leadId)].slice(0, 400)
    : profile.dislikedIds;
  const likedIds = hasLikedSibling
    ? profile.likedIds.filter(id => !siblingSet.has(id))
    : profile.likedIds;

  return {
    ...profile,
    dislikedIds,
    likedIds,
  };
}

function computeWeightDiff(
  before: Record<string, number> | undefined,
  after: Record<string, number> | undefined,
): Record<string, number> {
  const diff: Record<string, number> = {};
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  for (const key of keys) {
    const delta = Math.round(((after?.[key] ?? 0) - (before?.[key] ?? 0)) * 100) / 100;
    if (delta !== 0) diff[key] = delta;
  }
  return diff;
}

function subtractWeightDiff(
  current: Record<string, number> | undefined,
  diff: Record<string, number>,
): Record<string, number> {
  const next = { ...(current ?? {}) };
  for (const [key, delta] of Object.entries(diff)) {
    const val = Math.round(((next[key] ?? 0) - delta) * 100) / 100;
    if (Math.abs(val) < 0.05) {
      delete next[key];
    } else {
      next[key] = Math.max(-15, Math.min(30, val));
    }
  }
  return next;
}

export function createLessLikeThisUndoPatch(
  articleId: string,
  before: PersonalizationProfile,
  after: PersonalizationProfile,
  siblingIds: readonly string[] = [],
): LessLikeThisUndoPatch {
  const uniqueSiblings = resolveSiblingIds(articleId, siblingIds);
  const previouslyLikedSiblingIds = uniqueSiblings.filter(id => before.likedIds.includes(id));
  const previouslyDislikedSiblingIds = uniqueSiblings.filter(id => before.dislikedIds.includes(id));
  return {
    articleId,
    wasLiked: before.likedIds.includes(articleId),
    wasDisliked: before.dislikedIds.includes(articleId),
    ...(uniqueSiblings.length > 0 && {
      siblingIds: uniqueSiblings,
      previouslyLikedSiblingIds,
      previouslyDislikedSiblingIds,
    }),
    topicDiff: computeWeightDiff(before.topicWeights, after.topicWeights),
    sourceDiff: computeWeightDiff(before.sourceWeights, after.sourceWeights),
    keywordDiff: computeWeightDiff(before.keywordWeights, after.keywordWeights),
    formatDiff: computeWeightDiff(before.formatWeights, after.formatWeights),
    regionDiff: computeWeightDiff(before.regionWeights, after.regionWeights),
  };
}

/**
 * Stellt nur die Rücknahme eines einzelnen „Weniger davon" auf den aktuellen Profilstand wieder her,
 * ohne parallele Likes/Lesezeichen/Lesezeiten der letzten Sekunden zu überschreiben.
 */
export function applyLessLikeThisUndoPatch(
  latest: PersonalizationProfile,
  patch: LessLikeThisUndoPatch,
): PersonalizationProfile {
  const normalized = normalizeProfile(latest);
  const previouslyDislikedSiblings = new Set(patch.previouslyDislikedSiblingIds ?? []);
  const removedSiblings = new Set(
    (patch.siblingIds ?? []).filter(id => !previouslyDislikedSiblings.has(id)),
  );
  const dislikedIds = normalized.dislikedIds.filter(id => {
    if (id === patch.articleId) return patch.wasDisliked;
    return !removedSiblings.has(id);
  });
  const likedSet = new Set(normalized.likedIds);
  const restoredLikes: string[] = [];
  if (patch.wasLiked && !likedSet.has(patch.articleId)) {
    restoredLikes.push(patch.articleId);
    likedSet.add(patch.articleId);
  }
  for (const id of patch.previouslyLikedSiblingIds ?? []) {
    if (!likedSet.has(id)) {
      restoredLikes.push(id);
      likedSet.add(id);
    }
  }
  const likedIds = restoredLikes.length > 0
    ? [...restoredLikes, ...normalized.likedIds]
    : normalized.likedIds;

  return {
    ...normalized,
    likedIds,
    dislikedIds,
    topicWeights: subtractWeightDiff(normalized.topicWeights, patch.topicDiff),
    sourceWeights: subtractWeightDiff(normalized.sourceWeights, patch.sourceDiff),
    keywordWeights: subtractWeightDiff(normalized.keywordWeights, patch.keywordDiff),
    formatWeights: subtractWeightDiff(normalized.formatWeights, patch.formatDiff),
    regionWeights: subtractWeightDiff(normalized.regionWeights, patch.regionDiff),
  };
}

export function usePersonalizationState({
  feedClock,
  sourcesById,
  preferences,
  setPreferences,
  setSavedArticles,
  getClusterReportIds,
  onClearReaderSnapshot,
  onRemoveFromReaderSnapshot,
  onGoBack,
}: {
  feedClock: number;
  sourcesById: Map<string, NewsSource>;
  preferences: AppPreferences;
  setPreferences: Dispatch<SetStateAction<AppPreferences>>;
  setSavedArticles: Dispatch<SetStateAction<Record<string, NewsArticle>>>;
  getClusterReportIds?: (articleId: string) => readonly string[];
  onClearReaderSnapshot: () => void;
  onRemoveFromReaderSnapshot: (articleId: string) => void;
  onGoBack: () => void;
}) {
  const [profile, setProfile] = useLocalStorage<PersonalizationProfile>('opennews_profile', createDefaultProfile());

  useEffect(() => {
    if (profile.weightsUpdatedAt === undefined) {
      setProfile(previous => decayProfileWeights(normalizeProfile(previous)));
    }
  }, [profile.weightsUpdatedAt, setProfile]);

  const normalizedProfile = useMemo(
    () => decayProfileWeights(normalizeProfile(profile), feedClock),
    [profile, feedClock],
  );

  const homeProfile = useMemo(() => {
    const topicWeights = { ...normalizedProfile.topicWeights };
    for (const topic of preferences.topics) topicWeights[topic] = (topicWeights[topic] ?? 0) + 4;
    return { ...normalizedProfile, topicWeights };
  }, [normalizedProfile, preferences.topics]);

  const mutedSourceIds = useMemo(
    () => new Set(preferences.mutedSourceIds ?? []),
    [preferences.mutedSourceIds],
  );

  const [undoDismiss, setUndoDismiss] = useState<{
    article: NewsArticle;
    patch: LessLikeThisUndoPatch;
  } | null>(null);
  const undoTimerRef = useRef<number | undefined>(undefined);

  const [mutedSourceToast, setMutedSourceToast] = useState<{ sourceId: string; sourceName: string } | null>(null);
  const mutedSourceTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => {
    window.clearTimeout(undoTimerRef.current);
    window.clearTimeout(mutedSourceTimerRef.current);
  }, []);

  const handleToggleBookmark = useCallback((article: NewsArticle) => {
    triggerHaptic('success');
    setSavedArticles(previous => (previous[article.id] ? previous : { ...previous, [article.id]: article }));
    setProfile(prev => toggleArticleBookmark(normalizeProfile(prev), article, sourcesById.get(article.sourceId)));
  }, [setProfile, setSavedArticles, sourcesById]);

  const handleToggleLike = useCallback((article: NewsArticle) => {
    triggerHaptic('toggle');
    setSavedArticles(previous => (previous[article.id] ? previous : { ...previous, [article.id]: article }));
    setProfile(prev => toggleArticleLike(normalizeProfile(prev), article, sourcesById.get(article.sourceId)));
  }, [setProfile, setSavedArticles, sourcesById]);

  const handleToggleDislike = useCallback((article: NewsArticle) => {
    triggerHaptic('warning');
    const wasDisliked = normalizedProfile.dislikedIds.includes(article.id);
    setProfile(prev => toggleArticleDislike(normalizeProfile(prev), article, sourcesById.get(article.sourceId)));
    if (!wasDisliked) onRemoveFromReaderSnapshot(article.id);
    onGoBack();
  }, [normalizedProfile, setProfile, onRemoveFromReaderSnapshot, onGoBack, sourcesById]);

  const handleToggleRead = useCallback((article: NewsArticle) => {
    triggerHaptic('selection');
    setProfile(prev => {
      const normalized = normalizeProfile(prev);
      const isRead = normalized.readIds.includes(article.id);
      return {
        ...normalized,
        readIds: isRead
          ? normalized.readIds.filter(id => id !== article.id)
          : [article.id, ...normalized.readIds].slice(0, 600),
      };
    });
  }, [setProfile]);

  const handleMarkAllRead = useCallback((articleIds: string[]) => {
    if (!articleIds.length) return;
    setProfile(prev => {
      const normalized = normalizeProfile(prev);
      const existing = new Set(normalized.readIds);
      const additions = articleIds.filter(id => !existing.has(id));
      if (!additions.length) return normalized;
      return {
        ...normalized,
        readIds: [...additions, ...normalized.readIds].slice(0, 600),
      };
    });
  }, [setProfile]);

  const handleRecordReadingDuration = useCallback((article: NewsArticle, seconds: number) => {
    setProfile(prev => recordReadingDuration(normalizeProfile(prev), article, seconds, sourcesById.get(article.sourceId)));
  }, [setProfile, sourcesById]);

  const handleDismissLessLikeThis = useCallback((article: NewsArticle, siblingIds?: readonly string[]) => {
    window.clearTimeout(undoTimerRef.current);
    const source = sourcesById.get(article.sourceId);
    const resolvedSiblingIds = resolveSiblingIds(article.id, siblingIds ?? getClusterReportIds?.(article.id));
    const snapshot = normalizeProfile(profile);
    const dismissed = applyClusterDislikeIds(
      dismissArticleLessLikeThis(snapshot, article, source),
      article.id,
      resolvedSiblingIds,
    );
    const patch = createLessLikeThisUndoPatch(article.id, snapshot, dismissed, resolvedSiblingIds);
    setProfile(prev => applyClusterDislikeIds(
      dismissArticleLessLikeThis(normalizeProfile(prev), article, source),
      article.id,
      resolvedSiblingIds,
    ));
    onRemoveFromReaderSnapshot(article.id);
    setUndoDismiss({ article, patch });
    undoTimerRef.current = window.setTimeout(() => setUndoDismiss(null), 5200);
  }, [profile, setProfile, sourcesById, getClusterReportIds, onRemoveFromReaderSnapshot]);

  const handleUndoDismiss = useCallback(() => {
    if (!undoDismiss) return;
    window.clearTimeout(undoTimerRef.current);
    const { patch } = undoDismiss;
    setProfile(prev => applyLessLikeThisUndoPatch(prev, patch));
    onClearReaderSnapshot();
    setUndoDismiss(null);
  }, [undoDismiss, setProfile, onClearReaderSnapshot]);

  const handleSkipClip = useCallback((article: NewsArticle) => {
    setProfile(prev => recordArticleSkip(normalizeProfile(prev), article, sourcesById.get(article.sourceId)));
  }, [setProfile, sourcesById]);

  const handleDismissStaleSource = useCallback((sourceId: string) => {
    setProfile(prev => dismissUnsubscribeSuggestion(normalizeProfile(prev), sourceId));
  }, [setProfile]);

  const handleMuteSource = useCallback((sourceId: string, sourceName: string) => {
    triggerHaptic('warning');
    window.clearTimeout(mutedSourceTimerRef.current);
    setPreferences(previous => {
      const current = previous.mutedSourceIds ?? [];
      if (current.includes(sourceId)) return previous;
      return { ...previous, mutedSourceIds: [...current, sourceId] };
    });
    onClearReaderSnapshot();
    setMutedSourceToast({ sourceId, sourceName });
    mutedSourceTimerRef.current = window.setTimeout(() => setMutedSourceToast(null), 6000);
  }, [setPreferences, onClearReaderSnapshot]);

  const handleUndoMuteSource = useCallback(() => {
    if (!mutedSourceToast) return;
    window.clearTimeout(mutedSourceTimerRef.current);
    const { sourceId } = mutedSourceToast;
    setPreferences(previous => ({
      ...previous,
      mutedSourceIds: (previous.mutedSourceIds ?? []).filter(id => id !== sourceId),
    }));
    onClearReaderSnapshot();
    setMutedSourceToast(null);
  }, [mutedSourceToast, setPreferences, onClearReaderSnapshot]);

  const handleAdjustTopicWeight = useCallback((topic: string, delta: number) => {
    setProfile(prev => adjustTopicWeight(normalizeProfile(prev), topic, delta));
  }, [setProfile]);

  const handleRemoveTopicWeight = useCallback((topic: string) => {
    setProfile(prev => removeTopicWeight(normalizeProfile(prev), topic));
  }, [setProfile]);

  const handleAdjustSourceWeight = useCallback((sourceId: string, delta: number) => {
    setProfile(prev => adjustSourceWeight(normalizeProfile(prev), sourceId, delta));
  }, [setProfile]);

  const handleRemoveSourceWeight = useCallback((sourceId: string) => {
    setProfile(prev => removeSourceWeight(normalizeProfile(prev), sourceId));
  }, [setProfile]);

  const handleResetAlgorithm = useCallback(() => {
    setProfile(prev => resetProfileWeights(normalizeProfile(prev)));
  }, [setProfile]);

  const handleEngagedMedia = useCallback((article: NewsArticle, seconds: number) => {
    setProfile(previous => {
      const normalized = normalizeProfile(previous);
      const source = sourcesById.get(article.sourceId);
      return normalized.readIds.includes(article.id)
        ? normalized
        : recordReadingDuration(recordArticleRead(normalized, article, source), article, seconds, source);
    });
  }, [setProfile, sourcesById]);

  return {
    profile,
    setProfile,
    normalizedProfile,
    homeProfile,
    mutedSourceIds,
    undoDismiss,
    mutedSourceToast,
    handleToggleBookmark,
    handleToggleLike,
    handleToggleDislike,
    handleToggleRead,
    handleMarkAllRead,
    handleRecordReadingDuration,
    handleDismissLessLikeThis,
    handleUndoDismiss,
    handleSkipClip,
    handleDismissStaleSource,
    handleMuteSource,
    handleUndoMuteSource,
    handleAdjustTopicWeight,
    handleRemoveTopicWeight,
    handleAdjustSourceWeight,
    handleRemoveSourceWeight,
    handleResetAlgorithm,
    handleEngagedMedia,
  };
}
