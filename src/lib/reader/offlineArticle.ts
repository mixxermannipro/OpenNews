import { Capacitor, registerPlugin } from '@capacitor/core';
import { isSafeHttpUrl } from '../api/publicHttpUrl.ts';

export interface SafeFetchImageResult {
  data: string;
  contentType: string;
}

interface SafeFetchPlugin {
  fetchImage(options: { url: string; maxBytes?: number }): Promise<SafeFetchImageResult>;
}

const SafeFetch = registerPlugin<SafeFetchPlugin>('SafeFetch');

type NativeImageFetcher = (options: { url: string; maxBytes?: number }) => Promise<SafeFetchImageResult>;
let nativeImageFetcherOverride: NativeImageFetcher | null = null;

export function setNativeImageFetcherForTests(fetcher: NativeImageFetcher | null): void {
  nativeImageFetcherOverride = fetcher;
}

export interface OfflineArticle {
  paragraphs: string[];
  headingIndexes: number[];
  image?: Blob;
  imageUrl?: string;
  manual?: boolean;
  savedAt?: number;
}

export interface OfflineArticleRecord {
  link: string;
  paragraphs: string[];
  headingIndexes: number[];
  manual: boolean;
  savedAt: number;
  image?: Blob;
  imageUrl?: string;
}

export interface OfflineStoreAdapter {
  get(link: string): Promise<OfflineArticleRecord | undefined>;
  put(record: OfflineArticleRecord): Promise<void>;
  delete(link: string): Promise<void>;
  getAll(): Promise<OfflineArticleRecord[]>;
}

const DB_NAME = 'opennews-offline-reader';
const DB_VERSION = 1;
const STORE_NAME = 'articles';
const LEGACY_CACHE = 'opennews-offline-reader-v1';
const IMAGE_CACHE = 'opennews-offline-images-v1';

export const MAX_MANUAL_OFFLINE_ARTICLES = 120;
export const MAX_PRELOAD_OFFLINE_ARTICLES = 60;
export const MAX_OFFLINE_IMAGE_BYTES = 2 * 1024 * 1024;

const IMAGE_MIME_RE = /^image\/(jpeg|jpg|png|webp|gif|avif)(;|$)/i;

let dbPromise: Promise<IDBDatabase> | null = null;

function openOfflineDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'link' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('Failed to open offline IndexedDB'));
    };
  });
  return dbPromise;
}

function idbRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

const indexedDbAdapter: OfflineStoreAdapter = {
  async get(link) {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_NAME, 'readonly');
    return idbRequest<OfflineArticleRecord | undefined>(tx.objectStore(STORE_NAME).get(link));
  },
  async put(record) {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    await idbRequest(tx.objectStore(STORE_NAME).put(record));
  },
  async delete(link) {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    await idbRequest(tx.objectStore(STORE_NAME).delete(link));
  },
  async getAll() {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_NAME, 'readonly');
    return idbRequest<OfflineArticleRecord[]>(tx.objectStore(STORE_NAME).getAll());
  },
};

let activeAdapter: OfflineStoreAdapter = indexedDbAdapter;

export function setOfflineStoreAdapterForTests(adapter: OfflineStoreAdapter | null): void {
  activeAdapter = adapter ?? indexedDbAdapter;
}

export function isOfflineStorageSupported(): boolean {
  return typeof indexedDB !== 'undefined' || activeAdapter !== indexedDbAdapter;
}

function legacyCacheKey(link: string): string {
  const origin = typeof location !== 'undefined' && location.origin && location.origin !== 'null'
    ? location.origin
    : 'https://opennews.local';
  const url = new URL('/opennews-offline-reader', origin);
  url.searchParams.set('article', link);
  return url.href;
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mimeType });
}

export function resolveSafeImageUrl(imageUrl: string | undefined): string | undefined {
  if (!imageUrl) return undefined;
  try {
    const baseOrigin = typeof location !== 'undefined' && location.origin && location.origin !== 'null'
      ? location.origin
      : 'https://opennews.local';
    const resolved = new URL(imageUrl, baseOrigin);
    return isSafeHttpUrl(resolved.href) ? resolved.href : undefined;
  } catch {
    return undefined;
  }
}

async function fetchOfflineImageBlob(imageUrl: string, allowDirectCrossOrigin = true): Promise<Blob | undefined> {
  try {
    const baseOrigin = typeof location !== 'undefined' && location.origin && location.origin !== 'null'
      ? location.origin
      : 'https://opennews.local';
    const resolved = new URL(imageUrl, baseOrigin);
    if (!isSafeHttpUrl(resolved.href)) return undefined;

    if (nativeImageFetcherOverride || Capacitor.isNativePlatform()) {
      const fetchNative = nativeImageFetcherOverride ?? ((opts: { url: string; maxBytes?: number }) => SafeFetch.fetchImage(opts));
      const resp = await fetchNative({
        url: resolved.href,
        maxBytes: MAX_OFFLINE_IMAGE_BYTES,
      });
      if (!resp || typeof resp.data !== 'string') return undefined;
      const mime = String(resp.contentType || '').split(';')[0].trim().toLowerCase() || 'image/jpeg';
      if (!IMAGE_MIME_RE.test(mime)) return undefined;
      const blob = base64ToBlob(resp.data, mime);
      return blob.size > 0 && blob.size <= MAX_OFFLINE_IMAGE_BYTES ? blob : undefined;
    }

    // Web: background preloads and batch offline packs skip direct cross-origin CORS fetches to avoid
    // noisy browser console errors, falling straight through to opaque CacheStorage caching.
    if (allowDirectCrossOrigin || resolved.origin === baseOrigin) {
      try {
        const response = await fetch(resolved.href, {
          signal: AbortSignal.timeout(4000),
          credentials: 'omit',
        });
        if (response.ok && IMAGE_MIME_RE.test(response.headers.get('content-type') ?? '')) {
          const blob = await response.blob();
          if (blob.size > 0 && blob.size <= MAX_OFFLINE_IMAGE_BYTES) return blob;
        }
      } catch {
        // Fall through to best-effort CacheStorage caching
      }
    }

    if (typeof caches !== 'undefined') {
      try {
        const opaqueResp = await fetch(resolved.href, {
          mode: 'no-cors',
          credentials: 'omit',
          signal: AbortSignal.timeout(4000),
        });
        if (opaqueResp.type === 'opaque' || opaqueResp.ok) {
          const cache = await caches.open(IMAGE_CACHE);
          await cache.put(resolved.href, opaqueResp);
        }
      } catch {
        // Non-fatal: article text remains readable offline
      }
    }
  } catch {
    // Non-fatal: invalid URL or network failure
  }
  return undefined;
}

