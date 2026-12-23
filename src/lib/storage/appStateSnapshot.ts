import type { Dispatch, SetStateAction } from 'react';
import type {
  AIProviderConfig,
  NewsArticle,
  NewsSource,
  NotificationSettings,
  PersonalizationProfile,
  ReaderFontFamily,
  ThemeMode,
  TTSProviderConfig,
} from '../../types/news';
import type { AndroidAutoSettings } from '../audio/androidAuto';
import type { DailyBriefingSettings } from '../audio/dailyBriefing';
import type { ArticleHighlight, AudioPositionEntry, ReadingProgressEntry } from '../reader/readerExtras';
import type { MutedKeywordRule } from '../search/keywordFilter';
import { sanitizeSmartFeeds, type SmartFeed } from '../search/smartFeeds';
import { sanitizeBookmarkCollections, type BookmarkCollectionsState } from './bookmarkCollections';
import type { DeviceBackupExtras, ParsedDeviceBackup } from './deviceBackup';
import type { AppPreferences } from './preferences';
import type { AiBackupSettings, ReaderBackupSettings, TtsBackupSettings } from './stateSanitizers';
import { safeStorageSetRaw } from './storage';
import type { MaterializedSyncState, SyncFlags, SyncStateInput } from './syncTypes';

export interface AppStateSnapshotValues {
  preferences: AppPreferences;
  fontFamily: ReaderFontFamily;
  newspaperMode: boolean;
  theme: ThemeMode;
  notifications: NotificationSettings;
  briefingSettings: DailyBriefingSettings;
  androidAutoSettings: AndroidAutoSettings;
  aiConfig: AIProviderConfig;
  ttsConfig: TTSProviderConfig;
  onboarded: boolean;
  autoTranslate: boolean;
  backgroundPlayback: boolean;
  bookmarkCollections: BookmarkCollectionsState;
  sources: NewsSource[];
  savedArticles: Record<string, NewsArticle>;
  profile: PersonalizationProfile;
  highlights: ArticleHighlight[];
  smartFeeds: SmartFeed[];
  mutedKeywords: MutedKeywordRule[];
  trackedKeywords: string[];
  readingQueueIds: string[];
  radioFavorites: string[];
  readingProgress: Record<string, ReadingProgressEntry>;
  audioPositions: Record<string, AudioPositionEntry>;
  radioPlayCounts: Record<string, number>;
  readArticles: NewsArticle[];
}

export interface AppStateSnapshotSetters {
  setPreferences: Dispatch<SetStateAction<AppPreferences>>;
  setFontFamily: Dispatch<SetStateAction<ReaderFontFamily>>;
  setNewspaperMode: Dispatch<SetStateAction<boolean>>;
  setTheme: Dispatch<SetStateAction<ThemeMode>>;
  setNotifications: Dispatch<SetStateAction<NotificationSettings>>;
  setBriefingSettings: Dispatch<SetStateAction<DailyBriefingSettings>>;
  setAndroidAutoSettings: Dispatch<SetStateAction<AndroidAutoSettings>>;
  updateAIConfig?: (next: AIProviderConfig) => void;
  updateTTSConfig?: (next: TTSProviderConfig) => void;
  applySyncedAIConfig?: (next: AiBackupSettings) => void;
  applySyncedTTSConfig?: (next: TtsBackupSettings) => void;
  setOnboarded: Dispatch<SetStateAction<boolean>>;
  setAutoTranslate: Dispatch<SetStateAction<boolean>>;
  setBackgroundPlayback: Dispatch<SetStateAction<boolean>>;
  setBookmarkCollections: Dispatch<SetStateAction<BookmarkCollectionsState>>;
  setSources: Dispatch<SetStateAction<NewsSource[]>>;
  setSavedArticles: Dispatch<SetStateAction<Record<string, NewsArticle>>>;
  setProfile: Dispatch<SetStateAction<PersonalizationProfile>>;
  setHighlights: Dispatch<SetStateAction<ArticleHighlight[]>>;
  setSmartFeeds: Dispatch<SetStateAction<SmartFeed[]>>;
  setMutedKeywords: Dispatch<SetStateAction<MutedKeywordRule[]>>;
  setTrackedKeywords: Dispatch<SetStateAction<string[]>>;
  setReadingQueueIds: Dispatch<SetStateAction<string[]>>;
  setRadioFavorites: Dispatch<SetStateAction<string[]>>;
  setReadingProgress: Dispatch<SetStateAction<Record<string, ReadingProgressEntry>>>;
  setAudioPositions: Dispatch<SetStateAction<Record<string, AudioPositionEntry>>>;
  setRadioPlayCounts: Dispatch<SetStateAction<Record<string, number>>>;
  setReadArticles: Dispatch<SetStateAction<NewsArticle[]>>;
}

