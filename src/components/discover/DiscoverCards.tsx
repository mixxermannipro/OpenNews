import React from 'react';
import { Play } from 'lucide-react';
import type { NewsArticle } from '../../types/news';
import { useI18n } from '../../lib/i18n/i18n';
import { ArticleActions, type CardActionsProps } from '../home/ArticleCards';
import { ArticleImage } from '../home/ArticleImage';

export const HeroArticleCard: React.FC<CardActionsProps & { badgeLabel?: string; className?: string }> = React.memo(function HeroArticleCard({
  article,
  badgeLabel,
  className = '',
  onOpen,
  ...actions
}) {
  const { t, categoryLabel, formatRelative } = useI18n();
  const resolvedBadge = badgeLabel ?? t('topStory');
  const hasMedia = Boolean(article.videoUrl || article.youtubeId || article.audioUrl);

  return (
    <article
      className={`article-card article-card-interactive group relative overflow-hidden bg-slate-900 shadow-lg ring-1 ring-black/10 dark:ring-white/10 ${className}`}
    >
      <button
        type="button"
        onClick={() => onOpen(article)}
        className="relative flex min-h-[296px] sm:min-h-[348px] h-full w-full flex-col justify-between gap-8 p-5 sm:p-6 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        aria-label={`${t('openArticle')}: ${article.title}`}
      >
        <div className="article-thumbnail pointer-events-none absolute inset-0 overflow-hidden">
          <ArticleImage
            src={article.imageUrl}
            alt={article.title}
            sourceShortCode={article.sourceShortCode}
            sourceColor={article.sourceColor}
            priority
            className="h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.025]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/48 to-black/15" />
        </div>

        <div className="relative z-10 flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-[0.11em] text-white/92 drop-shadow-sm">
            {resolvedBadge}
          </span>
          {hasMedia && (
            <span className="inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-md ring-1 ring-white/20">
              <Play className="h-3 w-3 fill-current" aria-hidden="true" />
              {t('mediaLabel')}
            </span>
          )}
        </div>

        <div className="relative z-10 pb-12">
          <h2 className="line-clamp-3 text-[1.45rem] sm:text-3xl font-bold leading-[1.15] tracking-tight text-white [text-wrap:balance]">
            {article.title}
          </h2>
          {article.summary && (
            <p className="mt-2 line-clamp-2 text-[13.5px] sm:text-sm leading-relaxed text-white/85">
              {article.summary}
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-white/80 tabular-nums">
            <span className="font-semibold text-white">{article.sourceName}</span>
            <span aria-hidden="true">·</span>
            <span>{categoryLabel(article.category)}</span>
            <span aria-hidden="true">·</span>
            <span>{formatRelative(article.publishedAt)}</span>
          </div>
        </div>
      </button>

      <ArticleActions article={article} {...actions} layout="overlay" />
    </article>
  );
});

export const BentoArticleCard: React.FC<CardActionsProps & { tall?: boolean; className?: string }> = React.memo(function BentoArticleCard({
  article,
  tall = false,
  className = '',
  onOpen,
  ...actions
}) {
  const { t, categoryLabel, formatRelative } = useI18n();
  return (
    <article
      className={`article-card article-card-interactive group relative overflow-hidden bg-slate-900 shadow-md ring-1 ring-black/10 dark:ring-white/10 ${className}`}
    >
      <button
        type="button"
        onClick={() => onOpen(article)}
        className={`relative flex w-full flex-col justify-between gap-3 p-3.5 sm:p-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
          tall ? 'h-full min-h-[300px] sm:min-h-[350px]' : 'h-full min-h-[180px] sm:min-h-[192px]'
        }`}
        aria-label={`${t('openArticle')}: ${article.title}`}
      >
        <div className="article-thumbnail pointer-events-none absolute inset-0 overflow-hidden">
          <ArticleImage
            src={article.imageUrl}
            alt={article.title}
            sourceShortCode={article.sourceShortCode}
            sourceColor={article.sourceColor}
            className="h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/48 to-black/15" />
        </div>

        <div className="relative z-10">
          <span className="text-[11px] font-bold tracking-wide text-white/90 drop-shadow-sm">
            {categoryLabel(article.category)}
          </span>
        </div>

        <div className="relative z-10 pb-12">
          <h3 className={`${tall ? 'text-base sm:text-xl line-clamp-3' : 'text-[13.5px] sm:text-[15px] line-clamp-2'} font-bold leading-snug text-white [text-wrap:balance]`}>
            {article.title}
          </h3>
          {article.summary && (
            <p className={`mt-1 text-[11.5px] sm:text-xs leading-relaxed text-white/80 ${tall ? 'line-clamp-3' : 'hidden sm:line-clamp-2'}`}>
              {article.summary}
            </p>
          )}
          <div className="mt-1.5 flex items-center gap-1 text-[10.5px] sm:text-[11px] text-white/78 tabular-nums truncate">
            <span className="font-medium text-white/95 truncate">{article.sourceName}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0">{formatRelative(article.publishedAt)}</span>
          </div>
        </div>
      </button>
      <ArticleActions article={article} {...actions} layout="overlay" />
    </article>
  );
});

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
        className={`article-card article-card-interactive group relative overflow-hidden rounded-[16px] border border-[var(--line)] bg-[var(--surface)] transition-colors hover:border-[var(--line-strong)] ${className}`}
      >
        <button
          type="button"
          onClick={() => onOpen(article)}
          className={`relative flex h-full w-full flex-col justify-between gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${sizeClasses}`}
          aria-label={`${t('openArticle')}: ${article.title}`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold tracking-wide text-[var(--ink-faint)]">
              <span
                className="h-1.5 w-1.5 rounded-full shrink-0"
                style={{ backgroundColor: article.sourceColor || 'var(--accent)' }}
                aria-hidden="true"
              />
              {categoryLabel(article.category)}
            </span>
            {hasMedia && (
              <span
                className="grid h-6 w-6 place-items-center rounded-full bg-[var(--surface-muted)] text-[var(--ink)]"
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
                className={`text-[11.5px] leading-relaxed text-[var(--ink-muted)] ${
                  variant === 'square' ? 'hidden sm:line-clamp-2' : 'line-clamp-2'
                }`}
              >
                {article.summary}
              </p>
            )}
          </div>

          <div className="flex items-center gap-1 text-[10.5px] sm:text-[11px] text-[var(--ink-faint)] tabular-nums truncate">
            <span className="truncate font-medium text-[var(--ink-muted)]">{article.sourceName}</span>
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
