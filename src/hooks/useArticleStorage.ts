import { useCallback, useEffect, useRef, useState } from 'react';
import { safeStorageGetRaw, safeStorageRemove } from '../lib/storage/storage';

type Update<T> = T | ((previous: T) => T);
const storeName = 'articles';
export const CACHED_ARTICLES_KEY = 'opennews_cached_articles';
export const CACHED_ARTICLES_LIMIT = 420;
const MANIFEST_VERSION = 2;

export interface ShardableArticle {
  id: string;
  sourceId?: string;
  publishedAt?: string;
}

export interface ArticleShardManifest {
  v: typeof MANIFEST_VERSION;
  shards: string[];
}

export type ShardKVOp =
  | { type: 'put'; key: string; value: unknown }
  | { type: 'delete'; key: string };

export interface ShardKV {
  get<T>(key: string): Promise<T | undefined>;
  put<T>(key: string, value: T): Promise<void>;
  delete(key: string): Promise<void>;
  batch?(ops: ShardKVOp[]): Promise<void>;
}

export interface ShardedReadResult<T extends ShardableArticle> {
  articles: T[];
  shards: Map<string, T[]>;
  found: boolean;
  migrated: boolean;
  migrationFailed: boolean;
}

export interface ShardedWriteResult<T extends ShardableArticle> {
  shards: Map<string, T[]>;
  writtenShards: string[];
  deletedShards: string[];
  manifestWritten: boolean;
}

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

async function runOps(ops: ShardKVOp[]) {
  if (!ops.length) return;
  const db = await openDatabase();
  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite');
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
    const store = transaction.objectStore(storeName);
    for (const op of ops) {
      if (op.type === 'put') store.put(op.value, op.key);
      else store.delete(op.key);
    }
  });
}

const idbKV: ShardKV = {
  get: read,
  put: (key, value) => runOps([{ type: 'put', key, value }]),
  delete: key => runOps([{ type: 'delete', key }]),
  batch: runOps,
};

async function commitOps(kv: ShardKV, ops: ShardKVOp[]) {
  if (!ops.length) return;
  if (kv.batch) {
    await kv.batch(ops);
    return;
  }
  for (const op of ops) {
    if (op.type === 'put') await kv.put(op.key, op.value);
    else await kv.delete(op.key);
  }
}

export function articleManifestKey(baseKey: string): string {
  return `${baseKey}:manifest`;
}

export function articleShardKey(baseKey: string, shardId: string): string {
  return `${baseKey}:shard:${shardId}`;
}

function isArticleRecord(value: unknown): value is ShardableArticle {
  return typeof value === 'object'
    && value !== null
    && !Array.isArray(value)
    && typeof (value as { id?: unknown }).id === 'string';
}

function isValidManifest(value: unknown): value is ArticleShardManifest {
  return typeof value === 'object'
    && value !== null
    && (value as { v?: unknown }).v === MANIFEST_VERSION
    && Array.isArray((value as { shards?: unknown }).shards);
}

function shardIdOf(article: ShardableArticle): string {
  return typeof article.sourceId === 'string' && article.sourceId ? article.sourceId : '_default';
}

function compareNewestFirst(a: ShardableArticle, b: ShardableArticle): number {
  const ta = Date.parse(a.publishedAt ?? '');
  const tb = Date.parse(b.publishedAt ?? '');
  const diff = (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0);
  return diff || a.id.localeCompare(b.id);
}

function normalizeArticles<T extends ShardableArticle>(
  articles: readonly T[],
  limit = CACHED_ARTICLES_LIMIT,
): T[] {
  const valid: T[] = [];
  for (const item of articles) {
    if (isArticleRecord(item)) valid.push(item);
  }
  valid.sort(compareNewestFirst);
  const seen = new Set<string>();
  const result: T[] = [];
  for (const item of valid) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    result.push(item);
    if (result.length >= limit) break;
  }
  return result;
}

