import { Capacitor } from '@capacitor/core';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MutableRefObject } from 'react';
import type { AndroidAutoSettings } from '../lib/audio/androidAuto';
import type { HomeStory } from '../lib/feeds/newsFeed';
import type { MutedKeywordRule } from '../lib/search/keywordFilter';
import type { WidgetLaunch } from '../lib/platform/newsWidget';
import type { AudioPositionEntry } from '../lib/reader/readerExtras';
import type { HomeTab } from '../lib/storage/preferences';
import type { AppLanguage, NativeFeedSource, NewsArticle, NewsSource, ThemeMode } from '../types/news';
import type { AppLocation } from './useAppNavigation';

export function toNativeFeedSources(sources: NewsSource[], limit = 25): NativeFeedSource[] {
  return sources
    .filter(source => source.format !== 'podcast')
    .slice(0, limit)
    .map(source => ({
      id: source.id,
      name: source.name,
      url: source.url,
      category: source.category,
      accentColor: source.accentColor,
      shortCode: source.shortCode,
    }));
}

export function useNativeBridges({
  onboarded,
  cachedStorageReady,
  isLoadingFeeds,
  activeLanguage,
  theme,
  activeSources,
  sources,
  activeMutedRules,
  homeSections,
  bookmarkedIds,
  allArticles,
  savedArticles,
  androidAutoSettings,
  radioFavorites,
  audioPositions,
  briefingEnabled,
  setHomeCategory,
  navigate,
  openBriefingRoute,
  onOpenArticle,
  onToggleBookmark,
  fetchLatest,
}: {
  onboarded: boolean;
  cachedStorageReady: boolean;
  isLoadingFeeds: boolean;
  activeLanguage: AppLanguage;
  theme: ThemeMode;
  activeSources: NewsSource[];
  sources: NewsSource[];
  activeMutedRules: MutedKeywordRule[];
  homeSections: Record<HomeTab, HomeStory[]>;
  bookmarkedIds: string[];
  allArticles: NewsArticle[];
  savedArticles: Record<string, NewsArticle>;
  androidAutoSettings: AndroidAutoSettings;
  radioFavorites: string[];
  audioPositions: Record<string, AudioPositionEntry>;
  briefingEnabled: boolean;
  setHomeCategory: (next: HomeTab) => void;
  navigate: (next: Partial<AppLocation>, opts?: { replace?: boolean }) => void;
  openBriefingRoute: () => void;
  onOpenArticle: (article: NewsArticle, contextList?: readonly NewsArticle[]) => void;
  onToggleBookmark: (article: NewsArticle) => void;
  fetchLatest: MutableRefObject<(force?: boolean) => Promise<void>>;
}) {
  const [androidAutoUsed, setAndroidAutoUsed] = useState(false);
  const [pendingOpenArticleLink, setPendingOpenArticleLink] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const link = new URLSearchParams(window.location.search).get('openArticle');
      return link && link.trim() ? link.trim() : null;
    } catch {
      return null;
    }
  });

  useLayoutEffect(() => {
    if (Capacitor.getPlatform() !== 'android' || !briefingEnabled) return;
    const headline = homeSections.Heute[0]?.lead.title;
    if (headline) {
      void import('../lib/audio/dailyBriefing')
        .then(({ DailyBriefing }) => DailyBriefing.updateHeadline({ headline: headline.slice(0, 240) }))
        .catch(() => {});
    }
  }, [homeSections, briefingEnabled]);

  useEffect(() => {
    if (Capacitor.getPlatform() !== 'android' || !onboarded) return;
    let active = true;
    let dispose: (() => void) | undefined;
    const show = () => {
      if (!active) return;
      setHomeCategory('Heute');
      openBriefingRoute();
    };
    void import('../lib/audio/dailyBriefing').then(async ({ DailyBriefing }) => {
      if (!active) return;
      const handle = await DailyBriefing.addListener('open', show);
      if (!active) {
        await handle.remove();
        return;
      }
      dispose = () => { void handle.remove(); };
      const result = await DailyBriefing.getLaunch();
      if (result.open) show();
    }).catch(() => {});
    return () => {
      active = false;
      dispose?.();
    };
  }, [onboarded, setHomeCategory, openBriefingRoute]);

  // ArticleReaderModal-Chunk im Leerlauf vorladen
  useEffect(() => {
    if (!onboarded) return;
    const timer = window.setTimeout(() => {
      void import('../components/reader/ArticleReaderModal').catch(() => {});
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [onboarded]);

  // Homescreen-Widgets auf Android & iOS aktualisieren
  useEffect(() => {
    const platform = Capacitor.getPlatform();
    if (!cachedStorageReady || isLoadingFeeds || (platform !== 'android' && platform !== 'ios')) return;
    const bookmarkedSet = new Set(bookmarkedIds);
    const snapshot = (tab: HomeTab) => homeSections[tab].slice(0, platform === 'ios' ? 3 : 24).map(({ lead }) => ({
      ...lead,
      contentHtml: undefined,
      paragraphs: [],
      summary: lead.summary.slice(0, 400),
      ...(platform === 'android' && { widgetSaved: bookmarkedSet.has(lead.id) }),
    }));
    const feeds = platform === 'android' ? toNativeFeedSources(activeSources, 25) : undefined;
    const mutedList = platform === 'android'
      ? activeMutedRules.map(rule => rule.keyword)
      : undefined;
    void import('../lib/platform/newsWidget').then(({ NewsWidget }) => NewsWidget.update({
      today: snapshot('Heute'),
      personal: snapshot('Für dich'),
      latest: snapshot('Neueste'),
      ...(platform === 'android' && { language: activeLanguage, theme, feeds, mutedKeywords: mutedList }),
    })).catch(() => {});
  }, [activeLanguage, activeMutedRules, activeSources, cachedStorageReady, homeSections, isLoadingFeeds, bookmarkedIds, theme]);

  useEffect(() => {
    if (Capacitor.getPlatform() !== 'android') return;
    let active = true;
    void import('../lib/audio/androidAuto')
      .then(({ getAndroidAutoStatus }) => getAndroidAutoStatus())
      .then(status => {
        if (active && status?.usedInCar) setAndroidAutoUsed(true);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (Capacitor.getPlatform() !== 'android' || !cachedStorageReady) return;
    const timer = window.setTimeout(() => {
      void import('../lib/audio/androidAuto').then(({ buildAndroidAutoPayload, syncAndroidAuto }) =>
        syncAndroidAuto(
          buildAndroidAutoPayload({
            settings: androidAutoSettings,
            language: activeLanguage,
            sources,
            articles: allArticles,
            radioFavorites,
            audioPositions,
          }),
        ),
      ).then(status => {
        if (status?.usedInCar) setAndroidAutoUsed(true);
      }).catch(() => {});
    }, 600);
    return () => window.clearTimeout(timer);
  }, [activeLanguage, allArticles, androidAutoSettings, audioPositions, cachedStorageReady, radioFavorites, sources]);

  const refreshAndroidAutoNow = useCallback(async () => {
    const { buildAndroidAutoPayload, refreshAndroidAutoNow: runRefresh, syncAndroidAuto } = await import('../lib/audio/androidAuto');
    await syncAndroidAuto(
      buildAndroidAutoPayload({
        settings: androidAutoSettings,
        language: activeLanguage,
        sources,
        articles: allArticles,
        radioFavorites,
        audioPositions,
      }),
    );
    return runRefresh();
  }, [activeLanguage, allArticles, androidAutoSettings, audioPositions, radioFavorites, sources]);

  const handleWidgetLaunch = useRef<(event: WidgetLaunch) => void>(() => {});
  useLayoutEffect(() => {
    handleWidgetLaunch.current = ({ article, refresh, discover, save, section }) => {
      const tab = section === 'today' ? 'Heute' : section === 'personal' ? 'Für dich' : section === 'latest' ? 'Neueste' : null;
      if (tab) {
        setHomeCategory(tab);
        navigate({ tab: 'home' });
      }
      if (discover) navigate({ tab: 'discover' });
      if (article) {
        if (typeof save === 'boolean') {
          const isSaved = bookmarkedIds.includes(article.id);
          if (save !== isSaved) onToggleBookmark(article);
        }
        onOpenArticle(article);
      }
      if (refresh) void fetchLatest.current();
    };
  });

  useEffect(() => {
    const platform = Capacitor.getPlatform();
    if (!onboarded || (platform !== 'android' && platform !== 'ios')) return;
    let active = true;
    let dispose: (() => void) | undefined;
    const handle = (event: WidgetLaunch) => { if (active) handleWidgetLaunch.current(event); };
    void import('../lib/platform/newsWidget').then(async ({ NewsWidget }) => {
      if (!active) return;
      const listener = await NewsWidget.addListener('openStory', handle);
      if (!active) {
        await listener.remove();
        return;
      }
      dispose = () => { void listener.remove(); };
      if (platform === 'android') handle(await NewsWidget.getLaunchArticle());
    }).catch(() => {});
    return () => { active = false; dispose?.(); };
  }, [onboarded]);

  const handleNotificationLaunch = useRef<(event: {
    article?: Partial<NewsArticle>;
    pendingSaves?: Array<Partial<NewsArticle>>;
  }) => void>(() => {});
  useEffect(() => {
    handleNotificationLaunch.current = ({ article, pendingSaves }) => {
      if (pendingSaves?.length) {
        for (const savedItem of pendingSaves) {
          if (!savedItem.id || !savedItem.title || !savedItem.link) continue;
          const fullArticle: NewsArticle = {
            id: savedItem.id,
            sourceId: savedItem.sourceId ?? 'push',
            sourceName: savedItem.sourceName ?? 'OpenNews',
            sourceShortCode: savedItem.sourceShortCode ?? 'ON',
            sourceColor: savedItem.sourceColor ?? '#23262e',
            title: savedItem.title,
            summary: savedItem.summary ?? '',
            paragraphs: savedItem.paragraphs ?? (savedItem.summary ? [savedItem.summary] : []),
            link: savedItem.link,
            imageUrl: savedItem.imageUrl,
            category: savedItem.category ?? 'Politik',
            publishedAt: savedItem.publishedAt ?? new Date().toISOString(),
            readingTimeMin: savedItem.readingTimeMin ?? 2,
            keywords: savedItem.keywords ?? [],
          };
          if (!bookmarkedIds.includes(fullArticle.id)) {
            onToggleBookmark(fullArticle);
          }
        }
      }
      if (article?.title && (article.link || article.id)) {
        const matched = allArticles.find(a => a.id === article.id || (article.link && a.link === article.link));
        if (matched) {
          onOpenArticle(matched);
        } else if (article.id && article.link) {
          onOpenArticle({
            id: article.id,
            sourceId: article.sourceId ?? 'push',
            sourceName: article.sourceName ?? 'OpenNews',
            sourceShortCode: article.sourceShortCode ?? 'ON',
            sourceColor: article.sourceColor ?? '#23262e',
            title: article.title,
            summary: article.summary ?? '',
            paragraphs: article.summary ? [article.summary] : [],
            link: article.link,
            imageUrl: article.imageUrl,
            category: article.category ?? 'Politik',
            publishedAt: article.publishedAt ?? new Date().toISOString(),
            readingTimeMin: 2,
            keywords: [],
            isBreaking: article.isBreaking,
          });
        }
      }
    };
  });

  useEffect(() => {
    if (!onboarded || Capacitor.getPlatform() !== 'android') return;
    let active = true;
    let dispose: (() => void) | undefined;
    void import('../lib/platform/newsPush').then(async ({ NewsPush }) => {
      if (!active) return;
      const listener = await NewsPush.addListener('openNotification', ev => {
        if (active) handleNotificationLaunch.current(ev);
      });
      if (!active) {
        await listener.remove();
        return;
      }
      dispose = () => { void listener.remove(); };
      const initial = await NewsPush.getLaunchNotification();
      if (active) handleNotificationLaunch.current(initial);
    }).catch(() => {});
    return () => { active = false; dispose?.(); };
  }, [onboarded]);

  // Web Breaking Alerts via Service Worker
  useEffect(() => {
    if (Capacitor.getPlatform() !== 'web' || !('serviceWorker' in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; articleLink?: string } | null;
      if (data?.type === 'OPENNEWS_OPEN_ARTICLE' && typeof data.articleLink === 'string' && data.articleLink.trim()) {
        setPendingOpenArticleLink(data.articleLink.trim());
      }
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, []);

  const openArticleRef = useRef(onOpenArticle);
  openArticleRef.current = onOpenArticle;

  useEffect(() => {
    if (!onboarded || !pendingOpenArticleLink) return;
    const match = allArticles.find(a => a.link === pendingOpenArticleLink)
      ?? Object.values(savedArticles).find(a => a.link === pendingOpenArticleLink);
    if (!match) return;
    setPendingOpenArticleLink(null);
    if (window.location.search.includes('openArticle=')) {
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete('openArticle');
      window.history.replaceState(window.history.state, '', `${cleanUrl.pathname}${cleanUrl.search}${cleanUrl.hash}`);
    }
    openArticleRef.current(match);
  }, [onboarded, pendingOpenArticleLink, allArticles, savedArticles]);

  return {
    androidAutoUsed,
    refreshAndroidAuto: androidAutoUsed ? refreshAndroidAutoNow : undefined,
  };
}
