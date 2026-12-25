import { Clapperboard, Compass, Home, User } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ErrorBoundary } from './components/shell/ErrorBoundary';
import { MobileDock, type DockActionMeta } from './components/shell/MobileDock';
import { OfflineIndicator, PWAUpdateBanner } from './components/settings/PWAInstallButton';
import { ViewStatus } from './components/shell/ViewStatus';
import { AlertBanner } from './components/shell/AlertBanner';
import { AppMainContent } from './components/shell/AppMainContent';
import { AppOverlays } from './components/shell/AppOverlays';
import { DesktopHeader } from './components/shell/DesktopHeader';
import { useAIConfig } from './hooks/useAIConfig';
import { useAppNavigation } from './hooks/useAppNavigation';
import { useAudioSession } from './hooks/useAudioSession';
import { useBackupRestore } from './hooks/useBackupRestore';
import { useDeviceSync } from './hooks/useDeviceSync';
import { useFeedEngine } from './hooks/useFeedEngine';
import { useGlobalShortcuts } from './hooks/useGlobalShortcuts';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useNativeBridges } from './hooks/useNativeBridges';
import { useNotifications } from './hooks/useNotifications';
import { useOfflinePack } from './hooks/useOfflinePack';
import { usePersonalizationState } from './hooks/usePersonalizationState';
import { usePreferences } from './hooks/usePreferences';
import { useReaderSettings } from './hooks/useReaderSettings';
import { useSources } from './hooks/useSources';
import { useThemeAndMotion } from './hooks/useThemeAndMotion';
import { useUserCollections } from './hooks/useUserCollections';
import { pruneAIResults } from './lib/ai/aiCache';
import type { AndroidAutoSettings } from './lib/audio/androidAuto';
import { articleIdentity } from './lib/feeds/newsFeed';
import { I18nProvider, useI18n } from './lib/i18n/i18n';
import { buildOnboardingRecommendations, detectUserRegionAndLanguages, type ContentFormat, type UserRegion } from './lib/i18n/regionFormat';
import { triggerHaptic } from './lib/platform/haptics';
import { normalizeProfile, recordArticleRead } from './lib/search/personalization';
import type { AppStateController } from './lib/storage/appStateSnapshot';
import { resolveHomeTab, type AppPreferences } from './lib/storage/preferences';
import { resolveTabTransitionVia } from './lib/ui/tabTransition';
import type { AppLanguage, NewsArticle, NewsCategory } from './types/news';

const Onboarding = lazy(() => import('./components/settings/Preferences').then(m => ({ default: m.Onboarding })));

const INITIAL_ANDROID_AUTO_SETTINGS: AndroidAutoSettings = {
  mode: 'all_audio',
  autoplayQueue: true,
  showLiveRadio: true,
  directFeedRefresh: true,
  wifiPrebuffer: true,
};

export default function App() {
  const prefs = usePreferences();
  return (
    <I18nProvider lang={prefs.activeLanguage}>
      <AppContent prefs={prefs} />
    </I18nProvider>
  );
}