export function groupArticlesByShard<T extends ShardableArticle>(
  articles: readonly T[],
  limit = CACHED_ARTICLES_LIMIT,
): Map<string, T[]> {
  const shards = new Map<string, T[]>();
  for (const article of normalizeArticles(articles, limit)) {
    const id = shardIdOf(article);
    const list = shards.get(id);
    if (list) list.push(article);
    else shards.set(id, [article]);
  }
  return shards;
}

function sameShard<T extends ShardableArticle>(a: readonly T[], b: readonly T[]): boolean {
  if (a.length !== b.length) return false;
  let allSameRef = true;
  for (let i = 0; i < a.length; i += 1) {
    if (!Object.is(a[i], b[i])) {
      allSameRef = false;
      break;
    }
  }
  return allSameRef || JSON.stringify(a) === JSON.stringify(b);
}

export function computeDirtyArticleShards<T extends ShardableArticle>(
  previousShards: ReadonlyMap<string, readonly T[]> | undefined,
  nextShards: ReadonlyMap<string, readonly T[]>,
): { dirty: Map<string, T[]>; removed: string[]; shardIds: string[]; manifestChanged: boolean } {
  const dirty = new Map<string, T[]>();
  const removed: string[] = [];
  for (const [id, items] of nextShards) {
    const prev = previousShards?.get(id);
    if (!prev || !sameShard(prev, items)) dirty.set(id, [...items]);
  }
  if (previousShards) {
    for (const id of previousShards.keys()) {
      if (!nextShards.has(id)) removed.push(id);
    }
  }
  const shardIds = [...nextShards.keys()].sort();
  const prevIds = previousShards ? [...previousShards.keys()].sort() : null;
  const manifestChanged = !prevIds
    || prevIds.length !== shardIds.length
    || prevIds.some((id, index) => id !== shardIds[index]);
  return { dirty, removed, shardIds, manifestChanged };
}

export async function readShardedArticles<T extends ShardableArticle>(
  kv: ShardKV,
  baseKey = CACHED_ARTICLES_KEY,
  limit = CACHED_ARTICLES_LIMIT,
): Promise<ShardedReadResult<T>> {
  const manifestKey = articleManifestKey(baseKey);
  const manifest = await kv.get<unknown>(manifestKey);

  if (isValidManifest(manifest)) {
    const shardIds = [...new Set(manifest.shards.filter((id): id is string => typeof id === 'string' && id.length > 0))];
    const entries = await Promise.all(
      shardIds.map(async id => {
        try {
          const data = await kv.get<unknown>(articleShardKey(baseKey, id));
          return [id, Array.isArray(data) ? data.filter(isArticleRecord) as T[] : null] as const;
        } catch {
          return [id, null] as const;
        }
      }),
    );
    const collected: T[] = [];
    const shards = new Map<string, T[]>();
    for (const [id, items] of entries) {
      if (!items) continue;
      shards.set(id, items);
      collected.push(...items);
    }
    const articles = normalizeArticles(collected, limit);
    return { articles, shards, found: true, migrated: false, migrationFailed: false };
  }

  const legacy = await kv.get<unknown>(baseKey);
  if (legacy === undefined) {
    return { articles: [], shards: new Map(), found: false, migrated: false, migrationFailed: false };
  }
  if (!Array.isArray(legacy)) {
    return { articles: [], shards: new Map(), found: true, migrated: false, migrationFailed: false };
  }

  const articles = normalizeArticles(legacy as T[], limit);
  const shards = groupArticlesByShard(articles, limit);
  const shardIds = [...shards.keys()].sort();
  const ops: ShardKVOp[] = [];
  for (const id of shardIds) {
    ops.push({ type: 'put', key: articleShardKey(baseKey, id), value: shards.get(id)! });
  }
  ops.push({ type: 'put', key: manifestKey, value: { v: MANIFEST_VERSION, shards: shardIds } satisfies ArticleShardManifest });
  ops.push({ type: 'delete', key: baseKey });

  try {
    await commitOps(kv, ops);
    return { articles, shards, found: true, migrated: true, migrationFailed: false };
  } catch {
    return { articles, shards: new Map(), found: true, migrated: false, migrationFailed: true };
  }
}

