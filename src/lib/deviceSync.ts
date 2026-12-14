import { sanitizeSmartFeeds, type SmartFeed } from './smartFeeds';
import { sanitizeBookmarkCollections, type BookmarkCollectionsState } from './bookmarkCollections';
import {
  sanitizeAiSettings,
  sanitizeAndroidAuto,
  sanitizeAudioPositions,
  sanitizeBookmark,
  sanitizeBriefing,
  sanitizeHighlights,
  sanitizeMutedKeywords,
  sanitizeNotifications,
  sanitizeNumberMap,
  sanitizePreferences,
  sanitizeReaderSettings,
  sanitizeReadingProgress,
  sanitizeTtsSettings,
  type AiBackupSettings,
  type ReaderBackupSettings,
  type TtsBackupSettings,
} from './deviceBackup';
import type { AppPreferences } from './preferences';
import type {
  AppLanguage,
  FeedFormat,
  NewsArticle,
  NewsCategory,
  NewsSource,
  NotificationSettings,
  PersonalizationProfile,
  ThemeMode,
} from '../types/news';
import type { MutedKeywordRule } from './keywordFilter';
import type { ArticleHighlight, AudioPositionEntry, ReadingProgressEntry } from './readerExtras';
import type { AndroidAutoSettings } from './androidAuto';
import type { DailyBriefingSettings } from './dailyBriefing';

/**
 * Geräte-Abgleich ohne Cloud (Issue #273).
 *
 * Grundidee: Jedes Gerät baut aus seinem Zustand ein `SyncDocument` mit Zeitstempeln.
 * Beim Abgleich werden beide Dokumente zusammengeführt:
 * - Skalare Abschnitte (Einstellungen): die neuere Änderung gewinnt.
 * - Listen (Quellen, Lesezeichen, Likes …): je Eintrag gewinnt der neuere Stand –
 *   inklusive Löschungen (Tombstone = „Lösch-Marker"), damit Gelöschtes nicht wiederkehrt.
 * - Zahlen-Gewichte der Personalisierung: je Schlüssel wird der größere Wert behalten.
 * API-Schlüssel sind in einem SyncDocument prinzipiell nicht enthalten.
 */

export const SYNC_DOCUMENT_KIND = 'opennews-sync';
export const SYNC_DOCUMENT_VERSION = 1;
/** Lösch-Marker werden nach 90 Tagen aufgeräumt (Gerät länger offline → Löschung kann zurückkehren). */
export const SYNC_TOMBSTONE_TTL_MS = 90 * 24 * 60 * 60 * 1000;
export const SYNC_LEDGER_STORAGE_KEY = 'opennews_sync_ledger';
export const SYNC_SETTINGS_STORAGE_KEY = 'opennews_sync_settings';
export const SYNC_MAX_DOCUMENT_BYTES = 10_000_000;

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

export interface SyncPeer {
  url: string;
  token: string;
  deviceName?: string;
  addedAt: number;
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

function fingerprint(value: unknown): string {
  const text = typeof value === 'string' ? value : JSON.stringify(value) ?? '';
  let hash = 5381;
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) + hash + text.charCodeAt(i)) | 0;
  }
  return `${text.length}:${(hash >>> 0).toString(16)}`;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Wer gewinnt? Neuere Änderung; bei Gleichstand entscheidet die Geräte-ID (auf beiden Geräten gleich). */
export function syncWinner(
  a: SyncStamp & { deletedAt?: number },
  b: SyncStamp & { deletedAt?: number },
): 'a' | 'b' {
  const aTime = Math.max(a.updatedAt, a.deletedAt ?? 0);
  const bTime = Math.max(b.updatedAt, b.deletedAt ?? 0);
  if (aTime !== bTime) return aTime > bTime ? 'a' : 'b';
  return a.deviceId >= b.deviceId ? 'a' : 'b';
}

function deriveEntry<T>(
  current: Map<string, T>,
  ledger: Record<string, SyncLedgerEntry>,
  deviceId: string,
  now: number,
  fingerprintValue: (value: T) => string,
): Record<string, SyncEntry<T>> {
  const result: Record<string, SyncEntry<T>> = {};
  for (const [id, value] of current) {
    const known = ledger[id];
    const fp = fingerprintValue(value);
    result[id] = known && !known.deletedAt && known.fingerprint === fp
      ? { value, updatedAt: known.updatedAt, deviceId: known.deviceId }
      : { value, updatedAt: now, deviceId };
  }
  for (const [id, known] of Object.entries(ledger)) {
    if (current.has(id)) continue;
    result[id] = known.deletedAt
      ? { value: null, updatedAt: known.updatedAt, deviceId: known.deviceId, deletedAt: known.deletedAt }
      : { value: null, updatedAt: now, deviceId, deletedAt: now };
  }
  return result;
}

