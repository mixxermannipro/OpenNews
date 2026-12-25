import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { fromBase64Url, toBase64Url } from './base64';
import { sanitizeSmartFeeds } from '../search/smartFeeds';
import { sanitizeBookmarkCollections } from './bookmarkCollections';
import {
  isSafeKey,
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
  type TtsBackupSettings,
} from './stateSanitizers';
import type {
  AppLanguage,
  FeedFormat,
  NewsArticle,
  NewsCategory,
  NewsSource,
} from '../../types/news';
import type { AudioPositionEntry, ReadingProgressEntry } from '../reader/readerExtras';

import type {
  MaterializedSyncState,
  SyncConflict,
  SyncDocument,
  SyncEntry,
  SyncFlags,
  SyncLedger,
  SyncLedgerEntry,
  SyncPeer,
  SyncSection,
  SyncSetEntry,
  SyncSettings,
  SyncStamp,
  SyncStateInput,
  SyncWeightEntries,
  SyncWeightMapKey,
  SyncWeights,
} from './syncTypes';
import {
  SYNC_DOCUMENT_KIND,
  SYNC_DOCUMENT_VERSION,
  SYNC_LEDGER_STORAGE_KEY,
  SYNC_MAX_DOCUMENT_BYTES,
  SYNC_MAX_LIKED_ARTICLES,
  SYNC_MAX_QUEUE_ARTICLES,
  SYNC_MAX_READ_ARTICLES,
  SYNC_SETTINGS_STORAGE_KEY,
  SYNC_TOMBSTONE_TTL_MS,
  createDeviceId,
  createSyncLedger,
} from './syncTypes';

export {
  SYNC_DOCUMENT_KIND,
  SYNC_DOCUMENT_VERSION,
  SYNC_LEDGER_STORAGE_KEY,
  SYNC_MAX_DOCUMENT_BYTES,
  SYNC_MAX_LIKED_ARTICLES,
  SYNC_MAX_QUEUE_ARTICLES,
  SYNC_MAX_READ_ARTICLES,
  SYNC_SETTINGS_STORAGE_KEY,
  SYNC_TOMBSTONE_TTL_MS,
  createDeviceId,
  createSyncLedger,
};
export type {
  MaterializedSyncState,
  SyncConflict,
  SyncDocument,
  SyncEntry,
  SyncFlags,
  SyncLedger,
  SyncLedgerEntry,
  SyncPeer,
  SyncSection,
  SyncSetEntry,
  SyncSettings,
  SyncStamp,
  SyncStateInput,
  SyncWeightEntries,
  SyncWeightMapKey,
  SyncWeights,
};

const WEIGHT_MAP_KEYS: readonly SyncWeightMapKey[] = [
  'topicWeights',
  'sourceWeights',
  'keywordWeights',
  'formatWeights',
  'regionWeights',
];

/**
 * Geräte-Abgleich ohne Cloud (Issue #273).
 *
 * Grundidee: Jedes Gerät baut aus seinem Zustand ein `SyncDocument` mit Zeitstempeln.
 * Beim Abgleich werden beide Dokumente zusammengeführt:
 * - Skalare Abschnitte (Einstellungen): die neuere Änderung gewinnt.
 * - Listen (Quellen, Lesezeichen, Likes …): je Eintrag gewinnt der neuere Stand –
 *   inklusive Löschungen (Tombstone = „Lösch-Marker"), damit Gelöschtes nicht wiederkehrt.
 * - Gewichte der Personalisierung: je Schlüssel gewinnt der neuere Zeitstempel (LWW);
 *   ein Reset (`weightsResetAt`) verwirft ältere Gewichte. Lesezeiten bleiben monoton (Max).
 * API-Schlüssel sind in einem SyncDocument prinzipiell nicht enthalten.
 */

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
    if (!isSafeKey(id)) continue;
    const known = Object.hasOwn(ledger, id) ? ledger[id] : undefined;
    const fp = fingerprintValue(value);
    result[id] = known && !known.deletedAt && known.fingerprint === fp
      ? { value, updatedAt: known.updatedAt, deviceId: known.deviceId }
      : { value, updatedAt: now, deviceId };
  }
  for (const [id, known] of Object.entries(ledger)) {
    if (!isSafeKey(id) || current.has(id)) continue;
    result[id] = known.deletedAt
      ? { value: null, updatedAt: known.updatedAt, deviceId: known.deviceId, deletedAt: known.deletedAt }
      : { value: null, updatedAt: now, deviceId, deletedAt: now };
  }
  return result;
}

