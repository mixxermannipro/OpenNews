import { useCallback, useMemo } from 'react';
import { DEFAULT_SOURCES } from '../lib/feeds/catalog';
import { mergeCatalogSources } from '../lib/feeds/sourceCatalogMerge';
import type { FeedHealth, NewsSource } from '../types/news';
import { useLocalStorage } from './useLocalStorage';

export function useSources() {
  const [storedSources, setSources] = useLocalStorage<NewsSource[]>('opennews_sources', DEFAULT_SOURCES);
  const [feedHealth, setFeedHealth] = useLocalStorage<Record<string, FeedHealth>>('opennews_feed_health', {});

  const sources = useMemo(() => mergeCatalogSources(storedSources), [storedSources]);

  const activeSources = useMemo(
    () => sources.filter(s => s.subscribed),
    [sources],
  );

  const updateSource = useCallback((sourceId: string, updates: Partial<NewsSource>) => {
    setSources(prev => mergeCatalogSources(prev).map(s => (s.id === sourceId ? { ...s, ...updates } : s)));
  }, [setSources]);

  const toggleSubscribe = useCallback((sourceId: string) => {
    const current = sources.find(item => item.id === sourceId);
    if (current && !current.subscribed) {
      setFeedHealth(previous => {
        if (!previous[sourceId]) return previous;
        const next = { ...previous };
        delete next[sourceId];
        return next;
      });
    }
    setSources(prev => mergeCatalogSources(prev).map(s => (s.id === sourceId ? { ...s, subscribed: !s.subscribed } : s)));
  }, [sources, setFeedHealth, setSources]);

  const setSourceSubscriptions = useCallback((ids: readonly string[], subscribed: boolean) => {
    const targetIds = new Set(ids);
    if (!targetIds.size) return;
    if (subscribed) {
      setFeedHealth(previous => {
        let changed = false;
        const next = { ...previous };
        for (const id of targetIds) {
          if (next[id]) {
            delete next[id];
            changed = true;
          }
        }
        return changed ? next : previous;
      });
    }
    setSources(prev => mergeCatalogSources(prev).map(item => (targetIds.has(item.id) ? { ...item, subscribed } : item)));
  }, [setFeedHealth, setSources]);

  return {
    sources,
    setSources,
    activeSources,
    feedHealth,
    setFeedHealth,
    updateSource,
    toggleSubscribe,
    setSourceSubscriptions,
  };
}