function deriveSet(
  currentIds: readonly string[],
  ledger: Record<string, SyncLedgerEntry>,
  deviceId: string,
  now: number,
): Record<string, SyncSetEntry> {
  const current = new Set(currentIds);
  const result: Record<string, SyncSetEntry> = {};
  for (const id of current) {
    const known = ledger[id];
    result[id] = known && !known.deletedAt
      ? { updatedAt: known.updatedAt, deviceId: known.deviceId }
      : { updatedAt: now, deviceId };
  }
  for (const [id, known] of Object.entries(ledger)) {
    if (current.has(id)) continue;
    result[id] = known.deletedAt
      ? { updatedAt: known.updatedAt, deviceId: known.deviceId, deletedAt: known.deletedAt }
      : { updatedAt: now, deviceId, deletedAt: now };
  }
  return result;
}

function deriveSection<T>(
  name: string,
  value: T,
  ledger: SyncLedger,
  deviceId: string,
  now: number,
): SyncSection<T> {
  const known = ledger.sections[name];
  const fp = fingerprint(value);
  return known && !known.deletedAt && known.fingerprint === fp
    ? { value, updatedAt: known.updatedAt, deviceId: known.deviceId }
    : { value, updatedAt: now, deviceId };
}

/** Baut das lokale SyncDocument aus dem aktuellen Zustand (+ Ledger für Zeitstempel/Löschungen). */
export function buildLocalSyncDocument(state: SyncStateInput, ledger: SyncLedger, now = Date.now()): SyncDocument {
  const deviceId = ledger.deviceId;
  const sourceMap = new Map(state.sources.map(s => [s.url, s]));
  const bookmarkMap = new Map(state.bookmarks.map(a => [a.id, a]));
  const highlightMap = new Map(state.highlights.map(h => [h.id, h]));
  const smartFeedMap = new Map(state.smartFeeds.map(f => [f.id, f]));
  const mutedMap = new Map(state.mutedKeywords.map(m => [m.id, m]));
  const profile = state.profile;

  return {
    kind: SYNC_DOCUMENT_KIND,
    version: SYNC_DOCUMENT_VERSION,
    deviceId,
    exportedAt: now,
    sections: {
      preferences: deriveSection('preferences', state.preferences, ledger, deviceId, now),
      reader: deriveSection('reader', state.reader, ledger, deviceId, now),
      theme: deriveSection('theme', state.theme, ledger, deviceId, now),
      notifications: deriveSection('notifications', state.notifications, ledger, deviceId, now),
      briefing: deriveSection('briefing', state.briefing, ledger, deviceId, now),
      androidAuto: deriveSection('androidAuto', state.androidAuto, ledger, deviceId, now),
      ai: deriveSection('ai', state.ai, ledger, deviceId, now),
      tts: deriveSection('tts', state.tts, ledger, deviceId, now),
      flags: deriveSection('flags', state.flags, ledger, deviceId, now),
      bookmarkCollections: deriveSection('bookmarkCollections', state.bookmarkCollections, ledger, deviceId, now),
    },
    sources: deriveEntry(sourceMap, ledger.sources, deviceId, now, v => fingerprint(v)),
    bookmarks: deriveEntry(bookmarkMap, ledger.bookmarks, deviceId, now, v => fingerprint(v)),
    highlights: deriveEntry(highlightMap, ledger.highlights, deviceId, now, v => fingerprint(v)),
    smartFeeds: deriveEntry(smartFeedMap, ledger.smartFeeds, deviceId, now, v => fingerprint(v)),
    mutedKeywords: deriveEntry(mutedMap, ledger.mutedKeywords, deviceId, now, v => fingerprint(v)),
    liked: deriveSet(profile.likedIds, ledger.liked, deviceId, now),
    disliked: deriveSet(profile.dislikedIds, ledger.disliked, deviceId, now),
    bookmarked: deriveSet(profile.bookmarkedIds, ledger.bookmarked, deviceId, now),
    read: deriveSet(profile.readIds, ledger.read, deviceId, now),
    radioFavorites: deriveSet(state.radioFavorites, ledger.radioFavorites, deviceId, now),
    trackedKeywords: deriveSet(state.trackedKeywords, ledger.trackedKeywords, deviceId, now),
    readingQueue: deriveSet(state.readingQueueIds, ledger.readingQueue, deviceId, now),
    dismissedUnsubscribe: deriveSet(profile.dismissedUnsubscribeIds ?? [], ledger.dismissedUnsubscribe, deviceId, now),
    readingProgress: state.readingProgress,
    audioPositions: state.audioPositions,
    radioPlayCounts: state.radioPlayCounts,
    weights: {
      topicWeights: profile.topicWeights ?? {},
      sourceWeights: profile.sourceWeights ?? {},
      keywordWeights: profile.keywordWeights ?? {},
      readingSecondsByTopic: profile.readingSecondsByTopic ?? {},
      readingSecondsBySource: profile.readingSecondsBySource ?? {},
      formatWeights: profile.formatWeights ?? {},
      regionWeights: profile.regionWeights ?? {},
      sourceLastOpenedAt: profile.sourceLastOpenedAt ?? {},
      sourceFirstSeenAt: profile.sourceFirstSeenAt ?? {},
      totalReadingSeconds: profile.totalReadingSeconds ?? 0,
    },
  };
}