export interface AppStateController {
  state: AppStateSnapshotValues;
  setters: AppStateSnapshotSetters;
}

export function applyAudioSpeedSetting(speed?: number): void {
  if (speed === undefined) return;
  safeStorageSetRaw('opennews_audio_speed', String(speed));
  try {
    window.dispatchEvent(new CustomEvent('opennews:audio-speed'));
  } catch {
    // Nur für laufende Player relevant
  }
}

export function buildSyncStateInput(state: AppStateSnapshotValues): SyncStateInput {
  const bookmarked = new Set(state.profile.bookmarkedIds);
  const { apiKey: _aiKey, ...ai } = state.aiConfig;
  const { apiKey: _ttsKey, ...tts } = state.ttsConfig;
  return {
    preferences: state.preferences,
    reader: { fontFamily: state.fontFamily, newspaperMode: state.newspaperMode },
    theme: state.theme,
    notifications: state.notifications,
    briefing: state.briefingSettings,
    androidAuto: state.androidAutoSettings,
    ai,
    tts,
    flags: {
      autoTranslate: state.autoTranslate,
      backgroundPlayback: state.backgroundPlayback,
    },
    bookmarkCollections: state.bookmarkCollections,
    sources: state.sources,
    bookmarks: Object.values(state.savedArticles).filter(article => bookmarked.has(article.id)),
    profile: state.profile,
    highlights: state.highlights,
    smartFeeds: state.smartFeeds,
    mutedKeywords: state.mutedKeywords,
    trackedKeywords: state.trackedKeywords,
    readingQueueIds: state.readingQueueIds,
    radioFavorites: state.radioFavorites,
    readingProgress: state.readingProgress,
    audioPositions: state.audioPositions,
    radioPlayCounts: state.radioPlayCounts,
  };
}

export function buildBackupExtras(state: AppStateSnapshotValues, audioSpeed?: number): DeviceBackupExtras {
  const { apiKey: _exportAiKey, ...aiSettings } = state.aiConfig;
  const { apiKey: _exportTtsKey, ...ttsSettings } = state.ttsConfig;
  return {
    highlights: state.highlights,
    readingQueueIds: state.readingQueueIds,
    mutedKeywords: state.mutedKeywords,
    trackedKeywords: state.trackedKeywords,
    preferences: state.preferences,
    radioFavorites: state.radioFavorites,
    readingProgress: state.readingProgress,
    audioPositions: state.audioPositions,
    smartFeeds: state.smartFeeds,
    bookmarkCollections: state.bookmarkCollections,
    readerSettings: { fontFamily: state.fontFamily, newspaperMode: state.newspaperMode },
    theme: state.theme,
    onboarded: state.onboarded,
    autoTranslate: state.autoTranslate,
    backgroundPlayback: state.backgroundPlayback,
    audioSpeed,
    notifications: state.notifications,
    briefing: state.briefingSettings,
    androidAuto: state.androidAutoSettings,
    radioPlayCounts: state.radioPlayCounts,
    aiSettings,
    ttsSettings,
    readArticles: state.readArticles,
  };
}

