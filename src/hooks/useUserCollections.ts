import { useCallback, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { triggerHaptic } from '../lib/platform/haptics';
import type { ArticleHighlight } from '../lib/reader/readerExtras';
import { createMuteRule, pruneExpiredMutes, type MuteDuration, type MutedKeywordRule } from '../lib/search/keywordFilter';
import { SMART_FEEDS_STORAGE_KEY, sanitizeSmartFeeds, type SmartFeed } from '../lib/search/smartFeeds';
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
} from '../lib/storage/bookmarkCollections';
import type { NewsArticle } from '../types/news';
import { useLocalStorage } from './useLocalStorage';

export function useUserCollections({
  feedClock,
  setHighlights,
  setReadingQueueIds,
  setSavedArticles,
}: {
  feedClock: number;
  setHighlights: Dispatch<SetStateAction<ArticleHighlight[]>>;
  setReadingQueueIds: Dispatch<SetStateAction<string[]>>;
  setSavedArticles: Dispatch<SetStateAction<Record<string, NewsArticle>>>;
}) {
  const [mutedKeywords, setMutedKeywords] = useLocalStorage<MutedKeywordRule[]>('opennews_muted_keywords', []);
  const prevActiveMutedRef = useRef<MutedKeywordRule[]>([]);
  const activeMutedRules = useMemo(() => {
    const pruned = pruneExpiredMutes(mutedKeywords, feedClock);
    const prev = prevActiveMutedRef.current;
    if (pruned.length === prev.length && pruned.every((r, i) => r.id === prev[i]?.id && r.expiresAt === prev[i]?.expiresAt)) {
      return prev;
    }
    prevActiveMutedRef.current = pruned;
    return pruned;
  }, [mutedKeywords, feedClock]);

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
    setHighlights(prev => prev.map(item => (item.id === id ? { ...item, note: cleaned || undefined } : item)));
  }, [setHighlights]);

  const handleAddHighlight = useCallback((article: NewsArticle, quote: string) => {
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
  }, [setHighlights]);

  const handleAddMuteKeyword = useCallback((keyword: string, duration: MuteDuration) => {
    const rule = createMuteRule(keyword, duration);
    if (!rule) return;
    setMutedKeywords(prev => {
      const cleaned = pruneExpiredMutes(prev);
      if (cleaned.some(item => item.keyword.toLowerCase() === rule.keyword.toLowerCase())) return cleaned;
      return [rule, ...cleaned];
    });
  }, [setMutedKeywords]);

  const handleRemoveMuteKeyword = useCallback((id: string) => {
    setMutedKeywords(prev => prev.filter(item => item.id !== id));
  }, [setMutedKeywords]);

  const handleAddTrackedKeyword = useCallback((keyword: string) => {
    const cleaned = keyword.trim();
    if (cleaned.length < 2) return;
    setTrackedKeywords(prev => (prev.some(k => k.toLowerCase() === cleaned.toLowerCase()) ? prev : [cleaned, ...prev].slice(0, 15)));
  }, [setTrackedKeywords]);

  const handleRemoveTrackedKeyword = useCallback((keyword: string) => {
    setTrackedKeywords(prev => prev.filter(k => k !== keyword));
  }, [setTrackedKeywords]);

  return {
    mutedKeywords,
    setMutedKeywords,
    activeMutedRules,
    trackedKeywords,
    setTrackedKeywords,
    smartFeeds,
    setSmartFeeds,
    activeSmartFeedId,
    setActiveSmartFeedId,
    bookmarkCollections,
    setBookmarkCollections,
    handleSaveSmartFeed,
    handleDeleteSmartFeed,
    handleCreateBookmarkFolder,
    handleDeleteBookmarkFolder,
    handleSetBookmarkFolder,
    handleAddBookmarkTag,
    handleRemoveBookmarkTag,
    handleToggleQueue,
    handleMoveQueueItem,
    handleUpdateHighlightNote,
    handleAddHighlight,
    handleAddMuteKeyword,
    handleRemoveMuteKeyword,
    handleAddTrackedKeyword,
    handleRemoveTrackedKeyword,
  };
}
