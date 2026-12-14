import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { useI18n } from '../lib/i18n/i18n';
import { safeStorageGetRaw, safeStorageSetRaw } from '../lib/storage/storage';
import type { AppPreferences } from '../lib/storage/preferences';
import type {
  AIProviderConfig,
  NewsArticle,
  NewsSource,
  NotificationSettings,
  PersonalizationProfile,
  ReaderFontFamily,
  ThemeMode,
  TTSProviderConfig,
} from '../types/news';
import type { DailyBriefingSettings } from '../lib/audio/dailyBriefing';
import type { AndroidAutoSettings } from '../lib/audio/androidAuto';
import type { ArticleHighlight, AudioPositionEntry, ReadingProgressEntry } from '../lib/reader/readerExtras';
import type { BookmarkCollectionsState } from '../lib/storage/bookmarkCollections';
import type { SmartFeed } from '../lib/search/smartFeeds';
import type { MutedKeywordRule } from '../lib/search/keywordFilter';
import type {
  MaterializedSyncState,
  SyncConflict,
  SyncDocument,
  SyncLedger,
  SyncPeer,
  SyncSettings,
  SyncStateInput,
} from '../lib/storage/deviceSync';

// Die Sync-Engine wird erst bei Bedarf geladen (Bundle-Budget der Startseite)
type DeviceSyncModule = typeof import('../lib/storage/deviceSync');
let syncModulePromise: Promise<DeviceSyncModule> | null = null;
function loadSyncModule(): Promise<DeviceSyncModule> {
  syncModulePromise ??= import('../lib/storage/deviceSync').catch(error => {
    syncModulePromise = null;
    throw error;
  });
  return syncModulePromise;
}

const SYNC_LEDGER_STORAGE_KEY = 'opennews_sync_ledger';
const SYNC_SETTINGS_STORAGE_KEY = 'opennews_sync_settings';

function createDeviceId(): string {
  const part = () => Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0');
  return `dev-${part()}${part()}`;
}