function stripArticleHtml(article: NewsArticle): NewsArticle {
  if (article.contentHtml === undefined) return article;
  const { contentHtml: _omit, ...snapshot } = article;
  return snapshot;
}

function publishedTime(article: NewsArticle | null): number {
  if (!article) return 0;
  const t = Date.parse(article.publishedAt);
  return Number.isFinite(t) ? t : 0;
}

function boundArticleEntryMap(
  entries: Record<string, SyncEntry<NewsArticle>>,
  maxItems: number,
): Record<string, SyncEntry<NewsArticle>> {
  const alive: Array<[string, SyncEntry<NewsArticle>]> = [];
  const dead: Array<[string, SyncEntry<NewsArticle>]> = [];
  for (const [id, entry] of Object.entries(entries)) {
    if (!isSafeKey(id)) continue;
    if (entry.value === null) dead.push([id, entry]);
    else alive.push([id, entry]);
  }
  const byNewest = (a: [string, SyncEntry<NewsArticle>], b: [string, SyncEntry<NewsArticle>]): number => {
    const aTime = a[1].value === null ? (a[1].deletedAt ?? a[1].updatedAt) : a[1].updatedAt;
    const bTime = b[1].value === null ? (b[1].deletedAt ?? b[1].updatedAt) : b[1].updatedAt;
    if (bTime !== aTime) return bTime - aTime;
    const dp = publishedTime(b[1].value) - publishedTime(a[1].value);
    if (dp !== 0) return dp;
    if (b[1].deviceId !== a[1].deviceId) return b[1].deviceId > a[1].deviceId ? 1 : -1;
    return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0;
  };
  const out: Record<string, SyncEntry<NewsArticle>> = {};
  for (const [id, entry] of (alive.length > maxItems ? alive.sort(byNewest).slice(0, maxItems) : alive)) {
    out[id] = entry;
  }
  for (const [id, entry] of (dead.length > maxItems ? dead.sort(byNewest).slice(0, maxItems) : dead)) {
    out[id] = entry;
  }
  return out;
}

function deriveArticleSnapshots(
  articles: NewsArticle[] | undefined,
  ledger: Record<string, SyncLedgerEntry> | undefined,
  deviceId: string,
  now: number,
  maxItems: number,
): Record<string, SyncEntry<NewsArticle>> | undefined {
  if (articles === undefined) return undefined;
  const map = new Map<string, NewsArticle>();
  for (const article of articles) {
    if (!isSafeKey(article.id) || map.has(article.id)) continue;
    map.set(article.id, stripArticleHtml(article));
  }
  return boundArticleEntryMap(deriveEntry(map, ledger ?? {}, deviceId, now, v => fingerprint(v)), maxItems);
}

