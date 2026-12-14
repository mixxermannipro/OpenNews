import { exportOpml, importOpml } from '../feeds/opml';
import { createDefaultProfile } from '../search/personalization';
import { type AppPreferences } from './preferences';
import type {
  NewsArticle,
  NewsSource,
  NotificationSettings,
  PersonalizationProfile,
  ThemeMode,
} from '../../types/news';
import type { MutedKeywordRule } from '../search/keywordFilter';
import type { ArticleHighlight, AudioPositionEntry, ReadingProgressEntry } from '../reader/readerExtras';
import { sanitizeSmartFeeds, type SmartFeed } from '../search/smartFeeds';
import { sanitizeBookmarkCollections, type BookmarkCollectionsState } from './bookmarkCollections';
import type { AndroidAutoSettings } from '../audio/androidAuto';
import type { DailyBriefingSettings } from '../audio/dailyBriefing';
import {
  isHttpUrl,
  isPlainObject as isObject,
  sanitizeAiSettings,
  sanitizeAndroidAuto,
  sanitizeArticleList,
  sanitizeAudioPositions,
  sanitizeAudioSpeed,
  sanitizeBriefing,
  sanitizeCustomSourceMeta,
  sanitizeHighlights,
  sanitizeMutedKeywords,
  sanitizeNotifications,
  sanitizeNumberMap,
  sanitizePreferences,
  sanitizeReaderSettings,
  sanitizeReadingProgress,
  sanitizeStringArray,
  sanitizeTtsSettings,
  VALID_THEME_MODES_SET as VALID_THEME_MODES,
  type AiBackupSettings,
  type ReaderBackupSettings,
  type TtsBackupSettings,
} from './stateSanitizers';

export type { AiBackupSettings, ReaderBackupSettings, TtsBackupSettings };

/** Profilmarker: Ein fremder Export ohne diese Angaben wird als kaputt abgelehnt. */
export const PROFILE_BACKUP_APP = 'OpenNews';
export const PROFILE_BACKUP_KIND = 'opennews-profile';

/** Abonnement-Stand je Quelle (Katalog-ID oder URL), damit „alles wie vorher" gilt. */
export interface SourceSubscriptionState {
  id?: string;
  url: string;
  subscribed: boolean;
}

const LIMIT_BYTES = 5_000_000;
const reactionKeys = ['likedIds', 'dislikedIds', 'bookmarkedIds'] as const;
type Reactions = Pick<PersonalizationProfile, (typeof reactionKeys)[number]>;

export interface DeviceBackupExtras {
  highlights?: ArticleHighlight[];
  readingQueueIds?: string[];
  mutedKeywords?: MutedKeywordRule[];
  trackedKeywords?: string[];
  preferences?: AppPreferences;
  radioFavorites?: string[];
  readingProgress?: Record<string, ReadingProgressEntry>;
  audioPositions?: Record<string, AudioPositionEntry>;
  smartFeeds?: SmartFeed[];
  bookmarkCollections?: BookmarkCollectionsState;
  // --- v3: alles, was v2 ausgelassen hat (Reader, Theme, Benachrichtigungen, KI/Vorlesen …) ---
  readerSettings?: ReaderBackupSettings;
  theme?: ThemeMode;
  onboarded?: boolean;
  autoTranslate?: boolean;
  backgroundPlayback?: boolean;
  audioSpeed?: number;
  notifications?: NotificationSettings;
  briefing?: DailyBriefingSettings;
  androidAuto?: AndroidAutoSettings;
  radioPlayCounts?: Record<string, number>;
  /** Nur Anbieter/Modell usw. – der API-Schlüssel wird NIE exportiert (wird hier zusätzlich gestrippt). */
  aiSettings?: AiBackupSettings;
  ttsSettings?: TtsBackupSettings;
  /** Verlauf („Zuletzt gelesen") als Artikel-Snapshots, wie die Lesezeichen. */
  readArticles?: NewsArticle[];
}

