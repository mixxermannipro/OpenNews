import { Capacitor } from '@capacitor/core';
import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import { fetchWithRetry } from '../lib/api/fetchWithRetry';
import { parseRetryAfterSeconds } from '../lib/api/retryAfter';
import { applyFeedResultsToHealth } from '../lib/feeds/feedHealthMerge';
import { computeHomeSectionsAsync } from '../lib/feeds/feedComputeClient';
import { planFeedBatches, runWithConcurrency } from '../lib/feeds/feedRefresh';
import { consumeInitialFeedPrefetch } from '../lib/feeds/initialFeedPrefetch';
import {
  articleIdentity,
  buildHomeSections,
  distinctArticles,
  hydrateArticles,
  mergeFeedArticles,
  pruneFeedArticles,
  type HomeStory,
} from '../lib/feeds/newsFeed';
import { recordDiagnostic } from '../lib/platform/diagnostics';
import { useI18n } from '../lib/i18n/i18n';
import { filterMutedArticles, type MutedKeywordRule } from '../lib/search/keywordFilter';
import { clusterStories } from '../lib/search/storyClusters';
import {
  getStaleSubscribedSources,
  normalizeProfile,
  rankArticlesForYou,
  recordSourceSubscriptions,
} from '../lib/search/personalization';
import { resolveNeighborArticles } from '../lib/reader/readerExtras';
import type { HomeTab, Retention } from '../lib/storage/preferences';
import { STORAGE_QUOTA_EVENT } from '../lib/storage/storage';
import { recordTransfer } from '../lib/storage/transparencyLog';
import type { AppTab, FeedErrorKind, FeedHealth, FeedResult, NewsArticle, NewsSource, PersonalizationProfile } from '../types/news';
import { useArticleStorage } from './useArticleStorage';

/** Client batch timeout for `/api/feeds/fetch`; comfortably above the
 *  server's per-feed timeout (FEED_FETCH_TIMEOUT_MS) at concurrency 5. */
export const FEED_BATCH_TIMEOUT_MS = 18_000;

/** Max age before returning to the foreground triggers a background refresh. */
const AUTO_REFRESH_STALE_MS = 10 * 60_000;

