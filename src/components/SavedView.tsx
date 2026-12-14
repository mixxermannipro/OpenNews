import { hasCloudAI } from '../lib/aiClient';
import { WeeklyReview } from './WeeklyReview';
import { selectWeeklyArticles, reviewWeek } from '../lib/weeklyReview';
import { ViewStatus } from './ViewStatus';
import { distinctArticles } from '../lib/newsFeed';
import {
  estimateQueueMinutes,
  exportHighlightsMarkdown,
  type ArticleHighlight,
  type ReadingProgressEntry,
} from '../lib/readerExtras';
import React, { lazy, Suspense, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Copy,
  ExternalLink,
  Folder,
  FolderPlus,
  MessageSquarePlus,
  Minus,
  Plus,
  Search,
  Share2,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import type { ShareCardInput } from '../lib/shareCard';

const LazyShareCardModal = lazy(() =>
  import('./reader/ShareCardModal').then(module => ({ default: module.ShareCardModal })),
);
import type { AIProviderConfig, NewsArticle, NewsCategory, NewsSource, PersonalizationProfile } from '../types/news';
import {
  filterBookmarksByCollection,
  getAllBookmarkTagsWithCounts,
  getFolderArticleCounts,
  type BookmarkCollectionsState,
} from '../lib/bookmarkCollections';
import { useI18n } from '../lib/i18n';
import { safeHref } from '../lib/contentIdentity';
import { normalizeSearchText } from '../lib/sourceSearch';
import { CompactArticleCard } from './ArticleCards';

interface SavedViewProps {
  aiConfig: AIProviderConfig;
  initialPage: 'bookmarks' | 'history';
  history: NewsArticle[];
  articles: NewsArticle[];
  queueArticles: NewsArticle[];
  readingQueueIds?: string[];
  readingProgress?: Record<string, ReadingProgressEntry>;
  highlights: ArticleHighlight[];
  sources: NewsSource[];
  profile: PersonalizationProfile;
  onOpenArticle: (article: NewsArticle, contextList?: readonly NewsArticle[]) => void;
  onToggleBookmark: (article: NewsArticle) => void;
  onToggleLike: (article: NewsArticle) => void;
  onToggleQueue?: (article: NewsArticle) => void;
  onRemoveFromQueue: (articleId: string) => void;
  onMoveQueueItem?: (articleId: string, direction: 'up' | 'down') => void;
  onRemoveHighlight: (id: string) => void;
  onUpdateHighlightNote?: (id: string, note: string) => void;
  onAdjustTopicWeight?: (topic: string, delta: number) => void;
  onRemoveTopicWeight?: (topic: string) => void;
  onAdjustSourceWeight?: (sourceId: string, delta: number) => void;
  onRemoveSourceWeight?: (sourceId: string) => void;
  onClearHistory: () => Promise<void>;
  onBack?: () => void;
  offlineLinks?: ReadonlySet<string>;
  bookmarkCollections?: BookmarkCollectionsState;
  onCreateBookmarkFolder?: (name: string) => void;
  onDeleteBookmarkFolder?: (folderId: string) => void;
  onSetBookmarkFolder?: (articleId: string, folderId: string | undefined) => void;
  onAddBookmarkTag?: (articleId: string, tag: string) => void;
  onRemoveBookmarkTag?: (articleId: string, tag: string) => void;
}

const SAVED_TAB_IDS = ['bookmarks', 'queue', 'quotes', 'likes', 'history', 'algorithm'] as const;
type SavedSubTab = (typeof SAVED_TAB_IDS)[number];

const FILTER_CATEGORIES: Array<Exclude<NewsCategory, 'Alle' | 'Für dich'>> = [
  'Politik',
  'Wirtschaft',
  'Technologie',
  'Wissenschaft',
  'Europa',
  'Gesellschaft',
  'Kultur',
  'Sport',
];

export const SavedView: React.FC<SavedViewProps> = ({
  aiConfig,
  initialPage,
  history,
  articles,
  queueArticles,
  readingQueueIds = [],
  readingProgress = {},
  highlights,
  sources,
  profile,
  onOpenArticle,
  onToggleBookmark,
  onToggleLike,
  onToggleQueue,
  onRemoveFromQueue,
  onMoveQueueItem,
  onRemoveHighlight,
  onUpdateHighlightNote,
  onAdjustTopicWeight,
  onRemoveTopicWeight,
  onAdjustSourceWeight,
  onRemoveSourceWeight,
  onClearHistory,
  onBack,
  offlineLinks,
  bookmarkCollections,
  onCreateBookmarkFolder,
  onDeleteBookmarkFolder,
  onSetBookmarkFolder,
  onAddBookmarkTag,
  onRemoveBookmarkTag,
}) => {
  const { t, categoryLabel } = useI18n();
  const bookmarkedSet = useMemo(() => new Set(profile.bookmarkedIds), [profile.bookmarkedIds]);
  const likedSet = useMemo(() => new Set(profile.likedIds), [profile.likedIds]);
  const queueSet = useMemo(() => new Set(readingQueueIds), [readingQueueIds]);
  const readSet = useMemo(() => new Set(profile.readIds), [profile.readIds]);
  const [subTab, setSubTab] = useState<SavedSubTab>(initialPage);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearStatus, setClearStatus] = useState('');
  const [copiedQuotes, setCopiedQuotes] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | Exclude<NewsCategory, 'Alle' | 'Für dich'>>('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [activeFolderId, setActiveFolderId] = useState<'all' | 'unfiled' | string>('all');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [showFolderForm, setShowFolderForm] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [organizingArticleId, setOrganizingArticleId] = useState<string | null>(null);
  const [tagDraft, setTagDraft] = useState('');
  const [shareCardInput, setShareCardInput] = useState<ShareCardInput | null>(null);
  const copyTimerRef = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(copyTimerRef.current), []);

  const tabs = [
    { id: 'bookmarks' as const, label: t('savedTabBookmarks') },
    { id: 'queue' as const, label: `${t('savedTabQueue')}${queueArticles.length ? ` (${queueArticles.length})` : ''}` },
    { id: 'quotes' as const, label: `${t('savedTabQuotes')}${highlights.length ? ` (${highlights.length})` : ''}` },
    { id: 'likes' as const, label: t('savedTabLikes') },
    { id: 'history' as const, label: t('savedTabHistory') },
    { id: 'algorithm' as const, label: t('savedTabProfile') },
  ];

  const clearHistory = async () => {
    try {
      await onClearHistory();
      setConfirmClear(false);
      setClearStatus(t('savedCleared'));
    } catch {
      setConfirmClear(false);
      setClearStatus(t('savedClearError'));
    }
  };

  const allKnownArticles = useMemo(
    () => distinctArticles([...articles, ...history, ...queueArticles]),
    [articles, history, queueArticles],
  );

  const { week, weeklyArticles } = useMemo(() => {
    const current = new Date();
    return {
      week: reviewWeek(current),
      weeklyArticles: selectWeeklyArticles(allKnownArticles, profile, current.getTime()),
    };
  }, [allKnownArticles, profile]);

  const bookmarkedArticles = useMemo(
    () => distinctArticles(articles.filter((a) => bookmarkedSet.has(a.id))),
    [articles, bookmarkedSet],
  );

  const likedArticles = useMemo(
    () => distinctArticles(articles.filter((a) => likedSet.has(a.id))),
    [articles, likedSet],
  );

  const availableSources = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of allKnownArticles) map.set(a.sourceId, a.sourceName);
    for (const h of highlights) {
      if (!map.has(h.sourceName)) map.set(h.sourceName, h.sourceName);
    }
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [allKnownArticles, highlights]);

  const deferredSearchQuery = useDeferredValue(searchQuery);
  const normalizedQuery = normalizeSearchText(deferredSearchQuery);

  const filterArticlesList = (list: NewsArticle[]) =>
    list.filter(article => {
      if (categoryFilter !== 'all' && article.category !== categoryFilter) return false;
      if (sourceFilter !== 'all' && article.sourceId !== sourceFilter && article.sourceName !== sourceFilter) return false;
      if (!normalizedQuery) return true;
      const haystack = normalizeSearchText(`${article.title} ${article.summary} ${article.sourceName}`);
      return haystack.includes(normalizedQuery);
    });

  const filteredQueue = useMemo(() => filterArticlesList(queueArticles), [queueArticles, categoryFilter, sourceFilter, normalizedQuery]);
  const filteredQuotes = useMemo(
    () =>
      highlights.filter(item => {
        if (sourceFilter !== 'all' && item.sourceName !== sourceFilter) {
          const matchedSource = availableSources.find(([id]) => id === sourceFilter)?.[1];
          if (item.sourceName !== matchedSource) return false;
        }
        if (!normalizedQuery) return true;
        const haystack = normalizeSearchText(`${item.quote} ${item.note ?? ''} ${item.articleTitle} ${item.sourceName}`);
        return haystack.includes(normalizedQuery);
      }),
    [highlights, sourceFilter, availableSources, normalizedQuery],
  );

  const folderCounts = useMemo(
    () => (bookmarkCollections ? getFolderArticleCounts(bookmarkedArticles, bookmarkCollections) : null),
    [bookmarkedArticles, bookmarkCollections],
  );

  const allBookmarkTags = useMemo(
    () => (bookmarkCollections ? getAllBookmarkTagsWithCounts(bookmarkedArticles, bookmarkCollections) : []),
    [bookmarkedArticles, bookmarkCollections],
  );

  const collectionFilteredBookmarks = useMemo(
    () => (bookmarkCollections
      ? filterBookmarksByCollection(bookmarkedArticles, bookmarkCollections, {
        folderId: activeFolderId,
        tag: activeTag ?? undefined,
      })
      : bookmarkedArticles),
    [bookmarkedArticles, bookmarkCollections, activeFolderId, activeTag],
  );

  const activeList = useMemo(() => {
    const base = subTab === 'history'
      ? history
      : subTab === 'bookmarks'
        ? collectionFilteredBookmarks
        : likedArticles;
    return filterArticlesList(base);
  }, [subTab, history, collectionFilteredBookmarks, likedArticles, categoryFilter, sourceFilter, normalizedQuery]);

  const handleCopyMarkdown = async () => {
    if (!filteredQuotes.length) return;
    try {
      await navigator.clipboard.writeText(exportHighlightsMarkdown(filteredQuotes));
      setCopiedQuotes(true);
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedQuotes(false), 2200);
    } catch {
      // Clipboard unavailable
    }
  };

  const openQuoteArticle = (item: ArticleHighlight) => {
    const found =
      allKnownArticles.find(a => a.id === item.articleId || (item.articleLink && a.link === item.articleLink)) ?? {
        id: item.articleId,
        sourceId: 'quote',
        sourceName: item.sourceName,
        sourceShortCode: item.sourceName.slice(0, 2).toUpperCase(),
        sourceColor: '#3B82F6',
        title: item.articleTitle,
        summary: item.quote,
        paragraphs: [item.quote],
        link: item.articleLink,
        category: 'Politik',
        publishedAt: item.createdAt,
        readingTimeMin: 2,
        keywords: [],
      };
    onOpenArticle(found, allKnownArticles);
  };

  const topTopics = useMemo(
    () =>
      Object.entries(profile.topicWeights)
        .filter(([, w]) => Math.abs(w) >= 0.05)
        .sort((a, b) => b[1] - a[1]),
    [profile.topicWeights],
  );

  const topSources = useMemo(
    () =>
      Object.entries(profile.sourceWeights)
        .filter(([, w]) => Math.abs(w) >= 0.05)
        .sort((a, b) => b[1] - a[1])
        .map(([id, w]) => ({
          id,
          name: sources.find((s) => s.id === id)?.name || id,
          weight: w,
        })),
    [profile.sourceWeights, sources],
  );

  const queueTotalMinutes = estimateQueueMinutes(queueArticles);
  const showSearchAndFilters = subTab !== 'algorithm';

  return (
    <section aria-label={t('savedTitle')} className="screen-entry space-y-5">
      <div className="space-y-2">
        {onBack && (
          <button className="choice-pill inline-flex items-center gap-2" onClick={onBack} type="button">
            <ArrowLeft size={16} aria-hidden="true" /> {t('back')}
          </button>
        )}
        <div>
          <h1 className="screen-title">
            {subTab === 'history'
              ? t('savedHistoryTitle')
              : subTab === 'algorithm'
                ? t('savedAlgoTitle')
                : subTab === 'queue'
                  ? t('savedTabQueue')
                  : subTab === 'quotes'
                    ? t('savedTabQuotes')
                    : t('savedTitle')}
          </h1>
          <p className="screen-subtitle">
            {t('savedSubtitle')}
          </p>
        </div>
      </div>

      {/* Scroll-safe horizontal tabs so 6 tabs never clip on 344px foldables or phones */}
      <div
        role="group"
        aria-label={t('savedTitle')}
        className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1"
      >
        {tabs.map(tab => (
          <button
            key={tab.id}
            type="button"
            className="choice-pill shrink-0 whitespace-nowrap"
            aria-pressed={subTab === tab.id}
            onClick={() => { setSubTab(tab.id); setConfirmClear(false); }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {showSearchAndFilters && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={event => setSearchQuery(event.target.value)}
              placeholder={t('savedSearchPlaceholder')}
              aria-label={t('savedSearchPlaceholder')}
              className={`preference-input discover-search-input w-full rounded-full text-sm ${searchQuery ? 'discover-search-input-clear' : ''}`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={t('clear')}
                className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-[var(--muted)] hover:text-[var(--ink)]"
              >
                <X size={15} aria-hidden="true" />
              </button>
            )}
          </div>
          {subTab !== 'quotes' && (
            <select
              value={categoryFilter}
              onChange={event => setCategoryFilter(event.target.value as typeof categoryFilter)}
              aria-label={t('sourcesCatAll')}
              className="preference-input min-h-[44px] rounded-full px-3.5 text-xs font-semibold"
            >
              <option value="all">{t('sourcesCatAll')}</option>
              {FILTER_CATEGORIES.map(c => (
                <option key={c} value={c}>{categoryLabel(c)}</option>
              ))}
            </select>
          )}
          {availableSources.length > 0 && (
            <select
              value={sourceFilter}
              onChange={event => setSourceFilter(event.target.value)}
              aria-label={t('savedAllSources')}
              className="preference-input min-h-[44px] rounded-full px-3.5 text-xs font-semibold"
            >
              <option value="all">{t('savedAllSources')}</option>
              {availableSources.map(([id, name]) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </select>
          )}
        </div>
      )}

      <div className="feed-content space-y-5" key={subTab}>
        {(subTab === 'bookmarks' || subTab === 'likes' || subTab === 'history') &&
          weeklyArticles.length >= 1 && (
            <WeeklyReview
              key={JSON.stringify([week, weeklyArticles.map(article => article.id), aiConfig.provider, aiConfig.model])}
              articles={weeklyArticles}
              config={aiConfig}
              profile={profile}
              week={week}
              hasCloudAI={hasCloudAI(aiConfig)}
              onOpenArticle={onOpenArticle}
            />
          )}

        {subTab === 'bookmarks' && bookmarkCollections && (
          <div className="space-y-2.5" data-testid="bookmark-collections-bar">
            <div
              role="group"
              aria-label={t('bookmarkFolderLabel')}
              className="no-scrollbar flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                data-testid="bookmark-folder-all"
                aria-pressed={activeFolderId === 'all'}
                onClick={() => setActiveFolderId('all')}
                className="choice-pill min-h-9 px-3 text-xs tabular-nums"
              >
                {t('bookmarkFoldersAll')} · {bookmarkedArticles.length}
              </button>
              {bookmarkCollections.folders.map(folder => {
                const count = folderCounts?.byFolder[folder.id] ?? 0;
                const active = activeFolderId === folder.id;
                const isCustom = !['folder-arbeit', 'folder-urlaub', 'folder-spaeter'].includes(folder.id);
                return (
                  <span key={folder.id} className="inline-flex items-center">
                    <button
                      type="button"
                      data-testid={`bookmark-folder-${folder.id}`}
                      aria-pressed={active}
                      onClick={() => setActiveFolderId(active ? 'all' : folder.id)}
                      className="choice-pill inline-flex min-h-9 items-center gap-1.5 px-3 text-xs tabular-nums"
                    >
                      <Folder size={12} aria-hidden="true" />
                      <span>{folder.name}</span>
                      <span className="opacity-70">{count}</span>
                    </button>
                    {isCustom && onDeleteBookmarkFolder && (
                      <button
                        type="button"
                        onClick={() => {
                          if (activeFolderId === folder.id) setActiveFolderId('all');
                          onDeleteBookmarkFolder(folder.id);
                        }}
                        aria-label={`${folder.name}: ${t('sourcesDelete')}`}
                        className="ml-0.5 grid h-8 w-8 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-rose-500"
                      >
                        <X size={13} aria-hidden="true" />
                      </button>
                    )}
                  </span>
                );
              })}
              <button
                type="button"
                data-testid="bookmark-folder-unfiled"
                aria-pressed={activeFolderId === 'unfiled'}
                onClick={() => setActiveFolderId(activeFolderId === 'unfiled' ? 'all' : 'unfiled')}
                className="choice-pill min-h-9 px-3 text-xs tabular-nums"
              >
                {t('bookmarkFoldersUnfiled')} · {folderCounts?.unfiled ?? 0}
              </button>
              {onCreateBookmarkFolder && (
                <button
                  type="button"
                  data-testid="bookmark-new-folder-toggle"
                  onClick={() => setShowFolderForm(open => !open)}
                  className="choice-pill inline-flex min-h-9 items-center gap-1 px-3 text-xs"
                >
                  <FolderPlus size={13} aria-hidden="true" />
                  <span>{t('bookmarkFolderAdd')}</span>
                </button>
              )}
            </div>

            {showFolderForm && onCreateBookmarkFolder && (
              <form
                onSubmit={event => {
                  event.preventDefault();
                  const trimmed = newFolderName.trim();
                  if (!trimmed) return;
                  onCreateBookmarkFolder(trimmed);
                  setNewFolderName('');
                  setShowFolderForm(false);
                }}
                className="flex max-w-md items-center gap-2"
              >
                <input
                  type="text"
                  data-testid="new-folder-input"
                  value={newFolderName}
                  onChange={event => setNewFolderName(event.target.value)}
                  placeholder={t('bookmarkFolderNewPlaceholder')}
                  className="preference-input min-w-0 flex-1 text-sm"
                />
                <button
                  type="submit"
                  data-testid="create-folder-btn"
                  disabled={!newFolderName.trim()}
                  className="primary-action min-h-10 px-3.5 text-xs disabled:opacity-50"
                >
                  {t('bookmarkFolderAdd')}
                </button>
              </form>
            )}

            {allBookmarkTags.length > 0 && (
              <div
                role="group"
                aria-label={t('bookmarkFilterByTag')}
                data-testid="bookmark-tag-filter"
                className="flex flex-wrap items-center gap-1.5"
              >
                <Tag size={12} className="text-[var(--muted)]" aria-hidden="true" />
                {allBookmarkTags.map(({ tag, count }) => {
                  const active = activeTag === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      data-testid={`bookmark-tag-chip-${tag}`}
                      aria-pressed={active}
                      onClick={() => setActiveTag(active ? null : tag)}
                      className="choice-pill min-h-8 px-2.5 text-xs tabular-nums"
                    >
                      #{tag} · {count}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {subTab === 'history' && (
          <div className="space-y-2">
            {!confirmClear ? (
              <button type="button" className="choice-pill" onClick={() => setConfirmClear(true)}>
                {t('savedClearHistory')}
              </button>
            ) : (
              <div className="settings-group flex flex-wrap items-center justify-between gap-3 p-4">
                <p className="text-sm font-medium text-[var(--ink)]">
                  {t('savedClearConfirm')}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="choice-pill" onClick={() => setConfirmClear(false)}>
                    {t('cancel')}
                  </button>
                  <button
                    type="button"
                    className="choice-pill bg-rose-600 text-white border-transparent hover:bg-rose-500"
                    onClick={() => void clearHistory()}
                  >
                    {t('savedClearNow')}
                  </button>
                </div>
              </div>
            )}
            {clearStatus && <p role="status" className="text-sm text-[var(--muted)]">{clearStatus}</p>}
          </div>
        )}

        {subTab === 'queue' ? (
          queueArticles.length === 0 ? (
            <ViewStatus title={t('savedQueueEmpty')}>
              {t('savedQueueEmptyHint')}
            </ViewStatus>
          ) : (
            <div className="space-y-4">
              <p className="text-xs font-semibold text-[var(--muted)] tabular-nums">
                {t('savedQueueSummary', { count: filteredQueue.length, min: estimateQueueMinutes(filteredQueue) || queueTotalMinutes })}
              </p>
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                {filteredQueue.map((article, idx) => (
                  <div key={article.id} className="space-y-1.5">
                    <CompactArticleCard
                      article={article}
                      isBookmarked={bookmarkedSet.has(article.id)}
                      isLiked={likedSet.has(article.id)}
                      inQueue={queueSet.has(article.id)}
                      isRead={readSet.has(article.id)}
                      readingProgress={readingProgress[article.id]?.ratio}
                      onOpen={a => onOpenArticle(a, filteredQueue)}
                      onToggleBookmark={onToggleBookmark}
                      onToggleLike={onToggleLike}
                    />
                    <div className="flex items-center justify-between gap-2 px-1">
                      <div className="flex items-center gap-1">
                        {onMoveQueueItem && !normalizedQuery && categoryFilter === 'all' && sourceFilter === 'all' && (
                          <>
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => onMoveQueueItem(article.id, 'up')}
                              aria-label={`${article.title}: ${t('savedMoveUp')}`}
                              title={t('savedMoveUp')}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)] disabled:opacity-35"
                            >
                              <ArrowUp size={14} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === filteredQueue.length - 1}
                              onClick={() => onMoveQueueItem(article.id, 'down')}
                              aria-label={`${article.title}: ${t('savedMoveDown')}`}
                              title={t('savedMoveDown')}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)] disabled:opacity-35"
                            >
                              <ArrowDown size={14} aria-hidden="true" />
                            </button>
                          </>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveFromQueue(article.id)}
                        className="inline-flex min-h-9 items-center gap-1 px-2 text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)]"
                      >
                        <Trash2 size={13} aria-hidden="true" />
                        {t('sourcesDelete')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )
        ) : subTab === 'quotes' ? (
          highlights.length === 0 ? (
            <ViewStatus title={t('savedQuotesEmpty')}>
              {t('savedQuotesEmptyHint')}
            </ViewStatus>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  className="choice-pill inline-flex items-center gap-2"
                  onClick={() => void handleCopyMarkdown()}
                >
                  <Copy size={15} aria-hidden="true" />
                  {copiedQuotes ? t('savedExportCopied') : t('savedExportMarkdown')}
                </button>
              </div>
              <ul className="space-y-3">
                {filteredQuotes.map(item => {
                  const isEditingNote = editingNoteId === item.id;
                  const href = safeHref(item.articleLink);
                  return (
                    <li key={item.id} className="settings-group saved-quote-card p-4 space-y-2.5">
                      <blockquote className="border-l-2 border-[var(--accent)] pl-3 text-[15px] leading-relaxed text-[var(--ink)] font-editorial-serif">
                        „{item.quote}“
                      </blockquote>

                      {item.note && !isEditingNote && (
                        <p className="rounded-xl bg-[var(--control)] px-3 py-2 text-xs leading-relaxed text-[var(--ink)]">
                          {item.note}
                        </p>
                      )}

                      {isEditingNote && onUpdateHighlightNote && (
                        <div className="space-y-2 pt-1">
                          <textarea
                            rows={2}
                            value={noteDraft}
                            onChange={event => setNoteDraft(event.target.value)}
                            placeholder={t('savedNotePlaceholder')}
                            aria-label={t('savedNotePlaceholder')}
                            className="preference-input w-full rounded-2xl p-2.5 text-xs text-[var(--ink)]"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingNoteId(null)}
                              className="choice-pill text-xs"
                            >
                              {t('cancel')}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateHighlightNote(item.id, noteDraft);
                                setEditingNoteId(null);
                              }}
                              className="primary-action min-h-9 px-3.5 text-xs"
                            >
                              {t('save')}
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => openQuoteArticle(item)}
                          className="min-w-0 flex-1 truncate text-left text-xs font-medium text-[var(--muted)] hover:text-[var(--accent)]"
                        >
                          <span className="font-semibold text-[var(--ink)]">{item.sourceName}</span> · {item.articleTitle}
                        </button>
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            data-testid="saved-quote-card-btn"
                            onClick={() =>
                              setShareCardInput({
                                quote: item.quote,
                                title: item.articleTitle,
                                sourceName: item.sourceName,
                                categoryLabel: t('savedTabQuotes'),
                              })
                            }
                            aria-label={t('readerShareAsCard')}
                            title={t('readerShareAsCard')}
                            className="grid h-9 w-9 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
                          >
                            <Share2 size={14} aria-hidden="true" />
                          </button>
                          {onUpdateHighlightNote && (
                            <button
                              type="button"
                              onClick={() => {
                                if (isEditingNote) {
                                  setEditingNoteId(null);
                                } else {
                                  setEditingNoteId(item.id);
                                  setNoteDraft(item.note ?? '');
                                }
                              }}
                              aria-label={item.note ? t('savedNoteEdit') : t('savedNoteAdd')}
                              title={item.note ? t('savedNoteEdit') : t('savedNoteAdd')}
                              className="grid h-9 w-9 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
                            >
                              <MessageSquarePlus size={15} aria-hidden="true" />
                            </button>
                          )}
                          {href && (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={t('readerOpenOriginal')}
                              title={t('readerOpenOriginal')}
                              className="grid h-9 w-9 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
                            >
                              <ExternalLink size={14} aria-hidden="true" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => onRemoveHighlight(item.id)}
                            aria-label={t('sourcesDelete')}
                            className="grid h-9 w-9 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
                          >
                            <Trash2 size={15} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )
        ) : subTab === 'algorithm' ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="settings-group p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink)]">
                  <Sparkles className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                  {t('savedLearnedTopics')}
                </div>
                <span className="text-xs font-medium text-[var(--muted)] tabular-nums">
                  {t('savedReadingTime')}: {Math.floor((profile.totalReadingSeconds || 0) / 60)}m {(profile.totalReadingSeconds || 0) % 60}s
                </span>
              </div>
              {topTopics.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">{t('savedNoLikesHint')}</p>
              ) : (
                <div className="space-y-3">
                  {topTopics.map(([topic, weight]) => {
                    const secs = profile.readingSecondsByTopic?.[topic] ?? 0;
                    const label = categoryLabel(topic);
                    return (
                      <div key={topic} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs font-medium">
                          <span className="truncate text-[var(--ink)]">{label}</span>
                          <div className="flex shrink-0 items-center gap-1">
                            <span className="tabular-nums text-[var(--muted)]">
                              {weight >= 0 ? `+${weight.toFixed(1)}` : weight.toFixed(1)} · {secs > 0 ? `${Math.round(secs)}s` : t('savedTabLikes')}
                            </span>
                            {onAdjustTopicWeight && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onAdjustTopicWeight(topic, -1)}
                                  aria-label={`${label}: ${t('savedWeightDampen')}`}
                                  title={t('savedWeightDampen')}
                                  className="tactile-press grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
                                >
                                  <Minus size={14} aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onAdjustTopicWeight(topic, 1)}
                                  aria-label={`${label}: ${t('savedWeightBoost')}`}
                                  title={t('savedWeightBoost')}
                                  className="tactile-press grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
                                >
                                  <Plus size={14} aria-hidden="true" />
                                </button>
                              </>
                            )}
                            {onRemoveTopicWeight && (
                              <button
                                type="button"
                                onClick={() => onRemoveTopicWeight(topic)}
                                aria-label={`${label}: ${t('savedWeightRemove')}`}
                                title={t('savedWeightRemove')}
                                className="tactile-press grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:bg-rose-500/10 hover:text-rose-500"
                              >
                                <X size={14} aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--control)]">
                          <div
                            className="h-full w-full origin-left rounded-full bg-[var(--accent)] transition-transform duration-300"
                            style={{ transform: `scaleX(${Math.min(1, Math.max(0, weight / 10))})` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="settings-group p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-[var(--ink)]">
                  {t('savedPreferredSources')}
                </span>
              </div>
              {topSources.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">{t('settingsPrivacyNote1')}</p>
              ) : (
                <div className="space-y-2.5">
                  {topSources.map((src) => {
                    const secs = profile.readingSecondsBySource?.[src.id] ?? 0;
                    return (
                      <div key={src.id} className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-medium text-[var(--ink)]">{src.name}</span>
                        <div className="flex shrink-0 items-center gap-1">
                          <span className="tabular-nums font-semibold text-[var(--accent)]">
                            {src.weight >= 0 ? `+${src.weight.toFixed(1)}` : src.weight.toFixed(1)} · {secs > 0 ? `${Math.round(secs)}s` : t('savedTabLikes')}
                          </span>
                          {onAdjustSourceWeight && (
                            <>
                              <button
                                type="button"
                                onClick={() => onAdjustSourceWeight(src.id, -1)}
                                aria-label={`${src.name}: ${t('savedWeightDampen')}`}
                                title={t('savedWeightDampen')}
                                className="tactile-press grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
                              >
                                <Minus size={14} aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onAdjustSourceWeight(src.id, 1)}
                                aria-label={`${src.name}: ${t('savedWeightBoost')}`}
                                title={t('savedWeightBoost')}
                                className="tactile-press grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
                              >
                                <Plus size={14} aria-hidden="true" />
                              </button>
                            </>
                          )}
                          {onRemoveSourceWeight && (
                            <button
                              type="button"
                              onClick={() => onRemoveSourceWeight(src.id)}
                              aria-label={`${src.name}: ${t('savedWeightRemove')}`}
                              title={t('savedWeightRemove')}
                              className="tactile-press grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:bg-rose-500/10 hover:text-rose-500"
                            >
                              <X size={14} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : activeList.length === 0 ? (
          <ViewStatus title={subTab === 'history' ? t('savedNoHistory') : subTab === 'bookmarks' ? t('savedNoBookmarks') : t('savedNoLikes')}>
            {subTab === 'history' ? t('savedNoHistoryHint') : subTab === 'bookmarks'
              ? t('savedNoBookmarksHint')
              : t('savedNoLikesHint')}
          </ViewStatus>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {activeList.map((article) => {
              const itemMeta = subTab === 'bookmarks' ? bookmarkCollections?.items[article.id] : undefined;
              const currentFolder = itemMeta?.folderId
                ? bookmarkCollections?.folders.find(f => f.id === itemMeta.folderId)
                : undefined;
              const isOrganizing = subTab === 'bookmarks' && organizingArticleId === article.id;
              return (
                <div key={article.id} className="space-y-1.5">
                  <CompactArticleCard
                    article={article}
                    isBookmarked={bookmarkedSet.has(article.id)}
                    isLiked={likedSet.has(article.id)}
                    inQueue={queueSet.has(article.id)}
                    isRead={subTab !== 'history' && readSet.has(article.id)}
                    isOfflineReady={offlineLinks?.has(article.link)}
                    readingProgress={readingProgress[article.id]?.ratio}
                    onOpen={a => onOpenArticle(a, activeList)}
                    onToggleBookmark={onToggleBookmark}
                    onToggleLike={onToggleLike}
                    onToggleQueue={onToggleQueue}
                  />
                  {subTab === 'bookmarks' && bookmarkCollections && (onSetBookmarkFolder || onAddBookmarkTag) && (
                    <div className="space-y-2 px-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[var(--muted)]">
                          {currentFolder && (
                            <span className="inline-flex items-center gap-1 font-semibold text-[var(--ink)]">
                              <Folder size={12} className="text-[var(--accent)]" aria-hidden="true" />
                              {currentFolder.name}
                            </span>
                          )}
                          {(itemMeta?.tags ?? []).map(tag => (
                            <span key={tag} className="inline-flex items-center gap-0.5 font-medium text-[var(--accent)]">
                              #{tag}
                              {onRemoveBookmarkTag && (
                                <button
                                  type="button"
                                  onClick={() => onRemoveBookmarkTag(article.id, tag)}
                                  aria-label={`#${tag} ${t('sourcesDelete')}`}
                                  className="ml-0.5 rounded-full p-0.5 text-[var(--muted)] hover:text-rose-500"
                                >
                                  <X size={11} aria-hidden="true" />
                                </button>
                              )}
                            </span>
                          ))}
                        </div>
                        <button
                          type="button"
                          data-testid="bookmark-organize-btn"
                          aria-expanded={isOrganizing}
                          onClick={() => {
                            setOrganizingArticleId(isOrganizing ? null : article.id);
                            setTagDraft('');
                          }}
                          className="inline-flex min-h-8 items-center gap-1 text-xs font-semibold text-[var(--muted)] hover:text-[var(--ink)]"
                        >
                          <Tag size={12} aria-hidden="true" />
                          <span>{t('bookmarkOrganizeBtn')}</span>
                        </button>
                      </div>

                      {isOrganizing && (
                        <div
                          data-testid="bookmark-organize-panel"
                          className="settings-group flex flex-wrap items-center gap-2 p-2.5"
                        >
                          {onSetBookmarkFolder && (
                            <select
                              data-testid="bookmark-folder-select"
                              aria-label={t('bookmarkFolderLabel')}
                              value={itemMeta?.folderId ?? ''}
                              onChange={event => onSetBookmarkFolder(article.id, event.target.value || undefined)}
                              className="preference-input min-h-9 rounded-full px-3 text-xs font-semibold"
                            >
                              <option value="">{t('bookmarkNoFolder')}</option>
                              {bookmarkCollections.folders.map(folder => (
                                <option key={folder.id} value={folder.id}>{folder.name}</option>
                              ))}
                            </select>
                          )}
                          {onAddBookmarkTag && (
                            <form
                              onSubmit={event => {
                                event.preventDefault();
                                if (!tagDraft.trim()) return;
                                onAddBookmarkTag(article.id, tagDraft);
                                setTagDraft('');
                              }}
                              className="flex min-w-[160px] flex-1 items-center gap-1.5"
                            >
                              <input
                                type="text"
                                data-testid="bookmark-tag-input"
                                value={tagDraft}
                                onChange={event => setTagDraft(event.target.value)}
                                placeholder={t('bookmarkTagPlaceholder')}
                                className="preference-input min-h-9 min-w-0 flex-1 rounded-full px-3 text-xs"
                              />
                              <button
                                type="submit"
                                data-testid="bookmark-tag-add-btn"
                                disabled={!tagDraft.trim()}
                                className="choice-pill min-h-9 px-3 text-xs disabled:opacity-50"
                              >
                                {t('bookmarkTagAdd')}
                              </button>
                            </form>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
      {shareCardInput && (
        <Suspense fallback={null}>
          <LazyShareCardModal
            input={shareCardInput}
            onClose={() => setShareCardInput(null)}
          />
        </Suspense>
      )}
    </section>
  );
};