export interface ParsedDeviceBackup {
  version: 1 | 2 | 3;
  sources: NewsSource[];
  sourceStates: SourceSubscriptionState[];
  reactions: Reactions;
  profile: PersonalizationProfile;
  bookmarks: NewsArticle[];
  highlights: ArticleHighlight[];
  readingQueueIds: string[];
  mutedKeywords: MutedKeywordRule[];
  trackedKeywords: string[];
  preferences?: AppPreferences;
  radioFavorites: string[];
  readingProgress: Record<string, ReadingProgressEntry>;
  audioPositions: Record<string, AudioPositionEntry>;
  smartFeeds: SmartFeed[];
  bookmarkCollections?: BookmarkCollectionsState;
  readerSettings?: ReaderBackupSettings;
  theme?: ThemeMode;
  onboarded?: boolean;
  autoTranslate?: boolean;
  backgroundPlayback?: boolean;
  audioSpeed?: number;
  notifications?: NotificationSettings;
  briefing?: DailyBriefingSettings;
  androidAuto?: AndroidAutoSettings;
  radioPlayCounts: Record<string, number>;
  aiSettings?: AiBackupSettings;
  ttsSettings?: TtsBackupSettings;
  readArticles: NewsArticle[];
}

function sanitizeSourceStates(raw: unknown): SourceSubscriptionState[] {
  if (!Array.isArray(raw)) return [];
  const result: SourceSubscriptionState[] = [];
  for (const item of raw) {
    if (!isObject(item) || typeof item.url !== 'string' || !isHttpUrl(item.url) || typeof item.subscribed !== 'boolean') continue;
    result.push({
      ...(typeof item.id === 'string' && item.id ? { id: item.id.slice(0, 200) } : {}),
      url: item.url,
      subscribed: item.subscribed,
    });
    if (result.length >= 1000) break;
  }
  return result;
}

/**
 * Stellt den exakten Abonnement-Stand eines v3-Profils wieder her:
 * bekannte Quellen bekommen ihren gespeicherten Stand, eigene Quellen aus dem
 * Profil werden ergänzt/aktualisiert. Unbekannte Quellen des Zielgeräts bleiben unangetastet.
 */
export function applyImportedSourceStates(
  previous: NewsSource[],
  backup: Pick<ParsedDeviceBackup, 'sources' | 'sourceStates'>,
): NewsSource[] {
  const byUrl = new Map<string, NewsSource>();
  for (const source of backup.sources) byUrl.set(source.url, source);
  const stateByUrl = new Map<string, boolean>();
  const stateById = new Map<string, boolean>();
  for (const state of backup.sourceStates) {
    stateByUrl.set(state.url, state.subscribed);
    if (state.id) stateById.set(state.id, state.subscribed);
  }
  const seenUrls = new Set<string>();
  const merged = previous.map((source) => {
    seenUrls.add(source.url);
    const imported = byUrl.get(source.url);
    const subscribed = stateByUrl.get(source.url) ?? (source.id ? stateById.get(source.id) : undefined);
    if (imported?.isCustom) {
      return {
        ...imported,
        subscribed: subscribed ?? imported.subscribed,
      };
    }
    return subscribed !== undefined ? { ...source, subscribed } : source;
  });
  for (const source of backup.sources) {
    if (source.isCustom && !seenUrls.has(source.url)) {
      seenUrls.add(source.url);
      merged.push(source);
    }
  }
  return merged;
}

