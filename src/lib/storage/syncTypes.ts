import type { AndroidAutoSettings } from '../audio/androidAuto';
import type { DailyBriefingSettings } from '../audio/dailyBriefing';
import type { ArticleHighlight, AudioPositionEntry, ReadingProgressEntry } from '../reader/readerExtras';
import type { MutedKeywordRule } from '../search/keywordFilter';
import type { SmartFeed } from '../search/smartFeeds';
import type { BookmarkCollectionsState } from './bookmarkCollections';
import type { AppPreferences } from './preferences';
import type {
  AiBackupSettings,
  ReaderBackupSettings,
  TtsBackupSettings,
} from './stateSanitizers';
import type {
  NewsArticle,
  NewsSource,
  NotificationSettings,
  PersonalizationProfile,
  ThemeMode,
} from '../../types/news';

export const SYNC_DOCUMENT_KIND = 'opennews-sync';
export const SYNC_DOCUMENT_VERSION = 1;
/** Lösch-Marker werden nach 90 Tagen aufgeräumt (Gerät länger offline → Löschung kann zurückkehren). */
export const SYNC_TOMBSTONE_TTL_MS = 90 * 24 * 60 * 60 * 1000;
export const SYNC_LEDGER_STORAGE_KEY = 'opennews_sync_ledger';
export const SYNC_SETTINGS_STORAGE_KEY = 'opennews_sync_settings';
export const SYNC_MAX_DOCUMENT_BYTES = 10_000_000;
export const SYNC_MAX_LIKED_ARTICLES = 200;
export const SYNC_MAX_QUEUE_ARTICLES = 200;
export const SYNC_MAX_READ_ARTICLES = 200;

export type SyncWeightMapKey =
  | 'topicWeights'
  | 'sourceWeights'
  | 'keywordWeights'
  | 'formatWeights'
  | 'regionWeights';

export type SyncWeightEntries = Partial<Record<SyncWeightMapKey, Record<string, SyncEntry<number>>>>;

export interface SyncStamp {
  updatedAt: number;
  deviceId: string;
}

export interface SyncSection<T> extends SyncStamp {
  value: T;
}

/** Eintrag mit Wert oder Lösch-Marker (`value: null` + `deletedAt`). */
export interface SyncEntry<T> extends SyncStamp {
  value: T | null;
  deletedAt?: number;
}

/** Mengen-Eintrag (Likes, Gelesen …): vorhanden oder als gelöscht markiert. */
export interface SyncSetEntry extends SyncStamp {
  deletedAt?: number;
}

export interface SyncFlags {
  autoTranslate: boolean;
  backgroundPlayback: boolean;
  audioSpeed?: number;
}

export interface SyncWeights {
  topicWeights: Record<string, number>;
  sourceWeights: Record<string, number>;
  keywordWeights: Record<string, number>;
  readingSecondsByTopic: Record<string, number>;
  readingSecondsBySource: Record<string, number>;
  formatWeights: Record<string, number>;
  regionWeights: Record<string, number>;
  sourceLastOpenedAt: Record<string, number>;
  sourceFirstSeenAt: Record<string, number>;
  totalReadingSeconds: number;
  /** Zeitstempelte Einzel-Gewichte (LWW + Tombstones); optional für Legacy-Dokumente. */
  weightEntries?: SyncWeightEntries;
  /** Zeitstempel des letzten Gewichts-/Algorithmus-Resets (verwirft ältere Gewichte). */
  weightsResetAt?: number;
  /** Geräte-ID des letzten Resets (deterministischer Gleichstand). */
  weightsResetDeviceId?: string;
}

export interface SyncDocument {
  kind: typeof SYNC_DOCUMENT_KIND;
  version: typeof SYNC_DOCUMENT_VERSION;
  deviceId: string;
  exportedAt: number;
  sections: {
    preferences?: SyncSection<AppPreferences>;
    reader?: SyncSection<ReaderBackupSettings>;
    theme?: SyncSection<ThemeMode>;
    notifications?: SyncSection<NotificationSettings>;
    briefing?: SyncSection<DailyBriefingSettings>;
    androidAuto?: SyncSection<AndroidAutoSettings>;
    ai?: SyncSection<AiBackupSettings>;
    tts?: SyncSection<TtsBackupSettings>;
    flags?: SyncSection<SyncFlags>;
    bookmarkCollections?: SyncSection<BookmarkCollectionsState>;
  };
  sources: Record<string, SyncEntry<NewsSource>>;
  bookmarks: Record<string, SyncEntry<NewsArticle>>;
  likedArticles?: Record<string, SyncEntry<NewsArticle>>;
  queueArticles?: Record<string, SyncEntry<NewsArticle>>;
  readArticles?: Record<string, SyncEntry<NewsArticle>>;
  highlights: Record<string, SyncEntry<ArticleHighlight>>;
  smartFeeds: Record<string, SyncEntry<SmartFeed>>;
  mutedKeywords: Record<string, SyncEntry<MutedKeywordRule>>;
  liked: Record<string, SyncSetEntry>;
  disliked: Record<string, SyncSetEntry>;
  bookmarked: Record<string, SyncSetEntry>;
  read: Record<string, SyncSetEntry>;
  radioFavorites: Record<string, SyncSetEntry>;
  trackedKeywords: Record<string, SyncSetEntry>;
  readingQueue: Record<string, SyncSetEntry>;
  dismissedUnsubscribe: Record<string, SyncSetEntry>;
  readingProgress: Record<string, ReadingProgressEntry>;
  audioPositions: Record<string, AudioPositionEntry>;
  radioPlayCounts: Record<string, number>;
  weights: SyncWeights;
}