export function useFeedEngine({
  activeTab,
  homeCategory,
  activeSources,
  sources,
  feedHealth,
  setFeedHealth,
  allowDirectFetch,
  retention,
  mutedSourceIds,
  activeMutedRules,
  normalizedProfile,
  homeProfile,
  readingQueueIds,
  activeArticle,
  setProfile,
  checkForAlertRef,
  scrollToTop,
}: {
  activeTab: AppTab;
  homeCategory: HomeTab;
  activeSources: NewsSource[];
  sources: NewsSource[];
  feedHealth: Record<string, FeedHealth>;
  setFeedHealth: Dispatch<SetStateAction<Record<string, FeedHealth>>>;
  allowDirectFetch: boolean;
  retention: Retention;
  mutedSourceIds: Set<string>;
  activeMutedRules: MutedKeywordRule[];
  normalizedProfile: PersonalizationProfile;
  homeProfile: PersonalizationProfile;
  readingQueueIds: string[];
  activeArticle: NewsArticle | null;
  setProfile: Dispatch<SetStateAction<PersonalizationProfile>>;
  checkForAlertRef: MutableRefObject<(articles: NewsArticle[]) => void>;
  scrollToTop: () => void;
}) {
  const { t } = useI18n();
  const tRef = useRef(t);
  tRef.current = t;
  const [cachedLiveArticles, setCachedLiveArticles, cachedStorageFailed, cachedStorageReady] = useArticleStorage<NewsArticle[]>(
    'opennews_cached_articles',
    [],
  );
  const [savedArticles, setSavedArticles, savedStorageFailed] = useArticleStorage<Record<string, NewsArticle>>(
    'opennews_saved_articles',
    {},
  );
  const [readArticles, setReadArticles, historyStorageFailed] = useArticleStorage<NewsArticle[]>(
    'opennews_read_articles',
    [],
  );

  const [feedRateLimited, setFeedRateLimited] = useState(false);
  const [feedRateLimitedRetryAfterSeconds, setFeedRateLimitedRetryAfterSeconds] = useState<number | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const lastUpdatedAtRef = useRef<number | null>(null);
  const activeSourceKey = useMemo(
    () => activeSources.map(source => source.id).sort().join(','),
    [activeSources],
  );
  const [readerFeedSnapshot, setReaderFeedSnapshot] = useState<ReturnType<typeof buildHomeSections>[HomeTab] | null>(null);
  useEffect(() => { setReaderFeedSnapshot(null); }, [activeTab, homeCategory, activeSourceKey, activeMutedRules]);
  const [readerContextList, setReaderContextList] = useState<NewsArticle[]>([]);

  const [feedClock, setFeedClock] = useState(Date.now);
  useEffect(() => {
    const updateClock = () => {
      if (!document.hidden) {
        setFeedClock(prev => (Date.now() - prev >= 180_000 ? Date.now() : prev));
      }
    };
    const timer = window.setInterval(updateClock, 300_000);
    document.addEventListener('visibilitychange', updateClock);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', updateClock);
    };
  }, []);

  const refresh = useRef<AbortController | null>(null);
  const pendingSourceRefreshRef = useRef(false);
  const singleSourceRefreshRef = useRef<AbortController | null>(null);
  const [isLoadingFeeds, setIsLoadingFeeds] = useState(false);

  const [alertBanner, setAlertBanner] = useState<{ title: string; source: string } | null>(null);
  const alertTimer = useRef<number | undefined>(undefined);
  const showAlert = useCallback((title: string, source: string) => {
    window.clearTimeout(alertTimer.current);
    setAlertBanner({ title, source });
    alertTimer.current = window.setTimeout(() => setAlertBanner(null), 5000);
  }, []);
  useEffect(() => () => window.clearTimeout(alertTimer.current), []);

  useEffect(() => {
    if (cachedStorageFailed || savedStorageFailed || historyStorageFailed) {
      recordDiagnostic('storage-failed');
    }
  }, [cachedStorageFailed, savedStorageFailed, historyStorageFailed]);

  useEffect(() => {
    const onQuota = () => showAlert(tRef.current('storageQuotaMessage'), tRef.current('storageQuotaTitle'));
    window.addEventListener(STORAGE_QUOTA_EVENT, onQuota);
    return () => window.removeEventListener(STORAGE_QUOTA_EVENT, onQuota);
  }, [showAlert]);

  const latestRetention = useRef(retention);
  useEffect(() => {
    latestRetention.current = retention;
  }, [retention]);

  const feedHasLoaded = useRef(false);
  const initialArticleIds = useRef(new Set<string>());
  const seededInitialIdsRef = useRef(false);
  useEffect(() => {
    if (!cachedStorageReady) return;
    if (!seededInitialIdsRef.current) {
      seededInitialIdsRef.current = true;
      for (const article of cachedLiveArticles) {
        initialArticleIds.current.add(articleIdentity(article));
      }
    }
    if (cachedLiveArticles.length) feedHasLoaded.current = true;
  }, [cachedStorageReady, cachedLiveArticles]);

  const staleSources = useMemo(
    () => getStaleSubscribedSources(sources, normalizedProfile, { nowMs: feedClock }),
    [sources, normalizedProfile, feedClock],
  );

  // Keep a copy of saved and queued articles even when they leave the feed or it is paused.
  const savedIds = useMemo(
    () => new Set([...normalizedProfile.bookmarkedIds, ...normalizedProfile.likedIds, ...readingQueueIds]),
    [normalizedProfile, readingQueueIds],
  );
  useEffect(() => {
    setSavedArticles(previous => {
      const entries = new Map(Object.entries(previous).filter(([id]) => savedIds.has(id)));
      for (const article of [...cachedLiveArticles, ...readArticles]) {
        if (savedIds.has(article.id) && !entries.has(article.id)) entries.set(article.id, article);
      }
      if (entries.size === Object.keys(previous).length
        && [...entries.keys()].every(id => Object.hasOwn(previous, id))) return previous;
      return Object.fromEntries(entries);
    });
  }, [cachedLiveArticles, readArticles, savedIds, setSavedArticles]);

  useEffect(() => {
    setCachedLiveArticles(previous => pruneFeedArticles(previous, retention, Date.now()));
  }, [feedClock, retention, setCachedLiveArticles]);

  const latestHomeStories = useRef<ReturnType<typeof buildHomeSections>[HomeTab]>([]);

  const fetchLiveFeeds = useCallback(async (force = false) => {
    if (!cachedStorageReady || refresh.current || !activeSources.length || !navigator.onLine) return;
    const controller = new AbortController();
    refresh.current = controller;
    setIsLoadingFeeds(true);
    setFeedRateLimited(false);
    setFeedRateLimitedRetryAfterSeconds(null);

    if (activeTab === 'home' && window.scrollY > 240 && latestHomeStories.current.length > 0) {
      setReaderFeedSnapshot(previous => previous ?? latestHomeStories.current);
    } else {
      setReaderFeedSnapshot(null);
    }

    let anySuccess = false;

    const applyArticles = (articles: NewsArticle[]) => {
      if (controller.signal.aborted || !articles.length) return;
      const now = Date.now();
      setFeedClock(now);
      checkForAlertRef.current(articles);
      setCachedLiveArticles(previous => (controller.signal.aborted
        ? previous
        : mergeFeedArticles(previous, articles, latestRetention.current, now)));
      setSavedArticles(previous => {
        if (controller.signal.aborted) return previous;
        const current = Object.values(previous);
        const hydrated = hydrateArticles(current, articles);
        return hydrated === current
          ? previous
          : Object.fromEntries(hydrated.map(article => [article.id, article]));
      });
      setReadArticles(previous => (controller.signal.aborted ? previous : hydrateArticles(previous, articles)));
    };

    const recordResults = (results: FeedResult[]) => {
      if (controller.signal.aborted || !results.length) return;
      if (results.some(result => !result.ok)) {
        recordDiagnostic('feed-failed');
      }
      const checkedAt = Date.now();
      const urlsBySourceId = Object.fromEntries(activeSources.map(item => [item.id, item.url]));
      setFeedHealth(previous => applyFeedResultsToHealth(previous, results, urlsBySourceId, checkedAt));
    };

    const recordBatchFailure = (batch: NewsSource[], failure: { errorKind: FeedErrorKind; status?: number; retryAfterSeconds?: number }) => {
      recordDiagnostic('feed-failed');
      recordResults(batch.map(source => ({
        sourceId: source.id,
        ok: false,
        count: 0,
        errorKind: failure.errorKind,
        status: failure.status,
        retryAfterSeconds: failure.retryAfterSeconds,
      })));
    };

    const fetchBatch = async (batch: NewsSource[], rateLimitedRef: { current: boolean }) => {
      if (controller.signal.aborted || rateLimitedRef.current) return;
      let resp: Response;
      try {
        resp = await fetchWithRetry(
          '/api/feeds/fetch',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ feeds: batch, force }),
          },
          {
            timeoutMs: FEED_BATCH_TIMEOUT_MS,
            maxRetries: 2,
            baseDelayMs: 400,
            signal: controller.signal,
          },
        );
      } catch (error) {
        // A dead batch must not leave fake "healthy" health behind, and must
        // not stop the remaining batches (or the direct-fetch fallback).
        if (!controller.signal.aborted) {
          const timedOut = error instanceof Error && /timed? ?out|timeout/i.test(error.message);
          recordBatchFailure(batch, { errorKind: timedOut ? 'timeout' : 'network' });
        }
        return;
      }
      if (resp.status === 429) {
        rateLimitedRef.current = true;
        const retryAfterSeconds = parseRetryAfterSeconds(resp.headers.get('retry-after'));
        if (!controller.signal.aborted) {
          setFeedRateLimited(true);
          setFeedRateLimitedRetryAfterSeconds(retryAfterSeconds ?? null);
        }
        recordBatchFailure(batch, { errorKind: 'rate-limited', status: 429, retryAfterSeconds });
        return;
      }
      if (resp.ok) {
        anySuccess = true;
        const data = await resp.json();
        if (Array.isArray(data.articles)) applyArticles(data.articles);
        if (Array.isArray(data.feedStatuses)) recordResults(data.feedStatuses);
      } else {
        recordBatchFailure(batch, {
          errorKind: 'http',
          status: resp.status,
          retryAfterSeconds: parseRetryAfterSeconds(resp.headers.get('retry-after')),
        });
      }
    };

    try {
      if (Capacitor.isNativePlatform()) {
        const { fetchNativeFeeds } = await import('../lib/feeds/nativeFeed');
        await fetchNativeFeeds(activeSources, applyArticles, controller.signal, undefined, result => recordResults([result]));
        anySuccess = true;
        recordTransfer({ category: 'feed-direct', recipient: tRef.current('transferDirectAndroid'), path: 'direct' });
      } else {
        const batches = planFeedBatches(activeSources);
        const rateLimitedRef = { current: false };
        if (batches.length > 0 && !controller.signal.aborted) {
          const prefetchedPromise = !force ? consumeInitialFeedPrefetch(batches[0]) : null;
          let handledFirstBatch = false;
          if (prefetchedPromise) {
            const prefetched = await prefetchedPromise;
            if (prefetched && !controller.signal.aborted) {
              handledFirstBatch = true;
              if (prefetched.rateLimited) {
                rateLimitedRef.current = true;
                setFeedRateLimited(true);
                recordBatchFailure(batches[0], { errorKind: 'rate-limited', status: 429 });
              } else {
                anySuccess = true;
                if (Array.isArray(prefetched.articles)) applyArticles(prefetched.articles);
                if (Array.isArray(prefetched.feedStatuses)) recordResults(prefetched.feedStatuses);
              }
            }
          }
          if (!handledFirstBatch) {
            await fetchBatch(batches[0], rateLimitedRef);
          }
        }
        if (batches.length > 1 && !controller.signal.aborted && !rateLimitedRef.current) {
          await runWithConcurrency(batches.slice(1), 2, batch => fetchBatch(batch, rateLimitedRef));
        }
        if (anySuccess) {
          recordTransfer({ category: 'feed', recipient: tRef.current('transferOpenNewsServer'), path: 'server' });
        } else if (allowDirectFetch && activeSources.length > 0 && !controller.signal.aborted) {
          const { fetchNativeFeeds } = await import('../lib/feeds/nativeFeed');
          await fetchNativeFeeds(activeSources, applyArticles, controller.signal, undefined, result => recordResults([result]));
          anySuccess = true;
          recordTransfer({ category: 'feed-direct', recipient: tRef.current('transferDirectOptIn'), path: 'direct' });
        }
      }
      if (anySuccess && !controller.signal.aborted) {
        const updatedAt = Date.now();
        lastUpdatedAtRef.current = updatedAt;
        setLastUpdatedAt(updatedAt);
      }
    } catch {
      // Keep the last successful results when the connection drops.
    } finally {
      if (refresh.current === controller) {
        refresh.current = null;
        feedHasLoaded.current = true;
        setIsLoadingFeeds(false);
        if (pendingSourceRefreshRef.current && !controller.signal.aborted) {
          pendingSourceRefreshRef.current = false;
          void fetchLatest.current(false);
        }
      }
    }
  }, [activeSources, activeTab, allowDirectFetch, cachedStorageReady, checkForAlertRef, setCachedLiveArticles, setFeedHealth, setReadArticles, setSavedArticles]);

  const fetchLatest = useRef(fetchLiveFeeds);
  useEffect(() => { fetchLatest.current = fetchLiveFeeds; }, [fetchLiveFeeds]);

  const previousActiveSourceKey = useRef<string>('');
  useEffect(() => {
    if (!cachedStorageReady) return;
    if (!activeSourceKey) {
      previousActiveSourceKey.current = '';
      return;
    }
    const prevIds = new Set(previousActiveSourceKey.current ? previousActiveSourceKey.current.split(',') : []);
    const hasNewSource = activeSources.some(source => !prevIds.has(source.id));
    previousActiveSourceKey.current = activeSourceKey;
    if (hasNewSource) {
      if (refresh.current) {
        pendingSourceRefreshRef.current = true;
      } else {
        void fetchLatest.current(false);
      }
    }
  }, [cachedStorageReady, activeSourceKey, activeSources]);

  useEffect(() => {
    const onOnline = () => {
      void fetchLatest.current(false);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      const last = lastUpdatedAtRef.current;
      if (last === null || Date.now() - last > AUTO_REFRESH_STALE_MS) {
        void fetchLatest.current(false);
      }
    };
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (!activeSources.length) return;
    const ids = activeSources.map(source => source.id);
    setProfile(previous => {
      const normalized = normalizeProfile(previous);
      const firstSeen = normalized.sourceFirstSeenAt ?? {};
      if (ids.every(id => firstSeen[id] !== undefined)) return previous;
      return recordSourceSubscriptions(normalized, ids);
    });
  }, [activeSourceKey, activeSources, setProfile]);

  useEffect(() => () => {
    pendingSourceRefreshRef.current = false;
    refresh.current?.abort();
    refresh.current = null;
    setIsLoadingFeeds(false);
    singleSourceRefreshRef.current?.abort();
    singleSourceRefreshRef.current = null;
  }, []);

  const handleRetrySource = useCallback(async (source: NewsSource) => {
    singleSourceRefreshRef.current?.abort();
    const controller = new AbortController();
    singleSourceRefreshRef.current = controller;
    const checkedAt = Date.now();
    try {
      if (Capacitor.isNativePlatform()) {
        const { fetchNativeFeeds } = await import('../lib/feeds/nativeFeed');
        await fetchNativeFeeds(
          [source],
          articles => {
            if (articles.length) {
              setCachedLiveArticles(prev => mergeFeedArticles(prev, articles, latestRetention.current, Date.now()));
            }
          },
          controller.signal,
          undefined,
          result => {
            setFeedHealth(prev => applyFeedResultsToHealth(
              prev,
              [result],
              { [source.id]: source.url },
              checkedAt,
            ));
          },
        );
        return;
      }
      const resp = await fetchWithRetry(
        '/api/feeds/fetch',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ feeds: [source], force: true }),
        },
        { timeoutMs: 12_000, maxRetries: 1, baseDelayMs: 350, signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      if (!resp.ok) {
        const retryAfterSeconds = parseRetryAfterSeconds(resp.headers.get('retry-after'));
        if (resp.status === 429) {
          setFeedRateLimited(true);
          setFeedRateLimitedRetryAfterSeconds(retryAfterSeconds ?? null);
        }
        setFeedHealth(prev => applyFeedResultsToHealth(prev, [{
          sourceId: source.id,
          ok: false,
          count: 0,
          errorKind: resp.status === 429 ? 'rate-limited' : 'http',
          status: resp.status,
          retryAfterSeconds,
        }], { [source.id]: source.url }, checkedAt));
        return;
      }
      const data = await resp.json();
      if (controller.signal.aborted) return;
      if (Array.isArray(data.articles) && data.articles.length) {
        setCachedLiveArticles(prev => mergeFeedArticles(prev, data.articles, latestRetention.current, Date.now()));
      }
      if (Array.isArray(data.feedStatuses)) {
        const status = data.feedStatuses.find((item: FeedResult) => item.sourceId === source.id);
        if (status) {
          setFeedHealth(prev => applyFeedResultsToHealth(
            prev,
            [status],
            { [source.id]: source.url },
            checkedAt,
          ));
        }
      }
    } catch (error) {
      // Record the failure (kind only) instead of pretending the source is
      // still healthy; aborts from a superseding retry stay silent.
      if (!controller.signal.aborted) {
        const timedOut = error instanceof Error && /timed? ?out|timeout/i.test(error.message);
        setFeedHealth(prev => applyFeedResultsToHealth(prev, [{
          sourceId: source.id,
          ok: false,
          count: 0,
          errorKind: timedOut ? 'timeout' : 'network',
        }], { [source.id]: source.url }, checkedAt));
      }
    } finally {
      if (singleSourceRefreshRef.current === controller) {
        singleSourceRefreshRef.current = null;
      }
    }
  }, [setCachedLiveArticles, setFeedHealth]);

  const activeArticles = useMemo(() => {
    const activeIds = new Set(activeSources.map(source => source.id));
    const pruned = pruneFeedArticles(cachedLiveArticles, retention, feedClock)
      .filter(article => activeIds.has(article.sourceId) && !mutedSourceIds.has(article.sourceId));
    return filterMutedArticles(pruned, activeMutedRules, feedClock);
  }, [activeSources, cachedLiveArticles, feedClock, retention, activeMutedRules, mutedSourceIds]);

  const [mediaOrder, setMediaOrder] = useState<string[]>([]);
  useEffect(() => {
    if (activeTab !== 'media') {
      setMediaOrder(previous => (previous.length ? [] : previous));
      return;
    }
    const ranked = rankArticlesForYou(activeArticles, normalizedProfile, activeSources, feedClock)
      .map(({ article }) => article.id);
    setMediaOrder(previous => {
      const available = new Set(ranked);
      const existing = new Set(previous);
      const next = previous.filter(id => available.has(id)).concat(ranked.filter(id => !existing.has(id)));
      return next.length === previous.length && next.every((id, index) => id === previous[index]) ? previous : next;
    });
  }, [activeTab, activeArticles, activeSources, normalizedProfile, feedClock]);

  const mediaArticles = useMemo(() => {
    const byId = new Map(activeArticles.map(article => [article.id, article]));
    return mediaOrder.flatMap(id => byId.get(id) ?? []);
  }, [activeArticles, mediaOrder]);

  const allArticles = useMemo(() => distinctArticles(activeArticles), [activeArticles]);

  const [homeSections, setHomeSections] = useState<Record<HomeTab, HomeStory[]>>(
    () => buildHomeSections(activeArticles, homeProfile, sources, feedClock),
  );
  const homeSectionsInitialRef = useRef(true);
  useEffect(() => {
    if (homeSectionsInitialRef.current) {
      homeSectionsInitialRef.current = false;
      return;
    }
    const controller = new AbortController();
    void computeHomeSectionsAsync(activeArticles, homeProfile, sources, feedClock, controller.signal)
      .then(sections => {
        if (!controller.signal.aborted) setHomeSections(sections);
      })
      .catch(() => {
        // Ignore aborted stale computations
      });
    return () => controller.abort();
  }, [activeArticles, homeProfile, sources, feedClock]);

  const perspectiveArticles = useMemo(() => {
    if (!activeArticle) return [];
    const pools = [homeSections.Heute, homeSections.Neueste, homeSections['Für dich']];
    for (const pool of pools) {
      const existing = pool.find(story => story.reports.some(report => report.id === activeArticle.id));
      if (existing) {
        return [...new Map(existing.reports.map(report => [report.sourceId, report])).values()].slice(0, 6);
      }
    }
    const cluster = clusterStories(activeArticles)
      .find(story => story.reports.some(report => report.id === activeArticle.id));
    if (!cluster) return [];
    return [...new Map(cluster.reports.map(report => [report.sourceId, report])).values()].slice(0, 6);
  }, [activeArticle, activeArticles, homeSections]);

  const todayLeadArticles = useMemo(
    () => homeSections.Heute.slice(0, 14).flatMap(story => story.reports),
    [homeSections.Heute],
  );

  latestHomeStories.current = homeSections[homeCategory];

  const pendingNewCount = useMemo(() => {
    if (!readerFeedSnapshot || activeTab !== 'home') return 0;
    const shownIds = new Set(readerFeedSnapshot.map(story => story.lead.id));
    return homeSections[homeCategory].filter(story => !shownIds.has(story.lead.id)).length;
  }, [readerFeedSnapshot, activeTab, homeSections, homeCategory]);

  const wasReadingRef = useRef(false);
  useEffect(() => {
    const isReading = activeArticle !== null;
    if (wasReadingRef.current && !isReading && pendingNewCount === 0) {
      setReaderFeedSnapshot(null);
    }
    wasReadingRef.current = isReading;
  }, [activeArticle, pendingNewCount]);

  const handleApplyPending = useCallback(() => {
    setReaderFeedSnapshot(null);
    scrollToTop();
  }, [scrollToTop]);

  const queueArticles = useMemo(() => {
    const byId = new Map<string, NewsArticle>();
    for (const a of allArticles) byId.set(a.id, a);
    for (const a of Object.values(savedArticles)) byId.set(a.id, a);
    return readingQueueIds.map(id => byId.get(id)).filter((a): a is NewsArticle => Boolean(a));
  }, [readingQueueIds, allArticles, savedArticles]);

  const nextQueuedArticle = useMemo(() => {
    if (!activeArticle || !queueArticles.length) return undefined;
    const idx = queueArticles.findIndex(a => a.id === activeArticle.id);
    if (idx >= 0) return queueArticles[idx + 1];
    return queueArticles[0];
  }, [activeArticle, queueArticles]);

  const readerNeighbors = useMemo(
    () => (activeArticle ? resolveNeighborArticles(activeArticle.id, readerContextList) : { index: -1, total: 0 }),
    [activeArticle, readerContextList],
  );

  const failedSubscribedCount = useMemo(
    () =>
      activeSources.reduce((count, src) => {
        const health = feedHealth[src.id];
        return count + (health && health.url === src.url && !health.ok ? 1 : 0);
      }, 0),
    [activeSources, feedHealth],
  );

  const clearReaderSnapshot = useCallback(() => {
    setReaderFeedSnapshot(null);
  }, []);

  const removeArticleFromReaderSnapshot = useCallback((articleId: string) => {
    setReaderFeedSnapshot(prev => (prev ? prev.filter(story => story.lead.id !== articleId) : prev));
  }, []);

  return {
    cachedLiveArticles,
    cachedStorageFailed,
    cachedStorageReady,
    savedArticles,
    setSavedArticles,
    savedStorageFailed,
    readArticles,
    setReadArticles,
    historyStorageFailed,
    feedRateLimited,
    feedRateLimitedRetryAfterSeconds,
    lastUpdatedAt,
    readerFeedSnapshot,
    setReaderFeedSnapshot,
    clearReaderSnapshot,
    removeArticleFromReaderSnapshot,
    readerContextList,
    setReaderContextList,
    feedClock,
    isLoadingFeeds,
    alertBanner,
    showAlert,
    feedHasLoaded,
    initialArticleIds,
    staleSources,
    fetchLiveFeeds,
    fetchLatest,
    handleRetrySource,
    activeArticles,
    mediaArticles,
    allArticles,
    homeSections,
    perspectiveArticles,
    todayLeadArticles,
    pendingNewCount,
    handleApplyPending,
    queueArticles,
    nextQueuedArticle,
    readerNeighbors,
    failedSubscribedCount,
  };
}
