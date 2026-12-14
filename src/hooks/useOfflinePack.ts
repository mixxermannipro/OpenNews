import { useCallback, useEffect, useRef, useState } from 'react';
import { distinctArticles, type HomeStory } from '../lib/feeds/newsFeed';
import { useI18n } from '../lib/i18n/i18n';
import { listOfflineArticleLinks } from '../lib/reader/offlineArticle';
import { downloadArticlesForOffline, type OfflinePackProgress } from '../lib/reader/offlinePack';
import type { NewsArticle } from '../types/news';

export function useOfflinePack({
  onboarded,
  cachedStorageReady,
  isLoadingFeeds,
  todayStories,
  allArticles,
  savedArticles,
  readingQueueIds,
  readIds,
  fullTextSourceIds,
  autoOfflinePreload,
}: {
  onboarded: boolean;
  cachedStorageReady: boolean;
  isLoadingFeeds: boolean;
  todayStories: HomeStory[];
  allArticles: NewsArticle[];
  savedArticles: Record<string, NewsArticle>;
  readingQueueIds: string[];
  readIds: string[];
  fullTextSourceIds: string[] | undefined;
  autoOfflinePreload: boolean;
}) {
  const { t } = useI18n();
  const [offlineLinks, setOfflineLinks] = useState<Set<string>>(() => new Set());
  const [offlinePackProgress, setOfflinePackProgress] = useState<OfflinePackProgress | null>(null);
  const [offlinePackStatus, setOfflinePackStatus] = useState('');
  const offlinePackAbortRef = useRef<AbortController | null>(null);
  const offlineStatusTimerRef = useRef<number | undefined>(undefined);

  const refreshOfflineLinks = useCallback(async () => {
    try {
      const links = await listOfflineArticleLinks();
      setOfflineLinks(new Set(links));
    } catch {
      // Ignore IndexedDB unavailability
    }
  }, []);

  useEffect(() => {
    void refreshOfflineLinks();
  }, [refreshOfflineLinks]);

  useEffect(() => () => {
    offlinePackAbortRef.current?.abort();
    window.clearTimeout(offlineStatusTimerRef.current);
  }, []);

  // Datensparendes Hintergrund-Preloading im Leerlauf
  useEffect(() => {
    if (!onboarded || !cachedStorageReady || isLoadingFeeds || !todayStories.length) return;
    const controller = new AbortController();
    let idleId: number | undefined;
    const startPreload = () => {
      const allowedFullText = new Set(fullTextSourceIds ?? []);
      if (autoOfflinePreload && navigator.onLine) {
        const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
        if (connection?.saveData || connection?.effectiveType === '2g' || connection?.effectiveType === 'slow-2g') {
          return;
        }
        void downloadArticlesForOffline(allArticles, {
          maxCount: 15,
          manual: false,
          readIds: new Set(readIds),
          fullTextSourceIds: allowedFullText,
          signal: controller.signal,
        })
          .then(result => {
            if (!controller.signal.aborted && result.newlySaved > 0) {
              void refreshOfflineLinks();
            }
          })
          .catch(() => {});
        return;
      }
      if (allowedFullText.size === 0) return;
      const todayLeads = todayStories.slice(0, 4).map(story => story.lead).filter(a => allowedFullText.has(a.sourceId));
      const prioritySaved = distinctArticles([
        ...readingQueueIds.map(id => savedArticles[id]).filter((a): a is NewsArticle => Boolean(a)),
        ...Object.values(savedArticles).slice(0, 3),
      ]).filter(a => allowedFullText.has(a.sourceId));
      if (!todayLeads.length && !prioritySaved.length) return;
      void import('../lib/reader/offlinePreload')
        .then(({ runIntelligentOfflinePreload }) =>
          runIntelligentOfflinePreload(todayLeads, prioritySaved, {
            maxCount: 3,
            signal: controller.signal,
          }),
        )
        .then(() => {
          if (!controller.signal.aborted) void refreshOfflineLinks();
        })
        .catch(() => {});
    };
    const timer = window.setTimeout(() => {
      const ric = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
      if (typeof ric === 'function') {
        idleId = ric(startPreload, { timeout: 3000 });
      } else {
        startPreload();
      }
    }, 4200);
    return () => {
      window.clearTimeout(timer);
      const cic = (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
      if (idleId !== undefined && typeof cic === 'function') cic(idleId);
      controller.abort();
    };
  }, [onboarded, cachedStorageReady, isLoadingFeeds, todayStories, readingQueueIds, savedArticles, fullTextSourceIds, autoOfflinePreload, allArticles, readIds, refreshOfflineLinks]);

  const handleDownloadOfflinePack = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setOfflinePackStatus(t('offlineBanner'));
      window.clearTimeout(offlineStatusTimerRef.current);
      offlineStatusTimerRef.current = window.setTimeout(() => setOfflinePackStatus(''), 4500);
      return;
    }
    offlinePackAbortRef.current?.abort();
    const controller = new AbortController();
    offlinePackAbortRef.current = controller;
    setOfflinePackStatus('');
    try {
      const result = await downloadArticlesForOffline(allArticles, {
        maxCount: 25,
        manual: true,
        readIds: new Set(readIds),
        fullTextSourceIds: new Set(fullTextSourceIds ?? []),
        signal: controller.signal,
        onProgress: progress => {
          if (!controller.signal.aborted) setOfflinePackProgress(progress);
        },
      });
      if (controller.signal.aborted) return;
      const latestLinks = await listOfflineArticleLinks()
        .then(links => new Set(links))
        .catch(() => offlineLinks);
      setOfflineLinks(latestLinks);
      setOfflinePackProgress(null);
      setOfflinePackStatus(
        result.newlySaved > 0
          ? t('offlinePackDone', { count: result.newlySaved })
          : t('offlinePackAllCached', { count: latestLinks.size }),
      );
      window.clearTimeout(offlineStatusTimerRef.current);
      offlineStatusTimerRef.current = window.setTimeout(() => setOfflinePackStatus(''), 5000);
    } catch {
      if (!controller.signal.aborted) {
        setOfflinePackProgress(null);
      }
    } finally {
      if (offlinePackAbortRef.current === controller) {
        offlinePackAbortRef.current = null;
      }
    }
  }, [allArticles, readIds, fullTextSourceIds, offlineLinks, t]);

  const handleCancelOfflinePack = useCallback(() => {
    offlinePackAbortRef.current?.abort();
    offlinePackAbortRef.current = null;
    setOfflinePackProgress(null);
  }, []);

  return {
    offlineLinks,
    offlinePackProgress,
    offlinePackStatus,
    refreshOfflineLinks,
    handleDownloadOfflinePack,
    handleCancelOfflinePack,
  };
}
