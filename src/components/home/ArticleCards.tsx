import React from 'react';
import { Lock, Play } from 'lucide-react';
import { useI18n } from '../../lib/i18n/i18n';
import { TYPE_LABEL_KEY } from '../../lib/i18n/articleLabels';
import { classifyArticleType, detectAndClarifyClickbait } from '../../lib/ai/localEditorialAI';
import { isLikelyPaywalledArticle } from '../../lib/api/publisherPolicy';
import { ArticleActions, type CardActionsProps } from './ArticleActions';
import { ArticleImage } from './ArticleImage';
import { SourceIcon } from '../sources/SourceIcon';

export { ArticleActions, type CardActionsProps } from './ArticleActions';
export { SwipeableArticleCard } from './SwipeableArticleCard';

export const CATEGORY_TEXT_STYLES: Record<string, string> = {
  Politik: 'text-rose-700 dark:text-rose-400',
  Wirtschaft: 'text-emerald-700 dark:text-emerald-400',
  Technologie: 'text-sky-700 dark:text-sky-400',
  Wissenschaft: 'text-indigo-700 dark:text-indigo-400',
  Europa: 'text-blue-700 dark:text-blue-400',
  Gesellschaft: 'text-amber-700 dark:text-amber-400',
  Kultur: 'text-purple-700 dark:text-purple-400',
  Sport: 'text-orange-700 dark:text-orange-400',
};