export function createDeviceBackup(
  sources: NewsSource[],
  profile: PersonalizationProfile,
  saved: Record<string, NewsArticle>,
  extras: DeviceBackupExtras = {},
): string {
  const subscribed = sources.filter(source => source.subscribed);
  // v3: ALLE eigenen Quellen mitnehmen (auch abbestellte), sonst ginge beim Gerätewechsel etwas verloren
  const customSources = sources.filter(source => source.isCustom).map(source => ({
    id: source.id,
    name: source.name,
    url: source.url,
    format: source.format,
    category: source.category,
    description: source.description,
    language: source.language,
    ...(source.region ? { region: source.region } : {}),
    ...(source.tags?.length ? { tags: source.tags } : {}),
    accentColor: source.accentColor,
    shortCode: source.shortCode,
  }));

  const bookmarkedSet = new Set(profile.bookmarkedIds);
  const bookmarks = Object.values(saved)
    .filter(article => bookmarkedSet.has(article.id))
    .map((article): NewsArticle => {
      // Omit raw contentHtml to keep backups compact; preserve full structured reader data
      const { contentHtml: _omit, ...snapshot } = article;
      return snapshot;
    });

  const sourceStates: SourceSubscriptionState[] = sources.map(source => ({
    id: source.id,
    url: source.url,
    subscribed: source.subscribed,
  }));

  const payload = {
    app: PROFILE_BACKUP_APP,
    kind: PROFILE_BACKUP_KIND,
    version: 3,
    exportedAt: new Date().toISOString(),
    sources: exportOpml(subscribed),
    customSources,
    sourceStates,
    reactions: Object.fromEntries(reactionKeys.map(key => [key, profile[key]])),
    profile: {
      likedIds: profile.likedIds,
      dislikedIds: profile.dislikedIds,
      bookmarkedIds: profile.bookmarkedIds,
      readIds: profile.readIds,
      topicWeights: profile.topicWeights,
      sourceWeights: profile.sourceWeights,
      keywordWeights: profile.keywordWeights,
      readingSecondsByTopic: profile.readingSecondsByTopic,
      readingSecondsBySource: profile.readingSecondsBySource,
      totalReadingSeconds: profile.totalReadingSeconds,
      formatWeights: profile.formatWeights ?? {},
      regionWeights: profile.regionWeights ?? {},
      sourceLastOpenedAt: profile.sourceLastOpenedAt ?? {},
      sourceFirstSeenAt: profile.sourceFirstSeenAt ?? {},
      dismissedUnsubscribeIds: profile.dismissedUnsubscribeIds ?? [],
      ...(profile.weightsUpdatedAt !== undefined && { weightsUpdatedAt: profile.weightsUpdatedAt }),
    },
    bookmarks,
    highlights: extras.highlights ?? [],
    readingQueueIds: extras.readingQueueIds ?? [],
    mutedKeywords: extras.mutedKeywords ?? [],
    trackedKeywords: extras.trackedKeywords ?? [],
    ...(extras.preferences && { preferences: sanitizePreferences(extras.preferences) }),
    radioFavorites: extras.radioFavorites ?? [],
    readingProgress: extras.readingProgress ?? {},
    audioPositions: extras.audioPositions ?? {},
    ...(extras.smartFeeds?.length ? { smartFeeds: extras.smartFeeds } : {}),
    ...(extras.bookmarkCollections ? { bookmarkCollections: extras.bookmarkCollections } : {}),
    // --- v3-Zusatzbereiche (alle durch dieselben Sanitize-Funktionen wie beim Import) ---
    ...(extras.readerSettings && { reader: sanitizeReaderSettings(extras.readerSettings) }),
    ...(extras.theme && VALID_THEME_MODES.has(extras.theme) && { theme: extras.theme }),
    ...(extras.onboarded !== undefined && { onboarded: extras.onboarded === true }),
    ...(extras.autoTranslate !== undefined && { autoTranslate: extras.autoTranslate === true }),
    ...(extras.backgroundPlayback !== undefined && { backgroundPlayback: extras.backgroundPlayback === true }),
    ...(sanitizeAudioSpeed(extras.audioSpeed) !== undefined && { audioSpeed: sanitizeAudioSpeed(extras.audioSpeed) }),
    ...(extras.notifications && { notifications: sanitizeNotifications(extras.notifications) }),
    ...(extras.briefing && { briefing: sanitizeBriefing(extras.briefing) }),
    ...(extras.androidAuto && { androidAuto: sanitizeAndroidAuto(extras.androidAuto) }),
    ...(extras.radioPlayCounts && { radioPlayCounts: sanitizeNumberMap(extras.radioPlayCounts, 500) }),
    ...(extras.aiSettings && { ai: sanitizeAiSettings(extras.aiSettings) }),
    ...(extras.ttsSettings && { tts: sanitizeTtsSettings(extras.ttsSettings) }),
    ...(extras.readArticles?.length && { readArticles: sanitizeArticleList(extras.readArticles) }),
  };

  return JSON.stringify(payload, null, 2);
}