function mergeSections<T>(
  a: SyncSection<T> | undefined,
  b: SyncSection<T> | undefined,
  kind: string,
  conflicts: SyncConflict[],
  now: number,
): SyncSection<T> | undefined {
  if (!a) return b;
  if (!b) return a;
  if (JSON.stringify(a.value) === JSON.stringify(b.value)) return syncWinner(a, b) === 'a' ? a : b;
  const winner = syncWinner(a, b) === 'a' ? a : b;
  conflicts.push({ kind, id: kind, winnerDeviceId: winner.deviceId, at: Math.max(winner.updatedAt, Math.floor(now)) });
  return winner;
}

function pruneTombstone<T>(entry: SyncEntry<T>, cutoff: number): boolean {
  return entry.value === null && (entry.deletedAt ?? 0) < cutoff;
}

function mergeEntries<T>(
  a: Record<string, SyncEntry<T>>,
  b: Record<string, SyncEntry<T>>,
  kind: string,
  conflicts: SyncConflict[],
  now: number,
): Record<string, SyncEntry<T>> {
  const cutoff = now - SYNC_TOMBSTONE_TTL_MS;
  const result: Record<string, SyncEntry<T>> = {};
  const ids = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const id of ids) {
    const left = a[id];
    const right = b[id];
    if (!left) {
      if (!pruneTombstone(right, cutoff)) result[id] = right;
      continue;
    }
    if (!right) {
      if (!pruneTombstone(left, cutoff)) result[id] = left;
      continue;
    }
    const winner = syncWinner(left, right) === 'a' ? left : right;
    if (JSON.stringify(left.value) !== JSON.stringify(right.value)) {
      conflicts.push({ kind, id, winnerDeviceId: winner.deviceId, at: winner.updatedAt });
    }
    if (!pruneTombstone(winner, cutoff)) result[id] = winner;
  }
  return result;
}

function mergeSets(
  a: Record<string, SyncSetEntry>,
  b: Record<string, SyncSetEntry>,
  kind: string,
  conflicts: SyncConflict[],
  now: number,
): Record<string, SyncSetEntry> {
  const cutoff = now - SYNC_TOMBSTONE_TTL_MS;
  const result: Record<string, SyncSetEntry> = {};
  const ids = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const id of ids) {
    const left = a[id];
    const right = b[id];
    if (!left || !right) {
      const only = (left ?? right) as SyncSetEntry;
      if (!(only.deletedAt !== undefined && only.deletedAt < cutoff)) result[id] = only;
      continue;
    }
    const winner = syncWinner(left, right) === 'a' ? left : right;
    const leftAlive = left.deletedAt === undefined;
    const rightAlive = right.deletedAt === undefined;
    if (leftAlive !== rightAlive) {
      conflicts.push({ kind, id, winnerDeviceId: winner.deviceId, at: Math.max(left.updatedAt, right.updatedAt) });
    }
    if (!(winner.deletedAt !== undefined && winner.deletedAt < cutoff)) result[id] = winner;
  }
  return result;
}

function mergeMaxMap(a: Record<string, number>, b: Record<string, number>): Record<string, number> {
  const result: Record<string, number> = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const values = [a[key], b[key]].filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    if (values.length) result[key] = Math.max(...values);
  }
  return result;
}

function mergeFirstSeenMap(a: Record<string, number>, b: Record<string, number>): Record<string, number> {
  const result: Record<string, number> = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const values = [a[key], b[key]].filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0);
    if (values.length) result[key] = Math.min(...values);
  }
  return result;
}