function createSyncLedger(deviceId: string, deviceName: string): SyncLedger {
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

export interface DeviceSyncParams {
  preferences: AppPreferences;
  fontFamily: ReaderFontFamily;
  newspaperMode: boolean;
  theme: ThemeMode;
  notifications: NotificationSettings;
  briefingSettings: DailyBriefingSettings;
  androidAutoSettings: AndroidAutoSettings;
  aiConfig: AIProviderConfig;
  ttsConfig: TTSProviderConfig;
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
  setPreferences: Dispatch<SetStateAction<AppPreferences>>;
  setFontFamily: Dispatch<SetStateAction<ReaderFontFamily>>;
  setNewspaperMode: Dispatch<SetStateAction<boolean>>;
  setTheme: Dispatch<SetStateAction<ThemeMode>>;
  setNotifications: Dispatch<SetStateAction<NotificationSettings>>;
  setBriefingSettings: Dispatch<SetStateAction<DailyBriefingSettings>>;
  setAndroidAutoSettings: Dispatch<SetStateAction<AndroidAutoSettings>>;
  updateAIConfig: (next: AIProviderConfig) => void;
  updateTTSConfig: (next: TTSProviderConfig) => void;
  applySyncedAIConfig?: (next: Omit<AIProviderConfig, 'apiKey'>) => void;
  applySyncedTTSConfig?: (next: Omit<TTSProviderConfig, 'apiKey'>) => void;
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
}

export interface DeviceSyncStatus {
  kind: 'idle' | 'busy' | 'ok' | 'error';
  message: string;
  conflicts: SyncConflict[];
}

const DEFAULT_SYNC_SETTINGS: SyncSettings = {
  enabled: false,
  deviceName: '',
  hosting: false,
  peers: [],
};

function applyAudioSpeed(speed?: number): void {
  if (speed === undefined) return;
  safeStorageSetRaw('opennews_audio_speed', String(speed));
  try {
    window.dispatchEvent(new CustomEvent('opennews:audio-speed'));
  } catch {
    // Nur für laufende Player relevant
  }
}

export function useDeviceSync(params: DeviceSyncParams) {
  const { t } = useI18n();
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const [ledger, setLedger] = useState<SyncLedger>(() => {
    try {
      const raw = safeStorageGetRaw(SYNC_LEDGER_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SyncLedger;
        if (parsed && typeof parsed.deviceId === 'string' && parsed.deviceId) {
          return { ...createSyncLedger(parsed.deviceId, parsed.deviceName ?? ''), ...parsed };
        }
      }
    } catch {
      // Neuer Ledger unten
    }
    return createSyncLedger(createDeviceId(), '');
  });
  const ledgerRef = useRef(ledger);
  ledgerRef.current = ledger;

  const [settings, setSettings] = useState<SyncSettings>(DEFAULT_SYNC_SETTINGS);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const [status, setStatus] = useState<DeviceSyncStatus>({ kind: 'idle', message: '', conflicts: [] });
  const [hostingUrl, setHostingUrl] = useState('');
  const busyRef = useRef(false);
  const addPeerTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => {
    if (addPeerTimerRef.current !== undefined) window.clearTimeout(addPeerTimerRef.current);
  }, []);

  // Ledger + Einstellungen aus dem Speicher laden (einmalig)
  useEffect(() => {
    try {
      const raw = safeStorageGetRaw(SYNC_SETTINGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SyncSettings;
        if (parsed && typeof parsed === 'object') {
          const restored = { ...DEFAULT_SYNC_SETTINGS, ...parsed, peers: Array.isArray(parsed.peers) ? parsed.peers : [] };
          setSettings(restored);
          if (restored.hosting && restored.hostingToken) {
            setHostingUrl(restored.hostingUrl ?? (typeof window !== 'undefined' ? window.location.origin : ''));
          }
        }
      }
    } catch {
      // Standardeinstellungen bleiben
    }
  }, []);

  const persistSettings = useCallback((next: SyncSettings) => {
    settingsRef.current = next;
    setSettings(next);
    safeStorageSetRaw(SYNC_SETTINGS_STORAGE_KEY, JSON.stringify(next));
  }, []);

  const persistLedger = useCallback((next: SyncLedger) => {
    ledgerRef.current = next;
    setLedger(next);
    safeStorageSetRaw(SYNC_LEDGER_STORAGE_KEY, JSON.stringify(next));
  }, []);

  const buildState = useCallback((p: DeviceSyncParams): SyncStateInput => {
    const bookmarked = new Set(p.profile.bookmarkedIds);
    const { apiKey: _aiKey, ...ai } = p.aiConfig;
    const { apiKey: _ttsKey, ...tts } = p.ttsConfig;
    return {
      preferences: p.preferences,
      reader: { fontFamily: p.fontFamily, newspaperMode: p.newspaperMode },
      theme: p.theme,
      notifications: p.notifications,
      briefing: p.briefingSettings,
      androidAuto: p.androidAutoSettings,
      ai,
      tts,
      flags: {
        autoTranslate: p.autoTranslate,
        backgroundPlayback: p.backgroundPlayback,
      },
      bookmarkCollections: p.bookmarkCollections,
      sources: p.sources,
      bookmarks: Object.values(p.savedArticles).filter(article => bookmarked.has(article.id)),
      profile: p.profile,
      highlights: p.highlights,
      smartFeeds: p.smartFeeds,
      mutedKeywords: p.mutedKeywords,
      trackedKeywords: p.trackedKeywords,
      readingQueueIds: p.readingQueueIds,
      radioFavorites: p.radioFavorites,
      readingProgress: p.readingProgress,
      audioPositions: p.audioPositions,
      radioPlayCounts: p.radioPlayCounts,
    };
  }, []);

  const applyMaterialized = useCallback((m: MaterializedSyncState) => {
    const p = paramsRef.current;
    if (m.preferences) p.setPreferences(m.preferences);
    if (m.reader) {
      p.setFontFamily(m.reader.fontFamily);
      p.setNewspaperMode(m.reader.newspaperMode);
    }
    if (m.theme) p.setTheme(m.theme);
    if (m.notifications) p.setNotifications(m.notifications);
    if (m.briefing) p.setBriefingSettings(m.briefing);
    if (m.androidAuto) p.setAndroidAutoSettings(m.androidAuto);
    if (m.flags) {
      p.setAutoTranslate(m.flags.autoTranslate);
      p.setBackgroundPlayback(m.flags.backgroundPlayback);
      applyAudioSpeed(m.flags.audioSpeed);
    }
    if (m.ai) {
      if (p.applySyncedAIConfig) p.applySyncedAIConfig(m.ai);
      else p.updateAIConfig({ ...m.ai, apiKey: p.aiConfig.apiKey });
    }
    if (m.tts) {
      if (p.applySyncedTTSConfig) p.applySyncedTTSConfig(m.tts);
      else p.updateTTSConfig({ ...m.tts, apiKey: p.ttsConfig.apiKey });
    }
    if (m.bookmarkCollections) p.setBookmarkCollections(m.bookmarkCollections);

    p.setSources(previous => {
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

    p.setSavedArticles(previous => {
      const next = { ...previous };
      for (const id of m.removedBookmarkIds) delete next[id];
      for (const article of m.bookmarks) next[article.id] = article;
      return next;
    });

    p.setHighlights(m.highlights);
    p.setSmartFeeds(m.smartFeeds);
    p.setMutedKeywords(m.mutedKeywords);
    p.setTrackedKeywords(m.trackedKeywords);
    p.setReadingQueueIds(m.readingQueueIds);
    p.setRadioFavorites(m.radioFavorites);
    p.setReadingProgress(m.readingProgress);
    p.setAudioPositions(m.audioPositions);
    p.setRadioPlayCounts(m.radioPlayCounts);
    p.setProfile(previous => ({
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
  }, []);

  const friendlySyncError = useCallback((err: unknown): string => {
    if (err instanceof Error) {
      if (err.message === 'sync-http-401') return t('syncErrToken');
      if (err.message === 'sync-http-503') return t('syncErrHostOff');
      if (err.message === 'sync-http-400') return t('syncErrRejected');
    }
    return t('syncErrUnreachable');
  }, [t]);

  const syncNow = useCallback(async () => {
    if (busyRef.current) return;
    const current = settingsRef.current;
    const peers: SyncPeer[] = [...current.peers];
    if (current.hosting && current.hostingToken && hostingUrl) {
      peers.push({ url: hostingUrl, token: current.hostingToken, addedAt: Date.now() });
    }
    if (!current.enabled || peers.length === 0) return;
    busyRef.current = true;
    setStatus({ kind: 'busy', message: t('syncBusy'), conflicts: [] });
    try {
      const mod = await loadSyncModule();

      const currentLedger = ledgerRef.current;
      let merged = mod.buildLocalSyncDocument(buildState(paramsRef.current), currentLedger);
      const allConflicts: SyncConflict[] = [];
      const reachable: SyncPeer[] = [];
      let lastError = '';

      // 1) Alle Geräte-Dokumente holen und zu einem Ergebnis zusammenführen
      for (const peer of peers) {
        try {
          const remote = await mod.fetchSyncDocument(peer);
          reachable.push(peer);
          if (remote) {
            const result = mod.mergeSyncDocuments(merged, remote);
            merged = result.document;
            allConflicts.push(...result.conflicts);
          }
        } catch (err) {
          lastError = friendlySyncError(err);
        }
      }

      if (reachable.length === 0) {
        setStatus({ kind: 'error', message: lastError || t('syncErrUnreachable'), conflicts: [] });
        return;
      }

      // 2) Zusammengeführtes Dokument an alle erreichbaren Geräte zurückschreiben
      let pushed = 0;
      for (const peer of reachable) {
        try {
          if (await mod.pushSyncDocument(peer, merged)) pushed++;
        } catch {
          lastError = friendlySyncError(new Error('sync-http-400'));
        }
      }

      // 3) Ergebnis einmal anwenden und Ledger fortschreiben
      applyMaterialized(mod.materializeSyncDocument(merged));
      persistLedger(mod.ledgerFromDocument(merged, currentLedger));

      if (pushed === 0) {
        setStatus({ kind: 'error', message: lastError || t('syncErrRejected'), conflicts: [] });
        return;
      }

      const at = Date.now();
      const message = t('syncDone', { count: pushed })
        + (allConflicts.length ? ` ${t('syncConflictsNote', { count: allConflicts.length })}` : '');
      setStatus({ kind: 'ok', message, conflicts: allConflicts.slice(0, 8) });
      persistSettings({ ...settingsRef.current, lastSyncAt: at, lastSyncStatus: message });
    } catch (err) {
      setStatus({ kind: 'error', message: friendlySyncError(err), conflicts: [] });
    } finally {
      busyRef.current = false;
    }
  }, [applyMaterialized, buildState, friendlySyncError, hostingUrl, persistLedger, persistSettings, t]);

  const syncNowRef = useRef(syncNow);
  syncNowRef.current = syncNow;

  // Hintergrund-Abgleich: beim Start, bei „online", bei sichtbarer App und alle 5 Minuten
  useEffect(() => {
    if (!settings.enabled) return;
    const run = () => { void syncNowRef.current(); };
    run();
    const timer = window.setInterval(() => { if (!document.hidden) run(); }, 5 * 60_000);
    const onVisible = () => { if (!document.hidden) run(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', run);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', run);
    };
  }, [settings.enabled, settings.peers.length, settings.hosting]);

  const setEnabled = useCallback((enabled: boolean) => {
    const current = settingsRef.current;
    const deviceName = current.deviceName || ledgerRef.current.deviceName || 'OpenNews Gerät';
    persistSettings({ ...current, enabled, deviceName });
    if (deviceName !== ledgerRef.current.deviceName) {
      persistLedger({ ...ledgerRef.current, deviceName });
    }
  }, [persistLedger, persistSettings]);

  const setDeviceName = useCallback((deviceName: string) => {
    persistSettings({ ...settingsRef.current, deviceName });
    persistLedger({ ...ledgerRef.current, deviceName: deviceName || 'OpenNews Gerät' });
  }, [persistLedger, persistSettings]);

  const startHosting = useCallback(async (): Promise<boolean> => {
    const mod = await loadSyncModule();
    const token = mod.createPairingToken(n => crypto.getRandomValues(new Uint8Array(n)));
    const origin = window.location.origin;
    const info = await mod.enableSyncHosting({ url: origin, token });
    if (!info) {
      setStatus({ kind: 'error', message: t('syncErrNoServer'), conflicts: [] });
      return false;
    }
    const lanUrl = info.lanAddresses[0] ? `http://${info.lanAddresses[0]}:${info.port}` : origin;
    setHostingUrl(lanUrl);
    persistSettings({
      ...settingsRef.current,
      enabled: true,
      hosting: true,
      hostingToken: token,
      hostingUrl: lanUrl,
      deviceName: settingsRef.current.deviceName || ledgerRef.current.deviceName || 'OpenNews Gerät',
    });
    setStatus({ kind: 'ok', message: t('syncHostingReady'), conflicts: [] });
    return true;
  }, [persistSettings, t]);

  const stopHosting = useCallback(async () => {
    const current = settingsRef.current;
    if (current.hostingToken && hostingUrl) {
      const mod = await loadSyncModule();
      await mod.disableSyncHosting({ url: hostingUrl, token: current.hostingToken });
    }
    persistSettings({ ...current, hosting: false, hostingToken: undefined, hostingUrl: undefined });
    setHostingUrl('');
  }, [hostingUrl, persistSettings]);

  const selfPeer = useCallback((): SyncPeer | null => {
    const current = settingsRef.current;
    if (!current.hosting || !current.hostingToken || !hostingUrl) return null;
    return { url: hostingUrl, token: current.hostingToken, deviceName: current.deviceName || undefined, addedAt: Date.now() };
  }, [hostingUrl]);

  const [inviteText, setInviteText] = useState('');
  useEffect(() => {
    const peer = selfPeer();
    if (!peer) {
      setInviteText('');
      return;
    }
    let cancelled = false;
    void loadSyncModule().then(mod => {
      if (!cancelled) setInviteText(mod.createPairingPayload(peer));
    });
    return () => { cancelled = true; };
    // selfPeer ändert sich mit Hosting-Status/-URL
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.hosting, settings.hostingToken, settings.deviceName, hostingUrl]);

  const addPeer = useCallback(async (payloadText: string): Promise<boolean> => {
    const mod = await loadSyncModule();
    const peer = mod.parsePairingPayload(payloadText);
    if (!peer) {
      setStatus({ kind: 'error', message: t('syncErrBadCode'), conflicts: [] });
      return false;
    }
    const current = settingsRef.current;
    const peers = current.peers.some(p => p.url === peer.url && p.token === peer.token)
      ? current.peers
      : [...current.peers, peer];
    persistSettings({ ...current, enabled: true, peers });
    setStatus({ kind: 'ok', message: t('syncPeerAdded'), conflicts: [] });
    if (addPeerTimerRef.current !== undefined) window.clearTimeout(addPeerTimerRef.current);
    addPeerTimerRef.current = window.setTimeout(() => { void syncNowRef.current(); }, 50);
    return true;
  }, [persistSettings, t]);

  const removePeer = useCallback((peer: SyncPeer) => {
    const current = settingsRef.current;
    persistSettings({
      ...current,
      peers: current.peers.filter(p => !(p.url === peer.url && p.token === peer.token)),
    });
  }, [persistSettings]);

  const exportSyncFile = useCallback(async () => {
    const mod = await loadSyncModule();
    const doc = mod.buildLocalSyncDocument(buildState(paramsRef.current), ledgerRef.current);
    const text = mod.serializeSyncDocument(mod.stripSyncSecrets(doc));
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'opennews-sync.json';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [buildState]);

  const importSyncFile = useCallback(async (file: File) => {
    try {
      const mod = await loadSyncModule();
      const remote = mod.parseSyncDocument(await file.text());
      if (!remote) {
        setStatus({ kind: 'error', message: t('syncErrBadFile'), conflicts: [] });
        return;
      }
      const local = mod.buildLocalSyncDocument(buildState(paramsRef.current), ledgerRef.current);
      const { document: merged, conflicts } = mod.mergeSyncDocuments(local, remote);
      applyMaterialized(mod.materializeSyncDocument(merged));
      persistLedger(mod.ledgerFromDocument(merged, ledgerRef.current));
      setStatus({
        kind: 'ok',
        message: t('syncFileImported') + (conflicts.length ? ` ${t('syncConflictsNote', { count: conflicts.length })}` : ''),
        conflicts: conflicts.slice(0, 8),
      });
    } catch {
      setStatus({ kind: 'error', message: t('syncErrBadFile'), conflicts: [] });
    }
  }, [applyMaterialized, buildState, persistLedger, t]);

  return {
    settings,
    status,
    hostingUrl,
    setEnabled,
    setDeviceName,
    startHosting,
    stopHosting,
    inviteText,
    addPeer,
    removePeer,
    syncNow,
    exportSyncFile,
    importSyncFile,
  };
}

export type DeviceSyncApi = ReturnType<typeof useDeviceSync>;
export type { SyncDocument };
