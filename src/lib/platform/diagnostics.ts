import { Capacitor } from '@capacitor/core';
import { isDiagnostic, type Diagnostic } from './diagnosticEvents';
import { safeStorageGet, safeStorageGetRaw, safeStorageRemove, safeStorageSet, safeStorageSetRaw } from '../storage/storage';

const key = 'opennews_diagnostics';
const consentKey = 'opennews_diagnostics_enabled';
const reportKey = 'opennews_diagnostics_reports';

export function reportsEnabled(): boolean {
  return safeStorageGetRaw(reportKey) === '1';
}

export function setReportsEnabled(enabled: boolean) {
  if (enabled) safeStorageSetRaw(reportKey, '1');
  else safeStorageRemove(reportKey);
}

export function diagnosticsEnabled(): boolean {
  return safeStorageGetRaw(consentKey) === '1';
}

export function setDiagnosticsEnabled(enabled: boolean) {
  if (enabled) safeStorageSetRaw(consentKey, '1');
  else {
    safeStorageRemove(consentKey);
    safeStorageRemove(key);
    safeStorageRemove(reportKey);
  }
}

export function getDiagnostics(): { event: Diagnostic; hour: number }[] {
  const data = safeStorageGet<unknown>(key, []);
  return Array.isArray(data)
    ? data
        .filter((row): row is { event: Diagnostic; hour: number } => Boolean(row) && typeof row === 'object' && isDiagnostic((row as { event?: unknown }).event) && Number.isFinite((row as { hour?: unknown }).hour))
        .map(({ event, hour }) => ({ event, hour }))
        .slice(-50)
    : [];
}

export function recordDiagnostic(event: Diagnostic) {
  if (!diagnosticsEnabled()) return;
  try {
    const hour = Math.floor(Date.now() / 3_600_000);
    const rows = getDiagnostics();
    if (rows.some(row => row.event === event && row.hour === hour)) return;
    safeStorageSet(key, [...rows.filter(row => hour - row.hour < 168), { event, hour }].slice(-50));
    if (reportsEnabled() && !Capacitor.isNativePlatform()) {
      const controller = new AbortController();
      const timer = typeof window !== 'undefined' ? window.setTimeout(() => controller.abort(), 5000) : undefined;
      void fetch('/api/diagnostics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: controller.signal,
        body: JSON.stringify({ event }),
      })
        .catch(() => {})
        .finally(() => {
          if (timer !== undefined) window.clearTimeout(timer);
        });
    }
  } catch {
    // Diagnostics must not interfere with the app.
  }
}

export function installDiagnostics() {
  window.addEventListener('error', () => recordDiagnostic('app-error'));
  window.addEventListener('unhandledrejection', () => recordDiagnostic('unhandled-promise'));
}
