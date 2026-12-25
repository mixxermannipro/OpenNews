import { useCallback, useLayoutEffect, useEffect, useRef, useState } from 'react';
import type { ProfilePage } from '../components/settings/Preferences';
import type { SettingsSectionTab } from '../components/settings/SettingsView';
import type { HomeTab } from '../lib/storage/preferences';
import { trackNavigationScroll } from '../lib/ui/scrollNavigation';
import { resolveTabTransition, type TabTransitionMotion, type TabTransitionVia } from '../lib/ui/tabTransition';
import { runViewTransition } from '../lib/ui/viewTransition';
import type { AppTab, NewsArticle } from '../types/news';

export type AppLocation = {
  tab: AppTab;
  profile: ProfilePage;
  settings: SettingsSectionTab;
  saved: 'bookmarks' | 'history';
  article: NewsArticle | null;
  summary?: boolean;
  briefing?: boolean;
};

export const HOME_LOCATION: AppLocation = {
  tab: 'home',
  profile: 'profile',
  settings: 'sources',
  saved: 'bookmarks',
  article: null,
};

export function useAppNavigation({
  onboarded,
  homeCategory,
  hideMedia,
  motionPreference,
  reducedMotion,
}: {
  onboarded: boolean;
  homeCategory: HomeTab;
  hideMedia: boolean;
  motionPreference: 'system' | 'reduced';
  reducedMotion: boolean;
}) {
  const [location, setLocation] = useState<AppLocation>(HOME_LOCATION);
  // Re-evaluate the mobile/desktop dock breakpoint on rotation/resize instead
  // of only once at setup; drives the scroll-listener effect below.
  const [hasWideViewport, setHasWideViewport] = useState<boolean>(() =>
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 48rem)').matches
      : false);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(min-width: 48rem)');
    const onChange = () => setHasWideViewport(query.matches);
    onChange();
    query.addEventListener?.('change', onChange);
    return () => query.removeEventListener?.('change', onChange);
  }, []);
  const locationRef = useRef<AppLocation>(location);
  locationRef.current = location;
  const { tab: activeTab, settings: settingsSection, profile: profilePage, saved: savedPage, article: activeArticle } = location;

  const motionPreferenceRef = useRef<'system' | 'reduced'>(motionPreference);
  useLayoutEffect(() => {
    motionPreferenceRef.current = motionPreference;
  }, [motionPreference]);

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
    const isModalOnlyTransition = Boolean(
      destination.article || current.article || destination.briefing || current.briefing || destination.summary || current.summary,
    );
    if (isModalOnlyTransition) {
      setLocation(destination);
    } else {
      runViewTransition(() => setLocation(destination), { motionPreference: motionPreferenceRef.current });
    }
  }, []);

  const goBack = useCallback(() => {
    if (window.history.state?.openNews) window.history.back();
  }, []);

  const openBriefingRoute = useCallback(() => {
    const destination = { ...HOME_LOCATION, briefing: true };
    locationRef.current = destination;
    window.history.replaceState(null, '');
    window.history.pushState({ openNews: destination }, '');
    setLocation(destination);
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

  useEffect(() => {
    if (hideMedia && activeTab === 'media') {
      navigate({ tab: 'home' });
    }
  }, [hideMedia, activeTab, navigate]);

  const [sourcesInitialOnlyFailed, setSourcesInitialOnlyFailed] = useState(false);
  const [settingsExpandAdvanced, setSettingsExpandAdvanced] = useState(false);

  const openSettings = useCallback((sec: SettingsSectionTab = 'sources', opts?: { onlyFailed?: boolean; expandAdvanced?: boolean }) => {
    setSourcesInitialOnlyFailed(Boolean(opts?.onlyFailed));
    setSettingsExpandAdvanced(Boolean(opts?.expandAdvanced));
    navigate({ tab: 'settings', settings: sec });
  }, [navigate]);

  const openProfile = useCallback((page: ProfilePage = 'profile', opts?: { expandAdvanced?: boolean }) => {
    setSettingsExpandAdvanced(Boolean(opts?.expandAdvanced));
    navigate({ tab: 'profile', profile: page });
  }, [navigate]);

  const openSaved = useCallback((page: 'bookmarks' | 'history') => {
    navigate({ tab: 'saved', saved: page });
  }, [navigate]);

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
    if (hasWideViewport) return;

    const scroller = document.scrollingElement ?? document.documentElement;
    let lastScrollTop = Math.max(0, scroller.scrollTop);
    let trackScroll = trackNavigationScroll(lastScrollTop);
    let lastAppliedHidden = mobileNav?.getAttribute('data-scroll-hidden') === 'true';

    const onScroll = () => {
      if (mobileNav?.getAttribute('data-scrubbing') === 'true') return;
      const domHidden = mobileNav?.getAttribute('data-scroll-hidden') === 'true';
      if (domHidden !== lastAppliedHidden) {
        lastAppliedHidden = domHidden;
        trackScroll = trackNavigationScroll(lastScrollTop);
      }
      const currentTop = Math.max(0, scroller.scrollTop);
      lastScrollTop = currentTop;
      const nextHidden = trackScroll(currentTop, scroller.scrollHeight - scroller.clientHeight);
      if (nextHidden === domHidden) return;
      lastAppliedHidden = nextHidden;
      if (nextHidden) canvas?.setAttribute('data-nav-hidden', 'true');
      else canvas?.removeAttribute('data-nav-hidden');
      mobileNav?.setAttribute('data-scroll-hidden', String(nextHidden));
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [location, activeArticle, onboarded, homeCategory, hasWideViewport]);

  const scrollToTop = useCallback(() => {
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'instant' : 'smooth' });
  }, [reducedMotion]);

  const pendingTabMotionRef = useRef<{ via: TabTransitionVia; fromIndex: number } | null>(null);
  const dockIndexForTab = useCallback((tab: string) => (
    tab === 'home' ? 0
      : tab === 'discover' ? 1
        : tab === 'media' && !hideMedia ? 2
          : hideMedia ? 2 : 3
  ), [hideMedia]);

  const beginTabMotion = useCallback((via: TabTransitionVia, toTab: string) => {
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
  }, [activeTab, dockIndexForTab, reducedMotion]);

  const activeNavIndex = hideMedia
    ? (activeTab === 'home' ? 0 : activeTab === 'discover' ? 1 : 2)
    : (activeTab === 'home' ? 0 : activeTab === 'discover' ? 1 : activeTab === 'media' ? 2 : 3);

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

  return {
    location,
    locationRef,
    activeTab,
    profilePage,
    settingsSection,
    savedPage,
    activeArticle,
    navigate,
    goBack,
    openBriefingRoute,
    openProfile,
    openSaved,
    openSettings,
    sourcesInitialOnlyFailed,
    settingsExpandAdvanced,
    canvasRef,
    mobileNavRef,
    scrollToTop,
    beginTabMotion,
    activeNavIndex,
    tabMotion,
  };
}
