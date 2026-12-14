export const STORAGE_SCHEMA_KEY = 'opennews_storage_schema';
export const STORAGE_SCHEMA_VERSION = 5;
export const STORAGE_QUOTA_EVENT = 'opennews:storage-quota';

const recoveryHandlers = new Set<() => void>();

export function registerStorageRecoveryHandler(handler: () => void): void {
  recoveryHandlers.add(handler);
}

function getLocal(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; code?: number };
  return (
    e.name === 'QuotaExceededError'
    || e.name === 'NS_ERROR_DOM_QUOTA_REACHED'
    || e.code === 22
    || e.code === 1014
  );
}

/**
 * Frees space in localStorage and IndexedDB caches when storage quota is reached,
 * preserving user subscriptions, bookmarks, read markers, and profile settings.
 */
export function recoverStorageSpace(storage: Storage | null = getLocal()): boolean {
  let freed = false;
  if (storage) {
    for (const expendableKey of [
      'opennews_feed_health',
      'opennews_recent_searches',
      'opennews_diagnostics',
      'opennews_diagnostics_reports',
      'opennews_cached_articles',
    ]) {
      try {
        if (storage.getItem(expendableKey) !== null) {
          storage.removeItem(expendableKey);
          freed = true;
        }
      } catch {
        // Ignore individual removal failures
      }
    }
  }

  if (typeof indexedDB !== 'undefined') {
    for (const handler of recoveryHandlers) {
      try {
        handler();
      } catch {
        // Ignore recovery handler failures
      }
    }
  }
  return freed;
}

function notifyQuotaWarning(): void {
  if (typeof window === 'undefined' || typeof CustomEvent !== 'function') return;
  try {
    window.dispatchEvent(new CustomEvent(STORAGE_QUOTA_EVENT));
  } catch {
    // Ignore in restricted environments
  }
}

export function safeStorageGet<T>(key: string, fallback: T, storage: Storage | null = getLocal()): T {
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    return raw !== null ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function safeStorageGetRaw(
  key: string,
  fallback: string | null = null,
  storage: Storage | null = getLocal(),
): string | null {
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    return raw !== null ? raw : fallback;
  } catch {
    return fallback;
  }
}

export function safeStorageSetRaw(
  key: string,
  value: string,
  storage: Storage | null = getLocal(),
): { ok: boolean; recovered: boolean; quotaExceeded: boolean } {
  if (!storage) return { ok: false, recovered: false, quotaExceeded: false };
  try {
    storage.setItem(key, value);
    return { ok: true, recovered: false, quotaExceeded: false };
  } catch (err) {
    if (!isQuotaExceededError(err)) {
      return { ok: false, recovered: false, quotaExceeded: false };
    }
    recoverStorageSpace(storage);
    notifyQuotaWarning();
    try {
      storage.setItem(key, value);
      return { ok: true, recovered: true, quotaExceeded: true };
    } catch {
      return { ok: false, recovered: false, quotaExceeded: true };
    }
  }
}

export function safeStorageRemove(key: string, storage: Storage | null = getLocal()): boolean {
  if (!storage) return false;
  try {
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function safeStorageSet(
  key: string,
  value: unknown,
  storage: Storage | null = getLocal(),
): { ok: boolean; recovered: boolean; quotaExceeded: boolean } {
  try {
    return safeStorageSetRaw(key, JSON.stringify(value), storage);
  } catch {
    return { ok: false, recovered: false, quotaExceeded: false };
  }
}
