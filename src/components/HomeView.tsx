import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, Check, CheckCheck, CheckCircle2, ChevronDown, Download, Filter, Headphones, Layers, LoaderCircle, Lock, MoreHorizontal, Pencil, Plus, RefreshCw, Sparkles, X } from 'lucide-react';
import type { NewsArticle, NewsCategory, NewsSource, PersonalizationProfile } from '../types/news';
import { filterFreeStories, matchesUserRegionFilter, type HomeStory } from '../lib/newsFeed';
import { getRegionName, type UserRegion } from '../lib/regionFormat';
import { HOME_TABS, type HomeTab } from '../lib/preferences';
import { featuredStoryIds } from '../lib/featuredStories';
import { computeNextFocusedIndex, shouldHandleGlobalShortcut } from '../lib/keyboardShortcuts';
import { computePullState, PULL_REFRESH_THRESHOLD } from '../lib/pullPhysics';
import { selectHomeStarterPacks } from '../lib/feedRefresh';
import { filterUnreadStories, type ReadingProgressEntry } from '../lib/readerExtras';
import { STARTER_PACKS } from '../lib/catalog';
import { useI18n } from '../lib/i18n';
import { explainFeedStory } from '../lib/feedExplain';
import { evaluateSmartFeed, type SmartFeed } from '../lib/smartFeeds';
import type { OfflinePackProgress } from '../lib/offlinePack';
import { isLikelyPaywalledArticle } from '../lib/publisherPolicy';
import { triggerHaptic } from '../lib/haptics';
import { ViewStatus } from './ViewStatus';
import { ArticleImage } from './ArticleImage';
import { SourceIcon } from './SourceIcon';
import { CATEGORY_TEXT_STYLES, CompactArticleCard, HeadlineArticleCard, SwipeableArticleCard } from './ArticleCards';
import { DailyBriefingCard } from './DailyBriefingCard';
import { SmartFeedModal } from './SmartFeedModal';

const EDITORIAL_TOPICS: readonly NewsArticle['category'][] = [
  'Politik', 'Europa', 'Wirtschaft', 'Technologie', 'Wissenschaft', 'Gesellschaft', 'Kultur', 'Sport',
];

const LANG_DEFAULT_REGION: Record<string, UserRegion> = {
  de: 'DE',
  en: 'UK',
  fr: 'FR',
  es: 'ES',
  it: 'IT',
  pt: 'PT',
};

type HomeTopicFilter = NewsArticle['category'] | 'region' | 'Alle';

interface HomeViewProps {
  stories: HomeStory[];
  hasActiveSources: boolean;
  showHero: boolean;
  onOpenBriefing?: () => void;
  onPlayBriefing?: () => void;
  briefingPlaying?: boolean;
  selectedCategory: HomeTab;
  onSelectCategory: (cat: HomeTab) => void;
  profile: PersonalizationProfile;
  readingQueueIds?: string[];
  readingProgress?: Record<string, ReadingProgressEntry>;
  isLoading: boolean;
  lastUpdatedAt?: number | null;
  pendingNewCount?: number;
  onApplyPending?: () => void;
  onRefresh: (force?: boolean) => Promise<void>;
  onOpenSources: () => void;
  onApplyStarterPack: (sourceIds: readonly string[]) => void;
  onOpenArticle: (article: NewsArticle, contextList?: readonly NewsArticle[]) => void;
  onToggleBookmark: (article: NewsArticle) => void;
  onToggleLike: (article: NewsArticle) => void;
  onToggleQueue?: (article: NewsArticle) => void;
  onToggleRead?: (article: NewsArticle) => void;
  onMarkAllRead?: (articleIds: string[]) => void;
  failedSourceCount?: number;
  onOpenFailedSources?: () => void;
  onDismissLessLikeThis?: (article: NewsArticle) => void;
  onOpenDiscover?: () => void;
  shortcutsSuspended?: boolean;
  selectedTopics?: readonly NewsCategory[];
  allArticles?: NewsArticle[];
  sources?: NewsSource[];
  smartFeeds?: SmartFeed[];
  activeSmartFeedId?: string | null;
  onSelectSmartFeed?: (id: string | null) => void;
  onSaveSmartFeed?: (feed: SmartFeed) => void;
  onDeleteSmartFeed?: (id: string) => void;
  offlineLinks?: ReadonlySet<string>;
  offlinePackProgress?: OfflinePackProgress | null;
  offlinePackStatus?: string;
  onDownloadOfflinePack?: () => void;
  onCancelOfflinePack?: () => void;
  mutedSourceIds?: ReadonlySet<string>;
  onMuteSource?: (sourceId: string, sourceName: string) => void;
  userRegion?: UserRegion;
  hidePaywalled?: boolean;
  onToggleHidePaywalled?: () => void;
}