export function mergeSyncDocuments(local: SyncDocument, remote: SyncDocument, now = Date.now()): { document: SyncDocument; conflicts: SyncConflict[] } {
  const conflicts: SyncConflict[] = [];
  const sections = {
    preferences: mergeSections(local.sections.preferences, remote.sections.preferences, 'Einstellungen', conflicts, now),
    reader: mergeSections(local.sections.reader, remote.sections.reader, 'Reader', conflicts, now),
    theme: mergeSections(local.sections.theme, remote.sections.theme, 'Design', conflicts, now),
    notifications: mergeSections(local.sections.notifications, remote.sections.notifications, 'Benachrichtigungen', conflicts, now),
    briefing: mergeSections(local.sections.briefing, remote.sections.briefing, 'Tagesbriefing', conflicts, now),
    androidAuto: mergeSections(local.sections.androidAuto, remote.sections.androidAuto, 'Android Auto', conflicts, now),
    ai: mergeSections(local.sections.ai, remote.sections.ai, 'KI', conflicts, now),
    tts: mergeSections(local.sections.tts, remote.sections.tts, 'Vorlesen', conflicts, now),
    flags: mergeSections(local.sections.flags, remote.sections.flags, 'Wiedergabe', conflicts, now),
    bookmarkCollections: mergeSections(local.sections.bookmarkCollections, remote.sections.bookmarkCollections, 'Lesezeichen-Ordner', conflicts, now),
  };

  const liked = mergeSets(local.liked, remote.liked, 'Like', conflicts, now);
  const disliked = mergeSets(local.disliked, remote.disliked, 'Dislike', conflicts, now);

  // Like und Dislike schließen sich aus: Der neuere Eintrag gewinnt, der andere wird gelöscht markiert.
  for (const id of new Set([...Object.keys(liked), ...Object.keys(disliked)])) {
    const l = liked[id];
    const d = disliked[id];
    if (!l || !d || l.deletedAt !== undefined || d.deletedAt !== undefined) continue;
    const winner = syncWinner(l, d) === 'a' ? l : d;
    if (winner === l) {
      disliked[id] = { updatedAt: l.updatedAt, deviceId: l.deviceId, deletedAt: l.updatedAt };
    } else {
      liked[id] = { updatedAt: d.updatedAt, deviceId: d.deviceId, deletedAt: d.updatedAt };
    }
    conflicts.push({ kind: 'Like/Dislike', id, winnerDeviceId: winner.deviceId, at: Math.max(l.updatedAt, d.updatedAt) });
  }

  const readingProgress: Record<string, ReadingProgressEntry> = {};
  for (const key of new Set([...Object.keys(local.readingProgress), ...Object.keys(remote.readingProgress)])) {
    const l = local.readingProgress[key];
    const r = remote.readingProgress[key];
    readingProgress[key] = !l ? r : !r ? l : l.updatedAt >= r.updatedAt ? l : r;
  }
  const audioPositions: Record<string, AudioPositionEntry> = {};
  for (const key of new Set([...Object.keys(local.audioPositions), ...Object.keys(remote.audioPositions)])) {
    const l = local.audioPositions[key];
    const r = remote.audioPositions[key];
    audioPositions[key] = !l ? r : !r ? l : l.updatedAt >= r.updatedAt ? l : r;
  }

  const document: SyncDocument = {
    kind: SYNC_DOCUMENT_KIND,
    version: SYNC_DOCUMENT_VERSION,
    deviceId: local.deviceId,
    exportedAt: now,
    sections,
    sources: mergeEntries(local.sources, remote.sources, 'Quelle', conflicts, now),
    bookmarks: mergeEntries(local.bookmarks, remote.bookmarks, 'Lesezeichen', conflicts, now),
    highlights: mergeEntries(local.highlights, remote.highlights, 'Markierung', conflicts, now),
    smartFeeds: mergeEntries(local.smartFeeds, remote.smartFeeds, 'Smart-Feed', conflicts, now),
    mutedKeywords: mergeEntries(local.mutedKeywords, remote.mutedKeywords, 'Stummgeschaltetes Wort', conflicts, now),
    liked,
    disliked,
    bookmarked: mergeSets(local.bookmarked, remote.bookmarked, 'Lesezeichen-Liste', conflicts, now),
    read: mergeSets(local.read, remote.read, 'Gelesen', conflicts, now),
    radioFavorites: mergeSets(local.radioFavorites, remote.radioFavorites, 'Radio-Favorit', conflicts, now),
    trackedKeywords: mergeSets(local.trackedKeywords, remote.trackedKeywords, 'Beobachtetes Wort', conflicts, now),
    readingQueue: mergeSets(local.readingQueue, remote.readingQueue, 'Leseliste', conflicts, now),
    dismissedUnsubscribe: mergeSets(local.dismissedUnsubscribe, remote.dismissedUnsubscribe, 'Quellen-Hinweis', conflicts, now),
    readingProgress,
    audioPositions,
    radioPlayCounts: mergeMaxMap(local.radioPlayCounts, remote.radioPlayCounts),
    weights: {
      topicWeights: mergeMaxMap(local.weights.topicWeights, remote.weights.topicWeights),
      sourceWeights: mergeMaxMap(local.weights.sourceWeights, remote.weights.sourceWeights),
      keywordWeights: mergeMaxMap(local.weights.keywordWeights, remote.weights.keywordWeights),
      readingSecondsByTopic: mergeMaxMap(local.weights.readingSecondsByTopic, remote.weights.readingSecondsByTopic),
      readingSecondsBySource: mergeMaxMap(local.weights.readingSecondsBySource, remote.weights.readingSecondsBySource),
      formatWeights: mergeMaxMap(local.weights.formatWeights, remote.weights.formatWeights),
      regionWeights: mergeMaxMap(local.weights.regionWeights, remote.weights.regionWeights),
      sourceLastOpenedAt: mergeMaxMap(local.weights.sourceLastOpenedAt, remote.weights.sourceLastOpenedAt),
      sourceFirstSeenAt: mergeFirstSeenMap(local.weights.sourceFirstSeenAt, remote.weights.sourceFirstSeenAt),
      totalReadingSeconds: Math.max(local.weights.totalReadingSeconds ?? 0, remote.weights.totalReadingSeconds ?? 0),
    },
  };
  return { document, conflicts };
}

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

