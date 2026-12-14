import { Check, Plus } from 'lucide-react';
import { useState } from 'react';
import type { StarterPack } from '../../lib/feeds/catalog';
import { APP_LANGUAGES, useI18n } from '../../lib/i18n/i18n';
import {
  detectUserRegionAndLanguages,
  formatRegionBadge,
  getRegionName,
  resolveContentLanguages,
  resolvePreferredFormats,
  USER_REGIONS,
  type ContentFormat,
  type UserRegion,
} from '../../lib/i18n/regionFormat';
import type { SettingsCopy } from '../../lib/i18n/settingsCopy';
import { resolveHomeTab, resolveRetention, type AppPreferences, type HomeTab } from '../../lib/storage/preferences';
import type { AppLanguage, NewsSource } from '../../types/news';
import { ToggleSwitch } from '../ui/ToggleSwitch';
import { LanguageGrid, PreferenceSelect, TopicChoices } from './PreferenceControls';

export function ContentRegionPage({
  preferences,
  sources,
  subscribedIds,
  contentStarterPacks,
  homeTabOptions,
  copy,
  recommendedStatus,
  onPreferences,
  onApplyStarterPack,
  onApplyTailoredSetup,
  onSetRecommendedStatus,
}: {
  preferences: AppPreferences;
  sources: NewsSource[];
  subscribedIds: Set<string>;
  contentStarterPacks: StarterPack[];
  homeTabOptions: Record<HomeTab, string>;
  copy: SettingsCopy;
  recommendedStatus: string;
  onPreferences: (next: AppPreferences) => void;
  onApplyStarterPack?: (pack: StarterPack, subscribe: boolean) => void;
  onApplyTailoredSetup?: (opts: { region: UserRegion; contentLanguages: AppLanguage[]; preferredFormats: ContentFormat[] }) => void;
  onSetRecommendedStatus: (status: string) => void;
}) {
  const { lang, t } = useI18n();
  const [showAllContentRegions, setShowAllContentRegions] = useState(false);

  const detected = detectUserRegionAndLanguages();
  const activeRegion: UserRegion = preferences.region ?? detected.region;
  const activeContentLangs = resolveContentLanguages(preferences.contentLanguages, lang);
  const activeFormats = resolvePreferredFormats(preferences.preferredFormats);
  const visibleRegions = showAllContentRegions
    ? USER_REGIONS
    : (['DE', 'AT', 'CH', 'UK', 'US', 'FR'] as UserRegion[]).includes(activeRegion)
      ? (['DE', 'AT', 'CH', 'UK', 'US', 'FR'] as UserRegion[])
      : ([activeRegion, 'DE', 'AT', 'CH', 'UK', 'US'] as UserRegion[]);

  const toggleContentLang = (code: AppLanguage) => {
    const exists = activeContentLangs.includes(code);
    const next = exists
      ? (activeContentLangs.length > 1 ? activeContentLangs.filter(l => l !== code) : activeContentLangs)
      : [...activeContentLangs, code];
    onPreferences({ ...preferences, contentLanguages: next });
  };

  return (
    <div className="space-y-5">
      <div className="settings-group space-y-4 p-4" data-testid="settings-language-region-card">
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-[var(--ink)]">{t('profileLanguage')} & {t('onboardingRegionLabel')}</h2>
          <p className="text-xs leading-relaxed text-[var(--muted)]">{t('settingsLanguageExplain')}</p>
        </div>

        <div className="space-y-2.5">
          <LanguageGrid
            value={preferences.language ?? 'system'}
            onChange={language => onPreferences({ ...preferences, language })}
          />
          <button
            type="button"
            className="choice-pill min-h-[44px] text-xs"
            aria-pressed={(preferences.language ?? 'system') === 'system'}
            onClick={() => onPreferences({ ...preferences, language: 'system' })}
          >
            {t('settingsLanguageAuto')}
          </button>
        </div>

        <div className="space-y-2 border-t border-[var(--line)] pt-3">
          <p className="text-xs font-semibold text-[var(--muted)]">{t('onboardingRegionLabel')}</p>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('onboardingRegionLabel')}>
            {visibleRegions.map(code => (
              <button
                key={code}
                type="button"
                data-region-code={code}
                aria-pressed={activeRegion === code}
                onClick={() => onPreferences({ ...preferences, region: code })}
                className="choice-pill min-h-[44px] text-xs"
              >
                {formatRegionBadge(code)} · {getRegionName(code, lang)}
              </button>
            ))}
            {USER_REGIONS.length > 6 && (
              <button
                type="button"
                aria-expanded={showAllContentRegions}
                onClick={() => setShowAllContentRegions(prev => !prev)}
                className="choice-pill min-h-[44px] text-xs text-[var(--muted)]"
              >
                {showAllContentRegions ? t('lessLabel') : `${t('moreLabel')} (+${USER_REGIONS.length - visibleRegions.length})`}
              </button>
            )}
          </div>
        </div>

        <div className="space-y-2 border-t border-[var(--line)] pt-3">
          <p className="text-xs font-semibold text-[var(--muted)]">{t('onboardingContentLangsLabel')}</p>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('onboardingContentLangsLabel')}>
            {APP_LANGUAGES.map(item => (
              <button
                key={item.code}
                type="button"
                aria-pressed={activeContentLangs.includes(item.code)}
                onClick={() => toggleContentLang(item.code)}
                className="choice-pill min-h-[44px] text-xs"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {onApplyTailoredSetup && (
          <button
            type="button"
            className="choice-pill min-h-[44px] text-xs font-semibold"
            onClick={() => {
              onApplyTailoredSetup({
                region: activeRegion,
                contentLanguages: activeContentLangs,
                preferredFormats: activeFormats,
              });
              onSetRecommendedStatus(copy.recommendedApplied);
            }}
          >
            {t('settingsApplyTailoredSources')}
          </button>
        )}
        {recommendedStatus && (
          <p role="status" className="text-xs font-medium text-[var(--accent)]">
            {recommendedStatus}
          </p>
        )}
      </div>

      <div className="settings-group space-y-4 p-4">
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-[var(--ink)]">{t('profileTopics')}</h2>
          <p className="text-xs leading-relaxed text-[var(--muted)]">{t('settingsStarterPacksHint')}</p>
        </div>
        <TopicChoices topics={preferences.topics} onChange={topics => onPreferences({ ...preferences, topics })} />

        {onApplyStarterPack && contentStarterPacks.length > 0 && (
          <div className="space-y-2 border-t border-[var(--line)] pt-3">
            <p className="text-xs font-semibold text-[var(--muted)]">{t('sourcesStarterPacks')}</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {contentStarterPacks.map(pack => {
                const allActive = pack.sourceIds.every(id => subscribedIds.has(id));
                return (
                  <button
                    key={pack.id}
                    type="button"
                    aria-pressed={allActive}
                    data-selected={allActive || undefined}
                    onClick={() => onApplyStarterPack(pack, !allActive)}
                    className="source-pack-card article-card-interactive flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[var(--ink)]">{pack.label}</p>
                      <p className="truncate text-xs text-[var(--muted)]">{pack.subtitle}</p>
                    </div>
                    <span
                      className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-semibold ${
                        allActive
                          ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                          : 'bg-[var(--control)] text-[var(--ink)]'
                      }`}
                    >
                      {allActive ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                      {allActive ? t('sourcesStarterApplied') : pack.sourceIds.length}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="settings-group">
        <PreferenceSelect
          label={t('settingsStartView')}
          value={resolveHomeTab(preferences.home)}
          options={homeTabOptions}
          onChange={home => onPreferences({ ...preferences, home })}
        />
        <PreferenceSelect
          label={t('settingsRetention')}
          value={resolveRetention(preferences.retention)}
          options={copy.retentionOptions}
          onChange={retention => onPreferences({ ...preferences, retention })}
        />
        <ToggleSwitch
          label={t('offlinePackAutoLabel')}
          testId="settings-auto-offline-toggle"
          checked={Boolean(preferences.autoOfflinePreload)}
          helpText={t('offlinePackAutoDesc')}
          helpId="auto-offline-setting-help"
          onChange={checked => onPreferences({ ...preferences, autoOfflinePreload: checked })}
        />
        <ToggleSwitch
          label={t('settingsHidePaywalled')}
          testId="settings-hide-paywalled-toggle"
          checked={Boolean(preferences.hidePaywalled)}
          helpText={t('settingsHidePaywalledDesc')}
          helpId="hide-paywalled-setting-help"
          onChange={checked => onPreferences({ ...preferences, hidePaywalled: checked })}
        />
        <ToggleSwitch
          label={t('settingsHideMedia')}
          testId="settings-hide-media-toggle"
          checked={Boolean(preferences.hideMedia)}
          helpText={t('settingsHideMediaDesc')}
          helpId="hide-media-setting-help"
          onChange={checked => onPreferences({ ...preferences, hideMedia: checked })}
        />
      </div>

      {(preferences.mutedSourceIds?.length ?? 0) > 0 && (
        <div className="settings-group space-y-2 p-4" data-testid="muted-sources-section">
          <h2 className="text-sm font-bold text-[var(--ink)]">{t('mutedSourcesTitle')}</h2>
          <div className="divide-y divide-[var(--line)]">
            {(preferences.mutedSourceIds ?? []).map(sourceId => {
              const sourceObj = sources.find(s => s.id === sourceId);
              const label = sourceObj?.name ?? sourceId;
              return (
                <div key={sourceId} className="flex min-h-[44px] items-center justify-between gap-3 py-1.5">
                  <span className="truncate text-sm font-medium text-[var(--ink)]">{label}</span>
                  <button
                    type="button"
                    data-testid="unmute-source-btn"
                    onClick={() => {
                      const nextMuted = (preferences.mutedSourceIds ?? []).filter(id => id !== sourceId);
                      onPreferences({ ...preferences, mutedSourceIds: nextMuted });
                    }}
                    className="choice-pill min-h-9 shrink-0 px-3 text-xs"
                  >
                    {t('unmuteSourceBtn')}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
