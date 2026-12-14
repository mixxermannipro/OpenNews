import { useI18n } from '../../lib/i18n/i18n';
import { formatRegionBadge } from '../../lib/i18n/regionFormat';
import type { StaleSourceSuggestion } from '../../lib/search/personalization';
import { SourceIcon } from './SourceIcon';

export function StaleSourcesCard({
  staleSources,
  onDismissStaleSource,
  onToggleSource,
}: {
  staleSources: readonly StaleSourceSuggestion[];
  onDismissStaleSource?: (sourceId: string) => void;
  onToggleSource: (sourceId: string) => void;
}) {
  const { t } = useI18n();
  if (staleSources.length === 0) return null;

  return (
    <section
      aria-labelledby="stale-sources-heading"
      data-testid="stale-sources-card"
      className="settings-group space-y-3 p-4"
    >
      <div className="space-y-0.5">
        <h2 id="stale-sources-heading" className="text-sm font-bold tracking-tight text-[var(--ink)]">
          {t('sourcesStaleTitle')}
        </h2>
        <p className="text-xs leading-relaxed text-[var(--muted)]">{t('sourcesStaleDesc')}</p>
      </div>
      <ul className="divide-y divide-[var(--line)]">
        {staleSources.slice(0, 5).map(({ source, daysSinceLastOpen }) => {
          const regionBadge = formatRegionBadge(source.region);
          return (
            <li
              key={source.id}
              data-stale-source-id={source.id}
              className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-0"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <SourceIcon source={source} size="h-9 w-9" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[var(--ink)]">{source.name}</p>
                  <p className="truncate text-xs text-[var(--muted)]">
                    {regionBadge ? `${regionBadge} · ` : ''}
                    {t('sourcesStaleDays', { days: daysSinceLastOpen })}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {onDismissStaleSource && (
                  <button
                    type="button"
                    onClick={() => onDismissStaleSource(source.id)}
                    className="choice-pill min-h-[38px] px-3 text-xs"
                  >
                    {t('sourcesStaleKeep')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onToggleSource(source.id)}
                  className="choice-pill min-h-[38px] px-3 text-xs text-rose-600 dark:text-rose-400"
                >
                  {t('sourcesStaleUnsubscribe')}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