function aliveIds(set: Record<string, SyncSetEntry>): string[] {
  return Object.entries(set).filter(([, e]) => e.deletedAt === undefined).map(([id]) => id);
}

function aliveValues<T>(entries: Record<string, SyncEntry<T>>): T[] {
  return Object.values(entries).filter((e): e is SyncEntry<T> & { value: T } => e.value !== null).map(e => e.value);
}

/** Macht aus einem zusammengeführten Dokument den Zustand, den die App anwenden kann. */
export function materializeSyncDocument(doc: SyncDocument): MaterializedSyncState {
  const sources: NewsSource[] = [];
  const removedSourceUrls: string[] = [];
  for (const [url, entry] of Object.entries(doc.sources)) {
    if (entry.value) sources.push(entry.value);
    else removedSourceUrls.push(url);
  }
  const bookmarks = aliveValues(doc.bookmarks);
  return {
    preferences: doc.sections.preferences?.value,
    reader: doc.sections.reader?.value,
    theme: doc.sections.theme?.value,
    notifications: doc.sections.notifications?.value,
    briefing: doc.sections.briefing?.value,
    androidAuto: doc.sections.androidAuto?.value,
    ai: doc.sections.ai?.value,
    tts: doc.sections.tts?.value,
    flags: doc.sections.flags?.value,
    bookmarkCollections: doc.sections.bookmarkCollections?.value,
    sources,
    removedSourceUrls,
    bookmarks,
    removedBookmarkIds: Object.entries(doc.bookmarks).filter(([, e]) => e.value === null).map(([id]) => id),
    highlights: aliveValues(doc.highlights),
    smartFeeds: aliveValues(doc.smartFeeds),
    mutedKeywords: aliveValues(doc.mutedKeywords),
    likedIds: aliveIds(doc.liked),
    dislikedIds: aliveIds(doc.disliked),
    bookmarkedIds: aliveIds(doc.bookmarked),
    readIds: aliveIds(doc.read),
    radioFavorites: aliveIds(doc.radioFavorites),
    trackedKeywords: aliveIds(doc.trackedKeywords),
    readingQueueIds: aliveIds(doc.readingQueue),
    dismissedUnsubscribeIds: aliveIds(doc.dismissedUnsubscribe),
    readingProgress: doc.readingProgress,
    audioPositions: doc.audioPositions,
    radioPlayCounts: doc.radioPlayCounts,
    weights: doc.weights,
  };
}

/** Schreibt nach einem Abgleich den Ledger aus dem zusammengeführten Dokument neu. */
export function ledgerFromDocument(doc: SyncDocument, previous: SyncLedger, now = Date.now()): SyncLedger {
  const fpOf = (value: unknown) => fingerprint(value);
  const fromEntries = <T>(entries: Record<string, SyncEntry<T>>, fp: (v: unknown) => string): Record<string, SyncLedgerEntry> => {
    const out: Record<string, SyncLedgerEntry> = {};
    for (const [id, e] of Object.entries(entries)) {
      out[id] = {
        updatedAt: e.updatedAt,
        deviceId: e.deviceId,
        ...(e.deletedAt !== undefined && { deletedAt: e.deletedAt }),
        fingerprint: e.value ? fp(e.value) : fp('null'),
      };
    }
    return out;
  };
  const fromSet = (set: Record<string, SyncSetEntry>): Record<string, SyncLedgerEntry> => {
    const out: Record<string, SyncLedgerEntry> = {};
    for (const [id, e] of Object.entries(set)) {
      out[id] = { updatedAt: e.updatedAt, deviceId: e.deviceId, ...(e.deletedAt !== undefined && { deletedAt: e.deletedAt }), fingerprint: fpOf(id) };
    }
    return out;
  };
  const sections: Record<string, SyncLedgerEntry> = {};
  for (const [name, section] of Object.entries(doc.sections)) {
    if (!section) continue;
    sections[name] = { updatedAt: section.updatedAt, deviceId: section.deviceId, fingerprint: fpOf(section.value) };
  }
  return {
    ...previous,
    sections,
    sources: fromEntries(doc.sources, v => fpOf(v)),
    bookmarks: fromEntries(doc.bookmarks, fpOf),
    highlights: fromEntries(doc.highlights, fpOf),
    smartFeeds: fromEntries(doc.smartFeeds, fpOf),
    mutedKeywords: fromEntries(doc.mutedKeywords, fpOf),
    liked: fromSet(doc.liked),
    disliked: fromSet(doc.disliked),
    bookmarked: fromSet(doc.bookmarked),
    read: fromSet(doc.read),
    radioFavorites: fromSet(doc.radioFavorites),
    trackedKeywords: fromSet(doc.trackedKeywords),
    readingQueue: fromSet(doc.readingQueue),
    dismissedUnsubscribe: fromSet(doc.dismissedUnsubscribe),
    lastSyncAt: now,
  };
}

