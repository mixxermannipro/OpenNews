import { useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '../lib/i18n/i18n';
import { safeStorageGetRaw, safeStorageSetRaw } from '../lib/storage/storage';
import {
  applySyncedState,
  buildSyncStateInput,
  type AppStateController,
} from '../lib/storage/appStateSnapshot';
import {
  DEFAULT_SYNC_SETTINGS,
  SYNC_LEDGER_STORAGE_KEY,
  SYNC_SETTINGS_STORAGE_KEY,
  createDeviceId,
  createSyncLedger,
  type SyncConflict,
  type SyncDocument,
  type SyncLedger,
  type SyncPeer,
  type SyncSettings,
} from '../lib/storage/syncTypes';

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

export type DeviceSyncParams = AppStateController;

/**
 * True when fetching our own hosting peer fails with 503: the server (and
 * its in-memory SyncHostStore) has restarted, so the persisted hosting
 * flag is stale and must be reset instead of retried forever.
 */
export function isStaleSelfHostingError(
  err: unknown,
  peer: SyncPeer,
  hostingUrl: string,
  hostingToken: string | undefined,
): boolean {
  return Boolean(
    hostingUrl && hostingToken
    && peer.url === hostingUrl && peer.token === hostingToken
    && err instanceof Error && err.message === 'sync-http-503',
  );
}

export interface DeviceSyncStatus {
  kind: 'idle' | 'busy' | 'ok' | 'error';
  message: string;
  conflicts: SyncConflict[];
}

export function useDeviceSync(controller: AppStateController) {
  const { t } = useI18n();
  const controllerRef = useRef(controller);
  controllerRef.current = controller;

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
      let merged = mod.buildLocalSyncDocument(buildSyncStateInput(controllerRef.current.state), currentLedger);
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
          if (isStaleSelfHostingError(err, peer, hostingUrl, current.hostingToken)) {
            // The hosting server restarted and lost its in-memory store:
            // drop the stale hosting flag so we stop self-syncing into 503s.
            // (No disableSyncHosting call: the server is already gone.)
            persistSettings({ ...settingsRef.current, hosting: false, hostingToken: undefined, hostingUrl: undefined });
            setHostingUrl('');
          }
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
      applySyncedState(controllerRef.current, mod.materializeSyncDocument(merged));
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
  }, [friendlySyncError, hostingUrl, persistLedger, persistSettings, t]);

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
    const deviceName = current.deviceName || ledgerRef.current.deviceName || t('syncDefaultDeviceName');
    persistSettings({ ...current, enabled, deviceName });
    if (deviceName !== ledgerRef.current.deviceName) {
      persistLedger({ ...ledgerRef.current, deviceName });
    }
  }, [persistLedger, persistSettings, t]);

  const setDeviceName = useCallback((deviceName: string) => {
    persistSettings({ ...settingsRef.current, deviceName });
    persistLedger({ ...ledgerRef.current, deviceName: deviceName || t('syncDefaultDeviceName') });
  }, [persistLedger, persistSettings, t]);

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
      deviceName: settingsRef.current.deviceName || ledgerRef.current.deviceName || t('syncDefaultDeviceName'),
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
    const doc = mod.buildLocalSyncDocument(buildSyncStateInput(controllerRef.current.state), ledgerRef.current);
    const text = mod.serializeSyncDocument(mod.stripSyncSecrets(doc));
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'opennews-sync.json';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, []);

  const importSyncFile = useCallback(async (file: File) => {
    try {
      const mod = await loadSyncModule();
      const remote = mod.parseSyncDocument(await file.text());
      if (!remote) {
        setStatus({ kind: 'error', message: t('syncErrBadFile'), conflicts: [] });
        return;
      }
      const local = mod.buildLocalSyncDocument(buildSyncStateInput(controllerRef.current.state), ledgerRef.current);
      const { document: merged, conflicts } = mod.mergeSyncDocuments(local, remote);
      applySyncedState(controllerRef.current, mod.materializeSyncDocument(merged));
      persistLedger(mod.ledgerFromDocument(merged, ledgerRef.current));
      setStatus({
        kind: 'ok',
        message: t('syncFileImported') + (conflicts.length ? ` ${t('syncConflictsNote', { count: conflicts.length })}` : ''),
        conflicts: conflicts.slice(0, 8),
      });
    } catch {
      setStatus({ kind: 'error', message: t('syncErrBadFile'), conflicts: [] });
    }
  }, [persistLedger, t]);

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
