import type React from 'react';
import { APP_LANGUAGES, useI18n, type LanguageSetting } from '../../lib/i18n/i18n';
import { triggerHaptic } from '../../lib/platform/haptics';
import type { AppPreferences } from '../../lib/storage/preferences';
import type { ThemeMode } from '../../types/news';
import { TopicChoices } from './TopicChoices';

export { TopicChoices };

export interface AppearanceProps {
  theme: ThemeMode;
  onTheme: (theme: ThemeMode) => void;
  preferences: AppPreferences;
  onPreferences: (preferences: AppPreferences) => void;
}

export function PreferenceSelect<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Record<T, string>;
  onChange: (value: T) => void;
}) {
  return (
    <label className="preference-row preference-select">
      <span>{label}</span>
      <select className="preference-input" value={value} onChange={event => onChange(event.target.value as T)}>
        {Object.entries(options).map(([id, title]) => <option key={id} value={id}>{String(title)}</option>)}
      </select>
    </label>
  );
}

const THEME_MODES: ThemeMode[] = ['system', 'light', 'dark'];

export function ThemeChoices({ theme, onTheme }: Pick<AppearanceProps, 'theme' | 'onTheme'>) {
  const { t } = useI18n();
  const options: Record<ThemeMode, string> = { system: t('system'), light: t('light'), dark: t('dark') };
  const activeIndex = Math.max(0, THEME_MODES.indexOf(theme));
  return (
    <div
      className="segmented-control sliding-tabs"
      role="group"
      aria-label={t('settingsSectionLook')}
      style={{ '--tab-count': THEME_MODES.length, '--tab-index': activeIndex } as React.CSSProperties}
    >
      <span className="tab-track" aria-hidden="true"><span className="tab-selection" /></span>
      {THEME_MODES.map(mode => (
        <button
          key={mode}
          type="button"
          className="choice-pill whitespace-nowrap"
          aria-pressed={theme === mode}
          onClick={() => {
            if (theme !== mode) triggerHaptic('selection');
            onTheme(mode);
          }}
        >
          {options[mode]}
        </button>
      ))}
    </div>
  );
}

export function LanguageGrid({ value, onChange }: { value: LanguageSetting; onChange: (lang: LanguageSetting) => void }) {
  const { lang, t } = useI18n();
  return (
    <div className="space-y-2.5">
      <p className="text-xs font-semibold text-[var(--muted)]">{t('onboardingLangLabel')}</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label={t('profileLanguage')}>
        {APP_LANGUAGES.map(item => {
          const active = value === item.code || (value === 'system' && lang === item.code);
          return (
            <button
              key={item.code}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(item.code)}
              className="source-card flex min-h-[48px] items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-left"
              data-selected={active || undefined}
            >
              <span className="text-sm font-semibold text-[var(--ink)]">{item.label}</span>
              <span className="text-[11px] font-bold tracking-wider text-[var(--muted)]">{item.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
