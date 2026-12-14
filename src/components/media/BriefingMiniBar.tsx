import { ArrowUpRight, Headphones, Loader2, Pause, Play, SkipBack, SkipForward, X } from 'lucide-react';
import { useI18n } from '../../lib/i18n/i18n';
import type { ReaderCopy } from '../../lib/i18n/readerCopy';
import type { NewsArticle } from '../../types/news';

export function BriefingMiniBar({
  copy,
  label,
  activeSegmentArticle,
  canOpenArticle,
  state,
  ttsLoading,
  activeSegmentIndex,
  segmentsLength,
  canAdjustSpeed,
  speed,
  progressPct,
  onOpen,
  onPlayFromIndex,
  onTogglePause,
  onStop,
  onCycleSpeed,
  onOpenArticle,
}: {
  copy: ReaderCopy;
  label?: string;
  activeSegmentArticle?: NewsArticle;
  canOpenArticle: boolean;
  state: 'playing' | 'paused';
  ttsLoading: boolean;
  activeSegmentIndex: number;
  segmentsLength: number;
  canAdjustSpeed: boolean;
  speed: number;
  progressPct: number;
  onOpen: () => void;
  onPlayFromIndex: (idx: number) => void;
  onTogglePause: () => void;
  onStop: () => void;
  onCycleSpeed: () => void;
  onOpenArticle: (article: NewsArticle) => void;
}) {
  const { t } = useI18n();

  return (
    <aside aria-label={copy.briefingMiniTitle} className="mini-audio-player">
      <div className="px-3.5 pt-3 pb-2.5 space-y-2">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpen}
            aria-label={copy.briefingOpenDialog}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--accent)] text-[var(--accent-ink)]"
          >
            <Headphones size={18} aria-hidden="true" />
          </button>

          <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
            <p className="truncate text-[13.5px] font-bold leading-snug text-[var(--ink)]">
              {label || copy.briefingMiniTitle}
            </p>
            <p className="mt-0.5 truncate text-[11.5px] font-medium text-[var(--muted)] tabular-nums">
              {copy.briefingMiniTitle}
              {segmentsLength > 1 && activeSegmentIndex >= 0
                ? ` · ${copy.briefingPointProgress(activeSegmentIndex + 1, segmentsLength)}`
                : ''}
            </p>
          </button>

          <div className="flex shrink-0 items-center gap-0.5">
            {segmentsLength > 1 && (
              <button
                type="button"
                disabled={activeSegmentIndex <= 0}
                onClick={() => onPlayFromIndex(Math.max(0, activeSegmentIndex - 1))}
                aria-label={copy.briefingPrevPoint}
                className="tactile-press grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)] disabled:opacity-40"
              >
                <SkipBack size={15} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={onTogglePause}
              aria-label={state === 'playing' ? t('briefingPause') : t('briefingResume')}
              className="tactile-press grid h-11 w-11 place-items-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)] shadow-sm"
            >
              {ttsLoading ? (
                <Loader2 size={16} className="animate-spin" aria-hidden="true" />
              ) : state === 'playing' ? (
                <Pause size={16} fill="currentColor" aria-hidden="true" />
              ) : (
                <Play size={16} fill="currentColor" className="translate-x-0.5" aria-hidden="true" />
              )}
            </button>
            {segmentsLength > 1 && (
              <button
                type="button"
                disabled={activeSegmentIndex >= segmentsLength - 1}
                onClick={() => onPlayFromIndex(Math.min(segmentsLength - 1, activeSegmentIndex + 1))}
                aria-label={copy.briefingNextPoint}
                className="tactile-press grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)] disabled:opacity-40"
              >
                <SkipForward size={15} aria-hidden="true" />
              </button>
            )}
            {activeSegmentArticle && canOpenArticle && (
              <button
                type="button"
                onClick={() => onOpenArticle(activeSegmentArticle)}
                aria-label={`${copy.briefingReadStory}: ${activeSegmentArticle.title}`}
                title={copy.briefingReadStory}
                className="tactile-press grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
              >
                <ArrowUpRight size={16} aria-hidden="true" />
              </button>
            )}
            {canAdjustSpeed && (
              <button
                type="button"
                onClick={onCycleSpeed}
                aria-label={t('mediaAudioSpeed')}
                className="tactile-press grid h-11 min-w-[2.75rem] place-items-center rounded-full px-1.5 text-[11px] font-bold tabular-nums text-[var(--ink)] hover:bg-[var(--control)]"
              >
                {speed}×
              </button>
            )}
            <button
              type="button"
              onClick={onStop}
              aria-label={t('briefingStop')}
              className="tactile-press grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--control)]" aria-hidden="true">
          <div
            className="h-full w-full origin-left rounded-full bg-[var(--accent)] transition-transform duration-300"
            style={{ transform: `scaleX(${Math.min(1, Math.max(0, progressPct / 100))})` }}
          />
        </div>
      </div>
    </aside>
  );
}
