import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import App from './App.tsx';
import { ErrorBoundary } from './components/shell/ErrorBoundary';
import './index.css';
import { installDiagnostics } from './lib/platform/diagnostics';
import { loadLanguageDictionary, resolveLanguage } from './lib/i18n/i18n';
import { prefetchInitialFeeds } from './lib/feeds/initialFeedPrefetch';
import { notifyUpdateAvailable } from './lib/platform/pwaUpdates';
import { safeStorageGet } from './lib/storage/storage';
import { runStorageMigrations } from './lib/storage/storageMigrations';
import { warmFeedComputeWorker } from './lib/feeds/feedComputeClient';
import { prewarmArticleStorage } from './hooks/useArticleStorage';

installDiagnostics();

function readStoredLanguage(): string | undefined {
  const parsed = safeStorageGet<{ language?: unknown } | null>('opennews_preferences', null);
  return typeof parsed?.language === 'string' ? parsed.language : undefined;
}

function scheduleServiceWorkerSetup() {
  const run = async () => {
    if (Capacitor.isNativePlatform()) {
      const serviceWorker = navigator.serviceWorker;
      if (serviceWorker?.controller) {
        const registrations = await serviceWorker.getRegistrations();
        const removed = await Promise.all(registrations.map(registration => registration.unregister()));
        if (removed.some(Boolean)) {
          window.location.reload();
        }
      }
      return;
    }
    try {
      const { registerSW } = await import('virtual:pwa-register');
      const updateSW = registerSW({
        onNeedRefresh() {
          notifyUpdateAvailable(() => updateSW(true));
        },
      });
    } catch {
      // Service worker registration is non-critical in unsupported contexts
    }
  };

  const trigger = () => {
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
    if (typeof ric === 'function') {
      ric(() => { void run(); }, { timeout: 2500 });
    } else {
      window.setTimeout(() => { void run(); }, 1200);
    }
  };

  if (document.readyState === 'complete') {
    trigger();
  } else {
    window.addEventListener('load', trigger, { once: true });
  }
}

async function start() {
  // Run storage schema migrations before reading preferences or starting background prefetches
  runStorageMigrations(undefined, undefined, { isNative: Capacitor.isNativePlatform() });
  // Kick off IndexedDB open + first feed batch in parallel with locale loading before React mounts
  prewarmArticleStorage();
  prefetchInitialFeeds();

  const initialLang = resolveLanguage(readStoredLanguage());
  await loadLanguageDictionary(initialLang).catch(() => {});
  createRoot(document.getElementById('root')!).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>,
  );

  // Defer Web Worker pre-warm & PWA service-worker registration until after first paint / load
  warmFeedComputeWorker();
  scheduleServiceWorkerSetup();
}

void start();