export function applyRestoredSettings(
  controller: AppStateController,
  sections: {
    reader?: ReaderBackupSettings;
    theme?: ThemeMode;
    notifications?: NotificationSettings;
    briefing?: DailyBriefingSettings;
    androidAuto?: AndroidAutoSettings;
    ai?: AiBackupSettings;
    tts?: TtsBackupSettings;
    flags?: Partial<SyncFlags> & { audioSpeed?: number };
    autoTranslate?: boolean;
    backgroundPlayback?: boolean;
    audioSpeed?: number;
  },
): void {
  const { state, setters } = controller;
  if (sections.reader) {
    setters.setFontFamily(sections.reader.fontFamily);
    setters.setNewspaperMode(sections.reader.newspaperMode);
  }
  if (sections.theme) setters.setTheme(sections.theme);
  if (sections.notifications) setters.setNotifications(sections.notifications);
  if (sections.briefing) setters.setBriefingSettings(sections.briefing);
  if (sections.androidAuto) setters.setAndroidAutoSettings(sections.androidAuto);

  const autoTranslate = sections.flags?.autoTranslate ?? sections.autoTranslate;
  if (autoTranslate !== undefined) setters.setAutoTranslate(autoTranslate);
  const backgroundPlayback = sections.flags?.backgroundPlayback ?? sections.backgroundPlayback;
  if (backgroundPlayback !== undefined) setters.setBackgroundPlayback(backgroundPlayback);
  const audioSpeed = sections.flags?.audioSpeed ?? sections.audioSpeed;
  applyAudioSpeedSetting(audioSpeed);

  if (sections.ai) {
    if (setters.applySyncedAIConfig) setters.applySyncedAIConfig(sections.ai);
    else if (setters.updateAIConfig) setters.updateAIConfig({ ...sections.ai, apiKey: state.aiConfig.apiKey });
  }
  if (sections.tts) {
    if (setters.applySyncedTTSConfig) setters.applySyncedTTSConfig(sections.tts);
    else if (setters.updateTTSConfig) setters.updateTTSConfig({ ...sections.tts, apiKey: state.ttsConfig.apiKey });
  }
}

function mergeWeightMaps(cur: Record<string, number>, inc: Record<string, number>): Record<string, number> {
  const out = { ...cur };
  for (const [key, value] of Object.entries(inc)) {
    out[key] = out[key] !== undefined ? Math.max(out[key], value) : value;
  }
  return out;
}

export function applyMergedProfile(
  previous: PersonalizationProfile,
  incoming: PersonalizationProfile,
): PersonalizationProfile {
  const bookmarkedIds = [...new Set([...previous.bookmarkedIds, ...incoming.bookmarkedIds])];
  const dislikedIds = [...new Set([...previous.dislikedIds, ...incoming.dislikedIds])];
  const likedIds = [...new Set([...previous.likedIds, ...incoming.likedIds])].filter(id => !dislikedIds.includes(id));
  const readIds = [...new Set([...previous.readIds, ...incoming.readIds])].slice(0, 600);
  return {
    ...previous,
    bookmarkedIds,
    dislikedIds,
    likedIds,
    readIds,
    topicWeights: mergeWeightMaps(previous.topicWeights, incoming.topicWeights),
    sourceWeights: mergeWeightMaps(previous.sourceWeights, incoming.sourceWeights),
    keywordWeights: mergeWeightMaps(previous.keywordWeights, incoming.keywordWeights),
    formatWeights: mergeWeightMaps(previous.formatWeights ?? {}, incoming.formatWeights ?? {}),
    regionWeights: mergeWeightMaps(previous.regionWeights ?? {}, incoming.regionWeights ?? {}),
    sourceLastOpenedAt: mergeWeightMaps(previous.sourceLastOpenedAt ?? {}, incoming.sourceLastOpenedAt ?? {}),
    sourceFirstSeenAt: { ...(incoming.sourceFirstSeenAt ?? {}), ...(previous.sourceFirstSeenAt ?? {}) },
    dismissedUnsubscribeIds: [...new Set([...(previous.dismissedUnsubscribeIds ?? []), ...(incoming.dismissedUnsubscribeIds ?? [])])],
    readingSecondsByTopic: mergeWeightMaps(previous.readingSecondsByTopic, incoming.readingSecondsByTopic),
    readingSecondsBySource: mergeWeightMaps(previous.readingSecondsBySource, incoming.readingSecondsBySource),
    totalReadingSeconds: Math.max(previous.totalReadingSeconds, incoming.totalReadingSeconds),
  };
}

