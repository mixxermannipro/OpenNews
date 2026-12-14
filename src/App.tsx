import type { AndroidAutoSettings } from './lib/audio/androidAuto';
import type { WidgetLaunch } from './lib/platform/newsWidget';
import { clusterStories } from './lib/search/storyClusters';
import { lazy, startTransition, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { Bell, Compass, Home, Clapperboard, Keyboard, Search, User, X } from 'lucide-react';
import { shouldHandleGlobalShortcut } from './lib/ui/keyboardShortcuts';
import type {
  AppLanguage,
  AppTab,
  FeedResult,
  NewsArticle,
  NewsCategory,
  NewsSource,
  PersonalizationProfile,
} from './types/news';
import {
  adjustSourceWeight,
  adjustTopicWeight,
  createDefaultProfile,
  decayProfileWeights,
  dismissArticleLessLikeThis,
  dismissUnsubscribeSuggestion,
  getStaleSubscribedSources,
  removeSourceWeight,
  removeTopicWeight,
  resetProfileWeights,
  normalizeProfile,
  recordArticleRead,
  recordArticleSkip,
  recordFormatInteraction,
  recordReadingDuration,
  recordSourceSubscriptions,
  rankArticlesForYou,
  toggleArticleBookmark,
  toggleArticleDislike,
  toggleArticleLike,
} from './lib/search/personalization';
import { articleIdentity, buildHomeSections, distinctArticles, hydrateArticles, mergeFeedArticles, pruneFeedArticles, type HomeStory } from './lib/feeds/newsFeed';
import { mergeImportedSources } from './lib/feeds/catalog';
import { buildOnboardingRecommendations, detectUserRegionAndLanguages, type ContentFormat, type UserRegion } from './lib/i18n/regionFormat';
import { planFeedBatches, runWithConcurrency } from './lib/feeds/feedRefresh';
import { fetchWithRetry } from './lib/api/fetchWithRetry';
import { consumeInitialFeedPrefetch } from './lib/feeds/initialFeedPrefetch';
import { computeHomeSectionsAsync } from './lib/feeds/feedComputeClient';
import { trackNavigationScroll } from './lib/ui/scrollNavigation';
import { useArticleStorage } from './hooks/useArticleStorage';
import { useLocalStorage } from './hooks/useLocalStorage';
import { recordTransfer } from './lib/storage/transparencyLog';
import { RADIO_PLAY_COUNTS_STORAGE_KEY, recordRadioPlay } from './lib/audio/radioUsage';
import { usePreferences } from './hooks/usePreferences';
import { useSources } from './hooks/useSources';
import { useAIConfig } from './hooks/useAIConfig';
import { useReaderSettings } from './hooks/useReaderSettings';
import { useNotifications } from './hooks/useNotifications';
import { useDeviceSync } from './hooks/useDeviceSync';
import { safeStorageGetRaw, safeStorageSetRaw } from './lib/storage/storage';

const SyncSettingsSection = lazy(() =>
  import('./components/settings/SyncSettingsSection').then(m => ({ default: m.SyncSettingsSection })),
);
import type { ArticleHighlight } from './lib/reader/readerExtras';
import { ViewStatus } from './components/ViewStatus';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeView } from './components/HomeView';
import { recordDiagnostic } from './lib/platform/diagnostics';
import { STORAGE_QUOTA_EVENT } from './lib/storage/storage';
import type { SettingsSectionTab } from './components/SettingsView';

import { OfflineIndicator, PWAUpdateBanner } from './components/PWAInstallButton';
import { MobileDock, type DockActionMeta } from './components/MobileDock';
import { triggerHaptic } from './lib/platform/haptics';
import { runViewTransition } from './lib/ui/viewTransition';
import { resolveTabTransition, resolveTabTransitionVia, type TabTransitionMotion, type TabTransitionVia } from './lib/ui/tabTransition';

import { resolveHomeTab, type AppPreferences, type HomeTab } from './lib/storage/preferences';
import { clearAIResults, pruneAIResults } from './lib/ai/aiCache';
import { I18nProvider, translate, useLanguageDictionary } from './lib/i18n/i18n';
import type { ProfilePage } from './components/Preferences';
import { createMuteRule, filterMutedArticles, pruneExpiredMutes, type MuteDuration, type MutedKeywordRule } from './lib/search/keywordFilter';
import { resolveNeighborArticles } from './lib/reader/readerExtras';
import { SMART_FEEDS_STORAGE_KEY, sanitizeSmartFeeds, type SmartFeed } from './lib/search/smartFeeds';
import {
  BOOKMARK_COLLECTIONS_STORAGE_KEY,
  addArticleBookmarkTag,
  createBookmarkFolder,
  createDefaultBookmarkCollections,
  deleteBookmarkFolder,
  removeArticleBookmarkTag,
  sanitizeBookmarkCollections,
  setArticleBookmarkFolder,
  type BookmarkCollectionsState,
} from './lib/storage/bookmarkCollections';
import { listOfflineArticleLinks } from './lib/reader/offlineArticle';
import { downloadArticlesForOffline, type OfflinePackProgress } from './lib/reader/offlinePack';
import type { ActiveAudioTrack } from './components/MiniAudioPlayer';
import type { PlayableMedia } from './lib/reader/articleMedia';

const AudioBriefing = lazy(() => import('./components/AudioBriefing').then(module => ({ default: module.AudioBriefing })));
const DiscoverView = lazy(() => import('./components/DiscoverView').then(module => ({ default: module.DiscoverView })));
const SavedView = lazy(() => import('./components/SavedView').then(module => ({ default: module.SavedView })));
const MediaView = lazy(() => import('./components/MediaView').then(module => ({ default: module.MediaView })));
const ArticleReaderModal = lazy(() => import('./components/ArticleReaderModal').then(module => ({ default: module.ArticleReaderModal })));
const SettingsView = lazy(() => import('./components/SettingsView').then(module => ({ default: module.SettingsView })));
const MiniAudioPlayer = lazy(() => import('./components/MiniAudioPlayer').then(module => ({ default: module.MiniAudioPlayer })));
const Onboarding = lazy(() => import('./components/Preferences').then(module => ({ default: module.Onboarding })));
const ProfileView = lazy(() => import('./components/Preferences').then(module => ({ default: module.ProfileView })));

type AppLocation = {
  tab: AppTab;
  profile: ProfilePage;
  settings: SettingsSectionTab;
  saved: 'bookmarks' | 'history';
  article: NewsArticle | null;
  summary?: boolean;
  briefing?: boolean;
};
const HOME_LOCATION: AppLocation = { tab: 'home', profile: 'profile', settings: 'sources', saved: 'bookmarks', article: null };

const INITIAL_ANDROID_AUTO_SETTINGS: AndroidAutoSettings = {
  mode: 'all_audio',
  autoplayQueue: true,
  showLiveRadio: true,
  directFeedRefresh: true,
  wifiPrebuffer: true,
};