export const HeadlineArticleCard: React.FC<CardActionsProps & { lead?: boolean; leadIndex?: string }> = React.memo(function HeadlineArticleCard({ article, lead = false, leadIndex, isRead = false, isOfflineReady = false, rankingReason, readingProgress, onOpen, ...actions }) {
  const { t, categoryLabel, formatRelative } = useI18n();
  const Heading = lead ? 'h2' : 'h3';
  const hasVideo = Boolean(article.videoUrl || article.youtubeId);
  const paywalled = React.useMemo(() => isLikelyPaywalledArticle(article), [article]);
  const categoryColor = article.isBreaking
    ? 'text-rose-700 dark:text-rose-400'
    : (CATEGORY_TEXT_STYLES[article.category] || 'text-[var(--accent)]');
  const localizedCategory = categoryLabel(article.category);
  const articleType = React.useMemo(() => classifyArticleType(article), [article]);
  const typeKey = TYPE_LABEL_KEY[articleType];
  const kicker = typeKey ? `${t(typeKey)} · ${localizedCategory}` : localizedCategory;
  const clickbait = React.useMemo(() => detectAndClarifyClickbait(article), [article]);
  const progressPct = readingProgress && readingProgress >= 0.12 && readingProgress < 0.92
    ? Math.round(readingProgress * 100)
    : 0;

  return (
    <article className={`settings-group article-card article-card-interactive relative min-w-0 overflow-hidden ${lead ? 'article-card-lead' : ''}`}>
      <button
        type="button"
        onClick={() => onOpen(article)}
        className="group block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent)]"
      >
        {article.imageUrl && (
          <div className={`article-thumbnail relative w-full overflow-hidden bg-[var(--control)] ${lead ? 'aspect-[16/9] max-h-[24rem]' : 'aspect-[16/9] sm:aspect-[2.15] max-h-[19rem]'}`}>
            <ArticleImage
              key={article.imageUrl}
              src={article.imageUrl}
              alt=""
              sourceShortCode={article.sourceShortCode}
              sourceColor={article.sourceColor}
              priority={lead}
              className="h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.02]"
            />
            {hasVideo && (
              <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-full bg-black/75 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                <Play size={11} fill="currentColor" aria-hidden="true" />
                {t('videoLabel')}
              </span>
            )}
          </div>
        )}
        <div className={`${lead ? 'px-4 pt-3.5 sm:px-6 sm:pt-5' : 'px-4 pt-3.5 sm:px-5 sm:pt-4'}`}>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {leadIndex && (
              <span
                data-testid="lead-story-index"
                className="text-[11.5px] font-extrabold tracking-wide tabular-nums text-[var(--muted)]"
              >
                {leadIndex}
              </span>
            )}
            <p className={`text-[11.5px] font-bold tracking-[0.02em] ${categoryColor}`}>
              {kicker}
            </p>
            {paywalled && (
              <span
                data-testid="paywall-badge"
                className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--control)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--muted)]"
              >
                <Lock size={10} aria-hidden="true" />
                {t('paywallSourceOnlyBadge')}
              </span>
            )}
          </div>
          <Heading
            className={`mt-1.5 font-extrabold tracking-[-0.026em] [overflow-wrap:break-word] hyphens-auto [text-wrap:balance] transition-opacity duration-150 [@media(hover:hover)]:group-hover:opacity-80 ${
              isRead && !progressPct ? 'text-[var(--ink)]/70' : 'text-[var(--ink)]'
            } ${
              lead
                ? 'text-[clamp(1.38rem,4.4vw,1.95rem)] leading-[1.16]'
                : 'text-[clamp(1.16rem,3.8vw,1.48rem)] leading-[1.2]'
            }`}
          >
            {article.title}
          </Heading>
          {clickbait.isClickbait && clickbait.clarifiedLead ? (
            <p className="mt-2 max-w-[65ch] text-[13.5px] leading-[1.52] text-[var(--ink-soft,var(--muted))]">
              <span className="font-semibold text-[var(--accent)]">{t('clickbaitShort')}: </span>
              {clickbait.clarifiedLead}
            </p>
          ) : article.summary && (
            <p className={`mt-2 line-clamp-3 max-w-[65ch] text-[var(--muted)] ${lead ? 'text-[14px] leading-[1.55] sm:text-[15px]' : 'text-[13.5px] leading-[1.5] sm:text-[14.5px]'}`}>
              {article.summary}
            </p>
          )}
        </div>
      </button>
      <div className={`mt-2 flex items-center justify-between gap-x-2 border-t border-[var(--line)]/65 pt-1.5 pb-1.5 ${lead ? 'mx-4 sm:mx-6' : 'mx-4 sm:mx-5'}`}>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-0.5 py-1 text-xs leading-snug text-[var(--muted)] tabular-nums">
          <SourceIcon
            source={{ id: article.sourceId, shortCode: article.sourceShortCode, accentColor: article.sourceColor }}
            size="h-4 w-4 shrink-0 rounded-[4px] text-[7px]"
          />
          <span className="font-semibold text-[var(--ink)]">{article.sourceName}</span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0 whitespace-nowrap">{formatRelative(article.publishedAt)}</span>
          {article.readingTimeMin > 0 && (
            <span className="hidden sm:inline shrink-0 whitespace-nowrap">
              <span aria-hidden="true">· </span>
              {t('briefingReadMin', { min: article.readingTimeMin })}
            </span>
          )}
          {isOfflineReady && (
            <span data-testid="offline-ready-badge" className="shrink-0 whitespace-nowrap font-semibold text-emerald-700 dark:text-emerald-400">
              <span aria-hidden="true">· </span>
              {t('offlineReadyBadge')}
            </span>
          )}
          {progressPct > 0 ? (
            <span className="shrink-0 whitespace-nowrap font-semibold text-[var(--accent)]">
              <span aria-hidden="true">· </span>
              {t('readingProgressLabel', { percent: progressPct })}
            </span>
          ) : isRead ? (
            <span className="hidden sm:inline shrink-0 whitespace-nowrap">
              <span aria-hidden="true">· </span>
              {t('readLabel')}
            </span>
          ) : null}
        </div>
        <ArticleActions article={article} isRead={isRead} {...actions} layout="row" />
      </div>
      {rankingReason && (
        <p
          data-testid="feed-reason"
          className={`pb-2.5 text-[11.5px] font-medium text-[var(--muted)] ${lead ? 'mx-4 sm:mx-6' : 'mx-4 sm:mx-5'}`}
        >
          {rankingReason}
        </p>
      )}
      {progressPct > 0 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] bg-[var(--control)]" aria-hidden="true">
          <div className="h-full bg-[var(--accent)]" style={{ width: `${progressPct}%` }} />
        </div>
      )}
    </article>
  );
});

