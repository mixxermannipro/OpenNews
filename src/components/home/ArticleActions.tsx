import { Bookmark, Check, CheckCircle2, Heart, ListPlus, Share2, ThumbsDown, VolumeX } from 'lucide-react';
import { useShareFeedback } from '../../hooks/useShareFeedback';
import { useI18n } from '../../lib/i18n/i18n';
import { shareArticle } from '../../lib/platform/shareArticle';
import type { NewsArticle } from '../../types/news';

export interface CardActionsProps {
  article: NewsArticle;
  isBookmarked: boolean;
  isLiked: boolean;
  inQueue?: boolean;
  isRead?: boolean;
  isOfflineReady?: boolean;
  rankingReason?: string;
  readingProgress?: number;
  onOpen: (article: NewsArticle) => void;
  onToggleBookmark: (article: NewsArticle) => void;
  onToggleLike: (article: NewsArticle) => void;
  onToggleQueue?: (article: NewsArticle) => void;
  onToggleRead?: (article: NewsArticle) => void;
  onDismissLessLikeThis?: (article: NewsArticle) => void;
  onMuteSource?: (sourceId: string, sourceName: string) => void;
}

export function ArticleActions({
  article,
  isBookmarked,
  isLiked,
  inQueue = false,
  isRead = false,
  onToggleBookmark,
  onToggleLike,
  onToggleQueue,
  onToggleRead,
  onDismissLessLikeThis,
  onMuteSource,
  layout = 'row',
}: Omit<CardActionsProps, 'onOpen' | 'readingProgress' | 'isOfflineReady' | 'rankingReason'> & {
  layout?: 'column' | 'row' | 'overlay';
}) {
  const { t } = useI18n();
  const { feedback, showFeedback } = useShareFeedback(1800);
  const sharedRecently = feedback !== '';
  const overlay = layout === 'overlay';
  const style = overlay
    ? 'bg-black/48 text-white ring-1 ring-white/22 backdrop-blur-md hover:bg-black/68'
    : 'text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]';
  const position = {
    column: 'flex flex-col',
    row: 'flex items-center gap-0',
    overlay: 'absolute bottom-3 right-3 z-20 flex gap-1.5',
  };
  const buttonStyle = `reaction-btn flex h-11 w-11 items-center justify-center rounded-full ${style}`;

  return (
    <div className={`${position[layout]} -mr-1.5 shrink-0 items-center`}>
      {onMuteSource && !overlay && (
        <button
          type="button"
          data-testid="mute-source-btn"
          className={buttonStyle}
          onClick={() => onMuteSource(article.sourceId, article.sourceName)}
          aria-label={`${t('muteSourceBtn')}: ${article.sourceName}`}
          title={`${t('muteSourceBtn')}: ${article.sourceName}`}
        >
          <VolumeX size={15} aria-hidden="true" />
        </button>
      )}
      {onDismissLessLikeThis && !overlay && (
        <button
          type="button"
          className={`${buttonStyle} hidden md:flex md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100 transition-opacity`}
          onClick={() => onDismissLessLikeThis(article)}
          aria-label={`${t('swipeLessLikeThis')}: ${article.title}`}
          title={`${t('swipeLessLikeThis')} — ${t('swipeLessLikeThisHint')}`}
        >
          <ThumbsDown size={14} aria-hidden="true" />
        </button>
      )}
      {onToggleRead && !overlay && (
        <button
          type="button"
          className={`${buttonStyle} hidden sm:flex`}
          data-active={isRead || undefined}
          onClick={() => onToggleRead(article)}
          aria-pressed={isRead}
          aria-label={`${isRead ? t('markUnread') : t('markRead')}: ${article.title}`}
          title={isRead ? t('markUnread') : t('markRead')}
        >
          <CheckCircle2
            size={15}
            className={isRead ? 'text-[var(--accent)]' : undefined}
            aria-hidden="true"
          />
        </button>
      )}
      {!overlay && (
        <button
          type="button"
          className={`${buttonStyle} hidden sm:flex`}
          onClick={() => {
            void shareArticle(article).then(copied => {
              if (copied) showFeedback('copied');
            }).catch(() => {});
          }}
          aria-label={`${t('share')}: ${article.title}`}
          title={sharedRecently ? t('linkCopied') : t('share')}
        >
          {sharedRecently ? (
            <Check size={14} className="text-[var(--accent)]" aria-hidden="true" />
          ) : (
            <Share2 size={14} aria-hidden="true" />
          )}
        </button>
      )}
      {onToggleQueue && !overlay && (
        <button
          type="button"
          className={`${buttonStyle} hidden sm:flex`}
          data-active={inQueue || undefined}
          onClick={() => onToggleQueue(article)}
          aria-pressed={inQueue}
          aria-label={`${inQueue ? t('readerQueueAdded') : t('readerQueueAdd')}: ${article.title}`}
          title={inQueue ? t('readerQueueAdded') : t('readerQueueAdd')}
        >
          {inQueue ? (
            <Check size={15} className="text-[var(--accent)]" strokeWidth={2.5} aria-hidden="true" />
          ) : (
            <ListPlus size={15} aria-hidden="true" />
          )}
        </button>
      )}
      <button
        type="button"
        className={buttonStyle}
        data-active={isLiked || undefined}
        onClick={() => onToggleLike(article)}
        aria-pressed={isLiked}
        aria-label={isLiked ? `${t('unlike')}: ${article.title}` : `${t('like')}: ${article.title}`}
      >
        <Heart
          size={16}
          className={isLiked ? 'fill-current text-rose-500 dark:text-rose-400' : undefined}
          aria-hidden="true"
        />
      </button>
      <button
        type="button"
        className={buttonStyle}
        data-active={isBookmarked || undefined}
        onClick={() => onToggleBookmark(article)}
        aria-pressed={isBookmarked}
        aria-label={isBookmarked ? `${t('unbookmark')}: ${article.title}` : `${t('bookmark')}: ${article.title}`}
      >
        <Bookmark
          size={16}
          className={isBookmarked ? 'fill-current text-[var(--accent)]' : undefined}
          aria-hidden="true"
        />
      </button>
    </div>
  );
}
