import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bookmark, Check, CheckCircle2, Heart, ListPlus, MoreHorizontal, Share2, ThumbsDown, VolumeX } from 'lucide-react';
import { useShareFeedback } from '../../hooks/useShareFeedback';
import { useI18n } from '../../lib/i18n/i18n';
import { triggerHaptic } from '../../lib/platform/haptics';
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; right: number; openUp: boolean }>({ top: 0, right: 16, openUp: false });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onScrollOrResize = () => setMenuOpen(false);
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScrollOrResize, { passive: true, capture: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [menuOpen]);

  const toggleMenu = () => {
    triggerHaptic('selection');
    if (menuOpen) {
      setMenuOpen(false);
      return;
    }
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUp = spaceBelow < 240 && rect.top > 240;
      setMenuPos({
        top: openUp ? rect.top - 6 : rect.bottom + 6,
        right: Math.max(12, window.innerWidth - rect.right),
        openUp,
      });
    }
    setMenuOpen(true);
  };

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
  const menuItemClass = 'flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--control)]';

  return (
    <div className={`${position[layout]} -mr-1.5 shrink-0 items-center`}>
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
      {!overlay && (
        <button
          ref={triggerRef}
          type="button"
          data-testid="card-more-btn"
          className={buttonStyle}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label={`${t('moreLabel')}: ${article.title}`}
          title={t('moreLabel')}
          onClick={toggleMenu}
        >
          <MoreHorizontal size={16} aria-hidden="true" />
        </button>
      )}
      {menuOpen && typeof document !== 'undefined' && createPortal(
        <div
          ref={menuRef}
          role="menu"
          data-testid="card-more-menu"
          style={{
            position: 'fixed',
            top: menuPos.top,
            right: menuPos.right,
            transform: menuPos.openUp ? 'translateY(-100%)' : undefined,
          }}
          className="z-[70] w-56 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-1.5 shadow-xl"
        >
          <button
            type="button"
            role="menuitem"
            className={menuItemClass}
            onClick={() => {
              void shareArticle(article).then(copied => {
                if (copied) showFeedback('copied');
              }).catch(() => {});
              setMenuOpen(false);
            }}
          >
            {sharedRecently ? (
              <Check size={15} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />
            ) : (
              <Share2 size={15} className="shrink-0 text-[var(--muted)]" aria-hidden="true" />
            )}
            <span>{sharedRecently ? t('linkCopied') : t('share')}</span>
          </button>
          {onToggleQueue && (
            <button
              type="button"
              role="menuitem"
              className={menuItemClass}
              onClick={() => {
                onToggleQueue(article);
                setMenuOpen(false);
              }}
            >
              {inQueue ? (
                <Check size={15} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />
              ) : (
                <ListPlus size={15} className="shrink-0 text-[var(--muted)]" aria-hidden="true" />
              )}
              <span>{inQueue ? t('readerQueueAdded') : t('readerQueueAdd')}</span>
            </button>
          )}
          {onToggleRead && (
            <button
              type="button"
              role="menuitem"
              className={menuItemClass}
              onClick={() => {
                onToggleRead(article);
                setMenuOpen(false);
              }}
            >
              <CheckCircle2
                size={15}
                className={`shrink-0 ${isRead ? 'text-[var(--accent)]' : 'text-[var(--muted)]'}`}
                aria-hidden="true"
              />
              <span>{isRead ? t('markUnread') : t('markRead')}</span>
            </button>
          )}
          {onDismissLessLikeThis && (
            <button
              type="button"
              role="menuitem"
              className={menuItemClass}
              onClick={() => {
                onDismissLessLikeThis(article);
                setMenuOpen(false);
              }}
            >
              <ThumbsDown size={15} className="shrink-0 text-[var(--muted)]" aria-hidden="true" />
              <span>{t('swipeLessLikeThis')}</span>
            </button>
          )}
          {onMuteSource && (
            <button
              type="button"
              role="menuitem"
              data-testid="mute-source-btn"
              className={menuItemClass}
              onClick={() => {
                onMuteSource(article.sourceId, article.sourceName);
                setMenuOpen(false);
              }}
            >
              <VolumeX size={15} className="shrink-0 text-[var(--muted)]" aria-hidden="true" />
              <span>{t('muteSourceBtn')}</span>
            </button>
          )}
        </div>,
        document.body,
      )}
    </div>
  );
}
