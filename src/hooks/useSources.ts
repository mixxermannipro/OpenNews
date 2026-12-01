import { useCallback, useMemo } from 'react';
import { clipSourceIds, DEFAULT_SOURCES } from '../lib/catalog';
import { applyEditionSources, type AppPreferences } from '../lib/preferences';
import { mergeCatalogSources } from '../lib/sourceCatalogMerge';
import type { FeedHealth, FormatPreferences, NewsSource } from '../types/news';
import { useLocalStorage } from './useLocalStorage';

export function useSources() {
  const [storedSources, setSources] = useLocalStorage<NewsSource[]>('opennews_sources', DEFAULT_SOURCES);
  const [formatPrefs, setFormatPrefs] = useLocalStorage<FormatPreferences>('opennews_formats', {
    rssAtom: true,
    jsonFeed: true,
    openData: true,
    podcasts: false,
  });
  const [feedHealth, setFeedHealth] = useLocalStorage<Record<string, FeedHealth>>('opennews_feed_health', {});

  const sources = useMemo(() => mergeCatalogSources(storedSources), [storedSources]);

  const enabledFormats = useMemo(() => new Set<string>([
    ...(formatPrefs.rssAtom ? ['rss', 'atom'] : []),
    ...(formatPrefs.jsonFeed ? ['json'] : []),
    ...(formatPrefs.openData ? ['opendata'] : []),
    ...(formatPrefs.podcasts ? ['podcast'] : []),
  ]), [formatPrefs]);

  const activeSources = useMemo(
    () => sources.filter(s => s.subscribed && (enabledFormats.has(s.format) || s.isCustom || clipSourceIds.has(s.id))),
    [sources, enabledFormats],
  );

  const applySourcePreset = useCallback((edition: AppPreferences['edition']) => {
    setSources(prev => applyEditionSources(mergeCatalogSources(prev), edition));
  }, [setSources]);

  const updateSource = useCallback((sourceId: string, updates: Partial<NewsSource>) => {
    setSources(prev => mergeCatalogSources(prev).map(s => (s.id === sourceId ? { ...s, ...updates } : s)));
  }, [setSources]);

  const toggleSubscribe = useCallback((sourceId: string) => {
    const current = sources.find(item => item.id === sourceId);
    if (current && !current.subscribed) {
      if (current.format === 'podcast') {
        setFormatPrefs(previous => previous.podcasts ? previous : { ...previous, podcasts: true });
      }
      setFeedHealth(previous => {
        if (!previous[sourceId]) return previous;
        const next = { ...previous };
        delete next[sourceId];
        return next;
      });
    }
    setSources(prev => mergeCatalogSources(prev).map(s => (s.id === sourceId ? { ...s, subscribed: !s.subscribed } : s)));
  }, [sources, setFeedHealth, setFormatPrefs, setSources]);

  const setSourceSubscriptions = useCallback((ids: readonly string[], subscribed: boolean) => {
    const targetIds = new Set(ids);
    if (!targetIds.size) return;
    if (subscribed) {
      if (sources.some(item => targetIds.has(item.id) && item.format === 'podcast')) {
        setFormatPrefs(previous => previous.podcasts ? previous : { ...previous, podcasts: true });
      }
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
  }, [sources, setFeedHealth, setFormatPrefs, setSources]);

  return {
    sources,
    setSources,
    activeSources,
    formatPrefs,
    setFormatPrefs,
    feedHealth,
    setFeedHealth,
    applySourcePreset,
    updateSource,
    toggleSubscribe,
    setSourceSubscriptions,
  };
}