function deriveWeightEntries(
  rawMap: Record<string, number> | undefined,
  ledger: Record<string, SyncLedgerEntry> | undefined,
  deviceId: string,
  now: number,
  explicitResetAt: number | undefined,
): Record<string, SyncEntry<number>> {
  const result: Record<string, SyncEntry<number>> = {};
  const current = rawMap ?? {};
  const knownMap = ledger ?? {};
  for (const [key, value] of Object.entries(current)) {
    if (!isSafeKey(key) || typeof value !== 'number' || !Number.isFinite(value)) continue;
    const known = Object.hasOwn(knownMap, key) ? knownMap[key] : undefined;
    const fp = fingerprint(value);
    result[key] = known && known.deletedAt === undefined && known.fingerprint === fp
      ? { value, updatedAt: known.updatedAt, deviceId: known.deviceId }
      : { value, updatedAt: now, deviceId };
  }
  for (const [key, known] of Object.entries(knownMap)) {
    if (!isSafeKey(key) || Object.hasOwn(current, key)) continue;
    if (explicitResetAt !== undefined && Math.max(known.updatedAt, known.deletedAt ?? 0) <= explicitResetAt) continue;
    result[key] = known.deletedAt !== undefined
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

  const likedArticles = deriveArticleSnapshots(state.likedArticles, ledger.likedArticles, deviceId, now, SYNC_MAX_LIKED_ARTICLES);
  const queueArticles = deriveArticleSnapshots(state.queueArticles, ledger.queueArticles, deviceId, now, SYNC_MAX_QUEUE_ARTICLES);
  const readArticles = deriveArticleSnapshots(state.readArticles, ledger.readArticles, deviceId, now, SYNC_MAX_READ_ARTICLES);
  const explicitResetAt = typeof state.weightsResetAt === 'number' && Number.isFinite(state.weightsResetAt)
    ? state.weightsResetAt
    : undefined;
  const ledgerResetAt = typeof ledger.weightsResetAt === 'number' && Number.isFinite(ledger.weightsResetAt)
    ? ledger.weightsResetAt
    : undefined;
  let weightsResetAt = ledgerResetAt;
  let weightsResetDeviceId = ledgerResetAt !== undefined ? ledger.weightsResetDeviceId : undefined;
  if (explicitResetAt !== undefined && (weightsResetAt === undefined || explicitResetAt > weightsResetAt)) {
    weightsResetAt = explicitResetAt;
    weightsResetDeviceId = deviceId;
  }
  const weightEntries: SyncWeightEntries = {};
  for (const key of WEIGHT_MAP_KEYS) {
    weightEntries[key] = deriveWeightEntries(profile[key], ledger.weightEntries?.[key], deviceId, now, explicitResetAt);
  }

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
    ...(likedArticles !== undefined && { likedArticles }),
    ...(queueArticles !== undefined && { queueArticles }),
    ...(readArticles !== undefined && { readArticles }),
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
      weightEntries,
      ...(weightsResetAt !== undefined && { weightsResetAt, weightsResetDeviceId: weightsResetDeviceId ?? deviceId }),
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
    if (!isSafeKey(id)) continue;
    const left = Object.hasOwn(a, id) ? a[id] : undefined;
    const right = Object.hasOwn(b, id) ? b[id] : undefined;
    if (!left) {
      if (!pruneTombstone(right as SyncEntry<T>, cutoff)) result[id] = right as SyncEntry<T>;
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
    if (!isSafeKey(id)) continue;
    const left = Object.hasOwn(a, id) ? a[id] : undefined;
    const right = Object.hasOwn(b, id) ? b[id] : undefined;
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

function mergeMaxMap(a: Record<string, number>, b: Record<string, number>, minValue?: number): Record<string, number> {
  const result: Record<string, number> = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (!isSafeKey(key)) continue;
    const values = [Object.hasOwn(a, key) ? a[key] : undefined, Object.hasOwn(b, key) ? b[key] : undefined]
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    if (!values.length) continue;
    const best = Math.max(...values);
    if (minValue !== undefined && best < minValue) continue;
    result[key] = best;
  }
  return result;
}

function mergeFirstSeenMap(a: Record<string, number>, b: Record<string, number>, minValue?: number): Record<string, number> {
  const result: Record<string, number> = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (!isSafeKey(key)) continue;
    const values = [Object.hasOwn(a, key) ? a[key] : undefined, Object.hasOwn(b, key) ? b[key] : undefined]
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0 && (minValue === undefined || v >= minValue));
    if (values.length) result[key] = Math.min(...values);
  }
  return result;
}

function mergeResetStamp(
  local: SyncWeights,
  remote: SyncWeights,
): { resetAt?: number; resetDeviceId?: string } {
  const lAt = typeof local.weightsResetAt === 'number' && Number.isFinite(local.weightsResetAt) ? local.weightsResetAt : undefined;
  const rAt = typeof remote.weightsResetAt === 'number' && Number.isFinite(remote.weightsResetAt) ? remote.weightsResetAt : undefined;
  if (lAt === undefined && rAt === undefined) return {};
  if (lAt === undefined) return { resetAt: rAt, resetDeviceId: remote.weightsResetDeviceId ?? '' };
  if (rAt === undefined) return { resetAt: lAt, resetDeviceId: local.weightsResetDeviceId ?? '' };
  const lDev = local.weightsResetDeviceId ?? '';
  const rDev = remote.weightsResetDeviceId ?? '';
  return syncWinner({ updatedAt: lAt, deviceId: lDev }, { updatedAt: rAt, deviceId: rDev }) === 'a'
    ? { resetAt: lAt, resetDeviceId: lDev }
    : { resetAt: rAt, resetDeviceId: rDev };
}

