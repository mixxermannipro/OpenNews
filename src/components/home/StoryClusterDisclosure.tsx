import { ChevronDown } from 'lucide-react';
import type { HomeStory } from '../../lib/feeds/newsFeed';
import { useI18n } from '../../lib/i18n/i18n';
import type { NewsArticle } from '../../types/news';
import { SourceIcon } from '../sources/SourceIcon';

export function uniqueSourcesOf(reports: readonly NewsArticle[]): NewsArticle[] {
  const seen = new Set<string>();
  const unique: NewsArticle[] = [];
  for (const report of reports) {
    if (seen.has(report.sourceId)) continue;
    seen.add(report.sourceId);
    unique.push(report);
  }
  return unique;
}

export function StoryClusterDisclosure({
  story,
  onOpenReport,
}: {
  story: HomeStory;
  onOpenReport: (report: NewsArticle) => void;
}) {
  const { t, formatRelative } = useI18n();
  const { reports } = story;
  if (reports.length < 2) return null;

  const distinctSources = uniqueSourcesOf(reports);
  const otherSources = [...new Set(reports.slice(1).map(report => report.sourceName))];
  const totalSources = distinctSources.length;
  const summaryLabel = totalSources > 1
    ? t('homeSourcesReport', { count: totalSources })
    : t('homeMoreReports');

  return (
    <div className="space-y-1">
      <details className="cluster-disclosure mt-1 min-w-0 overflow-hidden rounded-[calc(var(--card-radius)*0.68)] border border-[var(--line)] bg-[var(--panel-2)]/70 px-3.5 py-0.5 text-sm">
        <summary className="flex min-h-10 min-w-0 cursor-pointer list-none items-center justify-between gap-2.5 text-xs font-semibold text-[var(--ink)] [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 items-center gap-2">
            {totalSources > 1 && (
              <span className="flex shrink-0 -space-x-1.5" aria-hidden="true">
                {distinctSources.slice(0, 3).map(report => (
                  <span key={report.sourceId} className="inline-flex rounded-[5px] ring-2 ring-[var(--panel)]">
                    <SourceIcon
                      source={{ id: report.sourceId, shortCode: report.sourceShortCode, accentColor: report.sourceColor }}
                      size="h-4 w-4 rounded-[4px] text-[6.5px]"
                    />
                  </span>
                ))}
              </span>
            )}
            <span className="min-w-0 truncate">
              {summaryLabel}
              {otherSources.length > 0 && (
                <span className="font-normal text-[var(--muted)]"> · {otherSources.slice(0, 3).join(', ')}</span>
              )}
            </span>
          </span>
          <ChevronDown size={15} className="cluster-chevron shrink-0 text-[var(--muted)]" aria-hidden="true" />
        </summary>
        <ul className="divide-y divide-[var(--line)] border-t border-[var(--line)] pb-1">
          {reports.slice(1).map(report => (
            <li key={report.id}>
              <button
                className="flex min-h-11 w-full flex-col justify-center gap-0.5 py-2 text-left transition-colors hover:text-[var(--accent)]"
                type="button"
                onClick={() => onOpenReport(report)}
              >
                <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--muted)] tabular-nums">
                  <SourceIcon
                    source={{ id: report.sourceId, shortCode: report.sourceShortCode, accentColor: report.sourceColor }}
                    size="h-3.5 w-3.5 rounded-[3px] text-[6px]"
                  />
                  <span>{report.sourceName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-normal">{formatRelative(report.publishedAt)}</span>
                </span>
                <span className="text-[13.5px] font-medium leading-snug text-[var(--ink)]">{report.title}</span>
              </button>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
