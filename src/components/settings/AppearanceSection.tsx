import { Capacitor } from '@capacitor/core';
import { useI18n } from '../../lib/i18n/i18n';
import { getSettingsCopy } from '../../lib/i18n/settingsCopy';
import { triggerHaptic } from '../../lib/platform/haptics';
import type { ReaderFontFamily } from '../../types/news';
import { ToggleSwitch } from '../ui/ToggleSwitch';
import { PreferenceSelect, ThemeChoices, type AppearanceProps } from './PreferenceControls';

export function Appearance({
  theme,
  onTheme,
  preferences,
  onPreferences,
  fontFamily,
  onFontFamily,
  newspaperMode,
  onNewspaperMode,
  autoTranslate,
  onAutoTranslate,
}: AppearanceProps & {
  fontFamily?: ReaderFontFamily;
  onFontFamily?: (value: ReaderFontFamily) => void;
  newspaperMode?: boolean;
  onNewspaperMode?: (value: boolean) => void;
  autoTranslate?: boolean;
  onAutoTranslate?: (enabled: boolean) => void;
}) {
  const { lang, t } = useI18n();
  const copy = getSettingsCopy(lang);
  return (
    <div className="space-y-4">
      <ThemeChoices theme={theme} onTheme={onTheme} />
      <div className="settings-group">
        <PreferenceSelect
          label={t('settingsTextScale')}
          value={preferences.textScale}
          options={{ small: 'S', normal: 'M', large: 'L' }}
          onChange={textScale => onPreferences({ ...preferences, textScale })}
        />
        {fontFamily && onFontFamily && (
          <PreferenceSelect
            label={t('settingsArticleFont')}
            value={fontFamily}
            options={{ sans: 'Sans', serif: 'Serif' }}
            onChange={onFontFamily}
          />
        )}
        <ToggleSwitch
          label={t('settingsCompactMode')}
          testId="settings-compact-mode-toggle"
          checked={Boolean(preferences.compactMode)}
          helpText={t('settingsCompactModeDesc')}
          helpId="compact-mode-setting-help"
          onChange={checked => onPreferences({ ...preferences, compactMode: checked })}
        />
        {onNewspaperMode && (
          <ToggleSwitch
            label={copy.readerNewspaperLabel}
            testId="settings-newspaper-toggle"
            checked={Boolean(newspaperMode)}
            helpText={copy.readerNewspaperHelp}
            helpId="newspaper-mode-help"
            onChange={onNewspaperMode}
          />
        )}
        <PreferenceSelect
          label={t('settingsAnimations')}
          value={preferences.motion}
          options={copy.motionOptions}
          onChange={motion => onPreferences({ ...preferences, motion })}
        />
        <label className="preference-row min-h-[48px] justify-between">
          <span>{copy.hapticsLabel}</span>
          <input
            type="checkbox"
            role="switch"
            data-testid="settings-haptics-toggle"
            checked={preferences.haptics !== false}
            aria-describedby="haptics-setting-help"
            onChange={event => {
              const nextEnabled = event.target.checked;
              onPreferences({ ...preferences, haptics: nextEnabled });
              if (nextEnabled) triggerHaptic('toggle', { enabled: true, motionPreference: preferences.motion });
            }}
          />
        </label>
        <p id="haptics-setting-help" className="px-4 pb-3 text-xs leading-relaxed text-[var(--muted)]">
          {copy.hapticsHelp}
        </p>
        {Capacitor.getPlatform() === 'android' && onAutoTranslate && (
          <ToggleSwitch
            label={copy.autoTranslateAndroid}
            checked={Boolean(autoTranslate)}
            onChange={onAutoTranslate}
          />
        )}
      </div>
    </div>
  );
}
