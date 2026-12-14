import { useCallback, useEffect, useRef, useState } from 'react';
import { safeStorageGetRaw, safeStorageRemove } from '../lib/storage/storage';

type Update<T> = T | ((previous: T) => T);
const storeName = 'articles';
let database: Promise<IDBDatabase> | undefined;

function openDatabase() {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB unavailable'));
  }
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('opennews', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch(error => {
    database = undefined;
    throw error;
  });
  return database;
}

export function prewarmArticleStorage(): void {
  void openDatabase().catch(() => {});
}

async function read<T>(key: string) {
  const db = await openDatabase();
  return new Promise<T | undefined>((resolve, reject) => {
    const request = db.transaction(storeName).objectStore(storeName).get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function write<T>(key: string, value: T) {
  const db = await openDatabase();
  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite');
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
    transaction.objectStore(storeName).put(value, key);
  });
}

function apply<T>(previous: T, update: Update<T>): T {
  return typeof update === 'function' ? (update as (previous: T) => T)(previous) : update;
}

export function useArticleStorage<T>(key: string, initialValue: T) {
  const initial = useRef(initialValue);
  const pending = useRef<Update<T>[]>([]);
  const loaded = useRef(false);
  const [snapshot, setSnapshot] = useState(() => ({ value: initial.current, ready: false }));
  const [failed, setFailed] = useState(false);

  const dirtyRef = useRef(false);
  const latestValueRef = useRef<T>(snapshot.value);
  latestValueRef.current = snapshot.value;
  const mountedRef = useRef(true);

  useEffect(() => {
    let cancelled = false;
    loaded.current = false;
    const initialize = async () => {
      let value = initial.current;
      let migratedLegacy = false;
      try {
        const stored = await read<T>(key);
        if (stored !== undefined) {
          value = stored;
        } else {
          const legacy = safeStorageGetRaw(key);
          if (legacy !== null) {
            value = JSON.parse(legacy) as T;
            migratedLegacy = true;
          }
        }
        if (!cancelled) setFailed(false);
      } catch {
        try {
          const legacy = safeStorageGetRaw(key);
          if (legacy !== null) value = JSON.parse(legacy) as T;
        } catch {
          // Keep the original value on disk for recovery.
        }
        if (!cancelled) setFailed(true);
      }
      if (cancelled) return;
      loaded.current = true;
      const queued = pending.current.splice(0);
      for (const update of queued) value = apply(value, update);
      if (migratedLegacy || queued.length > 0) {
        dirtyRef.current = true;
      }
      setSnapshot({ value, ready: true });
    };
    void initialize();
    return () => { cancelled = true; };
  }, [key]);

  const persistNow = useCallback(() => {
    if (!dirtyRef.current) return;
    dirtyRef.current = false;
    void write(key, latestValueRef.current).then(() => {
      if (!mountedRef.current) return;
      safeStorageRemove(key);
      setFailed(false);
    }).catch(() => {
      dirtyRef.current = true;
      if (mountedRef.current) setFailed(true);
    });
  }, [key]);

  useEffect(() => {
    mountedRef.current = true;
    const flushOnHide = () => {
      if (document.visibilityState === 'hidden') persistNow();
    };
    window.addEventListener('pagehide', persistNow);
    document.addEventListener('visibilitychange', flushOnHide);

    return () => {
      if (dirtyRef.current) persistNow();
      mountedRef.current = false;
      window.removeEventListener('pagehide', persistNow);
      document.removeEventListener('visibilitychange', flushOnHide);
    };
  }, [persistNow]);

  useEffect(() => {
    if (!snapshot.ready || !dirtyRef.current) return;
    const timer = window.setTimeout(persistNow, 350);
    return () => window.clearTimeout(timer);
  }, [key, snapshot, persistNow]);

  const update = useCallback((next: Update<T>) => {
    if (!loaded.current) {
      pending.current.push(next);
      return;
    }
    setSnapshot(previous => {
      const value = apply(previous.value, next);
      if (Object.is(value, previous.value)) return previous;
      dirtyRef.current = true;
      return { ...previous, value };
    });
  }, []);

  return [snapshot.value, update, failed, snapshot.ready] as const;
}