export async function writeShardedArticles<T extends ShardableArticle>(
  kv: ShardKV,
  baseKey: string,
  articles: readonly T[],
  previousShards?: ReadonlyMap<string, readonly T[]>,
  limit = CACHED_ARTICLES_LIMIT,
): Promise<ShardedWriteResult<T>> {
  const nextShards = groupArticlesByShard(articles, limit);
  const { dirty, removed, shardIds, manifestChanged } = computeDirtyArticleShards(previousShards, nextShards);
  const ops: ShardKVOp[] = [];
  for (const [id, items] of dirty) {
    ops.push({ type: 'put', key: articleShardKey(baseKey, id), value: items });
  }
  for (const id of removed) {
    ops.push({ type: 'delete', key: articleShardKey(baseKey, id) });
  }
  if (manifestChanged) {
    ops.push({
      type: 'put',
      key: articleManifestKey(baseKey),
      value: { v: MANIFEST_VERSION, shards: shardIds } satisfies ArticleShardManifest,
    });
  }
  await commitOps(kv, ops);
  return {
    shards: nextShards,
    writtenShards: [...dirty.keys()],
    deletedShards: removed,
    manifestWritten: manifestChanged,
  };
}

function apply<T>(previous: T, update: Update<T>): T {
  return typeof update === 'function' ? (update as (previous: T) => T)(previous) : update;
}

export function useArticleStorage<T>(key: string, initialValue: T) {
  const sharded = key === CACHED_ARTICLES_KEY;
  const initial = useRef(initialValue);
  const pending = useRef<Update<T>[]>([]);
  const loaded = useRef(false);
  const persistedShardsRef = useRef<Map<string, ShardableArticle[]> | undefined>(undefined);
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());
  const [snapshot, setSnapshot] = useState(() => ({ value: initial.current, ready: false }));
  const [failed, setFailed] = useState(false);

  const dirtyRef = useRef(false);
  const latestValueRef = useRef<T>(snapshot.value);
  latestValueRef.current = snapshot.value;
  const mountedRef = useRef(true);

  useEffect(() => {
    let cancelled = false;
    loaded.current = false;
    persistedShardsRef.current = undefined;
    const initialize = async () => {
      let value = initial.current;
      let migratedLegacy = false;
      let hasFailure = false;
      try {
        if (sharded) {
          const result = await readShardedArticles<ShardableArticle>(idbKV, key);
          if (result.found) {
            value = result.articles as unknown as T;
            if (result.migrationFailed) {
              migratedLegacy = true;
              hasFailure = true;
            } else {
              persistedShardsRef.current = result.shards;
            }
          } else {
            const legacy = safeStorageGetRaw(key);
            if (legacy !== null) {
              value = JSON.parse(legacy) as T;
              migratedLegacy = true;
            }
          }
        } else {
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
        }
        if (!cancelled) setFailed(hasFailure);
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
  }, [key, sharded]);

  const persistNow = useCallback(() => {
    if (!dirtyRef.current) return;
    dirtyRef.current = false;
    const value = latestValueRef.current;
    const run = () => (
      sharded
        ? writeShardedArticles(
          idbKV,
          key,
          Array.isArray(value) ? value as unknown as ShardableArticle[] : [],
          persistedShardsRef.current,
        ).then(result => {
          persistedShardsRef.current = result.shards;
        })
        : idbKV.put(key, value)
    );
    writeQueueRef.current = writeQueueRef.current.then(run).then(() => {
      if (!mountedRef.current) return;
      safeStorageRemove(key);
      setFailed(false);
    }).catch(() => {
      dirtyRef.current = true;
      if (mountedRef.current) setFailed(true);
    });
  }, [key, sharded]);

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
