import { Capacitor } from '@capacitor/core';
import { ArrowLeft, Headphones } from 'lucide-react';
import type React from 'react';
import type { AndroidAutoSettings, AndroidAutoStatus } from '../../lib/audio/androidAuto';
import type { DailyBriefingSettings as BriefingSettings } from '../../lib/audio/dailyBriefing';
import type { StarterPack } from '../../lib/feeds/catalog';
import { useI18n } from '../../lib/i18n/i18n';
import type { ContentFormat, UserRegion } from '../../lib/i18n/regionFormat';
import type { StaleSourceSuggestion } from '../../lib/search/personalization';
import type {
  AIProviderConfig,
  AppLanguage,
  FeedHealth,
  NewsSource,
  NotificationSettings,
  PersonalizationProfile,
  TTSProviderConfig,
} from '../../types/news';
import { SourcesManager } from '../sources/SourcesManager';
import { AndroidAutoSection } from './AndroidAutoSection';
import { DailyBriefingSettings } from './DailyBriefingSettings';
import { SettingsAISection } from './SettingsAISection';
import { SettingsNotificationsSection } from './SettingsNotificationsSection';
import { SettingsTTSSection } from './SettingsTTSSection';

export type SettingsSectionTab = 'sources' | 'audio' | 'ai' | 'notifications';

export function resolveSettingsSection(value: string | undefined): SettingsSectionTab {
  if (value === 'audio') return 'audio';
  if (value === 'ai') return 'ai';
  if (value === 'notifications' || value === 'app') return 'notifications';
  return 'sources';
}

