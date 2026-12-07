import {createRoot} from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';
import { installDiagnostics } from './lib/diagnostics';
import { loadLanguageDictionary, resolveLanguage } from './lib/i18n';
import { notifyUpdateAvailable } from './lib/pwaUpdates';

installDiagnostics();

function readStoredLanguage(): string | undefined {
  try {
    const raw = localStorage.getItem('opennews_preferences');
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { language?: string };
    return typeof parsed.language === 'string' ? parsed.language : undefined;
  } catch {
    return undefined;
  }
}

async function start() {
  if (Capacitor.isNativePlatform()) {
    const serviceWorker = navigator.serviceWorker;
    if (serviceWorker?.controller) {
      const registrations = await serviceWorker.getRegistrations();
      const removed = await Promise.all(registrations.map(registration => registration.unregister()));
      if (removed.some(Boolean)) {
        window.location.reload();
        return;
      }
    }
  } else {
    const updateSW = registerSW({
      onNeedRefresh() {
        notifyUpdateAvailable(() => updateSW(true));
      },
    });
  }
  const initialLang = resolveLanguage(readStoredLanguage());
  await loadLanguageDictionary(initialLang).catch(() => {});
  createRoot(document.getElementById('root')!).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>,
  );
}

void start();