export function applySyncedState(controller: AppStateController, m: MaterializedSyncState): void {
  const { setters } = controller;
  if (m.preferences) setters.setPreferences(m.preferences);
  applyRestoredSettings(controller, {
    reader: m.reader,
    theme: m.theme,
    notifications: m.notifications,
    briefing: m.briefing,
    androidAuto: m.androidAuto,
    ai: m.ai,
    tts: m.tts,
    flags: m.flags,
  });
  if (m.bookmarkCollections) setters.setBookmarkCollections(m.bookmarkCollections);

  setters.setSources(previous => {
    const byUrl = new Map(m.sources.map(s => [s.url, s]));
    const removed = new Set(m.removedSourceUrls);
    const next: NewsSource[] = [];
    for (const source of previous) {
      if (removed.has(source.url) && source.isCustom) continue;
      const incoming = byUrl.get(source.url);
      if (incoming) {
        next.push(source.isCustom ? incoming : { ...source, subscribed: incoming.subscribed });
        byUrl.delete(source.url);
      } else {
        next.push(source);
      }
    }
    for (const incoming of byUrl.values()) {
      if (incoming.isCustom) next.push(incoming);
    }
    return next;
  });

  setters.setSavedArticles(previous => {
    const next = { ...previous };
    for (const id of m.removedBookmarkIds) delete next[id];
    for (const article of m.bookmarks) next[article.id] = article;
    return next;
  });

  setters.setHighlights(m.highlights);
  setters.setSmartFeeds(m.smartFeeds);
  setters.setMutedKeywords(m.mutedKeywords);
  setters.setTrackedKeywords(m.trackedKeywords);
  setters.setReadingQueueIds(m.readingQueueIds);
  setters.setRadioFavorites(m.radioFavorites);
  setters.setReadingProgress(m.readingProgress);
  setters.setAudioPositions(m.audioPositions);
  setters.setRadioPlayCounts(m.radioPlayCounts);
  setters.setProfile(previous => ({
    ...previous,
    likedIds: m.likedIds.filter(id => !m.dislikedIds.includes(id)),
    dislikedIds: m.dislikedIds,
    bookmarkedIds: m.bookmarkedIds,
    readIds: m.readIds.slice(0, 600),
    topicWeights: m.weights.topicWeights,
    sourceWeights: m.weights.sourceWeights,
    keywordWeights: m.weights.keywordWeights,
    readingSecondsByTopic: m.weights.readingSecondsByTopic,
    readingSecondsBySource: m.weights.readingSecondsBySource,
    totalReadingSeconds: m.weights.totalReadingSeconds,
    formatWeights: m.weights.formatWeights,
    regionWeights: m.weights.regionWeights,
    sourceLastOpenedAt: m.weights.sourceLastOpenedAt,
    sourceFirstSeenAt: m.weights.sourceFirstSeenAt,
    dismissedUnsubscribeIds: m.dismissedUnsubscribeIds,
  }));
}

/** Merges imported preferences into the current ones. `fullTextDisabledSourceIds`
 *  is unioned like `fullTextSourceIds` and wins over enabled ids, mirroring
 *  `disableFullTextSource` in usePreferences. */
export function mergeImportedPreferences(
  previous: AppPreferences,
  importedPrefs: AppPreferences,
): AppPreferences {
  const disabled = [...new Set([
    ...(previous.fullTextDisabledSourceIds ?? []),
    ...(importedPrefs.fullTextDisabledSourceIds ?? []),
  ])];
  const disabledSet = new Set(disabled);
  return {
    ...importedPrefs,
    fullTextSourceIds: [...new Set([
      ...(previous.fullTextSourceIds ?? []),
      ...(importedPrefs.fullTextSourceIds ?? []),
    ])].filter(id => !disabledSet.has(id)),
    fullTextDisabledSourceIds: disabled,
    mutedSourceIds: [...new Set([
      ...(previous.mutedSourceIds ?? []),
      ...(importedPrefs.mutedSourceIds ?? []),
    ])],
  };
}

