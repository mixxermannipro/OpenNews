import React, { useMemo } from 'react';
import { Lock, Sparkles } from 'lucide-react';
import type { NewsArticle, NewsSource } from '../../types/news';
import { buildPerspectiveComparison } from '../../lib/ai/perspectiveAnalysis';
import { useI18n } from '../../lib/i18n/i18n';
import { formatRegionBadge } from '../../lib/i18n/regionFormat';
import { SourceIcon } from '../sources/SourceIcon';

export const ReaderPerspectivesStrip: React.FC<{
  currentArticle: NewsArticle;
  perspectiveArticles: NewsArticle[];
  sources: NewsSource[];
  hasBYOKKey?: boolean;
  onOpenArticle: (article: NewsArticle) => void;
  onOpenAISummary?: () => void;
}> = ({
  currentArticle,
  perspectiveArticles,
  sources,
  hasBYOKKey = false,
  onOpenArticle,
  onOpenAISummary,
}) => {
  const { t, formatRelative } = useI18n();
  const comparison = useMemo(
    () => buildPerspectiveComparison(currentArticle, perspectiveArticles, sources),
    [currentArticle, perspectiveArticles, sources],
  );

  const otherItems = comparison.items.filter(item => !item.isCurrent);
  if (comparison.sourceCount < 2 || otherItems.length === 0) return null;

  const regionLabel = comparison.regions.map(r => formatRegionBadge(r)).filter(Boolean).join(' · ');

  return (
    <section
      id="reader-perspectives"
      data-testid="reader-perspectives-strip"
      aria-labelledby="reader-perspectives-heading"
      className="mt-8 space-y-3 border-t border-[var(--line)] pt-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="reader-perspectives-heading"
          className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--muted)]"
        >
          {t('readerPerspectivesTitle', { count: comparison.sourceCount })}
        </h2>
        <p className="text-[11.5px] font-medium text-[var(--muted)] tabular-nums">
          {t('readerPerspectivesMeta', { free: comparison.freeCount })}
          {regionLabel ? ` · ${regionLabel}` : ''}
        </p>
      </div>

      <ul className="space-y-2.5">
        {otherItems.map(item => (
          <li key={item.article.id}>
            <button
              type="button"
              onClick={() => onOpenArticle(item.article)}
              className="group w-full rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-3.5 text-left transition-colors hover:border-[var(--accent)]/45"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--muted)] tabular-nums">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink)]">
                  <SourceIcon
                    source={{
                      id: item.article.sourceId,
                      shortCode: item.article.sourceShortCode,
                      accentColor: item.article.sourceColor,
                    }}
                    size="h-4 w-4 rounded-[4px] text-[7px]"
                  />
                  <span>{item.article.sourceName}</span>
                  {item.region && (
                    <span className="font-normal text-[var(--muted)]">{formatRegionBadge(item.region)}</span>
                  )}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  {item.isPaywalled ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--control)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--muted)]">
                      <Lock size={9} aria-hidden="true" />
                      {t('paywallSourceOnlyBadge')}
                    </span>
                  ) : (
                    <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--accent)]">
                      {t('homeFreeOnly')}
                    </span>
                  )}
                  <span>{formatRelative(item.article.publishedAt)}</span>
                </span>
              </div>

              <p className="mt-1.5 text-sm font-bold leading-snug text-[var(--ink)] group-hover:text-[var(--accent)]">
                {item.article.title}
              </p>

              {item.focusTerms.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[var(--muted)]">{t('readerPerspectivesFocus')}:</span>
                  {item.focusTerms.map(term => (
                    <span
                      key={term}
                      className="rounded-full bg-[var(--control)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink)]"
                    >
                      {term}
                    </span>
                  ))}
                </div>
              )}
            </button>
          </li>
        ))}
      </ul>

      {hasBYOKKey && onOpenAISummary && (
        <button
          type="button"
          onClick={onOpenAISummary}
          className="choice-pill inline-flex min-h-9 items-center gap-1.5 text-xs"
        >
          <Sparkles size={13} aria-hidden="true" />
          <span>{t('readerPerspectivesCompareAI')}</span>
        </button>
      )}
    </section>
  );
};