function effectiveWeightEntries(doc: SyncDocument, key: SyncWeightMapKey): Record<string, SyncEntry<number>> {
  const explicit = doc.weights.weightEntries?.[key];
  if (explicit) {
    const out: Record<string, SyncEntry<number>> = {};
    for (const [k, entry] of Object.entries(explicit)) {
      if (isSafeKey(k)) out[k] = entry;
    }
    return out;
  }
  // Legacy-Dokument ohne weightEntries: flache Map mit exportedAt/deviceId ableiten.
  const legacyMap = doc.weights[key] ?? {};
  const fallbackAt = Number.isFinite(doc.exportedAt) ? doc.exportedAt : 0;
  const out: Record<string, SyncEntry<number>> = {};
  for (const [k, value] of Object.entries(legacyMap)) {
    if (!isSafeKey(k) || typeof value !== 'number' || !Number.isFinite(value)) continue;
    out[k] = { value, updatedAt: fallbackAt, deviceId: doc.deviceId };
  }
  return out;
}

function mergeWeightEntryMap(
  localEntries: Record<string, SyncEntry<number>>,
  remoteEntries: Record<string, SyncEntry<number>>,
  resetAt: number | undefined,
  kind: string,
  conflicts: SyncConflict[],
  now: number,
): { entries: Record<string, SyncEntry<number>>; values: Record<string, number> } {
  const cutoff = now - SYNC_TOMBSTONE_TTL_MS;
  const entries: Record<string, SyncEntry<number>> = {};
  const values: Record<string, number> = {};
  for (const key of new Set([...Object.keys(localEntries), ...Object.keys(remoteEntries)])) {
    if (!isSafeKey(key)) continue;
    const left = Object.hasOwn(localEntries, key) ? localEntries[key] : undefined;
    const right = Object.hasOwn(remoteEntries, key) ? remoteEntries[key] : undefined;
    let winner: SyncEntry<number>;
    if (!left) {
      winner = right as SyncEntry<number>;
    } else if (!right) {
      winner = left;
    } else {
      winner = syncWinner(left, right) === 'a' ? left : right;
      if (left.value !== right.value) {
        conflicts.push({ kind, id: key, winnerDeviceId: winner.deviceId, at: Math.max(winner.updatedAt, winner.deletedAt ?? 0) });
      }
    }
    if (resetAt !== undefined && Math.max(winner.updatedAt, winner.deletedAt ?? 0) < resetAt) continue;
    if (pruneTombstone(winner, cutoff)) continue;
    entries[key] = winner;
    if (winner.value !== null && typeof winner.value === 'number' && Number.isFinite(winner.value)) {
      values[key] = winner.value;
    }
  }
  return { entries, values };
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
    if (!isSafeKey(id)) continue;
    const l = Object.hasOwn(liked, id) ? liked[id] : undefined;
    const d = Object.hasOwn(disliked, id) ? disliked[id] : undefined;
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
    if (!isSafeKey(key)) continue;
    const l = Object.hasOwn(local.readingProgress, key) ? local.readingProgress[key] : undefined;
    const r = Object.hasOwn(remote.readingProgress, key) ? remote.readingProgress[key] : undefined;
    readingProgress[key] = !l ? (r as ReadingProgressEntry) : !r ? l : l.updatedAt >= r.updatedAt ? l : r;
  }
  const audioPositions: Record<string, AudioPositionEntry> = {};
  for (const key of new Set([...Object.keys(local.audioPositions), ...Object.keys(remote.audioPositions)])) {
    if (!isSafeKey(key)) continue;
    const l = Object.hasOwn(local.audioPositions, key) ? local.audioPositions[key] : undefined;
    const r = Object.hasOwn(remote.audioPositions, key) ? remote.audioPositions[key] : undefined;
    audioPositions[key] = !l ? (r as AudioPositionEntry) : !r ? l : l.updatedAt >= r.updatedAt ? l : r;
  }

  const { resetAt, resetDeviceId } = mergeResetStamp(local.weights, remote.weights);
  const mergedWeightEntries: SyncWeightEntries = {};
  const mergedWeightValues = {} as Record<SyncWeightMapKey, Record<string, number>>;
  for (const key of WEIGHT_MAP_KEYS) {
    const merged = mergeWeightEntryMap(
      effectiveWeightEntries(local, key),
      effectiveWeightEntries(remote, key),
      resetAt,
      'Gewicht',
      conflicts,
      now,
    );
    mergedWeightEntries[key] = merged.entries;
    mergedWeightValues[key] = merged.values;
  }

  const likedArticles = local.likedArticles !== undefined || remote.likedArticles !== undefined
    ? boundArticleEntryMap(mergeEntries(local.likedArticles ?? {}, remote.likedArticles ?? {}, 'Like-Artikel', conflicts, now), SYNC_MAX_LIKED_ARTICLES)
    : undefined;
  const queueArticles = local.queueArticles !== undefined || remote.queueArticles !== undefined
    ? boundArticleEntryMap(mergeEntries(local.queueArticles ?? {}, remote.queueArticles ?? {}, 'Leseliste-Artikel', conflicts, now), SYNC_MAX_QUEUE_ARTICLES)
    : undefined;
  const readArticles = local.readArticles !== undefined || remote.readArticles !== undefined
    ? boundArticleEntryMap(mergeEntries(local.readArticles ?? {}, remote.readArticles ?? {}, 'Verlauf-Artikel', conflicts, now), SYNC_MAX_READ_ARTICLES)
    : undefined;

  const document: SyncDocument = {
    kind: SYNC_DOCUMENT_KIND,
    version: SYNC_DOCUMENT_VERSION,
    deviceId: local.deviceId,
    exportedAt: now,
    sections,
    sources: mergeEntries(local.sources, remote.sources, 'Quelle', conflicts, now),
    bookmarks: mergeEntries(local.bookmarks, remote.bookmarks, 'Lesezeichen', conflicts, now),
    ...(likedArticles !== undefined && { likedArticles }),
    ...(queueArticles !== undefined && { queueArticles }),
    ...(readArticles !== undefined && { readArticles }),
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
      topicWeights: mergedWeightValues.topicWeights,
      sourceWeights: mergedWeightValues.sourceWeights,
      keywordWeights: mergedWeightValues.keywordWeights,
      readingSecondsByTopic: mergeMaxMap(local.weights.readingSecondsByTopic, remote.weights.readingSecondsByTopic),
      readingSecondsBySource: mergeMaxMap(local.weights.readingSecondsBySource, remote.weights.readingSecondsBySource),
      formatWeights: mergedWeightValues.formatWeights,
      regionWeights: mergedWeightValues.regionWeights,
      sourceLastOpenedAt: mergeMaxMap(local.weights.sourceLastOpenedAt, remote.weights.sourceLastOpenedAt, resetAt),
      sourceFirstSeenAt: mergeFirstSeenMap(local.weights.sourceFirstSeenAt, remote.weights.sourceFirstSeenAt, resetAt),
      totalReadingSeconds: Math.max(local.weights.totalReadingSeconds ?? 0, remote.weights.totalReadingSeconds ?? 0),
      weightEntries: mergedWeightEntries,
      ...(resetAt !== undefined && { weightsResetAt: resetAt, weightsResetDeviceId: resetDeviceId ?? '' }),
    },
  };
  return { document, conflicts };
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
    likedArticles: aliveValues(doc.likedArticles ?? {}),
    queueArticles: aliveValues(doc.queueArticles ?? {}),
    readArticles: aliveValues(doc.readArticles ?? {}),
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
      if (!isSafeKey(id)) continue;
      out[id] = {
        updatedAt: e.updatedAt,
        deviceId: e.deviceId,
        ...(e.deletedAt !== undefined && { deletedAt: e.deletedAt }),
        fingerprint: e.value !== null ? fp(e.value) : fp('null'),
      };
    }
    return out;
  };
  const fromSet = (set: Record<string, SyncSetEntry>): Record<string, SyncLedgerEntry> => {
    const out: Record<string, SyncLedgerEntry> = {};
    for (const [id, e] of Object.entries(set)) {
      if (!isSafeKey(id)) continue;
      out[id] = { updatedAt: e.updatedAt, deviceId: e.deviceId, ...(e.deletedAt !== undefined && { deletedAt: e.deletedAt }), fingerprint: fpOf(id) };
    }
    return out;
  };
  const sections: Record<string, SyncLedgerEntry> = {};
  for (const [name, section] of Object.entries(doc.sections)) {
    if (!section || !isSafeKey(name)) continue;
    sections[name] = { updatedAt: section.updatedAt, deviceId: section.deviceId, fingerprint: fpOf(section.value) };
  }
  const weightEntries: SyncLedger['weightEntries'] = doc.weights.weightEntries
    ? Object.fromEntries(WEIGHT_MAP_KEYS.map(key => [key, fromEntries(doc.weights.weightEntries?.[key] ?? {}, fpOf)]))
    : undefined;
  return {
    ...previous,
    sections,
    sources: fromEntries(doc.sources, v => fpOf(v)),
    bookmarks: fromEntries(doc.bookmarks, fpOf),
    ...(doc.likedArticles !== undefined && { likedArticles: fromEntries(doc.likedArticles, fpOf) }),
    ...(doc.queueArticles !== undefined && { queueArticles: fromEntries(doc.queueArticles, fpOf) }),
    ...(doc.readArticles !== undefined && { readArticles: fromEntries(doc.readArticles, fpOf) }),
    ...(weightEntries !== undefined && { weightEntries }),
    ...(doc.weights.weightsResetAt !== undefined && {
      weightsResetAt: doc.weights.weightsResetAt,
      weightsResetDeviceId: doc.weights.weightsResetDeviceId,
    }),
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

function sanitizedEntryMap<T>(
  raw: unknown,
  sanitize: (v: unknown) => T | null,
  maxEntries = 3000,
): Record<string, SyncEntry<T>> {
  if (!isObject(raw)) return {};
  const out: Record<string, SyncEntry<T>> = {};
  for (const [id, item] of Object.entries(raw).slice(0, maxEntries)) {
    if (!isSafeKey(id)) continue;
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
    if (!isSafeKey(id)) continue;
    const stamp = sanitizedStamp(item);
    if (!stamp || !isObject(item)) continue;
    out[id] = {
      ...stamp,
      ...(typeof item.deletedAt === 'number' && Number.isFinite(item.deletedAt) ? { deletedAt: item.deletedAt } : {}),
    };
  }
  return out;
}

function sanitizedWeightEntries(raw: unknown): SyncWeightEntries | undefined {
  if (!isObject(raw)) return undefined;
  const out: SyncWeightEntries = {};
  let hasAny = false;
  for (const key of WEIGHT_MAP_KEYS) {
    const rawMap = raw[key];
    if (!isObject(rawMap)) continue;
    const map: Record<string, SyncEntry<number>> = {};
    for (const [id, item] of Object.entries(rawMap).slice(0, 2000)) {
      if (!isSafeKey(id) || id.length > 200) continue;
      const stamp = sanitizedStamp(item);
      if (!stamp || !isObject(item)) continue;
      const deletedAt = typeof item.deletedAt === 'number' && Number.isFinite(item.deletedAt) ? item.deletedAt : undefined;
      if (item.value === null || deletedAt !== undefined) {
        map[id] = { ...stamp, value: null, ...(deletedAt !== undefined && { deletedAt }) };
        continue;
      }
      if (typeof item.value === 'number' && Number.isFinite(item.value)) {
        map[id] = { ...stamp, value: item.value };
      }
    }
    out[key] = map;
    hasAny = true;
  }
  return hasAny ? out : undefined;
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
  const weightEntries = sanitizedWeightEntries(weights.weightEntries);
  const weightsResetAt = typeof weights.weightsResetAt === 'number' && Number.isFinite(weights.weightsResetAt)
    ? weights.weightsResetAt
    : undefined;
  const weightsResetDeviceId = weightsResetAt !== undefined && typeof weights.weightsResetDeviceId === 'string'
    ? weights.weightsResetDeviceId.slice(0, 100)
    : undefined;
  const sanitizeSnapshotMap = (raw: unknown, maxItems: number): Record<string, SyncEntry<NewsArticle>> | undefined =>
    isObject(raw) ? boundArticleEntryMap(sanitizedEntryMap(raw, sanitizeBookmarkEntry, maxItems * 2), maxItems) : undefined;
  const likedArticles = sanitizeSnapshotMap(data.likedArticles, SYNC_MAX_LIKED_ARTICLES);
  const queueArticles = sanitizeSnapshotMap(data.queueArticles, SYNC_MAX_QUEUE_ARTICLES);
  const readArticles = sanitizeSnapshotMap(data.readArticles, SYNC_MAX_READ_ARTICLES);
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
    ...(likedArticles !== undefined && { likedArticles }),
    ...(queueArticles !== undefined && { queueArticles }),
    ...(readArticles !== undefined && { readArticles }),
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
      ...(weightEntries !== undefined && { weightEntries }),
      ...(weightsResetAt !== undefined && { weightsResetAt, weightsResetDeviceId: weightsResetDeviceId ?? 'unknown' }),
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

export function createPairingToken(randomBytes: (n: number) => Uint8Array): string {
  return Array.from(randomBytes(16), b => b.toString(16).padStart(2, '0')).join('');
}

// --- LAN-Transport ------------------------------------------------------------

const NATIVE_SYNC_TIMEOUT_MS = 10_000;

export interface SyncHttpTransport {
  isNativePlatform: () => boolean;
  get: typeof CapacitorHttp.get;
  put: typeof CapacitorHttp.put;
}

const defaultSyncHttpTransport: SyncHttpTransport = {
  isNativePlatform: () => Capacitor.isNativePlatform(),
  get: options => CapacitorHttp.get(options),
  put: options => CapacitorHttp.put(options),
};

let syncHttpTransportOverride: SyncHttpTransport | null = null;

export function setSyncHttpTransportForTests(transport: SyncHttpTransport | null): void {
  syncHttpTransportOverride = transport;
}

function isRfc1918Host(host: string): boolean {
  const parts = host.split('.');
  if (parts.length !== 4 || parts.some(part => !/^\d{1,3}$/.test(part))) return false;
  const nums = parts.map(Number);
  if (nums.some(n => n > 255)) return false;
  const [first, second] = nums;
  return first === 10 || (first === 172 && second >= 16 && second <= 31) || (first === 192 && second === 168);
}

/** True for validated loopback (`localhost`, `127.0.0.1`, `::1`) or plain-HTTP RFC1918 LAN sync URLs without credentials. */
export function isLocalSyncTargetUrl(rawUrl: string): boolean {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return false;
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return false;
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1') return true;
  if (url.protocol !== 'http:') return false;
  return isRfc1918Host(host);
}

function abortError(signal: AbortSignal): Error {
  return signal.reason instanceof Error
    ? signal.reason
    : new DOMException('The operation was aborted.', 'AbortError');
}

function raceWithAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(abortError(signal));
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(abortError(signal));
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      value => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      err => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      },
    );
  });
}

