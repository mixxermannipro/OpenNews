import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Download, RefreshCw, Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWAInstall';
import { useI18n } from '../../lib/i18n/i18n';
import {
  applyPwaUpdate,
  dismissPwaUpdate,
  getPwaUpdateAvailable,
  getPwaUpdateCopy,
  subscribePwaUpdate,
} from '../../lib/platform/pwaUpdates';

export const PWAInstallButton: React.FC = () => {
  const { t } = useI18n();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const triggerBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!showGuide) return;
    closeBtnRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setShowGuide(false);
        triggerBtnRef.current?.focus();
      } else if (event.key === 'Tab') {
        event.preventDefault();
        closeBtnRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [showGuide]);

  if (isInstalled) {
    return (
      <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
        <Smartphone className="h-4 w-4" aria-hidden="true" />
        {t('installedApp')}
      </div>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="primary-action inline-flex min-h-[44px] items-center gap-2 px-4 py-2 text-xs font-semibold shadow-sm"
      >
        <Download className="h-4 w-4" aria-hidden="true" />
        {t('installApp')}
      </button>
    );
  }

  return (
    <>
      <button
        ref={triggerBtnRef}
        type="button"
        onClick={() => setShowGuide(true)}
        className="choice-pill inline-flex min-h-[44px] items-center gap-2 px-4 py-2 text-xs font-semibold"
      >
        <Smartphone className="h-4 w-4" aria-hidden="true" />
        {isIOS ? t('installOnIOS') : t('installOnPhone')}
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('installApp')}
          onClick={event => {
            if (event.target === event.currentTarget) {
              setShowGuide(false);
              triggerBtnRef.current?.focus();
            }
          }}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <div className="liquid-glass w-full max-w-sm rounded-3xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-[var(--ink)]">
              OpenNews
            </h2>
            <div className="space-y-2 text-sm text-[var(--muted)]">
              {isIOS ? (
                <>
                  <p>{t('pwaIosStep1')}</p>
                  <p>{t('pwaIosStep2')}</p>
                </>
              ) : (
                <p>{t('pwaBrowserMenu')} → <strong>{t('installApp')}</strong></p>
              )}
            </div>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={() => {
                setShowGuide(false);
                triggerBtnRef.current?.focus();
              }}
              className="primary-action w-full min-h-[44px] text-sm"
            >
              {t('understood')}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const { t } = useI18n();
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="pointer-events-none fixed top-[calc(0.75rem+env(safe-area-inset-top,0px))] md:top-[calc(4.25rem+env(safe-area-inset-top,0px))] left-1/2 z-40 -translate-x-1/2 flex items-center gap-2 rounded-full bg-amber-100 px-4 py-1.5 text-xs font-semibold text-amber-950 shadow-lg"
    >
      <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
      {t('offlineBanner')}
    </div>
  );
};

export const PWAUpdateBanner: React.FC = () => {
  const { lang } = useI18n();
  const hasUpdate = useSyncExternalStore(
    subscribePwaUpdate,
    getPwaUpdateAvailable,
    getPwaUpdateAvailable,
  );
  if (!hasUpdate) return null;
  const copy = getPwaUpdateCopy(lang);

  return (
    <div
      role="status"
      data-testid="pwa-update-banner"
      className="liquid-glass fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] left-1/2 z-50 -translate-x-1/2 flex items-center gap-2.5 rounded-full border border-[var(--line)] px-4 py-2 text-xs font-semibold text-[var(--ink)] shadow-lg"
    >
      <RefreshCw className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
      <span className="whitespace-nowrap">{copy.message}</span>
      <button
        type="button"
        onClick={() => void applyPwaUpdate()}
        className="rounded-full bg-[var(--accent)] px-3 py-1 text-[11px] font-semibold text-[var(--accent-ink)] hover:opacity-90 transition-opacity"
      >
        {copy.reload}
      </button>
      <button
        type="button"
        onClick={dismissPwaUpdate}
        className="rounded-full px-2 py-1 text-[11px] font-medium text-[var(--muted)] hover:text-[var(--ink)] transition-colors"
      >
        {copy.dismiss}
      </button>
    </div>
  );
};
