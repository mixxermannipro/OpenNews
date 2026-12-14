import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { estimateQueueMinutes, type ReadingProgressEntry } from '../../lib/reader/readerExtras';
import { useI18n } from '../../lib/i18n/i18n';
import type { NewsArticle } from '../../types/news';
import { CompactArticleCard } from '../home/ArticleCards';
import { ViewStatus } from '../shell/ViewStatus';

export function SavedQueueTab({
  queueArticles,
  filteredQueue,
  bookmarkedSet,
  likedSet,
  queueSet,
  readSet,
  readingProgress,
  canReorder,
  onOpenArticle,
  onToggleBookmark,
  onToggleLike,
  onMoveQueueItem,
  onRemoveFromQueue,
}: {
  queueArticles: NewsArticle[];
  filteredQueue: NewsArticle[];
  bookmarkedSet: ReadonlySet<string>;
  likedSet: ReadonlySet<string>;
  queueSet: ReadonlySet<string>;
  readSet: ReadonlySet<string>;
  readingProgress: Record<string, ReadingProgressEntry>;
  canReorder: boolean;
  onOpenArticle: (article: NewsArticle, contextList?: readonly NewsArticle[]) => void;
  onToggleBookmark: (article: NewsArticle) => void;
  onToggleLike: (article: NewsArticle) => void;
  onMoveQueueItem?: (articleId: string, direction: 'up' | 'down') => void;
  onRemoveFromQueue: (articleId: string) => void;
}) {
  const { t } = useI18n();
  const queueTotalMinutes = estimateQueueMinutes(queueArticles);

  if (queueArticles.length === 0) {
    return (
      <ViewStatus title={t('savedQueueEmpty')}>
        {t('savedQueueEmptyHint')}
      </ViewStatus>
    );
  }

  return (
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
                {onMoveQueueItem && canReorder && (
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
  );
}