function buildSyncDocumentUrl(peer: SyncPeer): string {
  return `${peer.url.replace(/\/+$/, '')}/api/sync/document`;
}

function responseDataToText(data: unknown): string {
  if (typeof data === 'string') return data;
  if (data === null || data === undefined) return '';
  return JSON.stringify(data);
}

export async function fetchSyncDocument(peer: SyncPeer, signal?: AbortSignal): Promise<SyncDocument | null> {
  const url = buildSyncDocumentUrl(peer);
  const transport = syncHttpTransportOverride ?? defaultSyncHttpTransport;
  if (transport.isNativePlatform()) {
    if (!isLocalSyncTargetUrl(url)) throw new Error('sync-invalid-url');
    if (signal?.aborted) throw abortError(signal);
    const response = await raceWithAbort(
      transport.get({
        url,
        headers: { Authorization: `Bearer ${peer.token}` },
        responseType: 'text',
        disableRedirects: true,
        connectTimeout: NATIVE_SYNC_TIMEOUT_MS,
        readTimeout: NATIVE_SYNC_TIMEOUT_MS,
      }),
      signal,
    );
    if (response.status < 200 || response.status >= 300) throw new Error(`sync-http-${response.status}`);
    return parseSyncDocument(responseDataToText(response.data));
  }
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${peer.token}` },
    signal,
  });
  if (!response.ok) throw new Error(`sync-http-${response.status}`);
  const text = await response.text();
  return parseSyncDocument(text);
}

export async function pushSyncDocument(peer: SyncPeer, doc: SyncDocument): Promise<boolean> {
  const url = buildSyncDocumentUrl(peer);
  const body = serializeSyncDocument(stripSyncSecrets(doc));
  const transport = syncHttpTransportOverride ?? defaultSyncHttpTransport;
  if (transport.isNativePlatform()) {
    if (!isLocalSyncTargetUrl(url)) throw new Error('sync-invalid-url');
    const response = await transport.put({
      url,
      headers: { Authorization: `Bearer ${peer.token}`, 'Content-Type': 'application/json' },
      data: body,
      disableRedirects: true,
      connectTimeout: NATIVE_SYNC_TIMEOUT_MS,
      readTimeout: NATIVE_SYNC_TIMEOUT_MS,
    });
    return response.status >= 200 && response.status < 300;
  }
  const response = await fetch(url, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${peer.token}`, 'Content-Type': 'application/json' },
    body,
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
