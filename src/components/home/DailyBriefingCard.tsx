import React, { useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Headphones } from 'lucide-react';
import type { NewsArticle } from '../../types/news';
import { synthesizeLocalBriefing } from '../../lib/audio/dailyBriefingSynth';
import { useI18n } from '../../lib/i18n/i18n';

const DISMISSED_DATE_KEY = 'opennews_briefing_dismissed_date';

function localDayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function readInitialDismissed(todayKey: string): boolean {
  try {
    return localStorage.getItem(DISMISSED_DATE_KEY) === todayKey;
  } catch {
    return false;
  }
}

export const DailyBriefingCard: React.FC<{
  articles: NewsArticle[];
  onOpenArticle: (article: NewsArticle) => void;
  onPlayBriefing?: () => void;
}> = React.memo(function DailyBriefingCard({ articles, onOpenArticle, onPlayBriefing }) {
  const { lang, t } = useI18n();
  const todayKey = useMemo(() => localDayKey(), []);
  const [dismissed, setDismissed] = useState(() => readInitialDismissed(todayKey));
  const [expanded, setExpanded] = useState(false);

  const briefing = useMemo(
    () => synthesizeLocalBriefing(articles, lang, new Date(), 5),
    [articles, lang],
  );

  if (briefing.bullets.length < 3) return null;

  const setDismissedForToday = (nextDismissed: boolean) => {
    setDismissed(nextDismissed);
    try {
      if (nextDismissed) localStorage.setItem(DISMISSED_DATE_KEY, todayKey);
      else localStorage.removeItem(DISMISSED_DATE_KEY);
    } catch {
      // Ignore storage failures
    }
  };

  if (dismissed) {
    return (
      <div
        data-testid="daily-briefing-collapsed"
        className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--panel)] px-4 py-2.5 text-xs"
      >
        <span className="inline-flex min-w-0 items-center gap-2 font-semibold text-[var(--muted)]">
          <CheckCircle2 size={14} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />
          <span className="truncate">{t('homeBriefingDoneNotice')}</span>
        </span>
        <button
          type="button"
          onClick={() => setDismissedForToday(false)}
          className="shrink-0 font-semibold text-[var(--accent)] hover:underline"
        >
          {t('homeBriefingReopen')}
        </button>
      </div>
    );
  }

  const visibleBullets = expanded ? briefing.bullets : briefing.bullets.slice(0, 3);
  const hiddenCount = Math.max(0, briefing.bullets.length - 3);

  return (
    <section
      data-testid="daily-briefing-card"
      aria-label={t('briefingTrigger')}
      className="settings-group overflow-hidden p-4 sm:p-5 space-y-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold tracking-wide text-[var(--accent)]">
            {briefing.greeting}
          </p>
          <p className="text-xs font-medium text-[var(--muted)] tabular-nums">
            {t('homeBriefingMeta', {
              count: briefing.bullets.length,
              sources: briefing.sourceCount,
              min: briefing.estimatedMinutes,
            })}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {onPlayBriefing && (
            <button
              type="button"
              data-testid="daily-briefing-listen"
              onClick={onPlayBriefing}
              className="choice-pill inline-flex min-h-9 items-center gap-1.5 px-3 text-xs font-semibold"
            >
              <Headphones size={14} aria-hidden="true" />
              <span>{t('homeBriefingListen')}</span>
            </button>
          )}
          <button
            type="button"
            data-testid="daily-briefing-done"
            onClick={() => setDismissedForToday(true)}
            className="choice-pill inline-flex min-h-9 items-center gap-1.5 px-3 text-xs font-semibold"
          >
            <CheckCircle2 size={14} aria-hidden="true" />
            <span>{t('homeBriefingDone')}</span>
          </button>
        </div>
      </div>

      <ol className="divide-y divide-[var(--line)] border-t border-[var(--line)]">
        {visibleBullets.map((bullet, idx) => (
          <li key={bullet.id}>
            <button
              type="button"
              onClick={() => onOpenArticle(bullet.leadArticle)}
              className="group flex w-full items-start gap-3 py-2.5 text-left transition-colors hover:text-[var(--accent)]"
            >
              <span className="w-5 shrink-0 pt-0.5 text-xs font-bold tabular-nums text-[var(--muted)]">
                {idx + 1}.
              </span>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm font-bold leading-snug text-[var(--ink)] group-hover:text-[var(--accent)]">
                  {bullet.headline}
                </p>
                {bullet.detail && bullet.detail !== bullet.headline && (
                  <p className="mt-0.5 line-clamp-1 text-xs text-[var(--muted)]">
                    {bullet.detail}
                  </p>
                )}
              </div>
              <span className="shrink-0 rounded-full bg-[var(--control)] px-2 py-0.5 text-[11px] font-semibold text-[var(--muted)] tabular-nums">
                {bullet.sources.length > 1
                  ? t('homeBriefingSourcesCount', { count: bullet.sources.length })
                  : bullet.sources[0]}
              </span>
            </button>
          </li>
        ))}
      </ol>

      {hiddenCount > 0 && (
        <div className="flex justify-start pt-0.5">
          <button
            type="button"
            data-testid="daily-briefing-toggle-all"
            aria-expanded={expanded}
            onClick={() => setExpanded(prev => !prev)}
            className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
          >
            {expanded ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
            <span>
              {expanded
                ? t('lessLabel')
                : t('homeBriefingShowAll', { count: briefing.bullets.length })}
            </span>
          </button>
        </div>
      )}
    </section>
  );
});