const VALID_CATEGORIES = new Set(['Politik', 'Wirtschaft', 'Technologie', 'Wissenschaft', 'Europa', 'Gesellschaft', 'Kultur', 'Sport']);
const VALID_SOURCE_FORMATS = new Set<FeedFormat>(['rss', 'atom', 'json', 'opendata', 'podcast']);
const VALID_LANGUAGES = new Set<AppLanguage>(['de', 'en', 'fr', 'es', 'it', 'pt']);

export function sanitizeSyncSource(raw: unknown): NewsSource | null {
  if (!isObject(raw)) return null;
  if (typeof raw.url !== 'string' || typeof raw.name !== 'string' || !raw.name) return null;
  let url: URL;
  try { url = new URL(raw.url); } catch { return null; }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id.slice(0, 200) : `sync:${raw.url}`,
    name: raw.name.slice(0, 100),
    url: raw.url,
    format: typeof raw.format === 'string' && VALID_SOURCE_FORMATS.has(raw.format as FeedFormat) ? (raw.format as FeedFormat) : 'rss',
    category: typeof raw.category === 'string' && VALID_CATEGORIES.has(raw.category) ? (raw.category as Exclude<NewsCategory, 'Alle' | 'Für dich'>) : 'Gesellschaft',
    description: typeof raw.description === 'string' ? raw.description.slice(0, 400) : '',
    language: typeof raw.language === 'string' && VALID_LANGUAGES.has(raw.language as AppLanguage) ? (raw.language as AppLanguage) : 'de',
    ...(typeof raw.region === 'string' && raw.region ? { region: raw.region.slice(0, 8) } : {}),
    subscribed: raw.subscribed === true,
    ...(raw.isCustom === true && { isCustom: true }),
    accentColor: typeof raw.accentColor === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(raw.accentColor) ? raw.accentColor : '#52525B',
    shortCode: typeof raw.shortCode === 'string' && raw.shortCode ? raw.shortCode.slice(0, 6) : raw.name.slice(0, 3).toUpperCase(),
    ...(Array.isArray(raw.tags) ? { tags: raw.tags.filter((t): t is string => typeof t === 'string').slice(0, 15) } : {}),
  };
}

function sanitizedStamp(raw: unknown): SyncStamp | null {
  if (!isObject(raw) || typeof raw.updatedAt !== 'number' || !Number.isFinite(raw.updatedAt)) return null;
  return { updatedAt: raw.updatedAt, deviceId: typeof raw.deviceId === 'string' ? raw.deviceId.slice(0, 100) : 'unknown' };
}

function sanitizedEntryMap<T>(raw: unknown, sanitize: (v: unknown) => T | null): Record<string, SyncEntry<T>> {
  if (!isObject(raw)) return {};
  const out: Record<string, SyncEntry<T>> = {};
  for (const [id, item] of Object.entries(raw).slice(0, 3000)) {
    const stamp = sanitizedStamp(item);
    if (!stamp || !isObject(item)) continue;
    const deletedAt = typeof item.deletedAt === 'number' && Number.isFinite(item.deletedAt) ? item.deletedAt : undefined;
    if (item.value === null || deletedAt !== undefined) {
      out[id] = { ...stamp, value: null, ...(deletedAt !== undefined && { deletedAt }) };
      continue;
    }
    const value = sanitize(item.value);
    if (value) out[id] = { ...stamp, value };
  }
  return out;
}

function sanitizedSetMap(raw: unknown): Record<string, SyncSetEntry> {
  if (!isObject(raw)) return {};
  const out: Record<string, SyncSetEntry> = {};
  for (const [id, item] of Object.entries(raw).slice(0, 5000)) {
    const stamp = sanitizedStamp(item);
    if (!stamp || !isObject(item)) continue;
    out[id] = {
      ...stamp,
      ...(typeof item.deletedAt === 'number' && Number.isFinite(item.deletedAt) ? { deletedAt: item.deletedAt } : {}),
    };
  }
  return out;
}