export const CompactArticleCard: React.FC<CardActionsProps> = React.memo(({
  article,
  isRead = false,
  isOfflineReady = false,
  rankingReason,
  readingProgress,
  onOpen,
  ...actions
}) => {
  const { t, categoryLabel, formatRelative } = useI18n();
  const paywalled = React.useMemo(() => isLikelyPaywalledArticle(article), [article]);
  const categoryColor = article.isBreaking
    ? 'text-rose-700 dark:text-rose-400'
    : (CATEGORY_TEXT_STYLES[article.category] || 'text-[var(--accent)]');
  const localizedCategory = categoryLabel(article.category);
  const articleType = React.useMemo(() => classifyArticleType(article), [article]);
  const typeKey = TYPE_LABEL_KEY[articleType];
  const kicker = typeKey ? `${t(typeKey)} · ${localizedCategory}` : localizedCategory;
  const progressPct = readingProgress && readingProgress >= 0.12 && readingProgress < 0.92
    ? Math.round(readingProgress * 100)
    : 0;

  return (
    <article className="liquid-glass article-card article-card-compact article-card-interactive group relative flex flex-col justify-between overflow-hidden p-3 sm:p-3.5">
      <button
        type="button"
        onClick={() => onOpen(article)}
        className="flex min-w-0 w-full items-start gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-xl"
        aria-label={`${t('openArticle')}: ${article.title}`}
      >
        <div className="article-thumbnail relative h-[76px] w-[76px] sm:h-[84px] sm:w-[112px] shrink-0 overflow-hidden rounded-[12px] bg-[var(--control)]">
          <ArticleImage
            src={article.imageUrl}
            alt=""
            sourceShortCode={article.sourceShortCode}
            sourceColor={article.sourceColor}
            className="h-full w-full transition-transform duration-300 ease-out group-hover:scale-[1.035]"
          />
          {(article.videoUrl || article.youtubeId) && (
            <span className="absolute bottom-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/75 text-white backdrop-blur-sm">
              <Play className="h-3 w-3 fill-current" aria-hidden="true" />
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1 pt-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <p className={`text-[11px] font-bold tracking-[0.02em] ${categoryColor}`}>
              {kicker}
            </p>
            {paywalled && (
              <span
                data-testid="paywall-badge"
                className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--control)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--muted)]"
              >
                <Lock size={9} aria-hidden="true" />
                {t('paywallSourceOnlyBadge')}
              </span>
            )}
          </div>
          <h3 className={`mt-0.5 line-clamp-3 [overflow-wrap:break-word] hyphens-auto text-[14.5px] sm:text-[15px] font-bold leading-[1.32] tracking-[-0.015em] [text-wrap:balance] transition-opacity duration-150 [@media(hover:hover)]:group-hover:opacity-80 ${
            isRead && !progressPct ? 'text-[var(--ink)]/70' : 'text-[var(--ink)]'
          }`}>
            {article.title}
          </h3>
        </div>
      </button>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 pt-0.5">
        <div className="flex min-w-[165px] flex-1 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[var(--muted)] tabular-nums">
          <SourceIcon
            source={{ id: article.sourceId, shortCode: article.sourceShortCode, accentColor: article.sourceColor }}
            size="h-4 w-4 shrink-0 rounded-[4px] text-[7px]"
          />
          <span className="truncate max-w-[140px] font-medium text-[var(--ink)]/90">
            {article.sourceName}
          </span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0 whitespace-nowrap">{formatRelative(article.publishedAt)}</span>
          {article.readingTimeMin > 0 && (
            <span className="hidden sm:inline shrink-0 whitespace-nowrap">
              <span aria-hidden="true">· </span>
              {t('briefingReadMin', { min: article.readingTimeMin })}
            </span>
          )}
          {isOfflineReady && (
            <span data-testid="offline-ready-badge" className="shrink-0 whitespace-nowrap font-semibold text-emerald-700 dark:text-emerald-400">
              <span aria-hidden="true">· </span>
              {t('offlineReadyBadge')}
            </span>
          )}
          {progressPct > 0 ? (
            <span className="shrink-0 whitespace-nowrap font-semibold text-[var(--accent)]">
              <span aria-hidden="true">· </span>
              {t('readingProgressLabel', { percent: progressPct })}
            </span>
          ) : isRead ? (
            <span className="hidden sm:inline shrink-0 whitespace-nowrap">
              <span aria-hidden="true">· </span>
              {t('readLabel')}
            </span>
          ) : null}
        </div>
        <ArticleActions article={article} isRead={isRead} {...actions} layout="row" />
      </div>
      {rankingReason && (
        <p data-testid="feed-reason" className="pt-0.5 text-[11.5px] font-medium text-[var(--muted)]">
          {rankingReason}
        </p>
      )}
      {progressPct > 0 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] bg-[var(--control)]" aria-hidden="true">
          <div className="h-full bg-[var(--accent)]" style={{ width: `${progressPct}%` }} />
        </div>
      )}
    </article>
  );
});