function AppContent({ prefs }: { prefs: ReturnType<typeof usePreferences> }) {
  const { t } = useI18n();
  const { reducedMotion } = useThemeAndMotion({ theme: prefs.theme, motionPreference: prefs.preferences.motion });
  const nav = useAppNavigation({
    onboarded: prefs.onboarded,
    homeCategory: prefs.homeCategory,
    hideMedia: Boolean(prefs.preferences.hideMedia),
    motionPreference: prefs.preferences.motion,
    reducedMotion,
  });

  useEffect(() => {
    const prune = () => void pruneAIResults(prefs.retention).catch(() => {});
    const idleTimer = window.setTimeout(prune, 3000);
    const timer = window.setInterval(prune, 60 * 60 * 1000);
    return () => {
      window.clearTimeout(idleTimer);
      window.clearInterval(timer);
    };
  }, [prefs.retention]);

  const src = useSources();
  const sourcesById = useMemo(() => new Map(src.sources.map(s => [s.id, s])), [src.sources]);
  const ai = useAIConfig();
  const reader = useReaderSettings();
  const [allowDirectFetch, setAllowDirectFetch] = useLocalStorage<boolean>('opennews_allow_direct_fetch', false);
  const [androidAutoSettings, setAndroidAutoSettings] = useLocalStorage<AndroidAutoSettings>('opennews_android_auto', INITIAL_ANDROID_AUTO_SETTINGS);
  const [pendingClipUrl, setPendingClipUrl] = useState<string | undefined>(undefined);
  const [feedClockSnap, setFeedClockSnap] = useState(Date.now);

  const checkForAlertRef = useRef<(articles: NewsArticle[]) => void>(() => {});
  const bridgeRefs = useRef<{
    setProfile: ReturnType<typeof usePersonalizationState>['setProfile'];
    setSavedArticles: ReturnType<typeof useFeedEngine>['setSavedArticles'];
    getClusterReportIds: (id: string) => readonly string[];
    clearReaderSnapshot: () => void;
    removeArticleFromReaderSnapshot: (id: string) => void;
  }>({
    setProfile: () => {},
    setSavedArticles: () => {},
    getClusterReportIds: () => [],
    clearReaderSnapshot: () => {},
    removeArticleFromReaderSnapshot: () => {},
  });

  const audio = useAudioSession({ sourcesById, setProfile: next => bridgeRefs.current.setProfile(next) });
  const personalization = usePersonalizationState({
    feedClock: feedClockSnap,
    sourcesById,
    preferences: prefs.preferences,
    setPreferences: prefs.setPreferences,
    setSavedArticles: next => bridgeRefs.current.setSavedArticles(next),
    getClusterReportIds: id => bridgeRefs.current.getClusterReportIds(id),
    onClearReaderSnapshot: () => bridgeRefs.current.clearReaderSnapshot(),
    onRemoveFromReaderSnapshot: id => bridgeRefs.current.removeArticleFromReaderSnapshot(id),
    onGoBack: nav.goBack,
  });
  bridgeRefs.current.setProfile = personalization.setProfile;

  const collections = useUserCollections({
    feedClock: feedClockSnap,
    setHighlights: reader.setHighlights,
    setReadingQueueIds: reader.setReadingQueueIds,
    setSavedArticles: next => bridgeRefs.current.setSavedArticles(next),
  });

  const feeds = useFeedEngine({
    activeTab: nav.activeTab,
    homeCategory: prefs.homeCategory,
    activeSources: src.activeSources,
    sources: src.sources,
    feedHealth: src.feedHealth,
    setFeedHealth: src.setFeedHealth,
    allowDirectFetch,
    retention: prefs.retention,
    mutedSourceIds: personalization.mutedSourceIds,
    activeMutedRules: collections.activeMutedRules,
    normalizedProfile: personalization.normalizedProfile,
    homeProfile: personalization.homeProfile,
    readingQueueIds: reader.readingQueueIds,
    activeArticle: nav.activeArticle,
    setProfile: personalization.setProfile,
    checkForAlertRef,
    scrollToTop: nav.scrollToTop,
  });

  bridgeRefs.current.setSavedArticles = feeds.setSavedArticles;
  bridgeRefs.current.getClusterReportIds = id => {
    const pools = [
      feeds.readerFeedSnapshot,
      feeds.homeSections.Heute,
      feeds.homeSections['Für dich'],
      feeds.homeSections.Neueste,
    ];
    for (const pool of pools) {
      const story = pool?.find(item => item.lead.id === id || item.reports.some(report => report.id === id));
      if (story) return story.reports.map(report => report.id);
    }
    return [];
  };
  bridgeRefs.current.clearReaderSnapshot = feeds.clearReaderSnapshot;
  bridgeRefs.current.removeArticleFromReaderSnapshot = feeds.removeArticleFromReaderSnapshot;
  useEffect(() => { setFeedClockSnap(feeds.feedClock); }, [feeds.feedClock]);

  const notifs = useNotifications({
    activeSources: src.activeSources,
    activeMutedRules: collections.activeMutedRules,
    feedHasLoaded: feeds.feedHasLoaded,
    initialArticleIds: feeds.initialArticleIds,
    showAlert: feeds.showAlert,
  });
  checkForAlertRef.current = notifs.checkForAlert;

  const snapshotController = useMemo<AppStateController>(() => ({
    state: {
      preferences: prefs.preferences, fontFamily: reader.fontFamily, newspaperMode: reader.newspaperMode,
      theme: prefs.theme, notifications: notifs.notifications, briefingSettings: prefs.briefingSettings,
      androidAutoSettings, aiConfig: ai.aiConfig, ttsConfig: ai.ttsConfig, onboarded: prefs.onboarded,
      autoTranslate: prefs.autoTranslate, backgroundPlayback: prefs.backgroundPlayback,
      bookmarkCollections: collections.bookmarkCollections, sources: src.sources, savedArticles: feeds.savedArticles,
      profile: personalization.normalizedProfile, highlights: reader.highlights, smartFeeds: collections.smartFeeds,
      mutedKeywords: collections.mutedKeywords, trackedKeywords: collections.trackedKeywords,
      readingQueueIds: reader.readingQueueIds, radioFavorites: audio.radioFavorites,
      readingProgress: reader.readingProgress, audioPositions: reader.audioPositions,
      radioPlayCounts: audio.radioPlayCounts, readArticles: feeds.readArticles,
    },
    setters: {
      setPreferences: prefs.setPreferences, setFontFamily: reader.setFontFamily, setNewspaperMode: reader.setNewspaperMode,
      setTheme: prefs.setTheme, setNotifications: notifs.setNotifications, setBriefingSettings: prefs.setBriefingSettings,
      setAndroidAutoSettings, updateAIConfig: ai.updateAIConfig, updateTTSConfig: ai.updateTTSConfig,
      applySyncedAIConfig: ai.applySyncedAIConfig, applySyncedTTSConfig: ai.applySyncedTTSConfig,
      setOnboarded: prefs.setOnboarded, setAutoTranslate: prefs.setAutoTranslate,
      setBackgroundPlayback: prefs.setBackgroundPlayback, setBookmarkCollections: collections.setBookmarkCollections,
      setSources: src.setSources, setSavedArticles: feeds.setSavedArticles, setProfile: personalization.setProfile,
      setHighlights: reader.setHighlights, setSmartFeeds: collections.setSmartFeeds,
      setMutedKeywords: collections.setMutedKeywords, setTrackedKeywords: collections.setTrackedKeywords,
      setReadingQueueIds: reader.setReadingQueueIds, setRadioFavorites: audio.setRadioFavorites,
      setReadingProgress: reader.setReadingProgress, setAudioPositions: reader.setAudioPositions,
      setRadioPlayCounts: audio.setRadioPlayCounts, setReadArticles: feeds.setReadArticles,
    },
  }), [prefs, reader, notifs, androidAutoSettings, setAndroidAutoSettings, ai, collections, src, feeds, personalization, audio]);

  const deviceSync = useDeviceSync(snapshotController);
  const backup = useBackupRestore(snapshotController);
  const offlinePack = useOfflinePack({
    onboarded: prefs.onboarded, cachedStorageReady: feeds.cachedStorageReady, isLoadingFeeds: feeds.isLoadingFeeds,
    todayStories: feeds.homeSections.Heute, allArticles: feeds.allArticles, savedArticles: feeds.savedArticles,
    readingQueueIds: reader.readingQueueIds, readIds: personalization.normalizedProfile.readIds,
    fullTextSourceIds: prefs.preferences.fullTextSourceIds, autoOfflinePreload: Boolean(prefs.preferences.autoOfflinePreload),
  });

  const handleOpenArticle = useCallback((article: NewsArticle, contextList?: readonly NewsArticle[]) => {
    if (nav.activeTab === 'home') feeds.setReaderFeedSnapshot(prev => prev ?? feeds.homeSections[prefs.homeCategory]);
    if (contextList && contextList.length > 0) feeds.setReaderContextList([...contextList]);
    else feeds.setReaderContextList(prev => (prev.some(item => item.id === article.id) ? prev : feeds.homeSections[prefs.homeCategory].map(s => s.lead)));
    nav.navigate({ article }, { replace: nav.locationRef.current.article !== null });
    const historyEntry = {
      ...article,
      contentHtml: undefined,
      summary: article.summary.slice(0, 800),
      paragraphs: article.paragraphs.slice(0, 4).map(p => p.slice(0, 450)),
    };
    feeds.setReadArticles(prev => [historyEntry, ...prev.filter(item => articleIdentity(item) !== articleIdentity(article))].slice(0, 60));
    personalization.setProfile(prev => recordArticleRead(normalizeProfile(prev), article, sourcesById.get(article.sourceId)));
  }, [nav, feeds, prefs.homeCategory, personalization, sourcesById]);

  const bridges = useNativeBridges({
    onboarded: prefs.onboarded, cachedStorageReady: feeds.cachedStorageReady, isLoadingFeeds: feeds.isLoadingFeeds,
    activeLanguage: prefs.activeLanguage, theme: prefs.theme, activeSources: src.activeSources, sources: src.sources,
    activeMutedRules: collections.activeMutedRules, homeSections: feeds.homeSections,
    bookmarkedIds: personalization.normalizedProfile.bookmarkedIds, allArticles: feeds.allArticles,
    savedArticles: feeds.savedArticles, androidAutoSettings, radioFavorites: audio.radioFavorites,
    audioPositions: reader.audioPositions, briefingEnabled: prefs.briefingSettings.enabled,
    setHomeCategory: prefs.setHomeCategory, navigate: nav.navigate, openBriefingRoute: nav.openBriefingRoute,
    onOpenArticle: handleOpenArticle, onToggleBookmark: personalization.handleToggleBookmark, fetchLatest: feeds.fetchLatest,
  });

  const shortcuts = useGlobalShortcuts({
    onboarded: prefs.onboarded, activeTab: nav.activeTab, activeArticle: nav.activeArticle,
    briefingOpen: Boolean(nav.location.briefing), reducedMotion, navigate: nav.navigate, fetchLatest: feeds.fetchLatest,
  });

  const updatePreferences = useCallback((next: AppPreferences) => {
    if (next.home !== prefs.preferences.home) prefs.setHomeCategory(resolveHomeTab(next.home));
    prefs.setPreferences(next);
  }, [prefs]);

  const applyStarterPack = useCallback((pack: { sourceIds: readonly string[]; topics?: readonly NewsCategory[] }, subscribe = true) => {
    src.setSourceSubscriptions([...pack.sourceIds], subscribe);
    if (subscribe && pack.topics?.length) {
      prefs.setPreferences(prev => ({
        ...prev,
        topics: [...new Set([...(Array.isArray(prev.topics) ? prev.topics : []), ...pack.topics!])],
      }));
    }
  }, [src, prefs]);

  const applyTailoredSelection = useCallback((opts: {
    region: UserRegion; contentLanguages: AppLanguage[]; preferredFormats: ContentFormat[];
    sourceIds: string[]; radioFavoriteIds: string[]; enablePodcastsFormat: boolean;
  }) => {
    const selectedSet = new Set(opts.sourceIds);
    prefs.setPreferences(prev => ({ ...prev, region: opts.region, contentLanguages: opts.contentLanguages, preferredFormats: opts.preferredFormats }));
    src.setSources(prev => prev.map(s => ({ ...s, subscribed: s.isCustom ? s.subscribed : selectedSet.has(s.id) })));
    if (opts.radioFavoriteIds.length > 0) audio.setRadioFavorites(prev => (prev.length > 0 ? prev : opts.radioFavoriteIds));
  }, [prefs, src, audio]);

  const handleApplyTailoredSetup = useCallback((opts: { region: UserRegion; contentLanguages: AppLanguage[]; preferredFormats: ContentFormat[] }) => {
    void import('./lib/audio/radioCatalog').then(({ RADIO_STATIONS }) => {
      const rec = buildOnboardingRecommendations({ ...opts, sources: src.sources, radioStations: RADIO_STATIONS });
      applyTailoredSelection({ ...opts, ...rec });
    });
  }, [src.sources, applyTailoredSelection]);

  const handleLoadDefaultFeed = useCallback(() => {
    const detected = detectUserRegionAndLanguages();
    handleApplyTailoredSetup({
      region: prefs.preferences.region ?? detected.region,
      contentLanguages: prefs.effectiveContentLanguages,
      preferredFormats: prefs.effectivePreferredFormats,
    });
  }, [prefs, handleApplyTailoredSetup]);

  const switchTab = useCallback((toTab: 'home' | 'discover' | 'media' | 'profile', meta?: DockActionMeta) => {
    const atTopTarget = toTab === 'profile' ? nav.activeTab === 'profile' && nav.profilePage === 'profile' : nav.activeTab === toTab;
    if (atTopTarget) { nav.scrollToTop(); return; }
    nav.beginTabMotion(resolveTabTransitionVia(meta), toTab);
    triggerHaptic('selection');
    if (toTab === 'profile') nav.openProfile();
    else nav.navigate({ tab: toTab });
  }, [nav]);

  const navItems = [
    { id: 'home', label: t('navHome'), shortLabel: t('navHome'), icon: Home, action: (meta?: DockActionMeta) => switchTab('home', meta) },
    { id: 'discover', label: t('navDiscover'), shortLabel: t('navDiscover'), icon: Compass, action: (meta?: DockActionMeta) => switchTab('discover', meta) },
    ...(prefs.preferences.hideMedia ? [] : [{ id: 'media' as const, label: t('navMedia'), shortLabel: t('navMediaShort'), icon: Clapperboard, action: (meta?: DockActionMeta) => switchTab('media', meta) }]),
    { id: 'profile', label: t('navProfile'), shortLabel: t('navProfile'), icon: User, action: (meta?: DockActionMeta) => switchTab('profile', meta) },
  ] as const;

  const hasFloatingPlayer = Boolean(audio.activeAudio) || (audio.briefingActive && !nav.location.briefing && !nav.activeArticle);
  const [briefingAutoPlayRequest, setBriefingAutoPlayRequest] = useState(0);
  const handlePlayBriefing = useCallback(() => {
    setBriefingAutoPlayRequest(n => n + 1);
    nav.navigate({ briefing: true });
  }, [nav]);
  const profileStats = useMemo(() => ({
    sources: src.activeSources.length, saved: Object.keys(feeds.savedArticles).length, read: feeds.readArticles.length,
  }), [src.activeSources.length, feeds.savedArticles, feeds.readArticles.length]);

  return (
    <div ref={nav.canvasRef} className={`opennews-canvas ${hasFloatingPlayer ? 'has-mini-player' : ''}`}
      data-cards={prefs.preferences.compactMode ? 'compact' : 'balanced'} data-scale={prefs.preferences.textScale}
      data-feed-images={!prefs.preferences.compactMode}>
      {!prefs.onboarded ? <ErrorBoundary inline><Suspense fallback={<ViewStatus title={t('loadingView')} />}><Onboarding
        theme={prefs.theme} onTheme={prefs.setTheme} preferences={prefs.preferences} onPreferences={updatePreferences}
        sources={src.sources} onSetSourceSubscriptions={src.setSourceSubscriptions}
        onApplyStarterPack={applyStarterPack}
        onCompleteTailored={opts => { applyTailoredSelection(opts); prefs.setOnboarded(true); }}
        onFinish={() => { if (!src.sources.some(s => s.subscribed)) handleLoadDefaultFeed(); prefs.setOnboarded(true); }}
        onConfigure={() => { prefs.setOnboarded(true); nav.openProfile('preferences'); }}
      /></Suspense></ErrorBoundary> : <>
      <a href="#main-content" className="skip-link">{prefs.activeLanguage === 'de' ? 'Zum Inhalt springen' : 'Skip to content'}</a>
      <OfflineIndicator />
      <PWAUpdateBanner />
      <AlertBanner alertBanner={feeds.alertBanner} />

      <DesktopHeader inert={Boolean(nav.activeArticle)} activeTab={nav.activeTab} navItems={navItems}
        shortcutsOpen={shortcuts.showShortcutsHelp}
        onBrandClick={() => (nav.activeTab === 'home' ? nav.scrollToTop() : nav.navigate({ tab: 'home' }))}
        onOpenSaved={() => nav.openSaved('bookmarks')} onOpenQuickSearch={shortcuts.openQuickSearch}
        onToggleShortcuts={() => (shortcuts.showShortcutsHelp ? shortcuts.closeShortcutsHelp() : shortcuts.setShowShortcutsHelp(true))} />

      <AppMainContent prefs={prefs} nav={nav} src={src} ai={ai} reader={reader} audio={audio}
        personalization={personalization} collections={collections} feeds={feeds} notifs={notifs}
        offlinePack={offlinePack} bridges={bridges} shortcuts={shortcuts} backup={backup} deviceSync={deviceSync}
        allowDirectFetch={allowDirectFetch} setAllowDirectFetch={setAllowDirectFetch}
        androidAutoSettings={androidAutoSettings} setAndroidAutoSettings={setAndroidAutoSettings}
        pendingClipUrl={pendingClipUrl} setPendingClipUrl={setPendingClipUrl}
        updatePreferences={updatePreferences} applyStarterPack={applyStarterPack}
        handleApplyTailoredSetup={handleApplyTailoredSetup} handleLoadDefaultFeed={handleLoadDefaultFeed}
        handleOpenArticle={handleOpenArticle} onPlayBriefing={handlePlayBriefing} profileStats={profileStats} />

      <MobileDock navRef={nav.mobileNavRef} ariaLabel={t('navMobileAria')} items={navItems} activeIndex={nav.activeNavIndex}
        inert={Boolean(nav.activeArticle)} motionPreference={prefs.preferences.motion} />

      <AppOverlays prefs={prefs} nav={nav} src={src} ai={ai} reader={reader} audio={audio}
        personalization={personalization} collections={collections} feeds={feeds} offlinePack={offlinePack}
        shortcuts={shortcuts} reducedMotion={reducedMotion} briefingAutoPlayRequest={briefingAutoPlayRequest}
        setPendingClipUrl={setPendingClipUrl} updatePreferences={updatePreferences} handleOpenArticle={handleOpenArticle} />
      </>}
    </div>
  );
}