export interface SyncConflict {
  kind: string;
  id: string;
  winnerDeviceId: string;
  at: number;
}

export interface SyncStateInput {
  preferences: AppPreferences;
  reader: ReaderBackupSettings;
  theme: ThemeMode;
  notifications: NotificationSettings;
  briefing: DailyBriefingSettings;
  androidAuto: AndroidAutoSettings;
  ai: AiBackupSettings;
  tts: TtsBackupSettings;
  flags: SyncFlags;
  bookmarkCollections: BookmarkCollectionsState;
  sources: NewsSource[];
  bookmarks: NewsArticle[];
  likedArticles?: NewsArticle[];
  queueArticles?: NewsArticle[];
  readArticles?: NewsArticle[];
  weightsResetAt?: number;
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
}

/** Merkt sich pro Eintrag Zeitstempel + Fingerabdruck, um Änderungen/Löschungen zu erkennen. */
export interface SyncLedgerEntry extends SyncStamp {
  deletedAt?: number;
  fingerprint: string;
}

export interface SyncLedger {
  deviceId: string;
  deviceName: string;
  sections: Record<string, SyncLedgerEntry>;
  sources: Record<string, SyncLedgerEntry>;
  bookmarks: Record<string, SyncLedgerEntry>;
  likedArticles?: Record<string, SyncLedgerEntry>;
  queueArticles?: Record<string, SyncLedgerEntry>;
  readArticles?: Record<string, SyncLedgerEntry>;
  weightEntries?: Partial<Record<SyncWeightMapKey, Record<string, SyncLedgerEntry>>>;
  weightsResetAt?: number;
  weightsResetDeviceId?: string;
  highlights: Record<string, SyncLedgerEntry>;
  smartFeeds: Record<string, SyncLedgerEntry>;
  mutedKeywords: Record<string, SyncLedgerEntry>;
  liked: Record<string, SyncLedgerEntry>;
  disliked: Record<string, SyncLedgerEntry>;
  bookmarked: Record<string, SyncLedgerEntry>;
  read: Record<string, SyncLedgerEntry>;
  radioFavorites: Record<string, SyncLedgerEntry>;
  trackedKeywords: Record<string, SyncLedgerEntry>;
  readingQueue: Record<string, SyncLedgerEntry>;
  dismissedUnsubscribe: Record<string, SyncLedgerEntry>;
  lastSyncAt?: number;
  lastSummary?: string;
}

export interface SyncPeer {
  url: string;
  token: string;
  deviceName?: string;
  addedAt: number;
}

export interface SyncSettings {
  enabled: boolean;
  deviceName: string;
  hosting: boolean;
  hostingToken?: string;
  hostingUrl?: string;
  peers: SyncPeer[];
  lastSyncAt?: number;
  lastSyncStatus?: string;
}

export const DEFAULT_SYNC_SETTINGS: SyncSettings = {
  enabled: false,
  deviceName: '',
  hosting: false,
  peers: [],
};

export interface MaterializedSyncState {
  preferences?: AppPreferences;
  reader?: ReaderBackupSettings;
  theme?: ThemeMode;
  notifications?: NotificationSettings;
  briefing?: DailyBriefingSettings;
  androidAuto?: AndroidAutoSettings;
  ai?: AiBackupSettings;
  tts?: TtsBackupSettings;
  flags?: SyncFlags;
  bookmarkCollections?: BookmarkCollectionsState;
  sources: NewsSource[];
  removedSourceUrls: string[];
  bookmarks: NewsArticle[];
  removedBookmarkIds: string[];
  likedArticles?: NewsArticle[];
  queueArticles?: NewsArticle[];
  readArticles?: NewsArticle[];
  highlights: ArticleHighlight[];
  smartFeeds: SmartFeed[];
  mutedKeywords: MutedKeywordRule[];
  likedIds: string[];
  dislikedIds: string[];
  bookmarkedIds: string[];
  readIds: string[];
  radioFavorites: string[];
  trackedKeywords: string[];
  readingQueueIds: string[];
  dismissedUnsubscribeIds: string[];
  readingProgress: Record<string, ReadingProgressEntry>;
  audioPositions: Record<string, AudioPositionEntry>;
  radioPlayCounts: Record<string, number>;
  weights: SyncWeights;
}

export function createSyncLedger(deviceId: string, deviceName: string): SyncLedger {
  return {
    deviceId,
    deviceName,
    sections: {},
    sources: {},
    bookmarks: {},
    highlights: {},
    smartFeeds: {},
    mutedKeywords: {},
    liked: {},
    disliked: {},
    bookmarked: {},
    read: {},
    radioFavorites: {},
    trackedKeywords: {},
    readingQueue: {},
    dismissedUnsubscribe: {},
  };
}

export function createDeviceId(random: () => number = Math.random): string {
  const part = () => Math.floor(random() * 0xffffff).toString(16).padStart(6, '0');
  return `dev-${part()}${part()}`;
}
