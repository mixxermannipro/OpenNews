import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, RefreshCw, Smartphone, Trash2 } from 'lucide-react';
import qrcode from 'qrcode-generator';
import { useI18n } from '../../lib/i18n/i18n';
import type { DeviceSyncApi } from '../../hooks/useDeviceSync';

interface BarcodeDetectorConstructor {
  new (options?: { formats: string[] }): {
    detect(source: CanvasImageSource): Promise<Array<{ rawValue: string }>>;
  };
}

function qrSvg(payload: string): string {
  if (!payload) return '';
  try {
    const qr = qrcode(0, 'M');
    qr.addData(payload);
    qr.make();
    return qr.createSvgTag({ cellSize: 6, margin: 12, scalable: true });
  } catch {
    return '';
  }
}

/**
 * Geräte-Abgleich ohne Cloud: ein- und ausschalten, per QR-Code koppeln,
 * manuell abgleichen oder per Datei abgleichen (Fallback, z. B. Android ↔ Android).
 */
export function SyncSettingsSection({ sync }: { sync: DeviceSyncApi }) {
  const { t } = useI18n();
  const { settings, status } = sync;
  const [pasteText, setPasteText] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const invite = sync.inviteText;
  const inviteSvg = useMemo(() => qrSvg(invite), [invite]);

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach(track => track.stop());
  }, []);

  const stopScanning = () => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    setScanning(false);
  };

  const startScanning = async () => {
    setScanError('');
    const detectorCtor = (window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector;
    if (!detectorCtor || !navigator.mediaDevices?.getUserMedia) {
      setScanError(t('syncErrNoScanner'));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setScanning(true);
      const detector = new detectorCtor({ formats: ['qr_code'] });
      const startedAt = Date.now();
      const tick = async () => {
        if (!streamRef.current || !videoRef.current) return;
        if (Date.now() - startedAt > 60_000) {
          stopScanning();
          setScanError(t('syncErrScanTimeout'));
          return;
        }
        try {
          const codes = await detector.detect(videoRef.current);
          const raw = codes[0]?.rawValue;
          if (raw) {
            stopScanning();
            void sync.addPeer(raw);
            return;
          }
        } catch {
          // Einzelnes schlechtes Bild ignorieren und weiter versuchen
        }
        window.setTimeout(tick, 300);
      };
      void tick();
    } catch {
      setScanError(t('syncErrNoCamera'));
    }
  };

  const lastSyncText = settings.lastSyncAt
    ? `${new Date(settings.lastSyncAt).toLocaleString()}${settings.lastSyncStatus ? ` · ${settings.lastSyncStatus}` : ''}`
    : t('syncNeverRun');

  return (
    <div className="liquid-glass rounded-[26px] p-5 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Smartphone className="h-5 w-5 text-emerald-500" />
          <div>
            <h2 className="text-sm font-semibold text-[var(--ink)]">{t('syncTitle')}</h2>
            <p className="text-xs text-[var(--muted)]">{t('syncDesc')}</p>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={settings.enabled}
          aria-label={t('syncToggleAria')}
          onClick={() => sync.setEnabled(!settings.enabled)}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
            settings.enabled ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-[var(--control)] ring-1 ring-inset ring-[var(--line)]'
          }`}
        >
          <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
            settings.enabled ? 'translate-x-6' : 'translate-x-1'
          }`} />
        </button>
      </div>

      <p className="text-xs text-[var(--muted)]">{t('syncWhatSyncs')}</p>

      {settings.enabled && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-sm text-[var(--ink)]" htmlFor="sync-device-name">{t('syncDeviceName')}</label>
            <input
              id="sync-device-name"
              className="choice-pill min-h-[44px] flex-1"
              value={settings.deviceName}
              placeholder="OpenNews Gerät"
              onChange={event => sync.setDeviceName(event.target.value)}
            />
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[var(--ink)]">{t('syncInviteTitle')}</h3>
            {settings.hosting && inviteSvg ? (
              <div className="space-y-2">
                <div
                  className="mx-auto w-fit max-w-full overflow-hidden rounded-2xl bg-white p-2"
                  role="img"
                  aria-label={t('syncQrAlt')}
                  dangerouslySetInnerHTML={{ __html: inviteSvg }}
                />
                <p className="text-xs text-[var(--muted)]">{t('syncInviteHint')}</p>
                <button className="choice-pill min-h-[44px]" type="button" onClick={() => void sync.stopHosting()}>
                  {t('syncStopHosting')}
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-[var(--muted)]">{t('syncHostingHint')}</p>
                <button className="choice-pill min-h-[44px]" type="button" onClick={() => void sync.startHosting()}>
                  {t('syncStartHosting')}
                </button>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[var(--ink)]">{t('syncPairTitle')}</h3>
            <div className="flex flex-wrap gap-2">
              <button className="choice-pill min-h-[44px] inline-flex items-center gap-2" type="button" onClick={() => void startScanning()}>
                <Camera className="h-4 w-4" /> {t('syncScanQr')}
              </button>
            </div>
            {scanning && (
              <div className="space-y-2">
                <video ref={videoRef} className="w-full rounded-2xl" muted playsInline />
                <button className="choice-pill min-h-[44px]" type="button" onClick={stopScanning}>{t('syncStopScan')}</button>
              </div>
            )}
            {scanError && <p role="alert" className="text-sm">{scanError}</p>}
            <label className="block text-xs text-[var(--muted)]" htmlFor="sync-paste">{t('syncPasteHint')}</label>
            <textarea
              id="sync-paste"
              className="choice-pill w-full"
              rows={3}
              value={pasteText}
              onChange={event => setPasteText(event.target.value)}
              placeholder="OPENNEWS-SYNC1:…"
            />
            <button
              className="choice-pill min-h-[44px]"
              type="button"
              disabled={!pasteText.trim()}
              onClick={() => {
                void sync.addPeer(pasteText).then(added => { if (added) setPasteText(''); });
              }}
            >
              {t('syncAddPeer')}
            </button>
          </div>

          {settings.peers.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[var(--ink)]">{t('syncPeersTitle')}</h3>
              <ul className="space-y-1">
                {settings.peers.map(peer => (
                  <li key={`${peer.url}:${peer.token}`} className="flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate">{peer.deviceName || peer.url}</span>
                    <button
                      className="choice-pill inline-flex min-h-[44px] items-center gap-1"
                      type="button"
                      aria-label={t('syncRemovePeer')}
                      onClick={() => sync.removePeer(peer)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              className="choice-pill min-h-[44px] inline-flex items-center gap-2"
              type="button"
              disabled={status.kind === 'busy'}
              onClick={() => void sync.syncNow()}
            >
              <RefreshCw className={`h-4 w-4 ${status.kind === 'busy' ? 'animate-spin' : ''}`} /> {t('syncNow')}
            </button>
            <button className="choice-pill min-h-[44px]" type="button" onClick={() => void sync.exportSyncFile()}>{t('syncExportFile')}</button>
            <label className="choice-pill min-h-[44px] cursor-pointer inline-flex items-center">
              {t('syncImportFile')}
              <input
                type="file"
                accept=".json,application/json"
                className="sr-only"
                onChange={event => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = '';
                  if (file) void sync.importSyncFile(file);
                }}
              />
            </label>
          </div>
          <p className="text-xs text-[var(--muted)]">{t('syncFileHint')}</p>
        </div>
      )}

      <p role="status" className="text-sm">{status.message}</p>
      <p className="text-xs text-[var(--muted)]">{t('syncLastRun')}: {lastSyncText}</p>

      {status.conflicts.length > 0 && (
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-[var(--ink)]">{t('syncConflictsTitle')}</h3>
          <ul className="space-y-1 text-xs text-[var(--muted)]">
            {status.conflicts.map((conflict, index) => (
              <li key={`${conflict.kind}:${conflict.id}:${index}`}>
                {t('syncConflictLine', { kind: conflict.kind, device: conflict.winnerDeviceId })}
              </li>
            ))}
          </ul>
          <p className="text-xs text-[var(--muted)]">{t('syncConflictsRule')}</p>
        </div>
      )}
    </div>
  );
}
