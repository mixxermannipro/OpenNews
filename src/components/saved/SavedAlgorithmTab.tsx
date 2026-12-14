import { Minus, Plus, Sparkles, X } from 'lucide-react';
import { useI18n } from '../../lib/i18n/i18n';
import type { PersonalizationProfile } from '../../types/news';

export function SavedAlgorithmTab({
  profile,
  topTopics,
  topSources,
  onAdjustTopicWeight,
  onRemoveTopicWeight,
  onAdjustSourceWeight,
  onRemoveSourceWeight,
}: {
  profile: PersonalizationProfile;
  topTopics: [string, number][];
  topSources: Array<{ id: string; name: string; weight: number }>;
  onAdjustTopicWeight?: (topic: string, delta: number) => void;
  onRemoveTopicWeight?: (topic: string) => void;
  onAdjustSourceWeight?: (sourceId: string, delta: number) => void;
  onRemoveSourceWeight?: (sourceId: string) => void;
}) {
  const { t, categoryLabel } = useI18n();

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="settings-group p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink)]">
            <Sparkles className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            {t('savedLearnedTopics')}
          </div>
          <span className="text-xs font-medium text-[var(--muted)] tabular-nums">
            {t('savedReadingTime')}: {Math.floor((profile.totalReadingSeconds || 0) / 60)}m {(profile.totalReadingSeconds || 0) % 60}s
          </span>
        </div>
        {topTopics.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">{t('savedNoLikesHint')}</p>
        ) : (
          <div className="space-y-3">
            {topTopics.map(([topic, weight]) => {
              const secs = profile.readingSecondsByTopic?.[topic] ?? 0;
              const label = categoryLabel(topic);
              return (
                <div key={topic} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs font-medium">
                    <span className="truncate text-[var(--ink)]">{label}</span>
                    <div className="flex shrink-0 items-center gap-1">
                      <span className="tabular-nums text-[var(--muted)]">
                        {weight >= 0 ? `+${weight.toFixed(1)}` : weight.toFixed(1)} · {secs > 0 ? `${Math.round(secs)}s` : t('savedTabLikes')}
                      </span>
                      {onAdjustTopicWeight && (
                        <>
                          <button
                            type="button"
                            onClick={() => onAdjustTopicWeight(topic, -1)}
                            aria-label={`${label}: ${t('savedWeightDampen')}`}
                            title={t('savedWeightDampen')}
                            className="tactile-press grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
                          >
                            <Minus size={14} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onAdjustTopicWeight(topic, 1)}
                            aria-label={`${label}: ${t('savedWeightBoost')}`}
                            title={t('savedWeightBoost')}
                            className="tactile-press grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
                          >
                            <Plus size={14} aria-hidden="true" />
                          </button>
                        </>
                      )}
                      {onRemoveTopicWeight && (
                        <button
                          type="button"
                          onClick={() => onRemoveTopicWeight(topic)}
                          aria-label={`${label}: ${t('savedWeightRemove')}`}
                          title={t('savedWeightRemove')}
                          className="tactile-press grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:bg-rose-500/10 hover:text-rose-500"
                        >
                          <X size={14} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--control)]">
                    <div
                      className="h-full w-full origin-left rounded-full bg-[var(--accent)] transition-transform duration-300"
                      style={{ transform: `scaleX(${Math.min(1, Math.max(0, weight / 10))})` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="settings-group p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-[var(--ink)]">
            {t('savedPreferredSources')}
          </span>
        </div>
        {topSources.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">{t('settingsPrivacyNote1')}</p>
        ) : (
          <div className="space-y-2.5">
            {topSources.map(src => {
              const secs = profile.readingSecondsBySource?.[src.id] ?? 0;
              return (
                <div key={src.id} className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-[var(--ink)]">{src.name}</span>
                  <div className="flex shrink-0 items-center gap-1">
                    <span className="tabular-nums font-semibold text-[var(--accent)]">
                      {src.weight >= 0 ? `+${src.weight.toFixed(1)}` : src.weight.toFixed(1)} · {secs > 0 ? `${Math.round(secs)}s` : t('savedTabLikes')}
                    </span>
                    {onAdjustSourceWeight && (
                      <>
                        <button
                          type="button"
                          onClick={() => onAdjustSourceWeight(src.id, -1)}
                          aria-label={`${src.name}: ${t('savedWeightDampen')}`}
                          title={t('savedWeightDampen')}
                          className="tactile-press grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
                        >
                          <Minus size={14} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onAdjustSourceWeight(src.id, 1)}
                          aria-label={`${src.name}: ${t('savedWeightBoost')}`}
                          title={t('savedWeightBoost')}
                          className="tactile-press grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
                        >
                          <Plus size={14} aria-hidden="true" />
                        </button>
                      </>
                    )}
                    {onRemoveSourceWeight && (
                      <button
                        type="button"
                        onClick={() => onRemoveSourceWeight(src.id)}
                        aria-label={`${src.name}: ${t('savedWeightRemove')}`}
                        title={t('savedWeightRemove')}
                        className="tactile-press grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:bg-rose-500/10 hover:text-rose-500"
                      >
                        <X size={14} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
