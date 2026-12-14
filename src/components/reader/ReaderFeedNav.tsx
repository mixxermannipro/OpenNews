import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useI18n } from '../../lib/i18n/i18n';
import type { ReaderCopy } from '../../lib/i18n/readerCopy';
import type { NewsArticle } from '../../types/news';

export function ReaderFeedNav({
  nextQueuedArticle,
  previousArticle,
  nextArticle,
  articlePosition,
  copy,
  onOpenArticle,
}: {
  nextQueuedArticle?: NewsArticle;
  previousArticle?: NewsArticle;
  nextArticle?: NewsArticle;
  articlePosition?: { current: number; total: number };
  copy: ReaderCopy;
  onOpenArticle: (article: NewsArticle) => void;
}) {
  const { t } = useI18n();

  return (
    <>
      {nextQueuedArticle && (
        <div className="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4">
          <button
            type="button"
            onClick={() => onOpenArticle(nextQueuedArticle)}
            className="group flex w-full items-center justify-between gap-3 text-left"
          >
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[var(--accent)]">
                {t('readerQueueNext')} · {nextQueuedArticle.sourceName}
              </p>
              <p className="mt-0.5 line-clamp-2 text-sm font-bold text-[var(--ink)] group-hover:text-[var(--accent)]">
                {nextQueuedArticle.title}
              </p>
            </div>
            <ArrowRight size={18} className="shrink-0 text-[var(--muted)] transition-transform group-hover:translate-x-1" aria-hidden="true" />
          </button>
        </div>
      )}

      {(previousArticle || nextArticle) && (
        <nav
          aria-label={`${copy.prevArticle} / ${copy.nextArticle}`}
          className="mt-7 space-y-2.5 border-t border-[var(--line)] pt-5"
        >
          {articlePosition && articlePosition.total > 1 && (
            <p className="text-[11px] font-semibold text-[var(--muted)] tabular-nums">
              {articlePosition.current} / {articlePosition.total}
            </p>
          )}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {previousArticle ? (
              <button
                type="button"
                onClick={() => onOpenArticle(previousArticle)}
                className="group flex min-h-[64px] items-center gap-3 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-3.5 text-left transition-colors hover:border-[var(--accent)]/40"
              >
                <ArrowLeft size={16} className="shrink-0 text-[var(--muted)] transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[var(--muted)]">
                    {copy.prevArticle} · {previousArticle.sourceName}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-xs font-bold leading-snug text-[var(--ink)] group-hover:text-[var(--accent)]">
                    {previousArticle.title}
                  </p>
                </div>
              </button>
            ) : <div className="hidden sm:block" aria-hidden="true" />}
            {nextArticle && (
              <button
                type="button"
                onClick={() => onOpenArticle(nextArticle)}
                className="group flex min-h-[64px] items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-3.5 text-left transition-colors hover:border-[var(--accent)]/40"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[var(--muted)]">
                    {copy.nextArticle} · {nextArticle.sourceName}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-xs font-bold leading-snug text-[var(--ink)] group-hover:text-[var(--accent)]">
                    {nextArticle.title}
                  </p>
                </div>
                <ArrowRight size={16} className="shrink-0 text-[var(--muted)] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </nav>
      )}
    </>
  );
}