async function pruneOfflineBudget(adapter: OfflineStoreAdapter): Promise<void> {
  const all = await adapter.getAll();
  const manual = all.filter(item => item.manual).sort((a, b) => a.savedAt - b.savedAt);
  const preloaded = all.filter(item => !item.manual).sort((a, b) => a.savedAt - b.savedAt);

  const toDelete: string[] = [];
  if (manual.length > MAX_MANUAL_OFFLINE_ARTICLES) {
    for (const item of manual.slice(0, manual.length - MAX_MANUAL_OFFLINE_ARTICLES)) {
      toDelete.push(item.link);
    }
  }
  if (preloaded.length > MAX_PRELOAD_OFFLINE_ARTICLES) {
    for (const item of preloaded.slice(0, preloaded.length - MAX_PRELOAD_OFFLINE_ARTICLES)) {
      toDelete.push(item.link);
    }
  }
  await Promise.all(toDelete.map(link => adapter.delete(link)));
}

export async function readOfflineArticle(link: string): Promise<OfflineArticle | undefined> {
  if (isOfflineStorageSupported()) {
    try {
      const record = await activeAdapter.get(link);
      if (record) {
        const safeImageUrl = resolveSafeImageUrl(record.imageUrl);
        return {
          paragraphs: record.paragraphs,
          headingIndexes: record.headingIndexes,
          image: record.image,
          ...(safeImageUrl ? { imageUrl: safeImageUrl } : {}),
          manual: record.manual,
          savedAt: record.savedAt,
        };
      }
    } catch {
      // Fall through to legacy CacheStorage if IndexedDB is temporarily unavailable
    }
  }

  // Backwards compatibility for articles saved before IndexedDB migration
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(LEGACY_CACHE);
      const response = await cache.match(legacyCacheKey(link));
      if (!response) return undefined;
      const data = await response.formData();
      const image = data.get('image');
      const text = JSON.parse(String(data.get('text'))) as Pick<OfflineArticle, 'paragraphs' | 'headingIndexes'>;
      return { ...text, image: image instanceof Blob ? image : undefined, manual: true };
    } catch {
      return undefined;
    }
  }

  return undefined;
}

export async function storeOfflineArticle(
  link: string,
  paragraphs: string[],
  headingIndexes: number[],
  imageUrl?: string,
  options: { manual?: boolean; now?: number; skipCrossOriginImageFetch?: boolean } = {},
): Promise<boolean> {
  if (!isOfflineStorageSupported()) {
    throw new Error('Offline storage unavailable');
  }
  const existing = await activeAdapter.get(link).catch(() => undefined);
  const manual = options.manual ?? existing?.manual ?? true;
  const allowDirectCrossOrigin = manual && !options.skipCrossOriginImageFetch;
  const safeImageUrl = resolveSafeImageUrl(imageUrl);
  const safeExistingImageUrl = resolveSafeImageUrl(existing?.imageUrl);
  const storedImageUrl = safeImageUrl ?? safeExistingImageUrl;
  const image = safeImageUrl ? await fetchOfflineImageBlob(safeImageUrl, allowDirectCrossOrigin) : existing?.image;
  const record: OfflineArticleRecord = {
    link,
    paragraphs,
    headingIndexes,
    manual: existing?.manual ? true : manual,
    savedAt: options.now ?? Date.now(),
    ...(image ? { image } : {}),
    ...(storedImageUrl ? { imageUrl: storedImageUrl } : {}),
  };
  await activeAdapter.put(record);
  await pruneOfflineBudget(activeAdapter);
  return Boolean(image);
}

export async function removeOfflineArticle(link: string): Promise<void> {
  if (isOfflineStorageSupported()) {
    await activeAdapter.delete(link).catch(() => {});
  }
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(LEGACY_CACHE);
      await cache.delete(legacyCacheKey(link));
    } catch {
      // Ignore legacy cache cleanup errors
    }
  }
}

/**
 * Returns all article links currently stored offline in IndexedDB.
 */
export async function listOfflineArticleLinks(): Promise<string[]> {
  if (!isOfflineStorageSupported()) return [];
  try {
    const all = await activeAdapter.getAll();
    return all.map(item => item.link);
  } catch {
    return [];
  }
}

/**
 * Returns a link -> plain body text map for all offline-stored articles so full-text search
 * can search inside downloaded articles as well.
 */
export async function readAllOfflineArticleTexts(): Promise<Record<string, string>> {
  if (!isOfflineStorageSupported()) return {};
  try {
    const all = await activeAdapter.getAll();
    const out: Record<string, string> = {};
    for (const record of all) {
      if (record.paragraphs.length > 0) {
        out[record.link] = record.paragraphs.join(' ');
      }
    }
    return out;
  } catch {
    return {};
  }
}