export default function App() {
  const [location, setLocation] = useState<AppLocation>(HOME_LOCATION);
  const locationRef = useRef<AppLocation>(location);
  locationRef.current = location;
  const { tab: activeTab, settings: settingsSection, profile: profilePage, saved: savedPage, article: activeArticle } = location;
  const motionPreferenceRef = useRef<'system' | 'reduced'>('system');
  const navigate = useCallback((next: Partial<AppLocation>, opts?: { replace?: boolean }) => {
    const current = locationRef.current;
    const destination = { ...current, article: null, summary: false, briefing: false, ...next };
    if (
      destination.tab === current.tab
      && destination.profile === current.profile
      && destination.settings === current.settings
      && destination.saved === current.saved
      && destination.article?.id === current.article?.id
      && Boolean(destination.summary) === Boolean(current.summary)
      && Boolean(destination.briefing) === Boolean(current.briefing)
    ) {
      return;
    }
    locationRef.current = destination;
    if (opts?.replace && window.history.state?.openNews) {
      window.history.replaceState({ openNews: destination }, '');
    } else {
      window.history.pushState({ openNews: destination }, '');
    }
    const isModalOnlyTransition = Boolean(destination.article || current.article || destination.briefing || current.briefing || destination.summary || current.summary);
    if (isModalOnlyTransition) {
      setLocation(destination);
    } else {
      runViewTransition(() => setLocation(destination), { motionPreference: motionPreferenceRef.current });
    }
  }, []);
  const goBack = useCallback(() => {
    if (window.history.state?.openNews) window.history.back();
  }, []);
  useEffect(() => {
    window.history.replaceState(null, '');
    const restore = (event: PopStateEvent) => {
      const next: AppLocation = event.state?.openNews ?? HOME_LOCATION;
      setLocation(current => {
        const resolved = next.article && next.article.id === current.article?.id
          ? { ...next, article: current.article }
          : next;
        locationRef.current = resolved;
        return resolved;
      });
    };
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);

  const {
    preferences,
    setPreferences,
    activeLanguage,
    effectiveContentLanguages,
    effectivePreferredFormats,
    homeCategory,
    setHomeCategory,
    retention,
    onboarded,
    setOnboarded,
    autoTranslate,
    setAutoTranslate,
    backgroundPlayback,
    setBackgroundPlayback,
    theme,
    setTheme,
    briefingSettings,
    setBriefingSettings,
    enableFullTextSource,
    disableFullTextSource,
  } = usePreferences();

  const dictVersion = useLanguageDictionary(activeLanguage);
  const t = useCallback(
    (key: Parameters<typeof translate>[1], params?: Record<string, string | number>) => {
      void dictVersion;
      return translate(activeLanguage, key, params);
    },
    [activeLanguage, dictVersion],
  );
  useEffect(() => {
    const prune = () => void pruneAIResults(retention).catch(() => {});
    const idleTimer = window.setTimeout(prune, 3000);
    const timer = window.setInterval(prune, 60 * 60 * 1000);
    return () => {
      window.clearTimeout(idleTimer);
      window.clearInterval(timer);
    };
  }, [retention]);
  const handleSelectHomeCategory = useCallback(
    (next: HomeTab) => {
      startTransition(() => setHomeCategory(next));
    },
    [setHomeCategory],
  );
  const latestRetention = useRef(retention);
  useLayoutEffect(() => {
    latestRetention.current = retention;
    motionPreferenceRef.current = preferences.motion;
  }, [retention, preferences.motion]);

  const canvasRef = useRef<HTMLDivElement>(null);
  const mobileNavRef = useRef<HTMLElement>(null);
  const tabScrollRef = useRef<Record<string, number>>({});
  const scrollKey = `${activeTab}:${profilePage ?? ''}:${settingsSection ?? ''}:${savedPage ?? ''}:${homeCategory}`;
  const prevScrollKeyRef = useRef(scrollKey);
  useLayoutEffect(() => {
    const prevKey = prevScrollKeyRef.current;
    if (prevKey !== scrollKey) {
      tabScrollRef.current[prevKey] = window.scrollY;
      prevScrollKeyRef.current = scrollKey;
      const savedTop = tabScrollRef.current[scrollKey] ?? 0;
      window.scrollTo({ top: savedTop, behavior: 'instant' });
    }
  }, [scrollKey]);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const mobileNav = mobileNavRef.current;
    canvas?.removeAttribute('data-nav-hidden');
    mobileNav?.setAttribute('data-scroll-hidden', 'false');
    if (!onboarded || activeArticle) return;
    if (typeof window.matchMedia === 'function' && window.matchMedia('(min-width: 48rem)').matches) return;

    const scroller = document.scrollingElement ?? document.documentElement;
    const trackScroll = trackNavigationScroll(Math.max(0, scroller.scrollTop));
    let hidden = false;

    const onScroll = () => {
      if (mobileNav?.getAttribute('data-scrubbing') === 'true') return;
      const nextHidden = trackScroll(scroller.scrollTop, scroller.scrollHeight - scroller.clientHeight);
      if (nextHidden === hidden) return;
      hidden = nextHidden;
      if (hidden) canvas?.setAttribute('data-nav-hidden', 'true');
      else canvas?.removeAttribute('data-nav-hidden');
      mobileNav?.setAttribute('data-scroll-hidden', String(hidden));
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [location, activeArticle, onboarded, homeCategory]);

  const {
    sources,
    setSources,
    activeSources,
    feedHealth,
    setFeedHealth,
    updateSource,
    toggleSubscribe,
    setSourceSubscriptions,
  } = useSources();

  const updatePreferences = (next: AppPreferences) => {
    if (next.home !== preferences.home) setHomeCategory(resolveHomeTab(next.home));
    setPreferences(next);
  };

  const applyStarterPack = useCallback((pack: { sourceIds: readonly string[]; topics?: readonly NewsCategory[] }, subscribe = true) => {
    setSourceSubscriptions([...pack.sourceIds], subscribe);
    if (subscribe && pack.topics && pack.topics.length > 0) {
      setPreferences(prev => {
        const currentTopics = Array.isArray(prev.topics) ? prev.topics : [];
        const merged = [...new Set([...currentTopics, ...pack.topics!])];
        return merged.length === currentTopics.length ? prev : { ...prev, topics: merged };
      });
    }
  }, [setSourceSubscriptions, setPreferences]);

  const [profile, setProfile] = useLocalStorage<PersonalizationProfile>('opennews_profile', createDefaultProfile());
  const {
    aiConfig,
    ttsConfig,
    persistWebKeys,
    updateAIConfig,
    updateTTSConfig,
    applySyncedAIConfig,
    applySyncedTTSConfig,
    togglePersistWebKeys,
  } = useAIConfig();
  const {
    fontFamily,
    setFontFamily,
    newspaperMode,
    setNewspaperMode,
    highlights,
    setHighlights,
    readingQueueIds,
    setReadingQueueIds,
    readingProgress,
    setReadingProgress,
    audioPositions,
    setAudioPositions,
    saveReadingProgress,
    saveAudioPosition,
  } = useReaderSettings();

  const [mutedKeywords, setMutedKeywords] = useLocalStorage<MutedKeywordRule[]>('opennews_muted_keywords', []);
  const [trackedKeywords, setTrackedKeywords] = useLocalStorage<string[]>('opennews_tracked_keywords', []);
  const [rawSmartFeeds, setSmartFeeds] = useLocalStorage<SmartFeed[]>(SMART_FEEDS_STORAGE_KEY, []);
  const smartFeeds = useMemo(() => sanitizeSmartFeeds(rawSmartFeeds), [rawSmartFeeds]);
  const [activeSmartFeedId, setActiveSmartFeedId] = useState<string | null>(null);
  const [rawBookmarkCollections, setBookmarkCollections] = useLocalStorage<BookmarkCollectionsState>(
    BOOKMARK_COLLECTIONS_STORAGE_KEY,
    createDefaultBookmarkCollections(),
  );
  const bookmarkCollections = useMemo(
    () => sanitizeBookmarkCollections(rawBookmarkCollections),
    [rawBookmarkCollections],
  );
  const [offlineLinks, setOfflineLinks] = useState<Set<string>>(() => new Set());
  const [offlinePackProgress, setOfflinePackProgress] = useState<OfflinePackProgress | null>(null);
  const [offlinePackStatus, setOfflinePackStatus] = useState('');
  const offlinePackAbortRef = useRef<AbortController | null>(null);
  const offlineStatusTimerRef = useRef<number | undefined>(undefined);
  const [mutedSourceToast, setMutedSourceToast] = useState<{ sourceId: string; sourceName: string } | null>(null);
  const mutedSourceTimerRef = useRef<number | undefined>(undefined);
  const [pendingOpenArticleLink, setPendingOpenArticleLink] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const link = new URLSearchParams(window.location.search).get('openArticle');
      return link && link.trim() ? link.trim() : null;
    } catch {
      return null;
    }
  });
  const [radioFavorites, setRadioFavorites] = useLocalStorage<string[]>('opennews_radio_favorites', []);
  // Issue #274: Direkt-Abruf der Feeds im Web nur mit ausdrücklicher Bestätigung (Standard: aus)
  const [allowDirectFetch, setAllowDirectFetch] = useLocalStorage<boolean>('opennews_allow_direct_fetch', false);
  const [radioPlayCounts, setRadioPlayCounts] = useLocalStorage<Record<string, number>>(RADIO_PLAY_COUNTS_STORAGE_KEY, {});
  const [androidAutoSettings, setAndroidAutoSettings] = useLocalStorage<AndroidAutoSettings>(
    'opennews_android_auto',
    INITIAL_ANDROID_AUTO_SETTINGS,
  );
  const [activeAudio, setActiveAudio] = useState<ActiveAudioTrack | null>(null);
  const [audioQueue, setAudioQueue] = useState<ActiveAudioTrack[]>([]);
  const audioQueueRef = useRef<ActiveAudioTrack[]>(audioQueue);
  audioQueueRef.current = audioQueue;
  const [briefingActive, setBriefingActive] = useState(false);
  const [briefingStopSignal, setBriefingStopSignal] = useState(0);
  const [readerStopSignal, setReaderStopSignal] = useState(0);
  const [readerContextList, setReaderContextList] = useState<NewsArticle[]>([]);
  const [pendingClipUrl, setPendingClipUrl] = useState<string | undefined>(undefined);

  const [cachedLiveArticles, setCachedLiveArticles, cachedStorageFailed, cachedStorageReady] = useArticleStorage<NewsArticle[]>(
    'opennews_cached_articles',
    []
  );
  const [feedRateLimited, setFeedRateLimited] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const [readerFeedSnapshot, setReaderFeedSnapshot] = useState<ReturnType<typeof buildHomeSections>[HomeTab] | null>(null);
  useEffect(() => { setReaderFeedSnapshot(null); }, [activeTab, homeCategory]);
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
  const [savedArticles, setSavedArticles, savedStorageFailed] = useArticleStorage<Record<string, NewsArticle>>(
    'opennews_saved_articles',
    {}
  );
  const refresh = useRef<AbortController | null>(null);
  const [isLoadingFeeds, setIsLoadingFeeds] = useState(false);
  const [readArticles, setReadArticles, historyStorageFailed] = useArticleStorage<NewsArticle[]>('opennews_read_articles', []);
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
    const onQuota = () => showAlert('Speicherplatz voll — ältere Cache-Einträge wurden automatisch bereinigt.', 'OpenNews · Speicher');
    window.addEventListener(STORAGE_QUOTA_EVENT, onQuota);
    return () => window.removeEventListener(STORAGE_QUOTA_EVENT, onQuota);
  }, [showAlert]);

  const [osReducedMotion, setOsReducedMotion] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setOsReducedMotion(event.matches);
    setOsReducedMotion(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  // Sync theme class with <html>, including live prefers-color-scheme listener for 'system'
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const resolvedDark = theme === 'system' ? media.matches : theme === 'dark';
      if (resolvedDark) {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
      if (Capacitor.isNativePlatform()) {
        void SystemBars.setStyle({ style: resolvedDark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
      }
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute('content', resolvedDark ? '#0f1013' : '#f5f3ee');
      }
    };

    applyTheme();
    if (theme === 'system') {
      media.addEventListener('change', applyTheme);
      return () => media.removeEventListener('change', applyTheme);
    }
  }, [theme]);

  // Escape key closes Article Reader
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activeArticle && !location.summary) {
        goBack();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeArticle, goBack, location.summary]);

  const prevActiveMutedRef = useRef<MutedKeywordRule[]>([]);
  const activeMutedRules = useMemo(() => {
    const pruned = pruneExpiredMutes(mutedKeywords, feedClock);
    const prev = prevActiveMutedRef.current;
    if (
      prev.length === pruned.length &&
      prev.every((rule, idx) => rule.id === pruned[idx].id && rule.expiresAt === pruned[idx].expiresAt)
    ) {
      return prev;
    }
    prevActiveMutedRef.current = pruned;
    return pruned;
  }, [mutedKeywords, feedClock]);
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

  const {
    notifications,
    setNotifications,
    pushStatus,
    pushPermissionDenied,
    requestingPushPermission,
    checkForAlert,
    handleNotificationSettings,
    handleSendTestNotification,
  } = useNotifications({
    activeSources,
    activeMutedRules,
    feedHasLoaded,
    initialArticleIds,
    showAlert,
  });

  useEffect(() => {
    if (profile.weightsUpdatedAt === undefined) setProfile(previous => decayProfileWeights(normalizeProfile(previous)));
  }, [profile.weightsUpdatedAt, setProfile]);

  const sourcesById = useMemo(
    () => new Map(sources.map(source => [source.id, source])),
    [sources],
  );

  const normalizedProfile = useMemo(() => decayProfileWeights(normalizeProfile(profile), feedClock), [profile, feedClock]);

  // Geräte-Abgleich ohne Cloud (Issue #273): standardmäßig aus, läuft nur nach explizitem Einschalten
  const deviceSync = useDeviceSync({
    preferences,
    fontFamily,
    newspaperMode,
    theme,
    notifications,
    briefingSettings,
    androidAutoSettings,
    aiConfig,
    ttsConfig,
    autoTranslate,
    backgroundPlayback,
    bookmarkCollections,
    sources,
    savedArticles,
    profile: normalizedProfile,
    highlights,
    smartFeeds,
    mutedKeywords,
    trackedKeywords,
    readingQueueIds,
    radioFavorites,
    readingProgress,
    audioPositions,
    radioPlayCounts,
    setPreferences,
    setFontFamily,
    setNewspaperMode,
    setTheme,
    setNotifications,
    setBriefingSettings,
    setAndroidAutoSettings,
    updateAIConfig,
    updateTTSConfig,
    applySyncedAIConfig,
    applySyncedTTSConfig,
    setAutoTranslate,
    setBackgroundPlayback,
    setBookmarkCollections,
    setSources,
    setSavedArticles,
    setProfile,
    setHighlights,
    setSmartFeeds,
    setMutedKeywords,
    setTrackedKeywords,
    setReadingQueueIds,
    setRadioFavorites,
    setReadingProgress,
    setAudioPositions,
    setRadioPlayCounts,
  });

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

    // Preserve reading position when refreshing while scrolled down on Home;
    // at the top (including initial load & pull-to-refresh) update immediately.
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
      checkForAlert(articles);
      setCachedLiveArticles(previous => controller.signal.aborted
        ? previous
        : mergeFeedArticles(previous, articles, latestRetention.current, now));
      setSavedArticles(previous => {
        if (controller.signal.aborted) return previous;
        const current = Object.values(previous);
        const hydrated = hydrateArticles(current, articles);
        return hydrated === current
          ? previous
          : Object.fromEntries(hydrated.map(article => [article.id, article]));
      });
      setReadArticles(previous => controller.signal.aborted ? previous : hydrateArticles(previous, articles));
    };

    const recordResults = (results: FeedResult[]) => {
      if (controller.signal.aborted || !results.length) return;
      if (results.some(result => !result.ok)) {
        recordDiagnostic('feed-failed');
      }
      const checkedAt = Date.now();
      setFeedHealth(previous => {
        const next = { ...previous };
        for (const result of results) {
          const source = activeSources.find(item => item.id === result.sourceId);
          if (!source) continue;
          const last = previous[source.id]?.url === source.url ? previous[source.id] : undefined;
          next[source.id] = {
            url: source.url, checkedAt, ok: result.ok, count: result.count,
            lastSuccess: result.ok ? checkedAt : last?.lastSuccess,
            consecutiveFailures: result.ok ? 0 : (last?.consecutiveFailures ?? 0) + 1,
          };
        }
        return next;
      });
    };

    const fetchBatch = async (batch: NewsSource[], rateLimitedRef: { current: boolean }) => {
      if (controller.signal.aborted || rateLimitedRef.current) return;
      const resp = await fetchWithRetry(
        '/api/feeds/fetch',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ feeds: batch, force }),
        },
        {
          timeoutMs: 12_000,
          maxRetries: 2,
          baseDelayMs: 400,
          signal: controller.signal,
        },
      );
      if (resp.status === 429) {
        rateLimitedRef.current = true;
        if (!controller.signal.aborted) setFeedRateLimited(true);
        return;
      }
      if (resp.ok) {
        anySuccess = true;
        const data = await resp.json();
        if (Array.isArray(data.articles)) applyArticles(data.articles);
        if (Array.isArray(data.feedStatuses)) recordResults(data.feedStatuses);
      }
    };

    try {
      if (Capacitor.isNativePlatform()) {
        const { fetchNativeFeeds } = await import('./lib/feeds/nativeFeed');
        await fetchNativeFeeds(activeSources, applyArticles, controller.signal, undefined, result => recordResults([result]));
        anySuccess = true;
        recordTransfer({ category: 'feed-direct', recipient: 'Direkter Abruf bei den Quellen (Android)', path: 'direct' });
      } else {
        const batches = planFeedBatches(activeSources);
        const rateLimitedRef = { current: false };
        if (batches.length > 0 && !controller.signal.aborted) {
          // Consume early pre-mount prefetch for the prioritized first batch when available.
          const prefetchedPromise = !force ? consumeInitialFeedPrefetch(batches[0]) : null;
          let handledFirstBatch = false;
          if (prefetchedPromise) {
            const prefetched = await prefetchedPromise;
            if (prefetched && !controller.signal.aborted) {
              handledFirstBatch = true;
              if (prefetched.rateLimited) {
                rateLimitedRef.current = true;
                setFeedRateLimited(true);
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
          recordTransfer({ category: 'feed', recipient: 'OpenNews-Server', path: 'server' });
        } else if (allowDirectFetch && activeSources.length > 0 && !controller.signal.aborted) {
          // Issue #274: Nur mit ausdrücklicher Bestätigung des Nutzers direkt laden –
          // sonst bleibt es leer, statt heimlich direkt bei den Quellen abzurufen.
          const { fetchNativeFeeds } = await import('./lib/feeds/nativeFeed');
          await fetchNativeFeeds(activeSources, applyArticles, controller.signal, undefined, result => recordResults([result]));
          anySuccess = true;
          recordTransfer({ category: 'feed-direct', recipient: 'Direkter Abruf bei den Quellen (vom Nutzer erlaubt)', path: 'direct' });
        }
      }
      if (anySuccess && !controller.signal.aborted) {
        setLastUpdatedAt(Date.now());
      }
    } catch {
      // Keep the last successful results when the connection drops.
    } finally {
      if (refresh.current === controller) {
        refresh.current = null;
        feedHasLoaded.current = true;
        setIsLoadingFeeds(false);
      }
    }
  }, [activeSources, activeTab, allowDirectFetch, cachedStorageReady, checkForAlert, setCachedLiveArticles, setFeedHealth, setReadArticles, setSavedArticles]);

  const fetchLatest = useRef(fetchLiveFeeds);
  useEffect(() => { fetchLatest.current = fetchLiveFeeds; }, [fetchLiveFeeds]);
  const activeSourceKey = useMemo(
    () => activeSources.map(source => source.id).sort().join(','),
    [activeSources],
  );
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
      void fetchLatest.current();
    }
  }, [cachedStorageReady, activeSourceKey, activeSources]);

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
    refresh.current?.abort();
    refresh.current = null;
    setIsLoadingFeeds(false);
  }, []);

  const mutedSourceIds = useMemo(
    () => new Set(preferences.mutedSourceIds ?? []),
    [preferences.mutedSourceIds],
  );

  const activeArticles = useMemo(() => {
    const activeIds = new Set(activeSources.map(source => source.id));
    const pruned = pruneFeedArticles(cachedLiveArticles, retention, feedClock)
      .filter(article => activeIds.has(article.sourceId) && !mutedSourceIds.has(article.sourceId));
    return filterMutedArticles(pruned, activeMutedRules, feedClock);
  }, [activeSources, cachedLiveArticles, feedClock, retention, activeMutedRules, mutedSourceIds]);

  const [mediaOrder, setMediaOrder] = useState<string[]>([]);
  useEffect(() => {
    if (activeTab !== 'media') {
      setMediaOrder(previous => previous.length ? [] : previous);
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

  const homeProfile = useMemo(() => {
    const topicWeights = { ...normalizedProfile.topicWeights };
    for (const topic of preferences.topics) topicWeights[topic] = (topicWeights[topic] ?? 0) + 4;
    return { ...normalizedProfile, topicWeights };
  }, [normalizedProfile, preferences.topics]);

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
    [homeSections.Heute]
  );
  useLayoutEffect(() => {
    latestHomeStories.current = homeSections[homeCategory];
  }, [homeSections, homeCategory]);
  const pendingNewCount = useMemo(() => {
    if (!readerFeedSnapshot || activeTab !== 'home') return 0;
    const shownIds = new Set(readerFeedSnapshot.map(story => story.lead.id));
    return homeSections[homeCategory].filter(story => !shownIds.has(story.lead.id)).length;
  }, [readerFeedSnapshot, activeTab, homeSections, homeCategory]);
  useEffect(() => {
    if (Capacitor.getPlatform() !== 'android' || !briefingSettings.enabled) return;
    const headline = homeSections.Heute[0]?.lead.title;
    if (headline) {
      void import('./lib/audio/dailyBriefing')
        .then(({ DailyBriefing }) => DailyBriefing.updateHeadline({ headline: headline.slice(0, 240) }))
        .catch(() => {});
    }
  }, [homeSections, briefingSettings.enabled]);

  useEffect(() => {
    if (Capacitor.getPlatform() !== 'android' || !onboarded) return;
    let active = true;
    let dispose: (() => void) | undefined;
    const show = () => {
      if (!active) return;
      const destination = { ...HOME_LOCATION, briefing: true };
      locationRef.current = destination;
      window.history.replaceState(null, '');
      window.history.pushState({ openNews: destination }, '');
      setHomeCategory('Heute');
      setLocation(destination);
    };
    void import('./lib/audio/dailyBriefing').then(async ({ DailyBriefing }) => {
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
  }, [onboarded]);

  // Prefetch ArticleReaderModal chunk on idle so the first article tap opens instantaneously
  useEffect(() => {
    if (!onboarded) return;
    const timer = window.setTimeout(() => {
      void import('./components/ArticleReaderModal').catch(() => {});
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [onboarded]);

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
    window.clearTimeout(mutedSourceTimerRef.current);
  }, []);

  // Gentle, data-saving background offline preloading (auto-offline pack when enabled, else 3-article budget)
  useEffect(() => {
    if (!onboarded || !cachedStorageReady || isLoadingFeeds || !homeSections.Heute.length) return;
    const controller = new AbortController();
    let idleId: number | undefined;
    const startPreload = () => {
      const allowedFullText = new Set(preferences.fullTextSourceIds ?? []);
      if (preferences.autoOfflinePreload && navigator.onLine) {
        const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
        if (connection?.saveData || connection?.effectiveType === '2g' || connection?.effectiveType === 'slow-2g') {
          return;
        }
        void downloadArticlesForOffline(allArticles, {
          maxCount: 15,
          manual: false,
          readIds: new Set(normalizedProfile.readIds),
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
      const todayLeads = homeSections.Heute.slice(0, 4).map(story => story.lead).filter(a => allowedFullText.has(a.sourceId));
      const prioritySaved = distinctArticles([
        ...readingQueueIds.map(id => savedArticles[id]).filter((a): a is NewsArticle => Boolean(a)),
        ...Object.values(savedArticles).slice(0, 3),
      ]).filter(a => allowedFullText.has(a.sourceId));
      if (!todayLeads.length && !prioritySaved.length) return;
      void import('./lib/reader/offlinePreload')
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
  }, [onboarded, cachedStorageReady, isLoadingFeeds, homeSections.Heute, readingQueueIds, savedArticles, preferences.fullTextSourceIds, preferences.autoOfflinePreload, allArticles, normalizedProfile.readIds, refreshOfflineLinks]);

  useEffect(() => {
    const platform = Capacitor.getPlatform();
    if (!cachedStorageReady || isLoadingFeeds || (platform !== 'android' && platform !== 'ios')) return;
    const bookmarkedSet = new Set(normalizedProfile.bookmarkedIds);
    const snapshot = (tab: HomeTab) => homeSections[tab].slice(0, platform === 'ios' ? 3 : 24).map(({ lead }) => ({
      ...lead, contentHtml: undefined, paragraphs: [], summary: lead.summary.slice(0, 400),
      ...(platform === 'android' && { widgetSaved: bookmarkedSet.has(lead.id) }),
    }));
    const feeds = platform === 'android'
      ? activeSources
        .filter(source => source.format !== 'podcast')
        .slice(0, 25)
        .map(source => ({
          id: source.id,
          name: source.name,
          url: source.url,
          category: source.category,
          accentColor: source.accentColor,
          shortCode: source.shortCode,
        }))
      : undefined;
    const mutedList = platform === 'android'
      ? activeMutedRules.map(rule => rule.keyword)
      : undefined;
    void import('./lib/platform/newsWidget').then(({ NewsWidget }) => NewsWidget.update({
      today: snapshot('Heute'), personal: snapshot('Für dich'), latest: snapshot('Neueste'),
      ...(platform === 'android' && { language: activeLanguage, theme, feeds, mutedKeywords: mutedList }),
    })).catch(() => {});
  }, [activeLanguage, activeMutedRules, activeSources, cachedStorageReady, homeSections, isLoadingFeeds, normalizedProfile.bookmarkedIds, theme]);

  const [androidAutoUsed, setAndroidAutoUsed] = useState(false);

  useEffect(() => {
    if (Capacitor.getPlatform() !== 'android') return;
    let active = true;
    void import('./lib/audio/androidAuto')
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
      void import('./lib/audio/androidAuto').then(({ buildAndroidAutoPayload, syncAndroidAuto }) =>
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

  const [sourcesInitialOnlyFailed, setSourcesInitialOnlyFailed] = useState(false);
  const [settingsExpandAdvanced, setSettingsExpandAdvanced] = useState(false);
  const openSettings = (sec: SettingsSectionTab = 'sources', opts?: { onlyFailed?: boolean; expandAdvanced?: boolean }) => {
    setSourcesInitialOnlyFailed(Boolean(opts?.onlyFailed));
    setSettingsExpandAdvanced(Boolean(opts?.expandAdvanced));
    navigate({ tab: 'settings', settings: sec });
  };

  const handleOpenArticle = (article: NewsArticle, contextList?: readonly NewsArticle[]) => {
    if (activeTab === 'home') {
      setReaderFeedSnapshot(previous => previous ?? homeSections[homeCategory]);
    }
    if (contextList && contextList.length > 0) {
      setReaderContextList([...contextList]);
    } else {
      setReaderContextList(previous => (
        previous.some(item => item.id === article.id)
          ? previous
          : homeSections[homeCategory].map(story => story.lead)
      ));
    }
    const alreadyInReader = locationRef.current.article !== null;
    navigate({ article }, { replace: alreadyInReader });
    const historyEntry = {
      ...article,
      contentHtml: undefined,
      summary: article.summary.slice(0, 800),
      paragraphs: article.paragraphs.slice(0, 4).map(paragraph => paragraph.slice(0, 450)),
    };
    setReadArticles(previous => [historyEntry, ...previous.filter(item => articleIdentity(item) !== articleIdentity(article))].slice(0, 60));
    setProfile((prev) => recordArticleRead(normalizeProfile(prev), article, sourcesById.get(article.sourceId)));
  };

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
          const isSaved = normalizedProfile.bookmarkedIds.includes(article.id);
          if (save !== isSaved) handleToggleBookmark(article);
        }
        handleOpenArticle(article);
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
    void import('./lib/platform/newsWidget').then(async ({ NewsWidget }) => {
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
          if (!normalizedProfile.bookmarkedIds.includes(fullArticle.id)) {
            handleToggleBookmark(fullArticle);
          }
        }
      }
      if (article?.title && (article.link || article.id)) {
        const matched = allArticles.find(a => a.id === article.id || (article.link && a.link === article.link));
        if (matched) {
          handleOpenArticle(matched);
        } else if (article.id && article.link) {
          handleOpenArticle({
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
    void import('./lib/platform/newsPush').then(async ({ NewsPush }) => {
      if (!active) return;
      const listener = await NewsPush.addListener('openNotification', (ev) => {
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

  // Listen for Service Worker notification click messages (Web breaking alerts)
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
    handleOpenArticle(match);
  }, [onboarded, pendingOpenArticleLink, allArticles, savedArticles]);

  const handleToggleBookmark = useCallback((article: NewsArticle) => {
    triggerHaptic('success');
    setSavedArticles(previous => (previous[article.id] ? previous : { ...previous, [article.id]: article }));
    setProfile((prev) => toggleArticleBookmark(normalizeProfile(prev), article, sourcesById.get(article.sourceId)));
  }, [setProfile, setSavedArticles, sourcesById]);

  const handleToggleLike = useCallback((article: NewsArticle) => {
    triggerHaptic('toggle');
    setSavedArticles(previous => (previous[article.id] ? previous : { ...previous, [article.id]: article }));
    setProfile((prev) => toggleArticleLike(normalizeProfile(prev), article, sourcesById.get(article.sourceId)));
  }, [setProfile, setSavedArticles, sourcesById]);

  const handleToggleDislike = useCallback((article: NewsArticle) => {
    triggerHaptic('warning');
    setProfile((prev) => toggleArticleDislike(normalizeProfile(prev), article, sourcesById.get(article.sourceId)));
    goBack();
  }, [setProfile, goBack, sourcesById]);

  const handleToggleRead = useCallback((article: NewsArticle) => {
    triggerHaptic('selection');
    setProfile(prev => {
      const normalized = normalizeProfile(prev);
      const isRead = normalized.readIds.includes(article.id);
      return {
        ...normalized,
        readIds: isRead
          ? normalized.readIds.filter(id => id !== article.id)
          : [article.id, ...normalized.readIds].slice(0, 600),
      };
    });
  }, [setProfile]);

  const handleMarkAllRead = useCallback((articleIds: string[]) => {
    if (!articleIds.length) return;
    setProfile(prev => {
      const normalized = normalizeProfile(prev);
      const existing = new Set(normalized.readIds);
      const additions = articleIds.filter(id => !existing.has(id));
      if (!additions.length) return normalized;
      return {
        ...normalized,
        readIds: [...additions, ...normalized.readIds].slice(0, 600),
      };
    });
  }, [setProfile]);

  const singleSourceRefreshRef = useRef<AbortController | null>(null);
  useEffect(() => () => {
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
        const { fetchNativeFeeds } = await import('./lib/feeds/nativeFeed');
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
            setFeedHealth(prev => {
              const last = prev[source.id]?.url === source.url ? prev[source.id] : undefined;
              return {
                ...prev,
                [source.id]: {
                  url: source.url,
                  checkedAt,
                  ok: result.ok,
                  count: result.count,
                  lastSuccess: result.ok ? checkedAt : last?.lastSuccess,
                  consecutiveFailures: result.ok ? 0 : (last?.consecutiveFailures ?? 0) + 1,
                },
              };
            });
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
      if (!resp.ok || controller.signal.aborted) return;
      const data = await resp.json();
      if (controller.signal.aborted) return;
      if (Array.isArray(data.articles) && data.articles.length) {
        setCachedLiveArticles(prev => mergeFeedArticles(prev, data.articles, latestRetention.current, Date.now()));
      }
      if (Array.isArray(data.feedStatuses)) {
        const status = data.feedStatuses.find((item: FeedResult) => item.sourceId === source.id);
        if (status) {
          setFeedHealth(prev => {
            const last = prev[source.id]?.url === source.url ? prev[source.id] : undefined;
            return {
              ...prev,
              [source.id]: {
                url: source.url,
                checkedAt,
                ok: status.ok,
                count: status.count,
                lastSuccess: status.ok ? checkedAt : last?.lastSuccess,
                consecutiveFailures: status.ok ? 0 : (last?.consecutiveFailures ?? 0) + 1,
              },
            };
          });
        }
      }
    } catch {
      // Keep existing feedHealth on transient network error or abort
    } finally {
      if (singleSourceRefreshRef.current === controller) {
        singleSourceRefreshRef.current = null;
      }
    }
  }, [setCachedLiveArticles, setFeedHealth]);

  const [undoDismiss, setUndoDismiss] = useState<{
    article: NewsArticle;
    previousProfile: PersonalizationProfile;
  } | null>(null);
  const undoTimerRef = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(undoTimerRef.current), []);

  const handleDismissLessLikeThis = useCallback((article: NewsArticle) => {
    window.clearTimeout(undoTimerRef.current);
    const snapshot = normalizeProfile(profile);
    setProfile(prev => dismissArticleLessLikeThis(normalizeProfile(prev), article, sourcesById.get(article.sourceId)));
    setReaderFeedSnapshot(prev => (prev ? prev.filter(story => story.lead.id !== article.id) : prev));
    setUndoDismiss({ article, previousProfile: snapshot });
    undoTimerRef.current = window.setTimeout(() => setUndoDismiss(null), 5200);
  }, [profile, setProfile, sourcesById]);

  const handleSkipClip = useCallback((article: NewsArticle) => {
    setProfile(prev => recordArticleSkip(normalizeProfile(prev), article, sourcesById.get(article.sourceId)));
  }, [setProfile, sourcesById]);

  const handleDismissStaleSource = useCallback((sourceId: string) => {
    setProfile(prev => dismissUnsubscribeSuggestion(normalizeProfile(prev), sourceId));
  }, [setProfile]);

  const applyTailoredSelection = useCallback((opts: {
    region: UserRegion;
    contentLanguages: AppLanguage[];
    preferredFormats: ContentFormat[];
    sourceIds: string[];
    radioFavoriteIds: string[];
    enablePodcastsFormat: boolean;
  }) => {
    const selectedSet = new Set(opts.sourceIds);
    setPreferences(prev => ({
      ...prev,
      region: opts.region,
      contentLanguages: opts.contentLanguages,
      preferredFormats: opts.preferredFormats,
    }));
    setSources(prev => prev.map(source => ({
      ...source,
      subscribed: source.isCustom ? source.subscribed : selectedSet.has(source.id),
    })));
    if (opts.radioFavoriteIds.length > 0) {
      setRadioFavorites(prev => (prev.length > 0 ? prev : opts.radioFavoriteIds));
    }
  }, [setPreferences, setSources, setRadioFavorites]);

  const handleCompleteTailoredOnboarding = useCallback((opts: {
    region: UserRegion;
    contentLanguages: AppLanguage[];
    preferredFormats: ContentFormat[];
    sourceIds: string[];
    radioFavoriteIds: string[];
    enablePodcastsFormat: boolean;
  }) => {
    applyTailoredSelection(opts);
    setOnboarded(true);
  }, [applyTailoredSelection, setOnboarded]);

  const handleApplyTailoredSetup = useCallback((opts: {
    region: UserRegion;
    contentLanguages: AppLanguage[];
    preferredFormats: ContentFormat[];
  }) => {
    void import('./lib/audio/radioCatalog').then(({ RADIO_STATIONS }) => {
      const rec = buildOnboardingRecommendations({
        region: opts.region,
        contentLanguages: opts.contentLanguages,
        preferredFormats: opts.preferredFormats,
        sources,
        radioStations: RADIO_STATIONS,
      });
      applyTailoredSelection({
        ...opts,
        sourceIds: rec.sourceIds,
        radioFavoriteIds: rec.radioFavoriteIds,
        enablePodcastsFormat: rec.enablePodcastsFormat,
      });
    });
  }, [sources, applyTailoredSelection]);

  const handleLoadDefaultFeed = useCallback(() => {
    const detected = detectUserRegionAndLanguages();
    handleApplyTailoredSetup({
      region: preferences.region ?? detected.region,
      contentLanguages: effectiveContentLanguages,
      preferredFormats: effectivePreferredFormats,
    });
  }, [preferences.region, effectiveContentLanguages, effectivePreferredFormats, handleApplyTailoredSetup]);

  const handleUndoDismiss = useCallback(() => {
    if (!undoDismiss) return;
    window.clearTimeout(undoTimerRef.current);
    const restored = undoDismiss.previousProfile;
    setProfile(restored);
    setReaderFeedSnapshot(null);
    setUndoDismiss(null);
  }, [undoDismiss, setProfile]);

  const handleSaveSmartFeed = useCallback((feed: SmartFeed) => {
    setSmartFeeds(previous => {
      const list = sanitizeSmartFeeds(previous);
      const exists = list.some(item => item.id === feed.id);
      return exists ? list.map(item => (item.id === feed.id ? feed : item)) : [feed, ...list];
    });
  }, [setSmartFeeds]);

  const handleDeleteSmartFeed = useCallback((id: string) => {
    setSmartFeeds(previous => sanitizeSmartFeeds(previous).filter(item => item.id !== id));
    setActiveSmartFeedId(current => (current === id ? null : current));
  }, [setSmartFeeds]);

  const handleCreateBookmarkFolder = useCallback((name: string) => {
    setBookmarkCollections(previous => createBookmarkFolder(sanitizeBookmarkCollections(previous), name).state);
  }, [setBookmarkCollections]);

  const handleDeleteBookmarkFolder = useCallback((folderId: string) => {
    setBookmarkCollections(previous => deleteBookmarkFolder(sanitizeBookmarkCollections(previous), folderId));
  }, [setBookmarkCollections]);

  const handleSetBookmarkFolder = useCallback((articleId: string, folderId: string | undefined) => {
    setBookmarkCollections(previous => setArticleBookmarkFolder(sanitizeBookmarkCollections(previous), articleId, folderId));
  }, [setBookmarkCollections]);

  const handleAddBookmarkTag = useCallback((articleId: string, tag: string) => {
    setBookmarkCollections(previous => addArticleBookmarkTag(sanitizeBookmarkCollections(previous), articleId, tag));
  }, [setBookmarkCollections]);

  const handleRemoveBookmarkTag = useCallback((articleId: string, tag: string) => {
    setBookmarkCollections(previous => removeArticleBookmarkTag(sanitizeBookmarkCollections(previous), articleId, tag));
  }, [setBookmarkCollections]);

  const handleMuteSource = useCallback((sourceId: string, sourceName: string) => {
    triggerHaptic('warning');
    window.clearTimeout(mutedSourceTimerRef.current);
    setPreferences(previous => {
      const current = previous.mutedSourceIds ?? [];
      if (current.includes(sourceId)) return previous;
      return { ...previous, mutedSourceIds: [...current, sourceId] };
    });
    setReaderFeedSnapshot(null);
    setMutedSourceToast({ sourceId, sourceName });
    mutedSourceTimerRef.current = window.setTimeout(() => setMutedSourceToast(null), 6000);
  }, [setPreferences]);

  const handleUndoMuteSource = useCallback(() => {
    if (!mutedSourceToast) return;
    window.clearTimeout(mutedSourceTimerRef.current);
    const { sourceId } = mutedSourceToast;
    setPreferences(previous => ({
      ...previous,
      mutedSourceIds: (previous.mutedSourceIds ?? []).filter(id => id !== sourceId),
    }));
    setReaderFeedSnapshot(null);
    setMutedSourceToast(null);
  }, [mutedSourceToast, setPreferences]);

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
        readIds: new Set(normalizedProfile.readIds),
        fullTextSourceIds: new Set(preferences.fullTextSourceIds ?? []),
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
  }, [allArticles, normalizedProfile.readIds, preferences.fullTextSourceIds, offlineLinks, t]);

  const handleCancelOfflinePack = useCallback(() => {
    offlinePackAbortRef.current?.abort();
    offlinePackAbortRef.current = null;
    setOfflinePackProgress(null);
  }, []);

  const handleToggleQueue = useCallback((article: NewsArticle) => {
    triggerHaptic('success');
    setSavedArticles(saved => (saved[article.id] ? saved : { ...saved, [article.id]: article }));
    setReadingQueueIds(prev => (prev.includes(article.id) ? prev.filter(id => id !== article.id) : [...prev, article.id]));
  }, [setReadingQueueIds, setSavedArticles]);

  const handleMoveQueueItem = useCallback((articleId: string, direction: 'up' | 'down') => {
    setReadingQueueIds(prev => {
      const idx = prev.indexOf(articleId);
      if (idx < 0) return prev;
      const target = direction === 'up' ? idx - 1 : idx + 1;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  }, [setReadingQueueIds]);

  const handleUpdateHighlightNote = useCallback((id: string, note: string) => {
    const cleaned = note.trim();
    setHighlights(prev =>
      prev.map(item => (item.id === id ? { ...item, note: cleaned || undefined } : item)),
    );
  }, [setHighlights]);

  const handleAddHighlight = (article: NewsArticle, quote: string) => {
    const trimmed = quote.trim();
    if (trimmed.length < 8) return;
    setHighlights(prev => {
      if (prev.some(item => item.articleId === article.id && item.quote === trimmed)) return prev;
      const entry: ArticleHighlight = {
        id: `${article.id}-${Date.now()}`,
        articleId: article.id,
        articleTitle: article.title,
        articleLink: article.link,
        sourceName: article.sourceName,
        quote: trimmed,
        createdAt: new Date().toISOString(),
      };
      return [entry, ...prev].slice(0, 120);
    });
  };

  const handleAddMuteKeyword = (keyword: string, duration: MuteDuration) => {
    const rule = createMuteRule(keyword, duration);
    if (!rule) return;
    setMutedKeywords(prev => {
      const cleaned = pruneExpiredMutes(prev);
      if (cleaned.some(item => item.keyword.toLowerCase() === rule.keyword.toLowerCase())) return cleaned;
      return [rule, ...cleaned];
    });
  };

  const handleRemoveMuteKeyword = (id: string) => {
    setMutedKeywords(prev => prev.filter(item => item.id !== id));
  };

  const handleAddTrackedKeyword = (keyword: string) => {
    const cleaned = keyword.trim();
    if (cleaned.length < 2) return;
    setTrackedKeywords(prev => (prev.some(k => k.toLowerCase() === cleaned.toLowerCase()) ? prev : [cleaned, ...prev].slice(0, 15)));
  };

  const handleRemoveTrackedKeyword = (keyword: string) => {
    setTrackedKeywords(prev => prev.filter(k => k !== keyword));
  };

  const [audioToggleSignal, setAudioToggleSignal] = useState(0);

  const handlePlayPersistentAudio = (
    article: NewsArticle,
    media: PlayableMedia,
    queue?: ActiveAudioTrack[],
  ) => {
    if (activeAudio?.media.url === media.url) {
      setAudioToggleSignal(n => n + 1);
      return;
    }
    setBriefingStopSignal(n => n + 1);
    setAudioQueue(queue ?? []);
    setActiveAudio({ article, media });
    const src = sourcesById.get(article.sourceId);
    setProfile(prev => recordFormatInteraction(normalizeProfile(prev), 'audio', 0.8, { region: src?.region, sourceId: article.sourceId }));
  };

  const handlePlayRadioStation = useCallback((track: ActiveAudioTrack) => {
    if (activeAudio?.media.url === track.media.url) {
      setAudioToggleSignal(n => n + 1);
      return;
    }
    setBriefingStopSignal(n => n + 1);
    setAudioQueue([]);
    setActiveAudio(track);
    if (track.radioStation) {
      const stationId = track.radioStation.id;
      const stationRegion = track.radioStation.region;
      setRadioPlayCounts(previous => recordRadioPlay(previous, stationId));
      setProfile(prev => recordFormatInteraction(normalizeProfile(prev), 'radio', 0.8, { region: stationRegion }));
    }
  }, [activeAudio?.media.url, setRadioPlayCounts, setProfile]);

  const handleToggleRadioFavorite = useCallback((stationId: string) => {
    setRadioFavorites(prev => (
      prev.includes(stationId) ? prev.filter(id => id !== stationId) : [stationId, ...prev]
    ));
  }, [setRadioFavorites]);

  const handleNextAudioTrack = useCallback(() => {
    const current = audioQueueRef.current;
    if (current.length === 0) return;
    const [next, ...rest] = current;
    setActiveAudio(next);
    setAudioQueue(rest);
  }, []);

  const handlePlayQueuedTrack = useCallback((index: number) => {
    const current = audioQueueRef.current;
    const chosen = current[index];
    if (!chosen) return;
    setActiveAudio(chosen);
    setAudioQueue(current.slice(index + 1));
  }, []);

  const handleRemoveQueuedTrack = useCallback((index: number) => {
    setAudioQueue(previous => previous.filter((_, i) => i !== index));
  }, []);

  const handleClearAudioQueue = useCallback(() => {
    setAudioQueue([]);
  }, []);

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

  const handleRecordReadingDuration = useCallback(
    (article: NewsArticle, seconds: number) => {
      setProfile((prev) => recordReadingDuration(normalizeProfile(prev), article, seconds, sourcesById.get(article.sourceId)));
    },
    [setProfile, sourcesById]
  );

  const [backupStatus, setBackupStatus] = useState('');
  const [backupPassphrase, setBackupPassphrase] = useState('');
  const exportBackup = async () => {
    try {
      const { createDeviceBackup } = await import('./lib/storage/deviceBackup');
      const { apiKey: _exportAiKey, ...aiSettings } = aiConfig;
      const { apiKey: _exportTtsKey, ...ttsSettings } = ttsConfig;
      const savedSpeed = Number(safeStorageGetRaw('opennews_audio_speed'));
      const plainBackup = createDeviceBackup(sources, normalizedProfile, savedArticles, {
        highlights,
        readingQueueIds,
        mutedKeywords,
        trackedKeywords,
        preferences,
        radioFavorites,
        readingProgress,
        audioPositions,
        smartFeeds,
        bookmarkCollections,
        readerSettings: { fontFamily, newspaperMode },
        theme,
        onboarded,
        autoTranslate,
        backgroundPlayback,
        audioSpeed: Number.isFinite(savedSpeed) ? savedSpeed : undefined,
        notifications,
        briefing: briefingSettings,
        androidAuto: androidAutoSettings,
        radioPlayCounts,
        aiSettings,
        ttsSettings,
        readArticles,
      });
      // Optional (Issue #274): Backup mit Passphrase verschlüsseln, wenn der Nutzer eine eingegeben hat
      let backup = plainBackup;
      let filename = 'opennews-sicherung.json';
      if (backupPassphrase) {
        const { encryptBackupText } = await import('./lib/storage/backupCrypto');
        backup = await encryptBackupText(plainBackup, backupPassphrase);
        filename = 'opennews-sicherung-verschluesselt.json';
      }
      const url = URL.createObjectURL(new Blob([backup], { type: 'application/json' }));
      const download = document.createElement('a');
      download.href = url;
      download.download = filename;
      download.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setBackupStatus(error instanceof Error ? error.message : t('backupImportError'));
    }
  };
  const importBackup = async (file: File) => {
    try {
      const { parseDeviceBackup, applyImportedSourceStates } = await import('./lib/storage/deviceBackup');
      const { isEncryptedBackupText, decryptBackupText } = await import('./lib/storage/backupCrypto');
      const rawText = await file.text();
      let backupText = rawText;
      if (isEncryptedBackupText(rawText)) {
        backupText = await decryptBackupText(rawText, backupPassphrase);
      } else if (file.size > 5_000_000) {
        throw new Error('Die Profil-Datei ist größer als 5 MB. Bitte eine kleinere OpenNews-Sicherung wählen.');
      }
      // Erst vollständig prüfen – bei einem Fehler ändert sich nichts auf diesem Gerät
      const backup = parseDeviceBackup(backupText);
      if (backup.version === 3 && backup.sourceStates.length) {
        setSources(previous => applyImportedSourceStates(previous, backup));
      } else {
        setSources(previous => mergeImportedSources(previous, backup.sources));
      }
      setProfile(previous => {
        const mergeWeights = (cur: Record<string, number>, inc: Record<string, number>) => {
          const out = { ...cur };
          for (const [k, v] of Object.entries(inc)) out[k] = out[k] !== undefined ? Math.max(out[k], v) : v;
          return out;
        };
        const bookmarks = [...new Set([...previous.bookmarkedIds, ...backup.profile.bookmarkedIds])];
        const disliked = [...new Set([...previous.dislikedIds, ...backup.profile.dislikedIds])];
        const liked = [...new Set([...previous.likedIds, ...backup.profile.likedIds])].filter(id => !disliked.includes(id));
        const readIds = [...new Set([...previous.readIds, ...backup.profile.readIds])].slice(0, 600);
        return {
          ...previous,
          bookmarkedIds: bookmarks,
          dislikedIds: disliked,
          likedIds: liked,
          readIds,
          topicWeights: mergeWeights(previous.topicWeights, backup.profile.topicWeights),
          sourceWeights: mergeWeights(previous.sourceWeights, backup.profile.sourceWeights),
          keywordWeights: mergeWeights(previous.keywordWeights, backup.profile.keywordWeights),
          formatWeights: mergeWeights(previous.formatWeights ?? {}, backup.profile.formatWeights ?? {}),
          regionWeights: mergeWeights(previous.regionWeights ?? {}, backup.profile.regionWeights ?? {}),
          sourceLastOpenedAt: mergeWeights(previous.sourceLastOpenedAt ?? {}, backup.profile.sourceLastOpenedAt ?? {}),
          sourceFirstSeenAt: { ...(backup.profile.sourceFirstSeenAt ?? {}), ...(previous.sourceFirstSeenAt ?? {}) },
          dismissedUnsubscribeIds: [...new Set([...(previous.dismissedUnsubscribeIds ?? []), ...(backup.profile.dismissedUnsubscribeIds ?? [])])],
          readingSecondsByTopic: mergeWeights(previous.readingSecondsByTopic, backup.profile.readingSecondsByTopic),
          readingSecondsBySource: mergeWeights(previous.readingSecondsBySource, backup.profile.readingSecondsBySource),
          totalReadingSeconds: Math.max(previous.totalReadingSeconds, backup.profile.totalReadingSeconds),
        };
      });
      setSavedArticles(previous => ({ ...previous, ...Object.fromEntries(backup.bookmarks.map(article => [article.id, article])) }));
      if (backup.highlights.length) {
        setHighlights(previous => {
          const existing = new Set(previous.map(h => h.id));
          return [...previous, ...backup.highlights.filter(h => !existing.has(h.id))];
        });
      }
      if (backup.readingQueueIds.length) {
        setReadingQueueIds(previous => [...new Set([...previous, ...backup.readingQueueIds])]);
      }
      if (backup.mutedKeywords.length) {
        setMutedKeywords(previous => {
          const existing = new Set(previous.map(m => m.id));
          return [...previous, ...backup.mutedKeywords.filter(m => !existing.has(m.id))];
        });
      }
      if (backup.trackedKeywords.length) {
        setTrackedKeywords(previous => [...new Set([...previous, ...backup.trackedKeywords])]);
      }
      if (backup.preferences) {
        const importedPrefs = backup.preferences;
        setPreferences(previous => ({
          ...importedPrefs,
          fullTextSourceIds: [...new Set([...(previous.fullTextSourceIds ?? []), ...(importedPrefs.fullTextSourceIds ?? [])])],
          mutedSourceIds: [...new Set([...(previous.mutedSourceIds ?? []), ...(importedPrefs.mutedSourceIds ?? [])])],
        }));
      }
      if (backup.radioFavorites.length) {
        setRadioFavorites(previous => [...new Set([...previous, ...backup.radioFavorites])]);
      }
      if (Object.keys(backup.readingProgress).length) {
        setReadingProgress(previous => ({ ...previous, ...backup.readingProgress }));
      }
      if (Object.keys(backup.audioPositions).length) {
        setAudioPositions(previous => ({ ...previous, ...backup.audioPositions }));
      }
      if (backup.smartFeeds.length) {
        setSmartFeeds(previous => {
          const existing = sanitizeSmartFeeds(previous);
          const ids = new Set(existing.map(item => item.id));
          return [...existing, ...backup.smartFeeds.filter(item => !ids.has(item.id))];
        });
      }
      if (backup.bookmarkCollections) {
        const imported = backup.bookmarkCollections;
        setBookmarkCollections(previous => {
          const cur = sanitizeBookmarkCollections(previous);
          const existingIds = new Set(cur.folders.map(f => f.id));
          return sanitizeBookmarkCollections({
            folders: [...cur.folders, ...imported.folders.filter(f => !existingIds.has(f.id))],
            items: { ...imported.items, ...cur.items },
          });
        });
      }
      // --- v3-Zusatzbereiche: Reader, Design, Benachrichtigungen, KI/Vorlesen, Verlauf ---
      if (backup.readerSettings) {
        setFontFamily(backup.readerSettings.fontFamily);
        setNewspaperMode(backup.readerSettings.newspaperMode);
      }
      if (backup.theme) setTheme(backup.theme);
      if (backup.autoTranslate !== undefined) setAutoTranslate(backup.autoTranslate);
      if (backup.backgroundPlayback !== undefined) setBackgroundPlayback(backup.backgroundPlayback);
      if (backup.audioSpeed !== undefined) {
        safeStorageSetRaw('opennews_audio_speed', String(backup.audioSpeed));
        window.dispatchEvent(new CustomEvent('opennews:audio-speed'));
      }
      if (backup.notifications) setNotifications(backup.notifications);
      if (backup.briefing) setBriefingSettings(backup.briefing);
      if (backup.androidAuto) setAndroidAutoSettings(backup.androidAuto);
      if (Object.keys(backup.radioPlayCounts).length) {
        setRadioPlayCounts(previous => {
          const next = { ...previous };
          for (const [station, count] of Object.entries(backup.radioPlayCounts)) {
            next[station] = Math.max(next[station] ?? 0, count);
          }
          return next;
        });
      }
      // KI-/Vorlese-Einstellungen ohne Schlüssel übernehmen – ein vorhandener Schlüssel auf diesem Gerät bleibt erhalten
      if (backup.aiSettings) applySyncedAIConfig(backup.aiSettings);
      if (backup.ttsSettings) applySyncedTTSConfig(backup.ttsSettings);
      if (backup.readArticles.length) {
        setReadArticles(previous => {
          const known = new Set(previous.map(article => article.id));
          const merged = [...previous];
          for (const article of backup.readArticles) {
            if (!known.has(article.id)) merged.push(article);
          }
          return merged.slice(0, 400);
        });
      }
      // Importiertes Profil gilt als „schon eingerichtet" – kein Onboarding auf dem neuen Gerät
      setOnboarded(true);
      setBackupStatus(t('backupImported'));
    } catch (error) {
      const message = error instanceof Error && /Passphrase|MB|Format|JSON|Profil|Ungültig|verschlüsselt|größer/i.test(error.message)
        ? error.message
        : t('backupImportError');
      setBackupStatus(message);
    }
  };

  const openProfile = (page: ProfilePage = 'profile', opts?: { expandAdvanced?: boolean }) => {
    setSettingsExpandAdvanced(Boolean(opts?.expandAdvanced));
    navigate({ tab: 'profile', profile: page });
  };
  const openSaved = (page: 'bookmarks' | 'history') => {
    navigate({ tab: 'saved', saved: page });
  };

  const reducedMotion = preferences.motion === 'reduced' || osReducedMotion;
  const scrollToTop = () => window.scrollTo({ top: 0, behavior: reducedMotion ? 'instant' : 'smooth' });

  // Tab content transition (#280): the dock gesture itself is unchanged; only
  // the commit (release / tap / keyboard) records how the switch happened so
  // the incoming view can glide in from the travel direction.
  const pendingTabMotionRef = useRef<{ via: TabTransitionVia; fromIndex: number } | null>(null);
  const dockIndexForTab = (tab: string) => (
    tab === 'home' ? 0
    : tab === 'discover' ? 1
    : tab === 'media' && !preferences.hideMedia ? 2
    : preferences.hideMedia ? 2 : 3
  );
  const beginTabMotion = (via: TabTransitionVia, toTab: string) => {
    const fromIndex = dockIndexForTab(activeTab);
    pendingTabMotionRef.current = { via, fromIndex };
    const motion = resolveTabTransition({ fromIndex, toIndex: dockIndexForTab(toTab), via, reducedMotion });
    const root = document.documentElement;
    if (motion.animate && motion.direction !== 0) {
      root.dataset.tabDirection = String(motion.direction);
      root.dataset.tabVia = via;
    } else {
      delete root.dataset.tabDirection;
      delete root.dataset.tabVia;
    }
  };
  const handleApplyPending = () => {
    setReaderFeedSnapshot(null);
    scrollToTop();
  };

  const navItems = [
    {
      id: 'home',
      label: t('navHome'),
      shortLabel: t('navHome'),
      icon: Home,
      action: (meta?: DockActionMeta) => {
        if (activeTab === 'home') { scrollToTop(); return; }
        beginTabMotion(resolveTabTransitionVia(meta), 'home');
        triggerHaptic('selection');
        navigate({ tab: 'home' });
      },
    },
    {
      id: 'discover',
      label: t('navDiscover'),
      shortLabel: t('navDiscover'),
      icon: Compass,
      action: (meta?: DockActionMeta) => {
        if (activeTab === 'discover') { scrollToTop(); return; }
        beginTabMotion(resolveTabTransitionVia(meta), 'discover');
        triggerHaptic('selection');
        navigate({ tab: 'discover' });
      },
    },
    ...(preferences.hideMedia ? [] : [{
      id: 'media' as const,
      label: t('navMedia'),
      shortLabel: t('navMediaShort'),
      icon: Clapperboard,
      action: (meta?: DockActionMeta) => {
        if (activeTab === 'media') { scrollToTop(); return; }
        beginTabMotion(resolveTabTransitionVia(meta), 'media');
        triggerHaptic('selection');
        navigate({ tab: 'media' });
      },
    }]),
    {
      id: 'profile',
      label: t('navProfile'),
      shortLabel: t('navProfile'),
      icon: User,
      action: (meta?: DockActionMeta) => {
        if (activeTab === 'profile' && profilePage === 'profile') { scrollToTop(); return; }
        beginTabMotion(resolveTabTransitionVia(meta), 'profile');
        triggerHaptic('selection');
        openProfile();
      },
    },
  ] as const;

  useEffect(() => {
    if (preferences.hideMedia && activeTab === 'media') {
      navigate({ tab: 'home' });
    }
  }, [preferences.hideMedia, activeTab, navigate]);

  const navIsActive = (id: string) => activeTab === id || (id === 'profile' && ['settings', 'saved'].includes(activeTab));
  const activeNavIndex = Math.max(0, navItems.findIndex(item => navIsActive(item.id)));

  // Freeze the resolved motion per tab switch so re-renders during the
  // animation cannot cancel it halfway (same render-ref pattern as above).
  const tabMotionSnapshotRef = useRef<{ key: string; motion: TabTransitionMotion }>({
    key: `${activeTab}:${activeNavIndex}`,
    motion: { direction: 0, animate: false, durationMs: 0, enterXPx: 0 },
  });
  const prevTabNavRef = useRef<{ tab: string; navIndex: number }>({ tab: activeTab, navIndex: activeNavIndex });
  const tabMotionKey = `${activeTab}:${activeNavIndex}`;
  if (tabMotionSnapshotRef.current.key !== tabMotionKey) {
    const pending = pendingTabMotionRef.current;
    tabMotionSnapshotRef.current = {
      key: tabMotionKey,
      motion: resolveTabTransition({
        fromIndex: pending?.fromIndex ?? prevTabNavRef.current.navIndex,
        toIndex: activeNavIndex,
        via: pending?.via ?? 'tap',
        reducedMotion,
      }),
    };
  }
  const tabMotion = tabMotionSnapshotRef.current.motion;
  useLayoutEffect(() => {
    prevTabNavRef.current = { tab: activeTab, navIndex: activeNavIndex };
    pendingTabMotionRef.current = null;
    if (!document.documentElement.dataset.tabDirection) return;
    const timer = window.setTimeout(() => {
      delete document.documentElement.dataset.tabDirection;
      delete document.documentElement.dataset.tabVia;
    }, 350);
    return () => window.clearTimeout(timer);
  }, [activeTab, activeNavIndex]);
  const appearance = { theme, onTheme: setTheme, preferences, onPreferences: updatePreferences };
  const profileStats = useMemo(() => ({
    sources: activeSources.length,
    saved: Object.keys(savedArticles).length,
    read: readArticles.length,
  }), [activeSources.length, savedArticles, readArticles.length]);

  const failedSubscribedCount = useMemo(
    () =>
      activeSources.reduce((count, src) => {
        const health = feedHealth[src.id];
        return count + (health && health.url === src.url && !health.ok ? 1 : 0);
      }, 0),
    [activeSources, feedHealth],
  );

  const hasFloatingPlayer = Boolean(activeAudio) || (briefingActive && !location.briefing && !activeArticle);
  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false);
  const [shortcutsClosing, setShortcutsClosing] = useState(false);
  const shortcutsCloseTimerRef = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(shortcutsCloseTimerRef.current), []);
  const closeShortcutsHelp = useCallback(() => {
    if (!showShortcutsHelp || shortcutsClosing) return;
    if (reducedMotion) {
      setShowShortcutsHelp(false);
      return;
    }
    setShortcutsClosing(true);
    shortcutsCloseTimerRef.current = window.setTimeout(() => {
      setShowShortcutsHelp(false);
      setShortcutsClosing(false);
    }, 180);
  }, [showShortcutsHelp, shortcutsClosing, reducedMotion]);
  const [pendingSearchFocus, setPendingSearchFocus] = useState(0);

  const openQuickSearch = useCallback(() => {
    setShowShortcutsHelp(false);
    setShortcutsClosing(false);
    navigate({ tab: 'discover' });
    setPendingSearchFocus(n => n + 1);
  }, [navigate]);

  useEffect(() => {
    if (activeTab !== 'discover' || pendingSearchFocus === 0) return;
    let cancelled = false;
    const focusSearch = () => {
      if (cancelled) return;
      const input = document.getElementById('discover-search-input') as HTMLInputElement | null;
      if (input) {
        input.focus();
        input.select();
      }
    };
    const raf = window.requestAnimationFrame(focusSearch);
    const timer = window.setTimeout(focusSearch, 120);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [activeTab, pendingSearchFocus]);

  useEffect(() => {
    if (!onboarded || activeArticle || location.briefing) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && showShortcutsHelp) {
        event.preventDefault();
        closeShortcutsHelp();
        return;
      }
      if (!shouldHandleGlobalShortcut(event)) return;
      if (event.key === '/' || (event.key === 'k' && (event.metaKey || event.ctrlKey))) {
        event.preventDefault();
        openQuickSearch();
      } else if (event.key === '?') {
        event.preventDefault();
        if (showShortcutsHelp) closeShortcutsHelp();
        else setShowShortcutsHelp(true);
      } else if (event.key === 'r' && activeTab === 'home' && !showShortcutsHelp) {
        event.preventDefault();
        void fetchLatest.current(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onboarded, activeArticle, location.briefing, showShortcutsHelp, activeTab, openQuickSearch, closeShortcutsHelp]);

  return (
    <I18nProvider lang={activeLanguage}>
    <div ref={canvasRef} className={`opennews-canvas ${hasFloatingPlayer ? 'has-mini-player' : ''}`}
      data-cards={preferences.compactMode ? 'compact' : 'balanced'} data-scale={preferences.textScale}
      data-feed-images={!preferences.compactMode}>
      {!onboarded ? <ErrorBoundary inline><Suspense fallback={<ViewStatus title={t('loadingView')} />}><Onboarding
        {...appearance}
        sources={sources}
        onToggleSource={toggleSubscribe}
        onSetSourceSubscriptions={setSourceSubscriptions}
        onApplyStarterPack={applyStarterPack}
        onCompleteTailored={handleCompleteTailoredOnboarding}
        onFinish={() => {
          if (!sources.some(source => source.subscribed)) {
            handleLoadDefaultFeed();
          }
          setOnboarded(true);
        }}
        onConfigure={() => {
          setOnboarded(true);
          openProfile('preferences');
        }}
      /></Suspense></ErrorBoundary> : <>
      <a href="#main-content" className="skip-link">
        {activeLanguage === 'de' ? 'Zum Inhalt springen' : 'Skip to content'}
      </a>
      <OfflineIndicator />
      <PWAUpdateBanner />

      {/* In-App Breaking Notification Banner */}
      {alertBanner && (
          <div
            key={alertBanner.title}
            role="status"
            className="motion-banner-in liquid-glass-dock fixed left-1/2 z-[60] flex w-[92%] max-w-md -translate-x-1/2 items-center gap-3 rounded-2xl p-3.5 shadow-xl"
            style={{ top: 'max(1rem, env(safe-area-inset-top))' }}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--accent-ink)]">
              <Bell className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold text-[var(--accent)]">{alertBanner.source}</p>
              <p className="truncate text-xs font-semibold text-[var(--ink)]">
                {alertBanner.title}
              </p>
            </div>
          </div>
      )}

      <header className="app-header hidden md:block" inert={activeArticle ? true : undefined}>
        <div className="app-header-inner">
          <button type="button" className="brand" onClick={() => (activeTab === 'home' ? scrollToTop() : navigate({ tab: 'home' }))}>
            <img src={`${import.meta.env.BASE_URL}logo.png`} alt="" width={32} height={32} decoding="async" /> OpenNews
          </button>
          <nav aria-label={t('navMainAria')} className="hidden items-center gap-1.5 md:flex">
            {navItems.map(item => {
              const active = activeTab === item.id || (item.id === 'profile' && activeTab === 'settings');
              return (
                <button
                  key={item.id}
                  type="button"
                  className="desktop-nav-link"
                  onClick={() => item.action()}
                  aria-current={active ? 'page' : undefined}
                >
                  {item.label}
                  {active && <span className="desktop-nav-underline" />}
                </button>
              );
            })}
            <button
              type="button"
              className="desktop-nav-link"
              aria-label={t('navSavedAria')}
              onClick={() => openSaved('bookmarks')}
              aria-current={activeTab === 'saved' ? 'page' : undefined}
            >
              {t('profileSaved')}
              {activeTab === 'saved' && <span className="desktop-nav-underline" />}
            </button>
          </nav>
          <div className="hidden items-center gap-1.5 md:flex">
            <button
              type="button"
              onClick={openQuickSearch}
              aria-label={`${t('headerSearchBtn')} (/)`}
              title={`${t('headerSearchBtn')} (/)`}
              className="choice-pill inline-flex min-h-11 items-center gap-2 px-3.5 py-1 text-xs"
            >
              <Search size={14} aria-hidden="true" />
              <span>{t('headerSearchBtn')}</span>
              <kbd className="rounded bg-[var(--control)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--muted)]">/</kbd>
            </button>
            <button
              type="button"
              onClick={() => (showShortcutsHelp ? closeShortcutsHelp() : setShowShortcutsHelp(true))}
              aria-label={`${t('shortcutsTitle')} (?)`}
              title={`${t('shortcutsTitle')} (?)`}
              aria-haspopup="dialog"
              className="tactile-press grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
            >
              <Keyboard size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="app-content" inert={activeArticle ? true : undefined}>
        {(cachedStorageFailed || savedStorageFailed || historyStorageFailed) && (
          <p className="px-5 py-3 text-sm" role="status">
            {t('storageFailedBanner')}
          </p>
        )}
        {feedRateLimited && (
          <p className="settings-group mb-4 px-4 py-3 text-sm" role="status">
            {t('rateLimitBanner')}
          </p>
        )}
        <div
          key={activeTab}
          className={`tab-transition-content${tabMotion.animate ? ' tab-transition-enter' : ''}`}
          data-tab-direction={tabMotion.animate ? String(tabMotion.direction) : undefined}
          style={tabMotion.animate ? {
            '--tab-enter-x': `${tabMotion.enterXPx}px`,
            '--tab-enter-duration': `${tabMotion.durationMs}ms`,
          } as CSSProperties : undefined}
        >
        {activeTab === 'home' && (
          <ErrorBoundary inline resetKey={`home:${homeCategory}`}>
            <HomeView
              stories={readerFeedSnapshot ?? homeSections[homeCategory]}
              hasActiveSources={activeSources.length > 0}
              onOpenBriefing={() => navigate({ briefing: true })}
              briefingPlaying={briefingActive}
              showHero={!preferences.compactMode}
              selectedCategory={homeCategory}
              onSelectCategory={handleSelectHomeCategory}
              profile={normalizedProfile}
              readingQueueIds={readingQueueIds}
              readingProgress={readingProgress}
              isLoading={isLoadingFeeds || (!cachedStorageReady && activeSources.length > 0)}
              lastUpdatedAt={lastUpdatedAt}
              pendingNewCount={pendingNewCount}
              onApplyPending={handleApplyPending}
              onRefresh={fetchLiveFeeds}
              onOpenSources={() => openSettings('sources')}
              onOpenDiscover={() => navigate({ tab: 'discover' })}
              onApplyStarterPack={sourceIds => setSourceSubscriptions(sourceIds, true)}
              onOpenArticle={handleOpenArticle}
              onToggleBookmark={handleToggleBookmark}
              onToggleLike={handleToggleLike}
              onToggleQueue={handleToggleQueue}
              onToggleRead={handleToggleRead}
              onMarkAllRead={handleMarkAllRead}
              failedSourceCount={failedSubscribedCount}
              onOpenFailedSources={() => openSettings('sources', { onlyFailed: true })}
              onDismissLessLikeThis={handleDismissLessLikeThis}
              shortcutsSuspended={Boolean(activeArticle || location.briefing || showShortcutsHelp)}
              selectedTopics={preferences.topics}
              allArticles={allArticles}
              sources={sources}
              smartFeeds={smartFeeds}
              activeSmartFeedId={activeSmartFeedId}
              onSelectSmartFeed={setActiveSmartFeedId}
              onSaveSmartFeed={handleSaveSmartFeed}
              onDeleteSmartFeed={handleDeleteSmartFeed}
              offlineLinks={offlineLinks}
              offlinePackProgress={offlinePackProgress}
              offlinePackStatus={offlinePackStatus}
              onDownloadOfflinePack={() => void handleDownloadOfflinePack()}
              onCancelOfflinePack={handleCancelOfflinePack}
              mutedSourceIds={mutedSourceIds}
              onMuteSource={handleMuteSource}
            />
          </ErrorBoundary>
        )}

        {activeTab === 'discover' && (
          <ErrorBoundary inline resetKey="discover">
            <Suspense fallback={<ViewStatus title={t('loadingView')} />}>
              <DiscoverView
                articles={allArticles}
                sources={sources}
                profile={normalizedProfile}
                userRegion={preferences.region}
                contentLanguages={effectiveContentLanguages}
                preferredFormats={effectivePreferredFormats}
                readingQueueIds={readingQueueIds}
                readingProgress={readingProgress}
                mutedKeywords={activeMutedRules}
                trackedKeywords={trackedKeywords}
                onAddMuteKeyword={handleAddMuteKeyword}
                onRemoveMuteKeyword={handleRemoveMuteKeyword}
                onAddTrackedKeyword={handleAddTrackedKeyword}
                onRemoveTrackedKeyword={handleRemoveTrackedKeyword}
                onToggleSubscribe={toggleSubscribe}
                onApplyStarterPack={ids => setSourceSubscriptions(ids, true)}
                onOpenArticle={handleOpenArticle}
                onToggleBookmark={handleToggleBookmark}
                onToggleLike={handleToggleLike}
                onToggleQueue={handleToggleQueue}
                onOpenSourcesSettings={() => openSettings('sources')}
                onLoadDefaultFeed={handleLoadDefaultFeed}
                activeAudioUrl={activeAudio?.media.url}
                radioPlayCounts={radioPlayCounts}
                onPlayRadio={handlePlayRadioStation}
                offlineLinks={offlineLinks}
                onMuteSource={handleMuteSource}
              />
            </Suspense>
          </ErrorBoundary>
        )}

        {activeTab === 'saved' && (
          <ErrorBoundary inline resetKey={`saved:${savedPage}`}>
            <Suspense fallback={<ViewStatus title={t('loadingView')} />}>
              <SavedView
                aiConfig={aiConfig}
                key={savedPage}
                initialPage={savedPage}
                history={distinctArticles([...readArticles, ...allArticles.filter(article => normalizedProfile.readIds.includes(article.id))])}
                articles={Object.values(savedArticles)}
                queueArticles={queueArticles}
                readingQueueIds={readingQueueIds}
                readingProgress={readingProgress}
                highlights={highlights}
                sources={sources}
                profile={normalizedProfile}
                onOpenArticle={handleOpenArticle}
                onToggleBookmark={handleToggleBookmark}
                onToggleLike={handleToggleLike}
                onToggleQueue={handleToggleQueue}
                onRemoveFromQueue={id => setReadingQueueIds(prev => prev.filter(item => item !== id))}
                onMoveQueueItem={handleMoveQueueItem}
                onRemoveHighlight={id => setHighlights(prev => prev.filter(item => item.id !== id))}
                onUpdateHighlightNote={handleUpdateHighlightNote}
                onAdjustTopicWeight={(topic, delta) =>
                  setProfile(prev => adjustTopicWeight(normalizeProfile(prev), topic, delta))
                }
                onRemoveTopicWeight={topic =>
                  setProfile(prev => removeTopicWeight(normalizeProfile(prev), topic))
                }
                onAdjustSourceWeight={(sourceId, delta) =>
                  setProfile(prev => adjustSourceWeight(normalizeProfile(prev), sourceId, delta))
                }
                onRemoveSourceWeight={sourceId =>
                  setProfile(prev => removeSourceWeight(normalizeProfile(prev), sourceId))
                }
                onClearHistory={async () => {
                  await clearAIResults();
                  setReadArticles([]);
                  setProfile(previous => ({ ...normalizeProfile(previous), readIds: [] }));
                }}
                onBack={goBack}
                offlineLinks={offlineLinks}
                bookmarkCollections={bookmarkCollections}
                onCreateBookmarkFolder={handleCreateBookmarkFolder}
                onDeleteBookmarkFolder={handleDeleteBookmarkFolder}
                onSetBookmarkFolder={handleSetBookmarkFolder}
                onAddBookmarkTag={handleAddBookmarkTag}
                onRemoveBookmarkTag={handleRemoveBookmarkTag}
              />
            </Suspense>
          </ErrorBoundary>
        )}

        {activeTab === 'media' && (
          <ErrorBoundary inline resetKey="media">
            <Suspense fallback={<ViewStatus title={t('loadingView')} />}>
              <MediaView
                aiConfig={aiConfig}
                articles={mediaArticles}
                sources={sources}
                profile={normalizedProfile}
                userRegion={preferences.region}
                contentLanguages={effectiveContentLanguages}
                preferredFormats={effectivePreferredFormats}
                hasActiveSources={activeSources.length > 0}
                loading={isLoadingFeeds}
                background={backgroundPlayback}
                activeAudioUrl={activeAudio?.media.url}
                audioPositions={audioPositions}
                radioFavorites={radioFavorites}
                radioPlayCounts={radioPlayCounts}
                initialClipUrl={pendingClipUrl}
                onClearInitialClip={() => setPendingClipUrl(undefined)}
                onPlayAudio={handlePlayPersistentAudio}
                onPlayRadio={handlePlayRadioStation}
                onToggleRadioFavorite={handleToggleRadioFavorite}
                liked={normalizedProfile.likedIds}
                saved={normalizedProfile.bookmarkedIds}
                onLike={handleToggleLike}
                onSave={handleToggleBookmark}
                onToggleSubscribe={toggleSubscribe}
                onApplyStarterPack={ids => setSourceSubscriptions(ids, true)}
                onEngaged={(article, seconds) => setProfile(previous => {
                  const profile = normalizeProfile(previous);
                  const source = sourcesById.get(article.sourceId);
                  return profile.readIds.includes(article.id) ? profile
                    : recordReadingDuration(recordArticleRead(profile, article, source), article, seconds, source);
                })}
                onSkipClip={handleSkipClip}
                onArticle={handleOpenArticle}
                onSources={() => openSettings('sources')}
              />
            </Suspense>
          </ErrorBoundary>
        )}

        {activeTab === 'profile' && (
          <ErrorBoundary inline resetKey={`profile:${profilePage}`}>
            <Suspense fallback={<ViewStatus title={t('loadingView')} />}>
              <ProfileView {...appearance} page={profilePage} expandAdvanced={settingsExpandAdvanced} onPage={(page, opts) => openProfile(page, opts)} onBack={goBack}
                stats={profileStats}
                sources={sources}
                onApplyStarterPack={applyStarterPack}
                onApplyTailoredSetup={handleApplyTailoredSetup}
                onSaved={() => openSaved('bookmarks')} onHistory={() => openSaved('history')}
                onSources={() => openSettings('sources')}
                onAudio={() => openSettings('audio')}
                onAI={() => openSettings('ai')}
                onNotifications={() => openSettings('notifications')}
                onOpenSettingsSection={(sec, opts) => openSettings(sec, opts)}
                onResetAlgorithm={() => setProfile(previous => resetProfileWeights(normalizeProfile(previous)))}
                aiConfig={aiConfig}
                onUpdateAIConfig={updateAIConfig}
                ttsConfig={ttsConfig}
                onUpdateTTSConfig={updateTTSConfig}
                persistWebKeys={persistWebKeys}
                onTogglePersistWebKeys={togglePersistWebKeys}
                androidAutoUsed={androidAutoUsed}
                backupControls={
                  <div className="space-y-2">
                    <p>{t('settingsBackupDesc')}</p>
                    <div className="flex flex-wrap gap-2">
                      <button className="choice-pill min-h-[44px]" type="button" onClick={exportBackup}>{t('settingsBackupExport')}</button>
                      <label className="choice-pill min-h-[44px] cursor-pointer">{t('settingsBackupImport')}
                        <input type="file" accept=".json,application/json" className="sr-only" onChange={event => {
                          const file = event.currentTarget.files?.[0];
                          event.currentTarget.value = '';
                          if (file) void importBackup(file);
                        }} />
                      </label>
                    </div>
                    <label className="block text-xs text-[var(--muted)]" htmlFor="backup-passphrase">{t('backupPassphraseLabel')}</label>
                    <input
                      id="backup-passphrase"
                      type="password"
                      autoComplete="new-password"
                      className="choice-pill min-h-[44px] w-full"
                      value={backupPassphrase}
                      onChange={event => setBackupPassphrase(event.target.value)}
                      placeholder={t('backupPassphrasePlaceholder')}
                    />
                    <p className="text-xs text-[var(--muted)]">{t('backupPassphraseHelp')}</p>
                    <p role="status">{backupStatus}</p>
                    <button className="choice-pill min-h-[44px]" type="button" data-testid="reset-radio-usage" onClick={() => setRadioPlayCounts({})}>{t('settingsRadioUsageReset')}</button>
                    <Suspense fallback={null}>
                      <SyncSettingsSection sync={deviceSync} />
                    </Suspense>
                  </div>
                }
                autoTranslate={autoTranslate} onAutoTranslate={setAutoTranslate}
                fontFamily={fontFamily} onFontFamily={setFontFamily}
                newspaperMode={newspaperMode} onNewspaperMode={setNewspaperMode}
                allowDirectFetch={allowDirectFetch} onAllowDirectFetch={setAllowDirectFetch} />
            </Suspense>
          </ErrorBoundary>
        )}

        {activeTab === 'settings' && (
          <ErrorBoundary inline resetKey={`settings:${settingsSection}`}>
            <Suspense fallback={<ViewStatus title={t('loadingView')} />}>
              <SettingsView
                key={settingsSection}
                feedHealth={feedHealth}
                initialSection={settingsSection}
                initialExpandAdvanced={settingsExpandAdvanced}
                initialOnlyFailed={sourcesInitialOnlyFailed}
                fullTextSourceIds={preferences.fullTextSourceIds ?? []}
                sources={sources}
                profile={normalizedProfile}
                userRegion={preferences.region}
                contentLanguages={effectiveContentLanguages}
                preferredFormats={effectivePreferredFormats}
                staleSources={staleSources}
                onDismissStaleSource={handleDismissStaleSource}
                aiConfig={aiConfig}
                ttsConfig={ttsConfig}
                backgroundPlayback={backgroundPlayback}
                onBackgroundPlayback={setBackgroundPlayback}
                androidAutoUsed={androidAutoUsed}
                androidAutoSettings={androidAutoUsed ? androidAutoSettings : undefined}
                onAndroidAutoSettings={androidAutoUsed ? setAndroidAutoSettings : undefined}
                onRefreshAndroidAuto={androidAutoUsed ? async () => {
                  const { buildAndroidAutoPayload, refreshAndroidAutoNow, syncAndroidAuto } = await import('./lib/audio/androidAuto');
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
                  return refreshAndroidAutoNow();
                } : undefined}
                notifications={notifications}
                briefingSettings={briefingSettings}
                onBriefingSettings={setBriefingSettings}
                onImportSources={imported => {
                  setSources(previous => mergeImportedSources(previous, imported));
                }}
                onToggleSource={toggleSubscribe}
                onSetSourceSubscriptions={setSourceSubscriptions}
                onApplyStarterPack={applyStarterPack}
                onAddCustomSource={(src) => setSources((prev) => prev.some(source => source.url === src.url) ? prev : [src, ...prev])}
                onUpdateSource={updateSource}
                onRemoveCustomSource={(id) =>
                  setSources((prev) => prev.filter((s) => s.id !== id))
                }
                onToggleFullText={(sourceId, enabled) => (enabled ? enableFullTextSource(sourceId) : disableFullTextSource(sourceId))}
                onRetrySource={handleRetrySource}
                onUpdateAIConfig={updateAIConfig}
                onUpdateTTSConfig={updateTTSConfig}
                pushStatus={pushStatus}
                pushPermissionDenied={pushPermissionDenied}
                requestingPushPermission={requestingPushPermission}
                onUpdateNotifications={next => void handleNotificationSettings(next)}
                onSendTestNotification={handleSendTestNotification}
                onResetAlgorithm={() => setProfile(previous => resetProfileWeights(normalizeProfile(previous)))}
                onBackHome={goBack}
              />
            </Suspense>
          </ErrorBoundary>
        )}
        </div>
      </main>

      <MobileDock
        navRef={mobileNavRef}
        ariaLabel={t('navMobileAria')}
        items={navItems}
        activeIndex={activeNavIndex}
        inert={Boolean(activeArticle)}
        motionPreference={preferences.motion}
      />

      {/* Persistent Daily Briefing Dialog + Cross-Tab Mini-Player */}
      {(Boolean(location.briefing) || briefingActive) && (
        <ErrorBoundary inline resetKey="briefing" onDismiss={goBack}>
          <Suspense fallback={null}>
            <AudioBriefing
              articles={todayLeadArticles}
              config={aiConfig}
              ttsConfig={ttsConfig}
              open={Boolean(location.briefing)}
              stopSignal={briefingStopSignal}
              onOpen={() => navigate({ briefing: true })}
              onClose={goBack}
              onOpenArticle={handleOpenArticle}
              onBeforeSpeak={() => {
                setActiveAudio(null);
                setAudioQueue([]);
              }}
              onPlaybackChange={setBriefingActive}
            />
          </Suspense>
        </ErrorBoundary>
      )}

      {/* Persistent Mini-Audio-Player across tabs */}
      {activeAudio && (
        <ErrorBoundary
          inline
          resetKey={activeAudio.media.url}
          onDismiss={() => {
            setActiveAudio(null);
            setAudioQueue([]);
          }}
        >
          <Suspense fallback={null}>
            <MiniAudioPlayer
              track={activeAudio}
              initialSeconds={activeAudio.isLive ? 0 : (audioPositions[activeAudio.media.url]?.seconds ?? 0)}
              background={backgroundPlayback}
              togglePlaySignal={audioToggleSignal}
              nextTrack={audioQueue[0]}
              queue={audioQueue}
              aiConfig={aiConfig}
              onNextTrack={audioQueue.length > 0 ? handleNextAudioTrack : undefined}
              onPlayQueuedTrack={handlePlayQueuedTrack}
              onRemoveQueuedTrack={handleRemoveQueuedTrack}
              onClearQueue={handleClearAudioQueue}
              onSavePosition={saveAudioPosition}
              onEngaged={handleRecordReadingDuration}
              onOpenArticle={handleOpenArticle}
              onClose={() => {
                setActiveAudio(null);
                setAudioQueue([]);
              }}
            />
          </Suspense>
        </ErrorBoundary>
      )}

      {/* Floating Undo Toast after Swipe-to-Dismiss or Direct Source Mute */}
      <div className="undo-toast-anchor">
        {mutedSourceToast && !activeArticle ? (
          <div
            key={`mute-${mutedSourceToast.sourceId}`}
            role="status"
            aria-live="polite"
            data-testid="mute-source-toast"
            className="undo-toast motion-toast-in"
          >
            <span className="min-w-0 flex-1 truncate text-xs font-medium text-[var(--ink)]">
              {t('muteSourceToast', { source: mutedSourceToast.sourceName })}
            </span>
            <button
              type="button"
              data-testid="mute-source-undo-btn"
              onClick={handleUndoMuteSource}
              className="shrink-0 rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-xs font-bold text-[var(--accent-ink)] transition-transform active:scale-95"
            >
              {t('muteSourceUndo')}
            </button>
          </div>
        ) : undoDismiss && !activeArticle ? (
          <div
            key={undoDismiss.article.id}
            role="status"
            aria-live="polite"
            className="undo-toast motion-toast-in"
          >
            <span className="min-w-0 flex-1 truncate text-xs font-medium text-[var(--ink)]">
              {t('swipeDismissedToast', {
                category: undoDismiss.article.category,
                source: undoDismiss.article.sourceName,
              })}
            </span>
            <button
              type="button"
              onClick={handleUndoDismiss}
              className="shrink-0 rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-xs font-bold text-[var(--accent-ink)] transition-transform active:scale-95"
            >
              {t('undo')}
            </button>
          </div>
        ) : null}
      </div>

      {showShortcutsHelp && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('shortcutsTitle')}
          onClick={closeShortcutsHelp}
          className={`fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px] ${
            reducedMotion ? '' : shortcutsClosing ? 'reader-backdrop-exit' : 'reader-backdrop-enter'
          }`}
        >
          <div
            onClick={event => event.stopPropagation()}
            className={`settings-group w-full max-w-lg space-y-5 p-5 shadow-2xl ${
              reducedMotion ? '' : shortcutsClosing ? 'reader-sheet-exit' : 'reader-sheet-enter'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-[var(--ink)]">{t('shortcutsTitle')}</h2>
              <button
                type="button"
                onClick={closeShortcutsHelp}
                aria-label={t('close')}
                className="tactile-press grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">{t('shortcutsHomeGroup')}</h3>
                <ul className="space-y-1.5 text-xs">
                  {[
                    ['/', t('shortcutFocusSearch')],
                    ['?', t('shortcutShowHelp')],
                    ['j / k', t('shortcutNextPrevStory')],
                    ['Enter', t('shortcutOpenStory')],
                    ['r', t('shortcutRefresh')],
                  ].map(([keys, desc]) => (
                    <li key={keys} className="flex items-center justify-between gap-2">
                      <span className="text-[var(--ink)]">{desc}</span>
                      <kbd className="rounded bg-[var(--control)] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--ink)]">{keys}</kbd>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">{t('shortcutsReaderGroup')}</h3>
                <ul className="space-y-1.5 text-xs">
                  {[
                    ['j / k', t('shortcutReaderNextPrev')],
                    ['b', t('shortcutReaderBookmark')],
                    ['q', t('shortcutReaderQueue')],
                    ['n', t('shortcutReaderNewspaper')],
                    ['Esc', t('close')],
                  ].map(([keys, desc]) => (
                    <li key={keys} className="flex items-center justify-between gap-2">
                      <span className="text-[var(--ink)]">{desc}</span>
                      <kbd className="rounded bg-[var(--control)] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--ink)]">{keys}</kbd>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Article Reader Sheet */}
      {activeArticle && (
      <ErrorBoundary inline resetKey={activeArticle.id}>
      <Suspense fallback={(
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px]" onClick={goBack}>
          <div className="reader-surface flex h-[100dvh] sm:h-[92vh] w-full max-w-3xl items-center justify-center sm:rounded-[30px] shadow-2xl">
            <p className="text-sm font-medium text-[var(--muted)]">{t('loadingView')}</p>
          </div>
        </div>
      )}>
          <ArticleReaderModal
            key={activeArticle.id}
            article={activeArticle}
            allArticles={allArticles}
            perspectiveArticles={perspectiveArticles}
            sourceLanguage={sources.find(source => source.id === activeArticle.sourceId)?.language}
            translate={autoTranslate && Capacitor.getPlatform() === 'android' && sources.some(source => source.id === activeArticle.sourceId && source.language === 'en')}
            backgroundPlayback={backgroundPlayback}
            reducedMotion={reducedMotion}
            isBookmarked={normalizedProfile.bookmarkedIds.includes(activeArticle.id)}
            isLiked={normalizedProfile.likedIds.includes(activeArticle.id)}
            isDisliked={normalizedProfile.dislikedIds.includes(activeArticle.id)}
            isRead={normalizedProfile.readIds.includes(activeArticle.id)}
            inQueue={readingQueueIds.includes(activeArticle.id)}
            nextQueuedArticle={nextQueuedArticle}
            highlights={highlights}
            aiConfig={aiConfig}
            ttsConfig={ttsConfig}
            textScale={preferences.textScale}
            onTextScale={textScale => updatePreferences({ ...preferences, textScale })}
            theme={theme}
            onTheme={setTheme}
            fontFamily={fontFamily}
            newspaperMode={newspaperMode}
            onFontFamily={setFontFamily}
            onNewspaperMode={setNewspaperMode}
            onToggleBookmark={handleToggleBookmark}
            onToggleLike={handleToggleLike}
            onToggleDislike={handleToggleDislike}
            onToggleRead={handleToggleRead}
            onToggleQueue={handleToggleQueue}
            onAddHighlight={handleAddHighlight}
            onOpenArticle={handleOpenArticle}
            onPlayRelatedAudio={link => {
              setBriefingStopSignal(n => n + 1);
              setReaderStopSignal(n => n + 1);
              setActiveAudio({ article: link.article, media: link.media });
            }}
            onOpenRelatedClip={link => {
              setPendingClipUrl(link.media.url);
              navigate({ tab: 'media' });
            }}
            onRecordReadingDuration={handleRecordReadingDuration}
            onOpenAISettings={() => openSettings('ai')}
            onBeforeSpeak={() => {
              setActiveAudio(null);
              setAudioQueue([]);
              setBriefingStopSignal(n => n + 1);
            }}
            stopSpeechSignal={readerStopSignal}
            showSummary={Boolean(location.summary)}
            onOpenSummary={() => navigate({ article: activeArticle, summary: true })}
            onClose={goBack}
            initialReadingRatio={readingProgress[activeArticle.id]?.ratio}
            onSaveReadingProgress={saveReadingProgress}
            previousArticle={readerNeighbors.previous}
            nextArticle={readerNeighbors.next}
            articlePosition={readerNeighbors.index >= 0 ? { current: readerNeighbors.index + 1, total: readerNeighbors.total } : undefined}
            onSearchTopic={() => navigate({ tab: 'discover' })}
            allowFullText={Boolean(activeArticle.sourceId && (preferences.fullTextSourceIds ?? []).includes(activeArticle.sourceId))}
            onEnableFullText={enableFullTextSource}
            onDisableFullText={disableFullTextSource}
            onOfflineChange={() => void refreshOfflineLinks()}
            bookmarkCollections={bookmarkCollections}
            onSetBookmarkFolder={handleSetBookmarkFolder}
            onAddBookmarkTag={handleAddBookmarkTag}
            onRemoveBookmarkTag={handleRemoveBookmarkTag}
          />
      </Suspense>
      </ErrorBoundary>
      )}
      </>}
    </div>
    </I18nProvider>
  );
}
