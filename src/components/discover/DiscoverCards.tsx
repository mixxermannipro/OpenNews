import React from 'react';
import { Play } from 'lucide-react';
import type { NewsArticle } from '../../types/news';
import { useI18n } from '../../lib/i18n/i18n';
import { ArticleImage } from '../home/ArticleImage';

export const ExploreMosaicCard: React.FC<{
  article: NewsArticle;
  variant?: 'hero' | 'tall' | 'square';
  className?: string;
  onOpen: (article: NewsArticle) => void;
}> = React.memo(function ExploreMosaicCard({
  article,
  variant = 'square',
  className = '',
  onOpen,
}) {
  const { t, categoryLabel, formatRelative } = useI18n();
  const hasMedia = Boolean(article.videoUrl || article.youtubeId || article.audioUrl);
  const hasImage = Boolean(article.imageUrl?.trim());
  const sizeClasses =
    variant === 'hero'
      ? 'min-h-[252px] sm:min-h-[364px] p-4 sm:p-5'
      : variant === 'tall'
        ? 'min-h-[240px] sm:min-h-[364px] p-3.5 sm:p-4'
        : 'min-h-[154px] sm:min-h-[177px] p-3 sm:p-3.5';

  if (!hasImage) {
    return (
      <article
        className={`article-card article-card-interactive group relative overflow-hidden rounded-[16px] border border-[var(--line)] bg-[var(--panel)] transition-colors hover:border-[var(--line)] ${className}`}
      >
        <button
          type="button"
          onClick={() => onOpen(article)}
          className={`relative flex h-full w-full flex-col justify-between gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${sizeClasses}`}
          aria-label={`${t('openArticle')}: ${article.title}`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold tracking-wide text-[var(--muted)]">
              <span
                className="h-1.5 w-1.5 rounded-full shrink-0"
                style={{ backgroundColor: article.sourceColor || 'var(--accent)' }}
                aria-hidden="true"
              />
              {categoryLabel(article.category)}
            </span>
            {hasMedia && (
              <span
                className="grid h-6 w-6 place-items-center rounded-full bg-[var(--control)] text-[var(--ink)]"
                aria-hidden="true"
              >
                <Play className="h-3 w-3 fill-current" />
              </span>
            )}
          </div>

          <div className="min-w-0 space-y-1.5">
            <h3
              className={`font-bold leading-[1.22] tracking-tight text-[var(--ink)] [text-wrap:balance] ${
                variant === 'hero'
                  ? 'line-clamp-3 text-lg sm:text-[1.45rem]'
                  : variant === 'tall'
                    ? 'line-clamp-4 text-[14.5px] sm:text-base'
                    : 'line-clamp-3 text-[13px] sm:text-[13.5px]'
              }`}
            >
              {article.title}
            </h3>
            {article.summary && (
              <p
                className={`text-[11.5px] leading-relaxed text-[var(--muted)] ${
                  variant === 'square' ? 'hidden sm:line-clamp-2' : 'line-clamp-2'
                }`}
              >
                {article.summary}
              </p>
            )}
          </div>

          <div className="flex items-center gap-1 text-[10.5px] sm:text-[11px] text-[var(--muted)] tabular-nums truncate">
            <span className="truncate font-medium text-[var(--muted)]">{article.sourceName}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0">{formatRelative(article.publishedAt)}</span>
          </div>
        </button>
      </article>
    );
  }

  return (
    <article
      className={`article-card article-card-interactive group relative overflow-hidden rounded-[16px] bg-slate-900 ring-1 ring-black/10 dark:ring-white/10 ${className}`}
    >
      <button
        type="button"
        onClick={() => onOpen(article)}
        className={`relative flex h-full w-full flex-col justify-between gap-2 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${sizeClasses}`}
        aria-label={`${t('openArticle')}: ${article.title}`}
      >
        <div className="article-thumbnail pointer-events-none absolute inset-0 overflow-hidden">
          <ArticleImage
            src={article.imageUrl}
            alt={article.title}
            sourceShortCode={article.sourceShortCode}
            sourceColor={article.sourceColor}
            priority={variant === 'hero'}
            className="h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.035]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/38 to-black/10" />
        </div>

        <div className="relative z-10 flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-semibold tracking-wide text-white/85 drop-shadow-sm">
            {categoryLabel(article.category)}
          </span>
          {hasMedia && (
            <span
              className="grid h-6 w-6 place-items-center rounded-full bg-black/55 text-white backdrop-blur-sm"
              aria-hidden="true"
            >
              <Play className="h-3 w-3 fill-current" />
            </span>
          )}
        </div>

        <div className="relative z-10 min-w-0 space-y-1">
          <h3
            className={`font-bold leading-[1.2] tracking-tight text-white [text-wrap:balance] drop-shadow-sm ${
              variant === 'hero'
                ? 'line-clamp-3 text-lg sm:text-[1.45rem]'
                : variant === 'tall'
                  ? 'line-clamp-3 text-[14.5px] sm:text-base'
                  : 'line-clamp-2 text-[13px] sm:text-[13.5px]'
            }`}
          >
            {article.title}
          </h3>
          {variant === 'hero' && article.summary && (
            <p className="hidden sm:line-clamp-2 text-xs leading-relaxed text-white/80">
              {article.summary}
            </p>
          )}
          <div className="flex items-center gap-1 text-[10.5px] sm:text-[11px] text-white/75 tabular-nums truncate">
            <span className="truncate font-medium text-white/95">{article.sourceName}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0">{formatRelative(article.publishedAt)}</span>
          </div>
        </div>
      </button>
    </article>
  );
});