function HomeSkeleton({ showHero }: { showHero: boolean }) {
  return (
    <div className="space-y-5" aria-hidden="true">
      {showHero && (
        <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
          <div className="settings-group article-card overflow-hidden lg:col-span-7">
            <div className="image-shimmer aspect-[16/10] w-full" />
            <div className="space-y-3 p-4 sm:p-6">
              <div className="image-shimmer h-3 w-20 rounded-full" />
              <div className="image-shimmer h-7 w-11/12 rounded-lg" />
              <div className="image-shimmer h-7 w-3/4 rounded-lg" />
              <div className="image-shimmer h-4 w-full rounded-md" />
              <div className="pt-2 flex items-center justify-between">
                <div className="image-shimmer h-3.5 w-36 rounded-full" />
                <div className="flex gap-2">
                  <div className="image-shimmer h-8 w-8 rounded-full" />
                  <div className="image-shimmer h-8 w-8 rounded-full" />
                </div>
              </div>
            </div>
          </div>
          <div className="settings-group overflow-hidden divide-y divide-[var(--line)] lg:col-span-5">
            {[0, 1, 2, 3].map(index => (
              <div key={index} className="flex items-start gap-3 p-4">
                <div className="image-shimmer h-4 w-5 shrink-0 rounded" />
                <div className="flex-1 space-y-2">
                  <div className="image-shimmer h-3 w-16 rounded-full" />
                  <div className="image-shimmer h-4 w-full rounded-md" />
                  <div className="image-shimmer h-3 w-28 rounded-full" />
                </div>
                <div className="image-shimmer h-[62px] w-[78px] shrink-0 rounded-[10px]" />
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="grid gap-3.5 md:grid-cols-2">
        {[0, 1, 2, 3].map(index => (
          <div key={index} className="settings-group article-card p-3.5 space-y-3">
            <div className="flex items-start gap-3">
              <div className="image-shimmer h-[78px] w-[78px] sm:h-[86px] sm:w-[114px] shrink-0 rounded-[14px]" />
              <div className="flex-1 space-y-2 pt-0.5">
                <div className="image-shimmer h-3 w-16 rounded-full" />
                <div className="image-shimmer h-4 w-full rounded-md" />
                <div className="image-shimmer h-4 w-5/6 rounded-md" />
              </div>
            </div>
            <div className="flex items-center justify-between pt-1">
              <div className="image-shimmer h-3 w-32 rounded-full" />
              <div className="flex gap-2">
                <div className="image-shimmer h-7 w-7 rounded-full" />
                <div className="image-shimmer h-7 w-7 rounded-full" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export const HomeView: React.FC<HomeViewProps> = React.memo(function HomeView({
  stories,
  hasActiveSources,
  showHero,
  onOpenBriefing,
  onPlayBriefing,
  briefingPlaying = false,
  selectedCategory,
  onSelectCategory,
  profile,
  readingQueueIds = [],
  readingProgress = {},
  isLoading,
  lastUpdatedAt,
  pendingNewCount = 0,
  onApplyPending,
  onRefresh,
  onOpenSources,
  onApplyStarterPack,
  onOpenArticle,
  onToggleBookmark,
  onToggleLike,
  onToggleQueue,
  onToggleRead,
  onMarkAllRead,
  failedSourceCount = 0,
  onOpenFailedSources,
  onDismissLessLikeThis,
  onOpenDiscover,
  shortcutsSuspended = false,
  selectedTopics = [],
  allArticles = [],
  sources = [],
  smartFeeds = [],
  activeSmartFeedId = null,
  onSelectSmartFeed,
  onSaveSmartFeed,
  onDeleteSmartFeed,
  offlineLinks,
  offlinePackProgress = null,
  offlinePackStatus = '',
  onDownloadOfflinePack,
  onCancelOfflinePack,
  mutedSourceIds,
  onMuteSource,
  userRegion,
  hidePaywalled = false,
  onToggleHidePaywalled,
}: HomeViewProps) {
  const { lang, t, homeTabLabel, categoryLabel, formatHeaderDate, formatRelative, formatTimelineDate, formatTime } = useI18n();
  const gesture = useRef<{ x: number; y: number; distance: number } | null>(null);
  const pullIndicator = useRef<HTMLDivElement>(null);
  const feedBody = useRef<HTMLDivElement>(null);
  const [gestureRefresh, setGestureRefresh] = useState(false);
  const [topicFilter, setTopicFilter] = useState<HomeTopicFilter>('Alle');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [smartModalOpen, setSmartModalOpen] = useState(false);
  const [editingSmartFeed, setEditingSmartFeed] = useState<SmartFeed | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!moreMenuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!moreMenuRef.current?.contains(event.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMoreMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [moreMenuOpen]);

  const resetPull = () => {
    gesture.current = null;
    const indicator = pullIndicator.current;
    if (indicator) {
      indicator.style.removeProperty('--pull-distance');
      indicator.style.removeProperty('--pull-progress');
      delete indicator.dataset.pulling;
      delete indicator.dataset.visible;
      delete indicator.dataset.ready;
    }
    const body = feedBody.current;
    if (body) {
      body.style.removeProperty('--feed-pull-y');
      delete body.dataset.pulling;
    }
  };

  const quickPacks = useMemo(
    () => selectHomeStarterPacks(STARTER_PACKS, lang, 4),
    [lang],
  );

  const activeSmartFeed = useMemo(
    () => (activeSmartFeedId ? smartFeeds.find(feed => feed.id === activeSmartFeedId) ?? null : null),
    [activeSmartFeedId, smartFeeds],
  );

  const isToday = !activeSmartFeed && selectedCategory === 'Heute';
  const isForYou = !activeSmartFeed && selectedCategory === 'Für dich';
  const isLatest = !activeSmartFeed && selectedCategory === 'Neueste';

  const readSet = useMemo(() => new Set(profile.readIds), [profile.readIds]);
  const queueSet = useMemo(() => new Set(readingQueueIds), [readingQueueIds]);

  const smartFeedStories = useMemo<HomeStory[]>(() => {
    if (!activeSmartFeed) return [];
    const pool = allArticles.length > 0 ? allArticles : stories.map(story => story.lead);
    return evaluateSmartFeed(activeSmartFeed, pool, {
      readIds: readSet,
      offlineLinks,
      mutedSourceIds,
    }).map(article => ({ lead: article, reports: [article] }));
  }, [activeSmartFeed, allArticles, stories, readSet, offlineLinks, mutedSourceIds]);

  const activeStories = activeSmartFeed ? smartFeedStories : stories;

  const [topicsExpanded, setTopicsExpanded] = useState(false);

  const availableTopics = useMemo(() => {
    if (!isToday) return [];
    const present = new Set(activeStories.map(story => story.lead.category));
    return EDITORIAL_TOPICS
      .filter(topic => present.has(topic))
      .sort((a, b) => (profile.topicWeights[b] ?? 0) - (profile.topicWeights[a] ?? 0));
  }, [isToday, activeStories, profile.topicWeights]);

  const sourcesById = useMemo(
    () => new Map(sources.map(source => [source.id, source])),
    [sources],
  );

  const activeUserRegion: UserRegion = useMemo(() => {
    if (userRegion && userRegion !== 'INT') return userRegion;
    return LANG_DEFAULT_REGION[lang] ?? 'DE';
  }, [userRegion, lang]);

  const activeTopic: HomeTopicFilter = isToday && topicFilter !== 'Alle' && (
    topicFilter === 'region' || availableTopics.includes(topicFilter)
  )
    ? topicFilter
    : 'Alle';

  const visibleTopics = useMemo(() => {
    if (topicsExpanded || availableTopics.length <= 5) return availableTopics;
    const top = availableTopics.slice(0, 5);
    if (activeTopic !== 'Alle' && activeTopic !== 'region' && !top.includes(activeTopic)) {
      return [...top.slice(0, 4), activeTopic];
    }
    return top;
  }, [availableTopics, topicsExpanded, activeTopic]);

  const hiddenTopicCount = Math.max(0, availableTopics.length - visibleTopics.length);

  const topicStories = useMemo(() => {
    if (!isToday || activeTopic === 'Alle') return activeStories;
    if (activeTopic === 'region') {
      return activeStories.filter(story =>
        story.reports.some(report =>
          matchesUserRegionFilter(report, activeUserRegion, sourcesById.get(report.sourceId)?.region),
        ),
      );
    }
    return activeStories.filter(story => story.lead.category === activeTopic);
  }, [isToday, activeTopic, activeStories, activeUserRegion, sourcesById]);

  const filterChipLabel = (filter: HomeTopicFilter) => {
    if (filter === 'Alle') return t('all');
    if (filter === 'region') return getRegionName(activeUserRegion, lang);
    return categoryLabel(filter);
  };

  const hasPaywalledInScope = useMemo(
    () => topicStories.some(story => isLikelyPaywalledArticle(story.lead)),
    [topicStories],
  );

  const paywallFilteredStories = useMemo(
    () => (hidePaywalled ? filterFreeStories(topicStories) : topicStories),
    [hidePaywalled, topicStories],
  );

  const isStoryRead = useCallback(
    (story: HomeStory) => story.reports.some(report => readSet.has(report.id)),
    [readSet],
  );

  const readCountInScope = useMemo(
    () => paywallFilteredStories.reduce((count, story) => count + (isStoryRead(story) ? 1 : 0), 0),
    [paywallFilteredStories, isStoryRead],
  );
  const unreadCountInScope = paywallFilteredStories.length - readCountInScope;

  const filteredStories = useMemo(
    () => filterUnreadStories(paywallFilteredStories, readSet, unreadOnly),
    [paywallFilteredStories, readSet, unreadOnly],
  );

  const batchKey = `${activeSmartFeed ? `smart:${activeSmartFeed.id}` : selectedCategory}:${activeTopic}:${unreadOnly ? 'unread' : 'all'}:${hidePaywalled ? 'free' : 'any'}`;
  const [batch, setBatch] = useState({ key: batchKey, limit: 14 });
  const visibleLimit = batch.key === batchKey ? batch.limit : 14;
  const visibleArticles = filteredStories.slice(0, visibleLimit);
  const readerContextList = useMemo(
    () => filteredStories.slice(0, Math.max(visibleLimit, 36)).map(story => story.lead),
    [filteredStories, visibleLimit],
  );

  const openFromFeed = useCallback(
    (article: NewsArticle) => onOpenArticle(article, readerContextList),
    [onOpenArticle, readerContextList],
  );

  const [focusedStoryId, setFocusedStoryId] = useState<string | null>(null);

  useEffect(() => {
    if (shortcutsSuspended || !hasActiveSources || visibleArticles.length === 0) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!shouldHandleGlobalShortcut(event)) return;
      if (event.key === 'j' || event.key === 'k') {
        event.preventDefault();
        const currentIndex = focusedStoryId
          ? visibleArticles.findIndex(story => story.lead.id === focusedStoryId)
          : -1;
        const nextIndex = computeNextFocusedIndex(
          currentIndex,
          visibleArticles.length,
          event.key === 'j' ? 'next' : 'prev',
        );
        const target = visibleArticles[nextIndex];
        if (!target) return;
        setFocusedStoryId(target.lead.id);
        const container = feedBody.current?.querySelector<HTMLElement>(
          `[data-story-id="${CSS.escape(target.lead.id)}"]`,
        );
        container?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        container?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
      } else if (event.key === 'Enter' && focusedStoryId && !(event.target instanceof HTMLButtonElement)) {
        const target = visibleArticles.find(story => story.lead.id === focusedStoryId);
        if (target) {
          event.preventDefault();
          openFromFeed(target.lead);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shortcutsSuspended, hasActiveSources, visibleArticles, focusedStoryId, openFromFeed]);

  const lead = isToday && showHero ? visibleArticles[0] : undefined;
  const headlines = visibleArticles.slice(lead ? 1 : 0);
  const hasFocusColumn = Boolean(isToday && lead && headlines.length >= 3);
  const focusCount = headlines.length >= 5 ? 5 : 4;
  const focusStories = hasFocusColumn ? headlines.slice(0, focusCount) : [];
  const streamStories = hasFocusColumn ? headlines.slice(focusCount) : headlines;

  const featured = useMemo(() => {
    if (!showHero || isLatest) return new Set<string>();
    if (isToday) {
      // Avoid stacking a wide card directly under the front-page broadsheet split
      return featuredStoryIds(hasFocusColumn ? streamStories.slice(2) : streamStories, { featureLead: false });
    }
    return featuredStoryIds(visibleArticles, { featureLead: selectedCategory === 'Für dich' });
  }, [showHero, isLatest, isToday, hasFocusColumn, streamStories, visibleArticles, selectedCategory]);

  const viewDescription = isToday
    ? t('homeDescToday')
    : selectedCategory === 'Für dich'
      ? t('homeDescForYou')
      : t('homeDescLatest');

  const canSwipeDismiss = Boolean(onDismissLessLikeThis) && (isToday || selectedCategory === 'Für dich');

  const bookmarkedSet = useMemo(() => new Set(profile.bookmarkedIds), [profile.bookmarkedIds]);
  const likedSet = useMemo(() => new Set(profile.likedIds), [profile.likedIds]);

  const explainStory = useCallback(
    (story: HomeStory) =>
      explainFeedStory(story, {
        tab: activeSmartFeed ? 'smart' : selectedCategory,
        smartFeedName: activeSmartFeed?.name,
        profile,
        selectedTopics,
        lang,
        categoryLabel,
      }),
    [activeSmartFeed, selectedCategory, profile, selectedTopics, lang, categoryLabel],
  );

  const cardProps = (story: HomeStory) => {
    const article = story.lead;
    return {
      article,
      isBookmarked: bookmarkedSet.has(article.id),
      isLiked: likedSet.has(article.id),
      inQueue: queueSet.has(article.id),
      isRead: isStoryRead(story),
      isOfflineReady: offlineLinks?.has(article.link),
      rankingReason: explainStory(story),
      readingProgress: readingProgress[article.id]?.ratio,
      onOpen: openFromFeed,
      onToggleBookmark,
      onToggleLike,
      onToggleQueue,
      onToggleRead,
      onMuteSource,
      onDismissLessLikeThis: canSwipeDismiss ? onDismissLessLikeThis : undefined,
    };
  };

  const uniqueSourcesOf = (reports: NewsArticle[]) => {
    const seen = new Set<string>();
    const list: NewsArticle[] = [];
    for (const report of reports) {
      if (!seen.has(report.sourceId)) {
        seen.add(report.sourceId);
        list.push(report);
      }
    }
    return list;
  };

  const related = ({ reports }: HomeStory) => {
    if (reports.length < 2) return null;
    const distinctSources = uniqueSourcesOf(reports);
    const otherSources = [...new Set(reports.slice(1).map(report => report.sourceName))];
    const totalSources = distinctSources.length;
    const summaryLabel = totalSources > 1
      ? t('homeSourcesReport', { count: totalSources })
      : t('homeMoreReports');
    return (
      <details className="cluster-disclosure mt-1 min-w-0 overflow-hidden rounded-[calc(var(--card-radius)*0.68)] border border-[var(--line)] bg-[var(--panel-2)]/70 px-3.5 py-0.5 text-sm">
        <summary className="flex min-h-10 min-w-0 cursor-pointer list-none items-center justify-between gap-2.5 text-xs font-semibold text-[var(--ink)] [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 items-center gap-2">
            {totalSources > 1 && (
              <span className="flex shrink-0 -space-x-1.5" aria-hidden="true">
                {distinctSources.slice(0, 3).map(report => (
                  <span key={report.sourceId} className="inline-flex rounded-[5px] ring-2 ring-[var(--panel)]">
                    <SourceIcon
                      source={{ id: report.sourceId, shortCode: report.sourceShortCode, accentColor: report.sourceColor }}
                      size="h-4 w-4 rounded-[4px] text-[6.5px]"
                    />
                  </span>
                ))}
              </span>
            )}
            <span className="min-w-0 truncate">
              {summaryLabel}
              {otherSources.length > 0 && (
                <span className="font-normal text-[var(--muted)]"> · {otherSources.slice(0, 3).join(', ')}</span>
              )}
            </span>
          </span>
          <ChevronDown size={15} className="cluster-chevron shrink-0 text-[var(--muted)]" aria-hidden="true" />
        </summary>
        <ul className="divide-y divide-[var(--line)] border-t border-[var(--line)] pb-1">
          {reports.slice(1).map(report => (
            <li key={report.id}>
              <button
                className="flex min-h-11 w-full flex-col justify-center gap-0.5 py-2 text-left transition-colors hover:text-[var(--accent)]"
                type="button"
                onClick={() => openFromFeed(report)}
              >
                <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--muted)] tabular-nums">
                  <SourceIcon
                    source={{ id: report.sourceId, shortCode: report.sourceShortCode, accentColor: report.sourceColor }}
                    size="h-3.5 w-3.5 rounded-[3px] text-[6px]"
                  />
                  <span>{report.sourceName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-normal">{formatRelative(report.publishedAt)}</span>
                </span>
                <span className="text-[13.5px] font-medium leading-snug text-[var(--ink)]">{report.title}</span>
              </button>
            </li>
          ))}
        </ul>
      </details>
    );
  };

  const storyDetails = (story: HomeStory) => {
    if (story.reports.length < 2) return null;
    return (
      <div className="space-y-1">
        {related(story)}
      </div>
    );
  };

  const renderStories = (items: HomeStory[]) => items.map(story => {
    const large = featured.has(story.lead.id);
    const Card = large ? HeadlineArticleCard : CompactArticleCard;
    const isFocused = focusedStoryId === story.lead.id;
    return (
      <div
        key={story.lead.id}
        data-story-id={story.lead.id}
        className={`${large ? 'min-w-0 md:col-span-2' : 'min-w-0'} ${isFocused ? 'rounded-[var(--card-radius)] ring-2 ring-[var(--accent)]' : ''}`}
      >
        <SwipeableArticleCard article={story.lead} enabled={canSwipeDismiss} onDismiss={onDismissLessLikeThis}>
          <Card {...cardProps(story)} />
        </SwipeableArticleCard>
        {storyDetails(story)}
      </div>
    );
  });

  const days = new Map<string, HomeStory[]>();
  if (isLatest) {
    for (const story of visibleArticles) {
      const day = formatTimelineDate(new Date(story.lead.publishedAt));
      const storiesOnDay = days.get(day);
      if (storiesOnDay) storiesOnDay.push(story);
      else days.set(day, [story]);
    }
  }

  return (
    <section
      aria-label={t('homeAria')}
      className="screen-entry space-y-5"
      onTouchStart={event => {
        if (!hasActiveSources || window.scrollY > 1 || isLoading || gestureRefresh || event.touches.length !== 1) return;
        const { clientX, clientY } = event.touches[0];
        gesture.current = { x: clientX, y: clientY, distance: 0 };
        pullIndicator.current?.setAttribute('data-pulling', '');
        feedBody.current?.setAttribute('data-pulling', '');
      }}
      onTouchMove={event => {
        const start = gesture.current;
        if (!start) return;
        if (window.scrollY > 1 || event.touches.length !== 1) {
          resetPull();
          return;
        }
        const { clientX, clientY } = event.touches[0];
        const dy = clientY - start.y;
        if (dy < -8 || Math.abs(clientX - start.x) > Math.max(12, dy)) {
          resetPull();
          return;
        }
        start.distance = Math.max(0, dy);
        const pull = computePullState(start.distance, PULL_REFRESH_THRESHOLD);
        const indicator = pullIndicator.current;
        if (indicator) {
          indicator.toggleAttribute('data-visible', pull.distance > 0);
          indicator.toggleAttribute('data-ready', pull.ready);
          indicator.style.setProperty('--pull-distance', `${pull.indicatorOffset}px`);
          indicator.style.setProperty('--pull-progress', String(pull.progress));
        }
        const body = feedBody.current;
        if (body) {
          body.style.setProperty('--feed-pull-y', `${pull.contentShift}px`);
        }
      }}
      onTouchEnd={() => {
        const shouldRefresh = (gesture.current?.distance ?? 0) >= PULL_REFRESH_THRESHOLD;
        resetPull();
        if (shouldRefresh && !isLoading && hasActiveSources) {
          setGestureRefresh(true);
          void Promise.resolve(onRefresh(true)).finally(() => setGestureRefresh(false));
        }
      }}
      onTouchCancel={resetPull}
    >
      <div className="relative">
        <p className="sr-only" role="status">
          {gestureRefresh || isLoading ? t('refreshing') : ''}
        </p>
        <div
          ref={pullIndicator}
          className="pull-indicator"
          data-refreshing={gestureRefresh}
          aria-hidden="true"
        >
          {gestureRefresh ? <LoaderCircle size={17} className="animate-spin" /> : <ArrowDown size={17} />}
        </div>

        <div ref={feedBody} className="pull-content space-y-4 sm:space-y-5">
          <div className="screen-heading items-end gap-y-2.5">
            <div className="min-w-0">
              <h1>{t('homeTitle')}</h1>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 tabular-nums">
                <span>{formatHeaderDate(new Date())}</span>
                {lastUpdatedAt && !isLoading && hasActiveSources && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{t('homeUpdatedAt', { time: formatTime(lastUpdatedAt) })}</span>
                  </>
                )}
              </p>
            </div>
            {hasActiveSources && (
              <div className="home-header-actions">
                <div
                  role="group"
                  aria-label={t('homeTabsAria')}
                  className="segmented-control sliding-tabs home-segmented"
                  style={{ '--tab-count': HOME_TABS.length, '--tab-index': HOME_TABS.indexOf(selectedCategory) } as React.CSSProperties}
                >
                  <span className="tab-track" aria-hidden="true"><span className="tab-selection" /></span>
                  {HOME_TABS.map(cat => (
                    <button
                      key={cat}
                      type="button"
                      aria-pressed={!activeSmartFeed && selectedCategory === cat}
                      onClick={() => {
                        if (activeSmartFeed || selectedCategory !== cat) triggerHaptic('selection');
                        onSelectSmartFeed?.(null);
                        onSelectCategory(cat);
                        if (cat !== 'Heute') setTopicFilter('Alle');
                      }}
                      className="choice-pill whitespace-nowrap"
                    >
                      {homeTabLabel(cat)}
                    </button>
                  ))}
                </div>
                <div className="home-action-buttons flex shrink-0 items-center gap-1">
                  {onOpenBriefing && (
                    <button
                      className="briefing-trigger rounded-full px-2.5"
                      type="button"
                      aria-haspopup="dialog"
                      onClick={onOpenBriefing}
                    >
                      <Headphones size={16} className={briefingPlaying ? 'text-[var(--accent)]' : undefined} aria-hidden="true" />
                      <span>{t('briefingTrigger')}</span>
                    </button>
                  )}
                  <div ref={moreMenuRef} className="relative">
                    <button
                      type="button"
                      data-testid="home-more-menu-btn"
                      className="briefing-trigger relative rounded-full px-2.5"
                      aria-haspopup="menu"
                      aria-expanded={moreMenuOpen}
                      aria-label={t('moreLabel')}
                      title={t('moreLabel')}
                      onClick={() => {
                        triggerHaptic('selection');
                        setMoreMenuOpen(prev => !prev);
                      }}
                    >
                      {offlinePackProgress && offlinePackProgress.total > 0 ? (
                        <LoaderCircle size={17} className="animate-spin text-[var(--accent)]" aria-hidden="true" />
                      ) : (
                        <MoreHorizontal size={18} aria-hidden="true" />
                      )}
                    </button>

                    {moreMenuOpen && (
                      <div
                        role="menu"
                        data-testid="home-more-menu"
                        className="absolute right-0 top-full z-40 mt-2 w-64 origin-top-right rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-1.5 shadow-xl"
                      >
                        {smartFeeds.length > 0 && (
                          <div className="space-y-0.5 pb-1">
                            {smartFeeds.map(feed => {
                              const active = activeSmartFeed?.id === feed.id;
                              return (
                                <button
                                  key={feed.id}
                                  type="button"
                                  role="menuitemradio"
                                  aria-checked={active}
                                  data-testid={`smart-feed-tab-${feed.id}`}
                                  onClick={() => {
                                    triggerHaptic('selection');
                                    onSelectSmartFeed?.(active ? null : feed.id);
                                    setMoreMenuOpen(false);
                                  }}
                                  className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors ${
                                    active
                                      ? 'bg-[var(--control)] font-semibold text-[var(--ink)]'
                                      : 'text-[var(--ink)] hover:bg-[var(--control)]/70'
                                  }`}
                                >
                                  <span className="flex min-w-0 items-center gap-2.5">
                                    <Filter size={15} className={active ? 'shrink-0 text-[var(--accent)]' : 'shrink-0 text-[var(--muted)]'} aria-hidden="true" />
                                    <span className="truncate">{feed.name}</span>
                                  </span>
                                  {active && <Check size={15} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {onSaveSmartFeed && (
                          <button
                            type="button"
                            role="menuitem"
                            data-testid="create-smart-feed-btn"
                            onClick={() => {
                              setMoreMenuOpen(false);
                              setEditingSmartFeed(null);
                              setSmartModalOpen(true);
                            }}
                            className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--control)]/70"
                          >
                            <Plus size={15} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />
                            <span>{t('smartFeedCreate')}</span>
                          </button>
                        )}

                        {onDownloadOfflinePack && (
                          <>
                            <div className="my-1 border-t border-[var(--line)]" role="separator" />
                            {offlinePackProgress && offlinePackProgress.total > 0 ? (
                              <div className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm text-[var(--ink)]">
                                <span className="flex min-w-0 items-center gap-2.5 tabular-nums">
                                  <LoaderCircle size={15} className="shrink-0 animate-spin text-[var(--accent)]" aria-hidden="true" />
                                  <span className="truncate">
                                    {t('offlinePackDownloading', {
                                      done: offlinePackProgress.completed,
                                      total: offlinePackProgress.total,
                                    })}
                                  </span>
                                </span>
                                {onCancelOfflinePack && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onCancelOfflinePack();
                                      setMoreMenuOpen(false);
                                    }}
                                    aria-label={t('cancel')}
                                    className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
                                  >
                                    <X size={14} aria-hidden="true" />
                                  </button>
                                )}
                              </div>
                            ) : (
                              <button
                                type="button"
                                role="menuitem"
                                data-testid="offline-pack-btn"
                                onClick={() => {
                                  setMoreMenuOpen(false);
                                  onDownloadOfflinePack();
                                }}
                                className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--control)]/70"
                              >
                                <span className="flex min-w-0 items-center gap-2.5">
                                  <Download size={15} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />
                                  <span className="truncate">{t('offlinePackBtnShort')}</span>
                                </span>
                                {offlineLinks && offlineLinks.size > 0 && (
                                  <span className="shrink-0 text-xs font-medium text-[var(--muted)] tabular-nums">
                                    {offlineLinks.size}
                                  </span>
                                )}
                              </button>
                            )}
                          </>
                        )}

                        <div className="my-1 border-t border-[var(--line)]" role="separator" />
                        <button
                          type="button"
                          role="menuitem"
                          data-testid="home-menu-refresh-btn"
                          disabled={isLoading}
                          onClick={() => {
                            setMoreMenuOpen(false);
                            void onRefresh(true);
                          }}
                          className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--control)]/70 disabled:opacity-50"
                        >
                          <RefreshCw
                            size={15}
                            className={`shrink-0 text-[var(--muted)] ${isLoading ? 'animate-spin text-[var(--accent)]' : ''}`}
                            aria-hidden="true"
                          />
                          <span>{t('refresh')}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {!hasActiveSources ? (
            <div className="settings-group space-y-6 p-6 sm:p-8">
              <div className="max-w-xl space-y-2.5">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--control)] text-[var(--accent)]">
                  <Layers className="h-6 w-6" aria-hidden="true" />
                </span>
                <h2 className="text-2xl font-extrabold tracking-tight text-[var(--ink)]">
                  {t('homeNoSourcesTitle')}
                </h2>
                <p className="text-sm leading-relaxed text-[var(--muted)]">
                  {t('homeNoSourcesDesc')}
                </p>
              </div>

              <div>
                <button type="button" className="primary-action px-6" onClick={onOpenSources}>
                  <Layers className="h-4 w-4" aria-hidden="true" />
                  {t('homeChooseSources')}
                </button>
              </div>

              <div className="space-y-3 border-t border-[var(--line)] pt-5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)]">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                  <span>{t('homeStarterPacksHint')}</span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {quickPacks.map(pack => (
                    <button
                      key={pack.id}
                      type="button"
                      onClick={() => onApplyStarterPack(pack.sourceIds)}
                      className="source-pack-card article-card-interactive flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-left"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[var(--ink)]">{pack.label}</p>
                        <p className="truncate text-xs text-[var(--muted)]">{pack.subtitle}</p>
                      </div>
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--control)] text-[var(--ink)]">
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              {(offlinePackProgress && offlinePackProgress.total > 0) && (
                <div
                  role="status"
                  data-testid="offline-pack-progress"
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--panel-2)] px-3 py-2 text-xs font-medium text-[var(--ink)] tabular-nums"
                >
                  <span className="flex items-center gap-2">
                    <LoaderCircle size={14} className="animate-spin text-[var(--accent)]" aria-hidden="true" />
                    <span>
                      {t('offlinePackDownloading', {
                        done: offlinePackProgress.completed,
                        total: offlinePackProgress.total,
                      })}
                    </span>
                  </span>
                  {onCancelOfflinePack && (
                    <button
                      type="button"
                      onClick={onCancelOfflinePack}
                      aria-label={t('cancel')}
                      className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
                    >
                      <X size={13} aria-hidden="true" />
                      <span>{t('cancel')}</span>
                    </button>
                  )}
                </div>
              )}

              {offlinePackStatus && (
                <p
                  role="status"
                  data-testid="offline-pack-status"
                  className="text-xs font-medium text-[var(--accent)]"
                >
                  {offlinePackStatus}
                </p>
              )}

              <div className="space-y-2.5">
                {activeSmartFeed ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-2.5">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-sm font-bold text-[var(--ink)]">
                        <Filter size={14} className="text-[var(--accent)]" aria-hidden="true" />
                        <span className="truncate">{activeSmartFeed.name}</span>
                        <span className="text-xs font-semibold text-[var(--muted)] tabular-nums">
                          · {filteredStories.length}
                        </span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {onSaveSmartFeed && (
                        <button
                          type="button"
                          data-testid="edit-smart-feed-btn"
                          onClick={() => {
                            setEditingSmartFeed(activeSmartFeed);
                            setSmartModalOpen(true);
                          }}
                          className="choice-pill inline-flex min-h-9 items-center gap-1.5 px-3 text-xs"
                        >
                          <Pencil size={12} aria-hidden="true" />
                          <span>{t('smartFeedEditBtn')}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onSelectSmartFeed?.(null)}
                        className="choice-pill inline-flex min-h-9 items-center gap-1 px-3 text-xs"
                      >
                        <X size={13} aria-hidden="true" />
                        <span>{t('close')}</span>
                      </button>
                    </div>
                  </div>
                ) : isToday ? (
                  <div className="flex flex-col gap-1 border-b border-[var(--line)] sm:flex-row sm:items-center sm:justify-between sm:gap-2">
                    <div
                      role="group"
                      aria-label={t('sourcesCatAll')}
                      className="no-scrollbar topic-rail-fade -mx-1 flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-1 pr-6"
                    >
                      {(['Alle', 'region', ...visibleTopics] as const).map(topic => {
                        const active = activeTopic === topic;
                        return (
                          <button
                            key={topic}
                            type="button"
                            data-topic-filter={topic}
                            data-region-filter={topic === 'region' ? activeUserRegion : undefined}
                            aria-pressed={active}
                            onClick={() => {
                              if (activeTopic !== topic) triggerHaptic('selection');
                              setTopicFilter(topic);
                            }}
                            className={`tactile-press relative inline-flex min-h-11 shrink-0 items-center px-2.5 text-[13.5px] whitespace-nowrap transition-colors ${
                              active
                                ? 'font-bold text-[var(--ink)]'
                                : 'font-medium text-[var(--muted)] hover:text-[var(--ink)]'
                            }`}
                          >
                            {filterChipLabel(topic)}
                            {active && (
                              <span
                                aria-hidden="true"
                                className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-[var(--accent)]"
                              />
                            )}
                          </button>
                        );
                      })}
                      {(hiddenTopicCount > 0 || topicsExpanded) && availableTopics.length > 5 && (
                        <button
                          type="button"
                          aria-expanded={topicsExpanded}
                          onClick={() => setTopicsExpanded(prev => !prev)}
                          className="inline-flex min-h-11 shrink-0 items-center px-2.5 text-xs font-semibold whitespace-nowrap text-[var(--accent)] transition-colors hover:opacity-80"
                        >
                          {topicsExpanded ? t('lessLabel') : `${t('moreLabel')} (+${hiddenTopicCount})`}
                        </button>
                      )}
                    </div>
                    {((onMarkAllRead && unreadCountInScope > 0) || readCountInScope > 0 || unreadOnly || (onToggleHidePaywalled && (hasPaywalledInScope || hidePaywalled))) && (
                      <div className="flex shrink-0 items-center justify-end gap-1 pb-1 sm:pb-0">
                        {onToggleHidePaywalled && (hasPaywalledInScope || hidePaywalled) && (
                          <button
                            type="button"
                            data-testid="free-only-toggle"
                            aria-pressed={hidePaywalled}
                            onClick={() => {
                              triggerHaptic('selection');
                              onToggleHidePaywalled();
                            }}
                            className={`inline-flex min-h-9 shrink-0 items-center gap-1 whitespace-nowrap px-2 text-xs font-semibold transition-colors sm:min-h-11 ${
                              hidePaywalled
                                ? 'text-[var(--accent)]'
                                : 'text-[var(--muted)] hover:text-[var(--ink)]'
                            }`}
                          >
                            <span>{t('homeFreeOnly')}</span>
                          </button>
                        )}
                        {onMarkAllRead && unreadCountInScope > 0 && (
                          <button
                            type="button"
                            onClick={() => onMarkAllRead(filteredStories.flatMap(story => story.reports.map(r => r.id)))}
                            title={t('homeMarkAllRead')}
                            aria-label={t('homeMarkAllRead')}
                            className="inline-flex min-h-9 shrink-0 items-center gap-1 whitespace-nowrap px-2 text-xs font-semibold text-[var(--muted)] transition-colors hover:text-[var(--ink)] sm:min-h-11"
                          >
                            <CheckCheck size={14} aria-hidden="true" />
                            <span>{t('homeMarkAllRead')}</span>
                          </button>
                        )}
                        {(readCountInScope > 0 || unreadOnly) && (
                          <button
                            type="button"
                            aria-pressed={unreadOnly}
                            onClick={() => setUnreadOnly(prev => !prev)}
                            className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap px-2 text-xs font-semibold tabular-nums transition-colors sm:min-h-11 ${
                              unreadOnly
                                ? 'text-[var(--accent)]'
                                : 'text-[var(--muted)] hover:text-[var(--ink)]'
                            }`}
                          >
                            <span>{t('homeUnreadOnly')}</span>
                            <span className="opacity-75">{unreadCountInScope}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm text-[var(--muted)]">
                        {isForYou && selectedTopics.length > 0
                          ? t('forYouPersonalizedHint', {
                            topics: selectedTopics.map(topic => categoryLabel(topic)).join(', '),
                          })
                          : viewDescription}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {onToggleHidePaywalled && (hasPaywalledInScope || hidePaywalled) && (
                          <button
                            type="button"
                            data-testid="free-only-toggle"
                            aria-pressed={hidePaywalled}
                            onClick={() => {
                              triggerHaptic('selection');
                              onToggleHidePaywalled();
                            }}
                            className="choice-pill shrink-0 whitespace-nowrap text-xs"
                          >
                            {t('homeFreeOnly')}
                          </button>
                        )}
                        {onMarkAllRead && unreadCountInScope > 0 && (
                          <button
                            type="button"
                            onClick={() => onMarkAllRead(filteredStories.flatMap(story => story.reports.map(r => r.id)))}
                            className="choice-pill inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs"
                          >
                            <CheckCheck size={14} aria-hidden="true" />
                            {t('homeMarkAllRead')}
                          </button>
                        )}
                        {(readCountInScope > 0 || unreadOnly) && (
                          <button
                            type="button"
                            aria-pressed={unreadOnly}
                            onClick={() => setUnreadOnly(prev => !prev)}
                            className="choice-pill shrink-0 whitespace-nowrap text-xs tabular-nums"
                          >
                            {t('homeUnreadOnly')} · {unreadCountInScope}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
                {failedSourceCount > 0 && onOpenFailedSources && (
                  <button
                    type="button"
                    onClick={onOpenFailedSources}
                    className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/25 bg-rose-500/10 px-3 py-1 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-500/15 dark:text-rose-300"
                  >
                    <AlertTriangle size={13} aria-hidden="true" />
                    <span>{t('homeFailedFeedsNotice', { count: failedSourceCount })}</span>
                  </button>
                )}
                {isLoading && visibleArticles.length > 0 && (
                  <div className="feed-progress-track" role="progressbar" aria-label={t('refreshing')}>
                    <div className="feed-progress-bar" />
                  </div>
                )}
              </div>

              {pendingNewCount > 0 && onApplyPending && (
                <div className="sticky top-[calc(0.75rem+env(safe-area-inset-top))] z-30 flex justify-center pointer-events-none">
                  <button
                    type="button"
                    onClick={onApplyPending}
                    className="liquid-glass-dock pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-[var(--ink)] shadow-lg transition active:scale-95"
                  >
                    <ArrowUp size={15} className="text-[var(--accent)]" aria-hidden="true" />
                    {pendingNewCount === 1
                      ? t('homeNewOne')
                      : t('homeNewMany', { count: pendingNewCount })}
                  </button>
                </div>
              )}

              {visibleArticles.length === 0 ? (
                isLoading ? (
                  <div className="space-y-4">
                    <p role="status" className="sr-only">{t('loadingArticles')}</p>
                    <HomeSkeleton showHero={isToday && showHero} />
                  </div>
                ) : (hidePaywalled && topicStories.length > 0 && paywallFilteredStories.length === 0) ? (
                  <ViewStatus
                    title={t('homeNoToday')}
                    action={onToggleHidePaywalled && (
                      <button type="button" className="choice-pill" onClick={onToggleHidePaywalled}>
                        {t('homeShowAll')}
                      </button>
                    )}
                  />
                ) : unreadOnly && topicStories.length > 0 ? (
                  <ViewStatus
                    title={t('homeAllReadTitle')}
                    action={(
                      <button type="button" className="choice-pill" onClick={() => setUnreadOnly(false)}>
                        {t('homeShowAll')}
                      </button>
                    )}
                  />
                ) : activeSmartFeed ? (
                  <ViewStatus
                    title={t('smartFeedEmpty')}
                    action={(
                      <div className="flex flex-wrap justify-center gap-2">
                        {onSaveSmartFeed && (
                          <button
                            type="button"
                            className="choice-pill"
                            onClick={() => {
                              setEditingSmartFeed(activeSmartFeed);
                              setSmartModalOpen(true);
                            }}
                          >
                            {t('smartFeedEditBtn')}
                          </button>
                        )}
                        <button type="button" className="choice-pill" onClick={() => onSelectSmartFeed?.(null)}>
                          {t('homeShowAll')}
                        </button>
                      </div>
                    )}
                  />
                ) : (
                  <ViewStatus
                    title={selectedCategory === 'Heute'
                      ? t('homeNoToday')
                      : selectedCategory === 'Für dich' ? t('homeNoForYou') : t('homeNoLatest')}
                    action={selectedCategory !== 'Neueste' ? (
                      <button type="button" className="choice-pill" onClick={() => onSelectCategory('Neueste')}>{t('homeGoLatest')}</button>
                    ) : (
                      <button type="button" className="choice-pill" onClick={() => void onRefresh(true)}>{t('retry')}</button>
                    )}
                  />
                )
              ) : (
                <div className="feed-content space-y-6" key={batchKey}>
                  {isToday ? (
                    <>
                      {activeTopic === 'Alle' && !unreadOnly && visibleArticles.length >= 3 && (
                        <DailyBriefingCard
                          articles={allArticles.length > 0 ? allArticles : stories.map(s => s.lead)}
                          onOpenArticle={openFromFeed}
                          onPlayBriefing={onPlayBriefing}
                        />
                      )}
                      {lead && (
                        <div className={hasFocusColumn ? 'grid gap-5 lg:grid-cols-12 lg:items-start' : undefined}>
                          <div className={hasFocusColumn ? 'min-w-0 lg:col-span-7 xl:col-span-7' : 'min-w-0'}>
                            <SwipeableArticleCard article={lead.lead} enabled={canSwipeDismiss} onDismiss={onDismissLessLikeThis}>
                              <HeadlineArticleCard {...cardProps(lead)} lead leadIndex={hasFocusColumn ? '01' : undefined} />
                            </SwipeableArticleCard>
                            {storyDetails(lead)}
                          </div>

                          {hasFocusColumn && (
                            <section
                              aria-labelledby="today-headlines"
                              className="settings-group article-card min-w-0 overflow-hidden lg:col-span-5 xl:col-span-5"
                            >
                              <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-2.5">
                                <h2
                                  id="today-headlines"
                                  className="text-[11px] font-bold uppercase tracking-[0.09em] text-[var(--muted)]"
                                >
                                  {t('homeHeadlines')}
                                </h2>
                                <span className="text-[11px] font-semibold tabular-nums text-[var(--muted)]">
                                  02 – 0{focusStories.length + 1}
                                </span>
                              </div>
                              <ol className="divide-y divide-[var(--line)]">
                                {focusStories.map((story, idx) => {
                                  const article = story.lead;
                                  const distinctSources = uniqueSourcesOf(story.reports);
                                  const isRowRead = readSet.has(article.id);
                                  const paywalled = isLikelyPaywalledArticle(article);
                                  const rowRatio = readingProgress[article.id]?.ratio;
                                  const rowPct = rowRatio && rowRatio >= 0.12 && rowRatio < 0.92 ? Math.round(rowRatio * 100) : 0;
                                  const categoryColor = article.isBreaking
                                    ? 'text-rose-700 dark:text-rose-400'
                                    : (CATEGORY_TEXT_STYLES[article.category] || 'text-[var(--accent)]');
                                  return (
                                    <li key={article.id}>
                                      <button
                                        type="button"
                                        onClick={() => openFromFeed(article)}
                                        className="group flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[var(--control)]/55 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent)]"
                                      >
                                        <span className="w-5 shrink-0 pt-0.5 text-xs font-bold tabular-nums text-[var(--muted)]/80">
                                          0{idx + 2}
                                        </span>
                                        <div className="min-w-0 flex-1">
                                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                            <span className={`text-[11px] font-bold tracking-wide ${categoryColor}`}>
                                              {article.isBreaking
                                                ? `${t('breaking')} · ${categoryLabel(article.category)}`
                                                : categoryLabel(article.category)}
                                            </span>
                                            {paywalled && (
                                              <span className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-[var(--muted)]">
                                                <Lock size={9} aria-hidden="true" />
                                                {t('paywallSourceOnlyBadge')}
                                              </span>
                                            )}
                                            {distinctSources.length > 1 && (
                                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold tabular-nums text-[var(--muted)]">
                                                <span className="flex -space-x-1" aria-hidden="true">
                                                  {distinctSources.slice(0, 3).map(src => (
                                                    <span key={src.sourceId} className="inline-flex rounded-[4px] ring-1 ring-[var(--panel)]">
                                                      <SourceIcon
                                                        source={{ id: src.sourceId, shortCode: src.sourceShortCode, accentColor: src.sourceColor }}
                                                        size="h-3.5 w-3.5 rounded-[3px] text-[6px]"
                                                      />
                                                    </span>
                                                  ))}
                                                </span>
                                                <span>+{distinctSources.length - 1}</span>
                                              </span>
                                            )}
                                          </div>
                                          <h3 className={`mt-1 line-clamp-2 [overflow-wrap:break-word] hyphens-auto text-[14.5px] font-bold leading-[1.32] tracking-[-0.015em] [text-wrap:balance] transition-opacity [@media(hover:hover)]:group-hover:opacity-80 ${
                                            isRowRead && !rowPct ? 'text-[var(--ink)]/70' : 'text-[var(--ink)]'
                                          }`}>
                                            {article.title}
                                          </h3>
                                          <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11.5px] text-[var(--muted)] tabular-nums">
                                            <SourceIcon
                                              source={{ id: article.sourceId, shortCode: article.sourceShortCode, accentColor: article.sourceColor }}
                                              size="h-3.5 w-3.5 rounded-[3px] text-[6px]"
                                            />
                                            <span className="font-medium text-[var(--ink)]/85">{article.sourceName}</span>
                                            <span aria-hidden="true">·</span>
                                            <span className="whitespace-nowrap">{formatRelative(article.publishedAt)}</span>
                                            {rowPct > 0 ? (
                                              <span className="whitespace-nowrap font-semibold text-[var(--accent)]">
                                                <span aria-hidden="true">· </span>
                                                {t('readingProgressLabel', { percent: rowPct })}
                                              </span>
                                            ) : isRowRead ? (
                                              <span className="hidden sm:inline whitespace-nowrap">
                                                <span aria-hidden="true">· </span>
                                                {t('readLabel')}
                                              </span>
                                            ) : article.readingTimeMin > 0 ? (
                                              <span className="hidden sm:inline whitespace-nowrap">
                                                <span aria-hidden="true">· </span>
                                                {t('briefingReadMin', { min: article.readingTimeMin })}
                                              </span>
                                            ) : null}
                                            {offlineLinks?.has(article.link) && (
                                              <span data-testid="offline-ready-badge" className="whitespace-nowrap font-semibold text-[var(--accent)]">
                                                <span aria-hidden="true">· </span>
                                                {t('offlineReadyBadge')}
                                              </span>
                                            )}
                                          </div>
                                          {(() => {
                                            const reason = explainStory(story);
                                            return reason ? (
                                              <p
                                                data-testid="feed-reason"
                                                className="mt-1 truncate text-[11px] font-medium text-[var(--muted)]/85"
                                              >
                                                {reason}
                                              </p>
                                            ) : null;
                                          })()}
                                        </div>
                                        {article.imageUrl && (
                                          <div className="article-thumbnail h-[66px] w-[84px] shrink-0 overflow-hidden rounded-[10px] bg-[var(--control)]">
                                            <ArticleImage
                                              src={article.imageUrl}
                                              alt=""
                                              sourceShortCode={article.sourceShortCode}
                                              sourceColor={article.sourceColor}
                                              className="h-full w-full transition-transform duration-300 ease-out group-hover:scale-[1.04]"
                                            />
                                          </div>
                                        )}
                                      </button>
                                    </li>
                                  );
                                })}
                              </ol>
                            </section>
                          )}
                        </div>
                      )}

                      {streamStories.length > 0 && (
                        <section aria-labelledby="today-more">
                          <h2 id="today-more" className="mb-3 text-xl font-bold tracking-tight">
                            {hasFocusColumn ? t('homeMore') : t('homeHeadlines')}
                          </h2>
                          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                            {renderStories(streamStories)}
                          </div>
                        </section>
                      )}
                    </>
                  ) : isLatest ? (
                    [...days].map(([day, items]) => (
                      <section key={day} aria-label={day}>
                        <h2 className="mb-3 text-sm font-semibold tracking-wide text-[var(--muted)]">{day}</h2>
                        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{renderStories(items)}</div>
                      </section>
                    ))
                  ) : (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                      {renderStories(visibleArticles)}
                    </div>
                  )}
                  {filteredStories.length > visibleLimit ? (
                    <div className="flex justify-center pt-1">
                      <button
                        type="button"
                        className="choice-pill px-6"
                        onClick={() => setBatch({ key: batchKey, limit: visibleLimit + 24 })}
                      >
                        {t('homeShowMore')}
                      </button>
                    </div>
                  ) : isToday && visibleArticles.length > 0 ? (
                    <div className="flex flex-col items-center gap-2 border-t border-[var(--line)] pt-7 pb-3 text-center">
                      <CheckCircle2 size={22} className="text-[var(--accent)]" aria-hidden="true" />
                      <p className="text-sm font-bold text-[var(--ink)]">{t('feedCaughtUpTitle')}</p>
                      <p className="text-xs text-[var(--muted)]">{t('feedCaughtUpHint')}</p>
                      {onOpenDiscover && (
                        <button type="button" className="choice-pill mt-1 text-xs" onClick={onOpenDiscover}>
                          {t('navDiscover')}
                        </button>
                      )}
                    </div>
                  ) : null}
                </div>
              )}
            </>
          )}
        </div>
      </div>
      {smartModalOpen && onSaveSmartFeed && (
        <SmartFeedModal
          initial={editingSmartFeed}
          sources={sources}
          articles={allArticles.length > 0 ? allArticles : stories.map(story => story.lead)}
          readIds={readSet}
          offlineLinks={offlineLinks}
          mutedSourceIds={mutedSourceIds}
          onSave={feed => {
            onSaveSmartFeed(feed);
            onSelectSmartFeed?.(feed.id);
            setSmartModalOpen(false);
            setEditingSmartFeed(null);
          }}
          onDelete={
            editingSmartFeed && onDeleteSmartFeed
              ? id => {
                onDeleteSmartFeed(id);
                if (activeSmartFeedId === id) onSelectSmartFeed?.(null);
                setSmartModalOpen(false);
                setEditingSmartFeed(null);
              }
              : undefined
          }
          onClose={() => {
            setSmartModalOpen(false);
            setEditingSmartFeed(null);
          }}
        />
      )}
    </section>
  );
});