interface SettingsViewProps {
  feedHealth: Record<string, FeedHealth>;
  initialSection?: SettingsSectionTab;
  initialExpandAdvanced?: boolean;
  initialOnlyFailed?: boolean;
  fullTextSourceIds?: string[];
  sources: NewsSource[];
  profile?: PersonalizationProfile;
  userRegion?: UserRegion;
  contentLanguages?: readonly AppLanguage[];
  preferredFormats?: readonly ContentFormat[];
  staleSources?: readonly StaleSourceSuggestion[];
  onDismissStaleSource?: (sourceId: string) => void;
  aiConfig: AIProviderConfig;
  ttsConfig: TTSProviderConfig;
  backgroundPlayback: boolean;
  onBackgroundPlayback: (enabled: boolean) => void;
  androidAutoUsed?: boolean;
  androidAutoSettings?: AndroidAutoSettings;
  onAndroidAutoSettings?: (next: AndroidAutoSettings) => void;
  onRefreshAndroidAuto?: () => Promise<AndroidAutoStatus | null>;
  notifications: NotificationSettings;
  briefingSettings: BriefingSettings;
  onBriefingSettings: (value: BriefingSettings) => void;
  pushStatus: string;
  pushPermissionDenied: boolean;
  requestingPushPermission: boolean;
  onImportSources: (sources: NewsSource[]) => void;
  onToggleSource: (sourceId: string) => void;
  onSetSourceSubscriptions: (ids: string[], subscribed: boolean) => void;
  onApplyStarterPack?: (pack: StarterPack, subscribe: boolean) => void;
  onAddCustomSource: (source: NewsSource) => void;
  onUpdateSource: (sourceId: string, updates: Partial<NewsSource>) => void;
  onRemoveCustomSource: (sourceId: string) => void;
  onToggleFullText?: (sourceId: string, enabled: boolean) => void;
  onRetrySource?: (source: NewsSource) => Promise<void> | void;
  onUpdateAIConfig: (config: AIProviderConfig) => void;
  onUpdateTTSConfig: (config: TTSProviderConfig) => void;
  secretStorageError?: boolean;
  onUpdateNotifications: (next: NotificationSettings) => void;
  onSendTestNotification: () => void;
  onResetAlgorithm: () => void;
  onBackHome: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  feedHealth,
  initialSection = 'sources',
  initialExpandAdvanced = false,
  initialOnlyFailed = false,
  fullTextSourceIds = [],
  sources,
  profile,
  userRegion,
  contentLanguages,
  preferredFormats,
  staleSources,
  onDismissStaleSource,
  aiConfig,
  ttsConfig,
  backgroundPlayback,
  onBackgroundPlayback,
  androidAutoUsed = false,
  androidAutoSettings,
  onAndroidAutoSettings,
  onRefreshAndroidAuto,
  notifications,
  briefingSettings,
  onBriefingSettings,
  pushStatus,
  pushPermissionDenied,
  requestingPushPermission,
  onImportSources,
  onToggleSource,
  onSetSourceSubscriptions,
  onApplyStarterPack,
  onAddCustomSource,
  onUpdateSource,
  onRemoveCustomSource,
  onToggleFullText,
  onRetrySource,
  onUpdateAIConfig,
  onUpdateTTSConfig,
  secretStorageError = false,
  onUpdateNotifications,
  onSendTestNotification,
  onResetAlgorithm,
  onBackHome,
}) => {
  const { t } = useI18n();
  const section = resolveSettingsSection(initialSection);

  const sectionTitles: Record<SettingsSectionTab, string> = {
    sources: t('sourcesTitle'),
    audio: t('settingsGroupAudio'),
    ai: t('settingsGroupAIOptional'),
    notifications: t('settingsNotifications'),
  };

  return (
    <section
      key={section}
      className={section === 'sources' ? 'screen-entry settings-page settings-page-wide' : 'screen-entry settings-page'}
    >
      <button
        type="button"
        onClick={onBackHome}
        className="choice-pill inline-flex min-h-[44px] w-fit items-center gap-2"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t('back')}
      </button>

      <header>
        <h1 className="screen-title">{sectionTitles[section]}</h1>
        {section === 'sources' && <p className="screen-subtitle">{t('sourcesSubtitle')}</p>}
        {section === 'audio' && <p className="screen-subtitle">{t('settingsGroupAudioDesc')}</p>}
      </header>

      {section === 'sources' && (
        <SourcesManager
          sources={sources}
          feedHealth={feedHealth}
          profile={profile}
          userRegion={userRegion}
          contentLanguages={contentLanguages}
          preferredFormats={preferredFormats}
          staleSources={staleSources}
          onDismissStaleSource={onDismissStaleSource}
          fullTextSourceIds={fullTextSourceIds}
          initialOnlyFailed={initialOnlyFailed}
          onToggleSource={onToggleSource}
          onSetSourceSubscriptions={onSetSourceSubscriptions}
          onApplyStarterPack={onApplyStarterPack}
          onAddCustomSource={onAddCustomSource}
          onUpdateSource={onUpdateSource}
          onRemoveCustomSource={onRemoveCustomSource}
          onImportSources={onImportSources}
          onToggleFullText={onToggleFullText}
          onRetrySource={onRetrySource}
        />
      )}

      {section === 'audio' && (
        <div className="space-y-4">
          <div className="liquid-glass rounded-[26px] p-5 space-y-2">
            <div className="flex min-h-[44px] items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--control)] text-[var(--ink)]">
                  <Headphones className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[var(--ink)]">{t('settingsBgPlayback')}</p>
                  <p id="background-playback-help" className="text-xs leading-relaxed text-[var(--muted)]">
                    {t('settingsBgPlaybackHelp')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={backgroundPlayback}
                aria-label={t('settingsBgPlayback')}
                aria-describedby="background-playback-help"
                onClick={() => onBackgroundPlayback(!backgroundPlayback)}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                  backgroundPlayback ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-[var(--control)] ring-1 ring-inset ring-[var(--line)]'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                    backgroundPlayback ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>

          <SettingsTTSSection
            ttsConfig={ttsConfig}
            aiConfig={aiConfig}
            defaultExpandAdvanced={initialExpandAdvanced}
            onUpdateTTSConfig={onUpdateTTSConfig}
          />

          {Capacitor.getPlatform() === 'android' && androidAutoUsed && androidAutoSettings && onAndroidAutoSettings && (
            <AndroidAutoSection
              settings={androidAutoSettings}
              onChange={onAndroidAutoSettings}
              onRefresh={onRefreshAndroidAuto}
            />
          )}
        </div>
      )}

      {section === 'ai' && (
        <SettingsAISection
          aiConfig={aiConfig}
          onUpdateAIConfig={onUpdateAIConfig}
          onResetAlgorithm={onResetAlgorithm}
          secretStorageError={secretStorageError}
        />
      )}

      {section === 'notifications' && (
        <div className="space-y-4">
          {Capacitor.getPlatform() === 'android' && (
            <DailyBriefingSettings settings={briefingSettings} onChange={onBriefingSettings} />
          )}
          <SettingsNotificationsSection
            notifications={notifications}
            pushStatus={pushStatus}
            pushPermissionDenied={pushPermissionDenied}
            requestingPushPermission={requestingPushPermission}
            onUpdateNotifications={onUpdateNotifications}
            onSendTestNotification={onSendTestNotification}
          />
        </div>
      )}
    </section>
  );
};
