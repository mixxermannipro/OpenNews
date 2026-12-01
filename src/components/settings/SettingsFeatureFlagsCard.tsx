import React from 'react';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '../../lib/featureFlags';
import { useI18n, type TranslationKey } from '../../lib/i18n';

const FEATURE_FLAG_ITEMS: ReadonlyArray<readonly [keyof FeatureFlags, TranslationKey]> = [
  ['dailyBriefing', 'ffDailyBriefing'],
  ['liveRadio', 'ffLiveRadio'],
  ['clips', 'ffClips'],
  ['weeklyReview', 'ffWeeklyReview'],
  ['cloudTts', 'ffCloudTts'],
  ['pushMonitor', 'ffPushMonitor'],
  ['androidAuto', 'ffAndroidAuto'],
];

export const SettingsFeatureFlagsCard: React.FC<{
  featureFlags?: FeatureFlags;
  onUpdateFeatureFlags: (next: FeatureFlags) => void;
}> = ({ featureFlags = DEFAULT_FEATURE_FLAGS, onUpdateFeatureFlags }) => {
  const { t } = useI18n();
  return (
    <div className="liquid-glass rounded-[26px] p-5 space-y-3">
      <div>
        <h2 className="text-sm font-semibold text-[var(--ink)]">{t('featureFlagsTitle')}</h2>
        <p className="text-xs text-[var(--muted)]">{t('featureFlagsDesc')}</p>
      </div>
      <div className="divide-y divide-[var(--line)]">
        {FEATURE_FLAG_ITEMS.map(([key, labelKey]) => (
          <label key={key} className="preference-row px-0">
            <span className="text-sm font-medium text-[var(--ink)]">{t(labelKey)}</span>
            <input
              type="checkbox"
              checked={featureFlags[key]}
              onChange={e => onUpdateFeatureFlags({ ...featureFlags, [key]: e.target.checked })}
            />
          </label>
        ))}
      </div>
    </div>
  );
};