export function applyImportedBackup(
  controller: AppStateController,
  backup: ParsedDeviceBackup,
  applyImportedSourceStates: (previous: NewsSource[], b: Pick<ParsedDeviceBackup, 'sources' | 'sourceStates'>) => NewsSource[],
  mergeImportedSources: (previous: NewsSource[], imported: NewsSource[]) => NewsSource[],
): void {
  const { setters } = controller;
  if (backup.version === 3 && backup.sourceStates.length) {
    setters.setSources(previous => applyImportedSourceStates(previous, backup));
  } else {
    setters.setSources(previous => mergeImportedSources(previous, backup.sources));
  }
  setters.setProfile(previous => applyMergedProfile(previous, backup.profile));
  setters.setSavedArticles(previous => ({
    ...previous,
    ...Object.fromEntries(backup.bookmarks.map(article => [article.id, article])),
  }));
  if (backup.highlights.length) {
    setters.setHighlights(previous => {
      const existing = new Set(previous.map(h => h.id));
      return [...previous, ...backup.highlights.filter(h => !existing.has(h.id))];
    });
  }
  if (backup.readingQueueIds.length) {
    setters.setReadingQueueIds(previous => [...new Set([...previous, ...backup.readingQueueIds])]);
  }
  if (backup.mutedKeywords.length) {
    setters.setMutedKeywords(previous => {
      const existing = new Set(previous.map(m => m.id));
      return [...previous, ...backup.mutedKeywords.filter(m => !existing.has(m.id))];
    });
  }
  if (backup.trackedKeywords.length) {
    setters.setTrackedKeywords(previous => [...new Set([...previous, ...backup.trackedKeywords])]);
  }
  if (backup.preferences) {
    const importedPrefs = backup.preferences;
    setters.setPreferences(previous => mergeImportedPreferences(previous, importedPrefs));
  }
  if (backup.radioFavorites.length) {
    setters.setRadioFavorites(previous => [...new Set([...previous, ...backup.radioFavorites])]);
  }
  if (Object.keys(backup.readingProgress).length) {
    setters.setReadingProgress(previous => ({ ...previous, ...backup.readingProgress }));
  }
  if (Object.keys(backup.audioPositions).length) {
    setters.setAudioPositions(previous => ({ ...previous, ...backup.audioPositions }));
  }
  if (backup.smartFeeds.length) {
    setters.setSmartFeeds(previous => {
      const existing = sanitizeSmartFeeds(previous);
      const ids = new Set(existing.map(item => item.id));
      return [...existing, ...backup.smartFeeds.filter(item => !ids.has(item.id))];
    });
  }
  if (backup.bookmarkCollections) {
    const imported = backup.bookmarkCollections;
    setters.setBookmarkCollections(previous => {
      const cur = sanitizeBookmarkCollections(previous);
      const existingIds = new Set(cur.folders.map(f => f.id));
      return sanitizeBookmarkCollections({
        folders: [...cur.folders, ...imported.folders.filter(f => !existingIds.has(f.id))],
        items: { ...imported.items, ...cur.items },
      });
    });
  }
  applyRestoredSettings(controller, {
    reader: backup.readerSettings,
    theme: backup.theme,
    autoTranslate: backup.autoTranslate,
    backgroundPlayback: backup.backgroundPlayback,
    audioSpeed: backup.audioSpeed,
    notifications: backup.notifications,
    briefing: backup.briefing,
    androidAuto: backup.androidAuto,
    ai: backup.aiSettings,
    tts: backup.ttsSettings,
  });
  if (Object.keys(backup.radioPlayCounts).length) {
    setters.setRadioPlayCounts(previous => {
      const next = { ...previous };
      for (const [station, count] of Object.entries(backup.radioPlayCounts)) {
        next[station] = Math.max(next[station] ?? 0, count);
      }
      return next;
    });
  }
  if (backup.readArticles.length) {
    setters.setReadArticles(previous => {
      const known = new Set(previous.map(article => article.id));
      const merged = [...previous];
      for (const article of backup.readArticles) {
        if (!known.has(article.id)) merged.push(article);
      }
      return merged.slice(0, 400);
    });
  }
  setters.setOnboarded(true);
}
