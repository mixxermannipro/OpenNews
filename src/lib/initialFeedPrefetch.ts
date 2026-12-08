import { Capacitor } from '@capacitor/core';
import type { FeedResult, FormatPreferences, NewsArticle, NewsSource } from '../types/news';
import { planFeedBatches } from './feedRefresh';
import { fetchWithRetry } from './fetchWithRetry';
import { safeStorageGet } from './storage';

export interface FeedBatchResponse {
  articles?: NewsArticle[];
  feedStatuses?: FeedResult[];
  rateLimited?: boolean;
}

export interface EarlyFeedPrefetch {
  sourceIdsKey: string;
  promise: Promise<FeedBatchResponse | null>;
  abort: () => void;
}

let activePrefetch: EarlyFeedPrefetch | null = null;

const DEFAULT_FORMAT_PREFS: FormatPreferences = {
  rssAtom: true,
  jsonFeed: true,
  openData: true,
  podcasts: false,
};

function readSubscribedBatchSources(): NewsSource[] {
  const onboarded = safeStorageGet<boolean>('opennews_onboarded', false);
  if (!onboarded) return [];
  const stored = safeStorageGet<NewsSource[]>('opennews_sources', []);
  if (!Array.isArray(stored) || stored.length === 0) return [];
  const formats = safeStorageGet<FormatPreferences>('opennews_formats', DEFAULT_FORMAT_PREFS);
  const enabled = new Set<string>([
    ...(formats.rssAtom !== false ? ['rss', 'atom'] : []),
    ...(formats.jsonFeed !== false ? ['json'] : []),
    ...(formats.openData !== false ? ['opendata'] : []),
    ...(formats.podcasts ? ['podcast'] : []),
  ]);
  const subscribed = stored.filter(
    s => s && typeof s.id === 'string' && s.subscribed && (enabled.has(s.format) || s.isCustom),
  );
  if (!subscribed.length) return [];
  return planFeedBatches(subscribed)[0] ?? [];
}

/**
 * Starts fetching the prioritized first feed batch before React mounts so
 * network RTT overlaps with JS evaluation and initial render.
 */
export function prefetchInitialFeeds(): void {
  if (activePrefetch) return;
  if (typeof window === 'undefined' || Capacitor.isNativePlatform()) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

  const firstBatch = readSubscribedBatchSources();
  if (!firstBatch.length) return;

  const sourceIdsKey = firstBatch.map(s => s.id).sort().join(',');
  const controller = new AbortController();

  const promise = fetchWithRetry(
    '/api/feeds/fetch',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ feeds: firstBatch, force: false }),
    },
    { timeoutMs: 12_000, maxRetries: 1, baseDelayMs: 350, signal: controller.signal },
  )
    .then(async resp => {
      if (resp.status === 429) return { rateLimited: true };
      if (!resp.ok) return null;
      return (await resp.json()) as FeedBatchResponse;
    })
    .catch(() => null);

  activePrefetch = {
    sourceIdsKey,
    promise,
    abort: () => controller.abort(),
  };
}

/**
 * Consumes the early first-batch prefetch if it matches the requested sources.
 */
export function consumeInitialFeedPrefetch(batch: readonly NewsSource[]): Promise<FeedBatchResponse | null> | null {
  if (!activePrefetch) return null;
  const key = batch.map(s => s.id).sort().join(',');
  const current = activePrefetch;
  activePrefetch = null;
  if (current.sourceIdsKey !== key) {
    current.abort();
    return null;
  }
  return current.promise;
}