function sanitizedSection<T>(raw: unknown, sanitize: (v: unknown) => T | undefined): SyncSection<T> | undefined {
  if (!isObject(raw)) return undefined;
  const stamp = sanitizedStamp(raw);
  if (!stamp) return undefined;
  const value = sanitize(raw.value);
  return value === undefined ? undefined : { ...stamp, value };
}

/** Prüft ein fremdes SyncDocument streng. Ungültig → null (nichts wird angewendet). */
export function parseSyncDocument(text: string): SyncDocument | null {
  if (text.length > SYNC_MAX_DOCUMENT_BYTES) return null;
  let data: unknown;
  try { data = JSON.parse(text); } catch { return null; }
  return sanitizeSyncDocument(data);
}

export function sanitizeSyncDocument(data: unknown): SyncDocument | null {
  if (!isObject(data) || data.kind !== SYNC_DOCUMENT_KIND || data.version !== SYNC_DOCUMENT_VERSION) return null;
  if (!isObject(data.sections) || !isObject(data.sources) || !isObject(data.bookmarks) || !isObject(data.weights)) return null;
  const sanitizeBookmarkEntry = (v: unknown): NewsArticle | null => {
    try { return sanitizeBookmark(v); } catch { return null; }
  };
  const weights = data.weights as Record<string, unknown>;
  return {
    kind: SYNC_DOCUMENT_KIND,
    version: SYNC_DOCUMENT_VERSION,
    deviceId: typeof data.deviceId === 'string' ? data.deviceId.slice(0, 100) : 'unknown',
    exportedAt: typeof data.exportedAt === 'number' && Number.isFinite(data.exportedAt) ? data.exportedAt : 0,
    sections: {
      preferences: sanitizedSection(data.sections.preferences, sanitizePreferences),
      reader: sanitizedSection(data.sections.reader, sanitizeReaderSettings),
      theme: sanitizedSection(data.sections.theme, v => (v === 'dark' || v === 'light' || v === 'system' ? v : undefined)),
      notifications: sanitizedSection(data.sections.notifications, sanitizeNotifications),
      briefing: sanitizedSection(data.sections.briefing, sanitizeBriefing),
      androidAuto: sanitizedSection(data.sections.androidAuto, sanitizeAndroidAuto),
      ai: sanitizedSection(data.sections.ai, sanitizeAiSettings),
      tts: sanitizedSection(data.sections.tts, sanitizeTtsSettings),
      flags: sanitizedSection(data.sections.flags, v => {
        if (!isObject(v)) return undefined;
        return {
          autoTranslate: v.autoTranslate === true,
          backgroundPlayback: v.backgroundPlayback === true,
          ...(typeof v.audioSpeed === 'number' && [0.85, 1, 1.25, 1.5, 1.75, 2].includes(v.audioSpeed) ? { audioSpeed: v.audioSpeed } : {}),
        };
      }),
      bookmarkCollections: sanitizedSection(data.sections.bookmarkCollections, v => sanitizeBookmarkCollections(v)),
    },
    sources: sanitizedEntryMap(data.sources, sanitizeSyncSource),
    bookmarks: sanitizedEntryMap(data.bookmarks, sanitizeBookmarkEntry),
    highlights: sanitizedEntryMap(data.highlights, v => sanitizeHighlights([v])[0] ?? null),
    smartFeeds: sanitizedEntryMap(data.smartFeeds, v => sanitizeSmartFeeds([v])[0] ?? null),
    mutedKeywords: sanitizedEntryMap(data.mutedKeywords, v => sanitizeMutedKeywords([v])[0] ?? null),
    liked: sanitizedSetMap(data.liked),
    disliked: sanitizedSetMap(data.disliked),
    bookmarked: sanitizedSetMap(data.bookmarked),
    read: sanitizedSetMap(data.read),
    radioFavorites: sanitizedSetMap(data.radioFavorites),
    trackedKeywords: sanitizedSetMap(data.trackedKeywords),
    readingQueue: sanitizedSetMap(data.readingQueue),
    dismissedUnsubscribe: sanitizedSetMap(data.dismissedUnsubscribe),
    readingProgress: sanitizeReadingProgress(data.readingProgress),
    audioPositions: sanitizeAudioPositions(data.audioPositions),
    radioPlayCounts: sanitizeNumberMap(data.radioPlayCounts, 500),
    weights: {
      topicWeights: sanitizeNumberMap(weights.topicWeights),
      sourceWeights: sanitizeNumberMap(weights.sourceWeights),
      keywordWeights: sanitizeNumberMap(weights.keywordWeights),
      readingSecondsByTopic: sanitizeNumberMap(weights.readingSecondsByTopic),
      readingSecondsBySource: sanitizeNumberMap(weights.readingSecondsBySource),
      formatWeights: sanitizeNumberMap(weights.formatWeights),
      regionWeights: sanitizeNumberMap(weights.regionWeights),
      sourceLastOpenedAt: sanitizeNumberMap(weights.sourceLastOpenedAt),
      sourceFirstSeenAt: sanitizeNumberMap(weights.sourceFirstSeenAt),
      totalReadingSeconds: typeof weights.totalReadingSeconds === 'number' && Number.isFinite(weights.totalReadingSeconds) ? Math.max(0, weights.totalReadingSeconds) : 0,
    },
  };
}

