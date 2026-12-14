import { useI18n } from '../../lib/i18n/i18n';
import type { NewsArticle } from '../../types/news';

export function UndoToastHost({
  hidden,
  mutedSourceToast,
  undoDismiss,
  onUndoMuteSource,
  onUndoDismiss,
}: {
  hidden: boolean;
  mutedSourceToast: { sourceId: string; sourceName: string } | null;
  undoDismiss: { article: NewsArticle } | null;
  onUndoMuteSource: () => void;
  onUndoDismiss: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="undo-toast-anchor">
      {mutedSourceToast && !hidden ? (
        <div
          key={`mute-${mutedSourceToast.sourceId}`}
          role="status"
          aria-live="polite"
          data-testid="mute-source-toast"
          className="undo-toast motion-toast-in"
        >
          <span className="min-w-0 flex-1 truncate text-xs font-medium text-[var(--ink)]">
            {t('muteSourceToast', { source: mutedSourceToast.sourceName })}
          </span>
          <button
            type="button"
            data-testid="mute-source-undo-btn"
            onClick={onUndoMuteSource}
            className="shrink-0 rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-xs font-bold text-[var(--accent-ink)] transition-transform active:scale-95"
          >
            {t('muteSourceUndo')}
          </button>
        </div>
      ) : undoDismiss && !hidden ? (
        <div
          key={undoDismiss.article.id}
          role="status"
          aria-live="polite"
          className="undo-toast motion-toast-in"
        >
          <span className="min-w-0 flex-1 truncate text-xs font-medium text-[var(--ink)]">
            {t('swipeDismissedToast', {
              category: undoDismiss.article.category,
              source: undoDismiss.article.sourceName,
            })}
          </span>
          <button
            type="button"
            onClick={onUndoDismiss}
            className="shrink-0 rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-xs font-bold text-[var(--accent-ink)] transition-transform active:scale-95"
          >
            {t('undo')}
          </button>
        </div>
      ) : null}
    </div>
  );
}