export function parseDeviceBackup(text: string): ParsedDeviceBackup {
  if (text.length > LIMIT_BYTES) throw new Error('Sicherung ist größer als 5 MB.');
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Das ist keine gültige OpenNews-Profil-Datei (kein lesbares JSON).');
  }
  if (
    !isObject(data) ||
    (data.version !== 1 && data.version !== 2 && data.version !== 3) ||
    typeof data.sources !== 'string' ||
    !isObject(data.reactions) ||
    !Array.isArray(data.bookmarks)
  ) {
    throw new Error('Unbekanntes Sicherungsformat. Bitte wähle eine mit OpenNews exportierte Profil-Datei.');
  }
  if (data.version === 3 && (data.app !== PROFILE_BACKUP_APP || data.kind !== PROFILE_BACKUP_KIND)) {
    throw new Error('Das ist kein OpenNews-Profil. Bitte wähle eine mit OpenNews exportierte Profil-Datei.');
  }

  const reactions = {} as Reactions;
  for (const key of reactionKeys) {
    const list = data.reactions[key];
    if (!Array.isArray(list) || !list.every(id => typeof id === 'string' && id.length <= 1000)) {
      throw new Error('Ungültige Reaktionen.');
    }
    reactions[key] = [...new Set(list)].slice(0, 2000);
  }

  const bookmarks = sanitizeArticleList(data.bookmarks, 2000);
  const opmlSources = importOpml(data.sources);
  const customMetas = sanitizeCustomSourceMeta(data.customSources);
  const customMetaByUrl = new Map(customMetas.map(s => [s.url, s]));
  const sourceStates = sanitizeSourceStates(data.sourceStates);
  const stateByUrl = new Map(sourceStates.map(s => [s.url, s.subscribed]));
  const stateById = new Map(sourceStates.filter(s => s.id).map(s => [s.id as string, s.subscribed]));
  const applyState = (source: NewsSource): NewsSource => {
    const subscribed = stateByUrl.get(source.url) ?? stateById.get(source.id);
    return subscribed !== undefined ? { ...source, subscribed } : source;
  };
  const sources = opmlSources.map(source => applyState(customMetaByUrl.get(source.url) ?? source));
  // v3: auch abbestellte eigene Quellen aus dem Profil übernehmen (stehen nicht in der OPML-Liste)
  const knownUrls = new Set(sources.map(s => s.url));
  for (const meta of customMetas) {
    if (!knownUrls.has(meta.url)) sources.push(applyState(meta));
  }

  const rawProfile = isObject(data.profile) ? data.profile : {};
  const baseProfile = createDefaultProfile();
  const profile: PersonalizationProfile = {
    ...baseProfile,
    likedIds: sanitizeStringArray(rawProfile.likedIds ?? reactions.likedIds).length
      ? sanitizeStringArray(rawProfile.likedIds ?? reactions.likedIds)
      : reactions.likedIds,
    dislikedIds: sanitizeStringArray(rawProfile.dislikedIds ?? reactions.dislikedIds).length
      ? sanitizeStringArray(rawProfile.dislikedIds ?? reactions.dislikedIds)
      : reactions.dislikedIds,
    bookmarkedIds: sanitizeStringArray(rawProfile.bookmarkedIds ?? reactions.bookmarkedIds).length
      ? sanitizeStringArray(rawProfile.bookmarkedIds ?? reactions.bookmarkedIds)
      : reactions.bookmarkedIds,
    readIds: sanitizeStringArray(rawProfile.readIds),
    topicWeights: sanitizeNumberMap(rawProfile.topicWeights),
    sourceWeights: sanitizeNumberMap(rawProfile.sourceWeights),
    keywordWeights: sanitizeNumberMap(rawProfile.keywordWeights),
    readingSecondsByTopic: sanitizeNumberMap(rawProfile.readingSecondsByTopic),
    readingSecondsBySource: sanitizeNumberMap(rawProfile.readingSecondsBySource),
    totalReadingSeconds: typeof rawProfile.totalReadingSeconds === 'number' && Number.isFinite(rawProfile.totalReadingSeconds)
      ? Math.max(0, rawProfile.totalReadingSeconds)
      : 0,
    formatWeights: sanitizeNumberMap(rawProfile.formatWeights),
    regionWeights: sanitizeNumberMap(rawProfile.regionWeights),
    sourceLastOpenedAt: sanitizeNumberMap(rawProfile.sourceLastOpenedAt),
    sourceFirstSeenAt: sanitizeNumberMap(rawProfile.sourceFirstSeenAt),
    dismissedUnsubscribeIds: sanitizeStringArray(rawProfile.dismissedUnsubscribeIds, 200, 300),
    ...(typeof rawProfile.weightsUpdatedAt === 'number' && Number.isFinite(rawProfile.weightsUpdatedAt) && {
      weightsUpdatedAt: rawProfile.weightsUpdatedAt,
    }),
  };

  return {
    version: data.version,
    sources,
    sourceStates,
    reactions,
    profile,
    bookmarks,
    highlights: sanitizeHighlights(data.highlights),
    readingQueueIds: sanitizeStringArray(data.readingQueueIds),
    mutedKeywords: sanitizeMutedKeywords(data.mutedKeywords),
    trackedKeywords: sanitizeStringArray(data.trackedKeywords, 200, 300),
    preferences: sanitizePreferences(data.preferences),
    radioFavorites: sanitizeStringArray(data.radioFavorites, 200, 200),
    readingProgress: sanitizeReadingProgress(data.readingProgress),
    audioPositions: sanitizeAudioPositions(data.audioPositions),
    smartFeeds: sanitizeSmartFeeds(data.smartFeeds),
    ...(data.bookmarkCollections ? { bookmarkCollections: sanitizeBookmarkCollections(data.bookmarkCollections) } : {}),
    readerSettings: sanitizeReaderSettings(data.reader),
    ...(typeof data.theme === 'string' && VALID_THEME_MODES.has(data.theme as ThemeMode) && { theme: data.theme as ThemeMode }),
    ...(typeof data.onboarded === 'boolean' && { onboarded: data.onboarded }),
    ...(typeof data.autoTranslate === 'boolean' && { autoTranslate: data.autoTranslate }),
    ...(typeof data.backgroundPlayback === 'boolean' && { backgroundPlayback: data.backgroundPlayback }),
    ...(sanitizeAudioSpeed(data.audioSpeed) !== undefined && { audioSpeed: sanitizeAudioSpeed(data.audioSpeed) }),
    notifications: sanitizeNotifications(data.notifications),
    briefing: sanitizeBriefing(data.briefing),
    androidAuto: sanitizeAndroidAuto(data.androidAuto),
    radioPlayCounts: sanitizeNumberMap(data.radioPlayCounts, 500),
    aiSettings: sanitizeAiSettings(data.ai),
    ttsSettings: sanitizeTtsSettings(data.tts),
    readArticles: sanitizeArticleList(data.readArticles),
  };
}