export function serializeSyncDocument(doc: SyncDocument): string {
  return JSON.stringify(doc);
}

/** Entfernt versehentlich enthaltene Schlüssel aus einem Dokument (Schutzschicht vor dem Senden). */
export function stripSyncSecrets(doc: SyncDocument): SyncDocument {
  const clean = (section?: SyncSection<AiBackupSettings> | SyncSection<TtsBackupSettings>) => {
    if (!section) return section;
    const { ...rest } = section.value as Record<string, unknown>;
    delete rest.apiKey;
    return { ...section, value: rest } as typeof section;
  };
  return {
    ...doc,
    sections: {
      ...doc.sections,
      ai: clean(doc.sections.ai) as SyncDocument['sections']['ai'],
      tts: clean(doc.sections.tts) as SyncDocument['sections']['tts'],
    },
  };
}

// --- Pairing (QR-Code) -------------------------------------------------------

export const PAIRING_PREFIX = 'OPENNEWS-SYNC1:';

export function createPairingPayload(peer: SyncPeer): string {
  const json = JSON.stringify({ v: 1, url: peer.url, token: peer.token, name: peer.deviceName ?? '', addedAt: peer.addedAt });
  return PAIRING_PREFIX + toBase64Url(new TextEncoder().encode(json));
}

export function parsePairingPayload(text: string): SyncPeer | null {
  const trimmed = text.trim();
  if (!trimmed.startsWith(PAIRING_PREFIX)) return null;
  try {
    const bytes = fromBase64Url(trimmed.slice(PAIRING_PREFIX.length));
    const data = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
    if (data.v !== 1 || typeof data.url !== 'string' || typeof data.token !== 'string') return null;
    const url = data.url.replace(/\/+$/, '');
    const parsedUrl = new URL(url);
    if (!['http:', 'https:'].includes(parsedUrl.protocol) || parsedUrl.username || parsedUrl.password) return null;
    if (!/^[\w-]{16,}$/.test(data.token)) return null;
    return {
      url,
      token: data.token,
      deviceName: typeof data.name === 'string' && data.name ? data.name.slice(0, 60) : undefined,
      addedAt: typeof data.addedAt === 'number' ? data.addedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array {
  const base64 = text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (text.length % 4)) % 4);
  const binary = atob(base64);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}

export function createPairingToken(randomBytes: (n: number) => Uint8Array): string {
  return Array.from(randomBytes(16), b => b.toString(16).padStart(2, '0')).join('');
}

// --- LAN-Transport ------------------------------------------------------------

export async function fetchSyncDocument(peer: SyncPeer, signal?: AbortSignal): Promise<SyncDocument | null> {
  const response = await fetch(`${peer.url}/api/sync/document`, {
    headers: { Authorization: `Bearer ${peer.token}` },
    signal,
  });
  if (!response.ok) throw new Error(`sync-http-${response.status}`);
  const text = await response.text();
  return parseSyncDocument(text);
}

export async function pushSyncDocument(peer: SyncPeer, doc: SyncDocument): Promise<boolean> {
  const response = await fetch(`${peer.url}/api/sync/document`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${peer.token}`, 'Content-Type': 'application/json' },
    body: serializeSyncDocument(stripSyncSecrets(doc)),
  });
  return response.ok;
}

export interface SyncHostingInfo {
  lanAddresses: string[];
  port: number;
}

export async function enableSyncHosting(peer: Omit<SyncPeer, 'addedAt'>): Promise<SyncHostingInfo | null> {
  const response = await fetch(`${peer.url}/api/sync/enable`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: peer.token }),
  });
  if (!response.ok) return null;
  try {
    const data = (await response.json()) as Record<string, unknown>;
    return {
      lanAddresses: Array.isArray(data.lanAddresses) ? data.lanAddresses.filter((a): a is string => typeof a === 'string') : [],
      port: typeof data.port === 'number' ? data.port : 3000,
    };
  } catch {
    return { lanAddresses: [], port: 3000 };
  }
}

export async function disableSyncHosting(peer: Omit<SyncPeer, 'addedAt'>): Promise<boolean> {
  try {
    const response = await fetch(`${peer.url}/api/sync/disable`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: peer.token }),
    });
    return response.ok;
  } catch {
    return false;
  }
}
