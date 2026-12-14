import { CheckCheck } from 'lucide-react';
import { useI18n } from '../../lib/i18n/i18n';
import type { UserRegion } from '../../lib/i18n/regionFormat';
import { triggerHaptic } from '../../lib/platform/haptics';
import type { NewsArticle } from '../../types/news';

export type HomeTopicFilter = NewsArticle['category'] | 'region' | 'Alle';

export function HomeTopicRail({
  activeTopic,
  activeUserRegion,
  visibleTopics,
  availableTopicsCount,
  hiddenTopicCount,
  topicsExpanded,
  unreadOnly,
  unreadCountInScope,
  readCountInScope,
  hasMarkAllRead,
  hidePaywalled,
  showFreeOnlyToggle,
  filterChipLabel,
  onSelectTopic,
  onToggleTopicsExpanded,
  onMarkAllRead,
  onToggleUnreadOnly,
  onToggleHidePaywalled,
}: {
  activeTopic: HomeTopicFilter;
  activeUserRegion: UserRegion;
  visibleTopics: readonly NewsArticle['category'][];
  availableTopicsCount: number;
  hiddenTopicCount: number;
  topicsExpanded: boolean;
  unreadOnly: boolean;
  unreadCountInScope: number;
  readCountInScope: number;
  hasMarkAllRead: boolean;
  hidePaywalled: boolean;
  showFreeOnlyToggle: boolean;
  filterChipLabel: (filter: HomeTopicFilter) => string;
  onSelectTopic: (topic: HomeTopicFilter) => void;
  onToggleTopicsExpanded: () => void;
  onMarkAllRead: () => void;
  onToggleUnreadOnly: () => void;
  onToggleHidePaywalled?: () => void;
}) {
  const { t } = useI18n();

  return (
    <div className="flex flex-col gap-1 border-b border-[var(--line)] sm:flex-row sm:items-center sm:justify-between sm:gap-2">
      <div
        role="group"
        aria-label={t('sourcesCatAll')}
        className="no-scrollbar topic-rail-fade -mx-1 flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-1 pr-6"
      >
        {(['Alle', 'region', ...visibleTopics] as const).map(topic => {
          const active = activeTopic === topic;
          return (
            <button
              key={topic}
              type="button"
              data-topic-filter={topic}
              data-region-filter={topic === 'region' ? activeUserRegion : undefined}
              aria-pressed={active}
              onClick={() => {
                if (activeTopic !== topic) triggerHaptic('selection');
                onSelectTopic(topic);
              }}
              className={`tactile-press relative inline-flex min-h-11 shrink-0 items-center px-2.5 text-[13.5px] whitespace-nowrap transition-colors ${
                active
                  ? 'font-bold text-[var(--ink)]'
                  : 'font-medium text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              {filterChipLabel(topic)}
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-[var(--accent)]"
                />
              )}
            </button>
          );
        })}
        {(hiddenTopicCount > 0 || topicsExpanded) && availableTopicsCount > 5 && (
          <button
            type="button"
            aria-expanded={topicsExpanded}
            onClick={onToggleTopicsExpanded}
            className="inline-flex min-h-11 shrink-0 items-center px-2.5 text-xs font-semibold whitespace-nowrap text-[var(--accent)] transition-colors hover:opacity-80"
          >
            {topicsExpanded ? t('lessLabel') : `${t('moreLabel')} (+${hiddenTopicCount})`}
          </button>
        )}
      </div>
      {((hasMarkAllRead && unreadCountInScope > 0) || readCountInScope > 0 || unreadOnly || (onToggleHidePaywalled && showFreeOnlyToggle)) && (
        <div className="flex shrink-0 items-center justify-end gap-1 pb-1 sm:pb-0">
          {onToggleHidePaywalled && showFreeOnlyToggle && (
            <button
              type="button"
              data-testid="free-only-toggle"
              aria-pressed={hidePaywalled}
              onClick={() => {
                triggerHaptic('selection');
                onToggleHidePaywalled();
              }}
              className={`inline-flex min-h-9 shrink-0 items-center gap-1 whitespace-nowrap px-2 text-xs font-semibold transition-colors sm:min-h-11 ${
                hidePaywalled
                  ? 'text-[var(--accent)]'
                  : 'text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              <span>{t('homeFreeOnly')}</span>
            </button>
          )}
          {hasMarkAllRead && unreadCountInScope > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              title={t('homeMarkAllRead')}
              aria-label={t('homeMarkAllRead')}
              className="inline-flex min-h-9 shrink-0 items-center gap-1 whitespace-nowrap px-2 text-xs font-semibold text-[var(--muted)] transition-colors hover:text-[var(--ink)] sm:min-h-11"
            >
              <CheckCheck size={14} aria-hidden="true" />
              <span>{t('homeMarkAllRead')}</span>
            </button>
          )}
          {(readCountInScope > 0 || unreadOnly) && (
            <button
              type="button"
              aria-pressed={unreadOnly}
              onClick={onToggleUnreadOnly}
              className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap px-2 text-xs font-semibold tabular-nums transition-colors sm:min-h-11 ${
                unreadOnly
                  ? 'text-[var(--accent)]'
                  : 'text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              <span>{t('homeUnreadOnly')}</span>
              <span className="opacity-75">{unreadCountInScope}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
