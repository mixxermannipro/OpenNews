import type { RefObject } from 'react';
import { ArrowUpRight, Loader2, Pause, Play, SkipBack, SkipForward, Sparkles, Square, X } from 'lucide-react';
import { useI18n } from '../../lib/i18n/i18n';
import type { ReaderCopy } from '../../lib/i18n/readerCopy';
import type { LocalDailyBriefing } from '../../lib/audio/dailyBriefingSynth';
import type { NewsArticle } from '../../types/news';

export function BriefingDialog({
  dialogRef,
  articlesCount,
  localBriefing,
  aiBriefing,
  aiLoading,
  cloud,
  canSpeak,
  canAdjustSpeed,
  state,
  ttsLoading,
  activeSegmentIndex,
  activeBulletIndex,
  segmentsLength,
  speed,
  status,
  copy,
  onClose,
  onPlayFromIndex,
  onTogglePause,
  onStop,
  onCycleSpeed,
  onEnhanceWithAI,
  onOpenBulletArticle,
}: {
  dialogRef: RefObject<HTMLDialogElement | null>;
  articlesCount: number;
  localBriefing: LocalDailyBriefing;
  aiBriefing: string;
  aiLoading: boolean;
  cloud: boolean;
  canSpeak: boolean;
  canAdjustSpeed: boolean;
  state: 'idle' | 'playing' | 'paused';
  ttsLoading: boolean;
  activeSegmentIndex: number;
  activeBulletIndex: number;
  segmentsLength: number;
  speed: number;
  status: string;
  copy: ReaderCopy;
  onClose: () => void;
  onPlayFromIndex: (idx: number) => void;
  onTogglePause: () => void;
  onStop: () => void;
  onCycleSpeed: () => void;
  onEnhanceWithAI: () => void;
  onOpenBulletArticle: (article: NewsArticle) => void;
}) {
  const { t, categoryLabel, formatHeaderDate } = useI18n();

  return (
    <dialog
      ref={dialogRef}
      className="motion-dialog briefing-dialog"
      aria-labelledby="briefing-title"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="reader-summary-content space-y-5">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--line)] pb-4">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--accent)]">
              {formatHeaderDate(new Date())}
            </p>
            <h2 id="briefing-title" className="mt-0.5 text-2xl font-extrabold tracking-tight text-[var(--ink)]">
              {localBriefing.greeting || t('briefingTrigger')}
            </h2>
            {localBriefing.bullets.length > 0 && (
              <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">{localBriefing.intro}</p>
            )}
            {localBriefing.bullets.length > 0 && (
              <p className="mt-1.5 text-xs font-medium text-[var(--muted)] tabular-nums">
                {t('briefingSourcesCount', { count: localBriefing.sourceCount })} · {t('briefingReadMin', { min: localBriefing.estimatedMinutes })}
              </p>
            )}
          </div>
          <button type="button" autoFocus className="glass-icon shrink-0" aria-label={t('close')} onClick={onClose}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {canSpeak && (articlesCount > 0 || state !== 'idle') && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                className="primary-action inline-flex min-h-11 items-center gap-2 px-4 text-xs"
                type="button"
                onClick={state === 'idle' ? () => onPlayFromIndex(0) : onTogglePause}
              >
                {ttsLoading ? (
                  <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                ) : state === 'playing' ? (
                  <Pause size={15} fill="currentColor" aria-hidden="true" />
                ) : (
                  <Play size={15} fill="currentColor" aria-hidden="true" />
                )}
                {state === 'idle'
                  ? t('briefingListen')
                  : state === 'playing'
                    ? t('briefingPause')
                    : t('briefingResume')}
              </button>
              {state !== 'idle' && segmentsLength > 1 && (
                <>
                  <button
                    type="button"
                    className="glass-icon"
                    disabled={activeSegmentIndex <= 0}
                    aria-label={copy.briefingPrevPoint}
                    onClick={() => onPlayFromIndex(Math.max(0, activeSegmentIndex - 1))}
                  >
                    <SkipBack size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="glass-icon"
                    disabled={activeSegmentIndex >= segmentsLength - 1}
                    aria-label={copy.briefingNextPoint}
                    onClick={() => onPlayFromIndex(Math.min(segmentsLength - 1, activeSegmentIndex + 1))}
                  >
                    <SkipForward size={16} aria-hidden="true" />
                  </button>
                </>
              )}
              {state !== 'idle' && (
                <button className="choice-pill inline-flex items-center gap-1.5" type="button" onClick={onStop}>
                  <Square size={13} fill="currentColor" aria-hidden="true" />
                  {t('briefingStop')}
                </button>
              )}
              {canAdjustSpeed && (
                <button
                  type="button"
                  className="choice-pill tabular-nums"
                  aria-label={t('mediaAudioSpeed')}
                  onClick={onCycleSpeed}
                >
                  {speed}×
                </button>
              )}
              {cloud && (
                <button
                  type="button"
                  className="choice-pill inline-flex items-center gap-1.5"
                  disabled={aiLoading}
                  onClick={onEnhanceWithAI}
                >
                  {aiLoading ? (
                    <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles size={14} className="text-[var(--accent)]" aria-hidden="true" />
                  )}
                  {t('briefingEnhanceAI')}
                </button>
              )}
            </div>
            {state !== 'idle' && (
              <p className="text-xs text-[var(--muted)]">{copy.briefingBackgroundHint}</p>
            )}
          </div>
        )}

        {aiBriefing && (
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel-2)] p-4 space-y-1.5">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--accent)]">
              <Sparkles size={13} aria-hidden="true" />
              {copy.briefingAiLabel}
            </p>
            <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--ink)]">{aiBriefing}</p>
          </div>
        )}

        {localBriefing.bullets.length > 0 ? (
          <div className="space-y-4">
            <ol className="space-y-3">
              {localBriefing.bullets.map((bullet, idx) => {
                const isActive = activeBulletIndex === idx;
                return (
                  <li
                    key={bullet.id}
                    className={`rounded-2xl border p-3.5 transition-colors ${
                      isActive
                        ? 'border-[var(--accent)] bg-[var(--accent)]/10'
                        : 'border-[var(--line)] bg-[var(--panel)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onOpenBulletArticle(bullet.leadArticle)}
                      className="group block w-full text-left"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold tracking-wide text-[var(--accent)]">
                          {idx + 1}. {categoryLabel(bullet.category)}
                        </span>
                        <ArrowUpRight
                          size={15}
                          className="shrink-0 text-[var(--muted)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--ink)]"
                          aria-hidden="true"
                        />
                      </div>
                      <p className="mt-1 text-[15px] font-bold leading-snug text-[var(--ink)]">{bullet.headline}</p>
                      {bullet.detail && bullet.detail !== bullet.headline && (
                        <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--ink-soft,var(--muted))]">
                          {bullet.detail}
                        </p>
                      )}
                      <p className="mt-2 text-[11.5px] font-medium text-[var(--muted)]">
                        {bullet.sources.join(' · ')}
                        {bullet.relatedCount > 0 ? ` (+${bullet.relatedCount})` : ''}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ol>

            {localBriefing.quickNotes.length > 0 && (
              <div className="space-y-2 border-t border-[var(--line)] pt-4">
                <h3 className="text-xs font-bold uppercase tracking-[0.06em] text-[var(--muted)]">
                  {t('briefingQuickNotes')}
                </h3>
                <ul className="divide-y divide-[var(--line)]">
                  {localBriefing.quickNotes.map(note => (
                    <li key={note.article.id}>
                      <button
                        type="button"
                        onClick={() => onOpenBulletArticle(note.article)}
                        className="flex min-h-11 w-full items-center justify-between gap-3 py-2 text-left transition-colors hover:text-[var(--accent)]"
                      >
                        <span className="min-w-0 text-[13.5px] font-medium leading-snug text-[var(--ink)]">
                          <span className="font-semibold text-[var(--muted)]">{note.sourceName}: </span>
                          {note.title}
                        </span>
                        <ArrowUpRight size={14} className="shrink-0 text-[var(--muted)]" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-[var(--muted)]">{t('briefingEmpty')}</p>
        )}

        {status && <p className="text-xs text-[var(--muted)]" role="status">{status}</p>}
      </div>
    </dialog>
  );
}
