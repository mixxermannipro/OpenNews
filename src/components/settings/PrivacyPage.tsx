import { Capacitor } from '@capacitor/core';
import type { ReactNode } from 'react';
import { useI18n } from '../../lib/i18n/i18n';
import type { SettingsCopy } from '../../lib/i18n/settingsCopy';
import { DEFAULT_PREFERENCES, type AppPreferences } from '../../lib/storage/preferences';
import type { ReaderFontFamily, ThemeMode } from '../../types/news';
import { TransparencyLogSection } from './TransparencyLogSection';

export function PrivacyPage({
  supportEmail,
  sourceUrl,
  privacyUrl,
  imprintUrl,
  allowDirectFetch,
  onAllowDirectFetch,
  backupControls,
  onResetAlgorithm,
  preferences,
  onPreferences,
  onTheme,
  onFontFamily,
  onNewspaperMode,
  recommendedStatus,
  onSetRecommendedStatus,
  copy,
}: {
  supportEmail: string;
  sourceUrl: string;
  privacyUrl: string;
  imprintUrl: string;
  allowDirectFetch: boolean;
  onAllowDirectFetch?: (enabled: boolean) => void;
  backupControls: ReactNode;
  onResetAlgorithm?: () => void;
  preferences: AppPreferences;
  onPreferences: (next: AppPreferences) => void;
  onTheme: (theme: ThemeMode) => void;
  onFontFamily: (value: ReaderFontFamily) => void;
  onNewspaperMode?: (value: boolean) => void;
  recommendedStatus: string;
  onSetRecommendedStatus: (status: string) => void;
  copy: SettingsCopy;
}) {
  const { t } = useI18n();

  return (
    <div className="space-y-4">
      <div className="settings-group p-5 space-y-3 leading-relaxed">
        <p>{t('settingsPrivacyNote1')}</p>
        <p>{t('settingsPrivacyNote2')}</p>
        <p>
          {t('settingsPrivacyContact')}{' '}
          {supportEmail ? (
            <a className="break-all underline" href={`mailto:${supportEmail}`}>{supportEmail}</a>
          ) : (
            <a className="break-all underline" href={`${sourceUrl}/issues`} target="_blank" rel="noopener noreferrer">{`${sourceUrl}/issues`}</a>
          )}
        </p>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <a className="underline" href={privacyUrl} target="_blank" rel="noopener noreferrer">{t('settingsPrivacyPolicy')}</a>
          <a className="underline" href={imprintUrl} target="_blank" rel="noopener noreferrer">{t('settingsImprint')}</a>
        </p>
      </div>
      {!Capacitor.isNativePlatform() && onAllowDirectFetch && (
        <div className="settings-group p-5 space-y-2">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[var(--ink)]">{t('privacyDirectFetchLabel')}</p>
              <p className="text-xs leading-relaxed text-[var(--muted)]">{t('privacyDirectFetchHelp')}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={allowDirectFetch}
              aria-label={t('privacyDirectFetchLabel')}
              onClick={() => onAllowDirectFetch(!allowDirectFetch)}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                allowDirectFetch ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-[var(--control)] ring-1 ring-inset ring-[var(--line)]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  allowDirectFetch ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      )}
      <TransparencyLogSection />
      <div className="settings-group p-5 space-y-4">
        {backupControls}
        <div className="flex flex-wrap gap-2 border-t border-[var(--line)] pt-3">
          {onResetAlgorithm && (
            <button type="button" className="choice-pill min-h-[44px]" onClick={onResetAlgorithm}>
              {t('aiResetAlgorithm')}
            </button>
          )}
          <button
            type="button"
            className="choice-pill min-h-[44px]"
            onClick={() => {
              onPreferences({ ...DEFAULT_PREFERENCES, language: preferences.language, topics: preferences.topics });
              onTheme('system');
              onFontFamily('sans');
              onNewspaperMode?.(false);
              onSetRecommendedStatus(copy.recommendedApplied);
            }}
          >
            {t('settingsApplyRecommended')}
          </button>
        </div>
        {recommendedStatus && (
          <p role="status" className="text-xs font-medium text-[var(--accent)]">
            {recommendedStatus}
          </p>
        )}
      </div>
    </div>
  );
}
