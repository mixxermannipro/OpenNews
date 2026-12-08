import { DailyBriefingSettings } from './DailyBriefingSettings';
import type { DailyBriefingSettings as BriefingSettings } from '../lib/dailyBriefing';
import { Capacitor } from '@capacitor/core';
import React, { useState } from 'react';
import {
  ArrowLeft,
  Database,
  Headphones,
  Layers,
  Radio,
  Rss,
} from 'lucide-react';
import type {
  AIProviderConfig,
  AppLanguage,
  FeedHealth,
  FormatPreferences,
  NewsSource,
  NotificationSettings,
  PersonalizationProfile,
  TTSProviderConfig,
} from '../types/news';
import type { AndroidAutoMode, AndroidAutoSettings, AndroidAutoStatus } from '../lib/androidAuto';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '../lib/featureFlags';
import type { StaleSourceSuggestion } from '../lib/personalization';
import type { ContentFormat, UserRegion } from '../lib/regionFormat';
import { SourcesManager } from './SourcesManager';
import { useI18n } from '../lib/i18n';
import { SettingsAISection } from './settings/SettingsAISection';
import { SettingsTTSSection } from './settings/SettingsTTSSection';
import { SettingsNotificationsSection } from './settings/SettingsNotificationsSection';

export type SettingsSectionTab = 'formats' | 'sources' | 'audio' | 'ai' | 'notifications';

export function resolveSettingsSection(value: string | undefined): SettingsSectionTab {
  if (value === 'sources' || value === 'feeds') return 'sources';
  if (value === 'audio') return 'audio';
  if (value === 'ai') return 'ai';
  if (value === 'notifications' || value === 'app') return 'notifications';
  return 'formats';
}

const AUTO_COPY: Record<AppLanguage, {
  heading: string;
  modeLabel: string;
  modeAll: string;
  modeSubscribed: string;
  autoplayLabel: string;
  radioLabel: string;
  refreshLabel: string;
  wifiPrebufferLabel: string;
  syncNow: string;
  syncDone: (episodes: number, stations: number) => string;
  hint: string;
}> = {
  de: {
    heading: 'Android Auto',
    modeLabel: 'Audio-Quellen im Auto',
    modeAll: 'Alle Audio-Quellen & Updates',
    modeSubscribed: 'Nur abonnierte Podcasts',
    autoplayLabel: 'Nächste Folge automatisch abspielen',
    radioLabel: 'Live-Radio im Auto anzeigen',
    refreshLabel: 'Podcasts im Auto direkt per HTTPS laden',
    wifiPrebufferLabel: 'Top-Updates im WLAN für Android Auto vorladen',
    syncNow: 'Jetzt für Android Auto aktualisieren',
    syncDone: (ep, st) => `${ep} Episoden & ${st} Radiosender bereit.`,
    hint: 'Spielt im Auto Tagesschau 20 Uhr (auch vom Vortag), DLF, Podcasts und Live-Radio ab – direkt aus der Android-Auto-Oberfläche.',
  },
  en: {
    heading: 'Android Auto',
    modeLabel: 'Audio sources in car',
    modeAll: 'All audio sources & updates',
    modeSubscribed: 'Subscribed podcasts only',
    autoplayLabel: 'Autoplay next episode in queue',
    radioLabel: 'Show Live Radio in Android Auto',
    refreshLabel: 'Fetch podcast feeds directly in car',
    wifiPrebufferLabel: 'Preload top news updates over Wi-Fi',
    syncNow: 'Refresh Android Auto now',
    syncDone: (ep, st) => `${ep} episodes & ${st} radio stations ready.`,
    hint: 'Play news updates, podcasts, and live radio straight from your car display.',
  },
  fr: {
    heading: 'Android Auto',
    modeLabel: 'Sources audio en voiture',
    modeAll: 'Toutes les sources audio',
    modeSubscribed: 'Podcasts abonnés uniquement',
    autoplayLabel: 'Lecture automatique de la suite',
    radioLabel: 'Afficher la radio en direct',
    refreshLabel: 'Actualiser les flux en direct',
    wifiPrebufferLabel: 'Précharger les flashs en Wi-Fi',
    syncNow: 'Actualiser pour Android Auto',
    syncDone: (ep, st) => `${ep} épisodes & ${st} radios prêts.`,
    hint: 'Écoutez flashs info, podcasts et radios d’information directement sur l’écran de la voiture.',
  },
  es: {
    heading: 'Android Auto',
    modeLabel: 'Fuentes de audio en el coche',
    modeAll: 'Todas las fuentes de audio',
    modeSubscribed: 'Solo podcasts suscritos',
    autoplayLabel: 'Reproducir siguiente episodio',
    radioLabel: 'Mostrar radio en directo',
    refreshLabel: 'Actualizar feeds directamente en el coche',
    wifiPrebufferLabel: 'Precargar boletines por Wi-Fi',
    syncNow: 'Actualizar para Android Auto',
    syncDone: (ep, st) => `${ep} episodios y ${st} emisoras listos.`,
    hint: 'Escucha boletines, podcasts y radios de noticias directamente desde la pantalla del coche.',
  },
  it: {
    heading: 'Android Auto',
    modeLabel: 'Fonti audio in auto',
    modeAll: 'Tutte le fonti audio',
    modeSubscribed: 'Solo podcast seguiti',
    autoplayLabel: 'Riproduci episodio successivo',
    radioLabel: 'Mostra radio in diretta',
    refreshLabel: 'Aggiorna i feed direttamente in auto',
    wifiPrebufferLabel: 'Precarica i notiziari in Wi-Fi',
    syncNow: 'Aggiorna per Android Auto',
    syncDone: (ep, st) => `${ep} episodi e ${st} radio pronti.`,
    hint: 'Ascolta notiziari, podcast e radio live direttamente dallo schermo dell’auto.',
  },
  pt: {
    heading: 'Android Auto',
    modeLabel: 'Fontes de áudio no carro',
    modeAll: 'Todas as fontes de áudio',
    modeSubscribed: 'Apenas podcasts subscritos',
    autoplayLabel: 'Reproduzir episódio seguinte',
    radioLabel: 'Mostrar rádio ao vivo',
    refreshLabel: 'Atualizar feeds diretamente no carro',
    wifiPrebufferLabel: 'Pré-carregar boletins por Wi-Fi',
    syncNow: 'Atualizar para Android Auto',
    syncDone: (ep, st) => `${ep} episódios e ${st} rádios prontos.`,
    hint: 'Ouça boletins, podcasts e rádios de notícias diretamente no ecrã do carro.',
  },
};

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
  formatPrefs: FormatPreferences;
  aiConfig: AIProviderConfig;
  ttsConfig: TTSProviderConfig;
  backgroundPlayback: boolean;
  onBackgroundPlayback: (enabled: boolean) => void;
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
  onAddCustomSource: (source: NewsSource) => void;
  onUpdateSource: (sourceId: string, updates: Partial<NewsSource>) => void;
  onRemoveCustomSource: (sourceId: string) => void;
  onToggleFullText?: (sourceId: string, enabled: boolean) => void;
  onRetrySource?: (source: NewsSource) => Promise<void> | void;
  onUpdateFormatPrefs: (prefs: FormatPreferences) => void;
  onUpdateAIConfig: (config: AIProviderConfig) => void;
  onUpdateTTSConfig: (config: TTSProviderConfig) => void;
  persistWebKeys?: boolean;
  onTogglePersistWebKeys?: (persist: boolean) => void;
  featureFlags?: FeatureFlags;
  onUpdateNotifications: (next: NotificationSettings) => void;
  onSendTestNotification: () => void;
  onResetAlgorithm: () => void;
  onBackHome: () => void;
  onAdvancedSources: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  feedHealth,
  initialSection = 'formats',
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
  formatPrefs,
  aiConfig,
  ttsConfig,
  backgroundPlayback,
  onBackgroundPlayback,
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
  onAddCustomSource,
  onUpdateSource,
  onRemoveCustomSource,
  onToggleFullText,
  onRetrySource,
  onUpdateFormatPrefs,
  onUpdateAIConfig,
  onUpdateTTSConfig,
  persistWebKeys = false,
  onTogglePersistWebKeys,
  featureFlags = DEFAULT_FEATURE_FLAGS,
  onUpdateNotifications,
  onSendTestNotification,
  onResetAlgorithm,
  onBackHome,
  onAdvancedSources,
}) => {
  const { lang, t } = useI18n();
  const section = resolveSettingsSection(initialSection);
  const autoCopy = AUTO_COPY[lang] ?? AUTO_COPY.de;
  const [autoSyncStatus, setAutoSyncStatus] = useState('');

  const sectionTitles: Record<SettingsSectionTab, string> = {
    formats: t('sourcesFormats'),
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

      {section === 'formats' && (
        <div className="space-y-4">
          <div className="liquid-glass rounded-[26px] p-5 space-y-3">
            <div className="flex items-center gap-3">
              <div className="liquid-glass-subtle flex h-10 w-10 shrink-0 items-center justify-center rounded-full">
                <Layers className="h-4 w-4 text-[var(--ink)]" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[var(--ink)]">
                  {t('publicSourcesTitle')}
                </h2>
                <p className="text-xs text-[var(--muted)]">
                  {t('publicSourcesDesc')}
                </p>
              </div>
            </div>

            <div className="divide-y divide-[var(--line)]">
              {[
                {
                  key: 'rssAtom' as const,
                  label: 'RSS/Atom',
                  desc: t('formatRssDesc'),
                  iconBg: 'bg-amber-500/15 text-amber-500',
                  icon: <Rss className="h-4 w-4" />,
                },
                {
                  key: 'jsonFeed' as const,
                  label: 'JSON Feed',
                  desc: t('formatJsonDesc'),
                  iconBg: 'bg-indigo-500/15 text-indigo-500',
                  icon: <span className="text-xs font-bold">{'{}'}</span>,
                },
                {
                  key: 'openData' as const,
                  label: 'Open Data',
                  desc: t('formatOpenDataDesc'),
                  iconBg: 'bg-blue-500/15 text-blue-500',
                  icon: <Database className="h-4 w-4" />,
                },
                {
                  key: 'podcasts' as const,
                  label: 'Podcasts',
                  desc: t('formatPodcastsDesc'),
                  iconBg: 'bg-purple-500/15 text-purple-500',
                  icon: <Radio className="h-4 w-4" />,
                },
              ].map((item) => {
                const enabled = formatPrefs[item.key];
                return (
                  <div key={item.key} className="flex min-h-[56px] items-center justify-between gap-4 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${item.iconBg}`}
                      >
                        {item.icon}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[var(--ink)]">
                          {item.label}
                        </p>
                        <p className="truncate text-xs text-[var(--muted)]">
                          {item.desc}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      aria-label={t('toggleSwitchLabel', { label: item.label })}
                      onClick={() =>
                        onUpdateFormatPrefs({ ...formatPrefs, [item.key]: !enabled })
                      }
                      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                        enabled ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-[var(--control)] ring-1 ring-inset ring-[var(--line)]'
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                          enabled ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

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
          onAddCustomSource={onAddCustomSource}
          onUpdateSource={onUpdateSource}
          onRemoveCustomSource={onRemoveCustomSource}
          onImportSources={onImportSources}
          onToggleFullText={onToggleFullText}
          onRetrySource={onRetrySource}
          onAdvancedSources={onAdvancedSources}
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
            cloudTtsEnabled={featureFlags.cloudTts}
            defaultExpandAdvanced={initialExpandAdvanced}
            onUpdateTTSConfig={onUpdateTTSConfig}
          />

          {Capacitor.getPlatform() === 'android' && androidAutoSettings && onAndroidAutoSettings && (
            <div className="settings-group" aria-label={autoCopy.heading}>
              <div className="px-4 pt-3 pb-1 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                {autoCopy.heading}
              </div>
              <label className="preference-row preference-select">
                <span>{autoCopy.modeLabel}</span>
                <select
                  className="preference-input"
                  value={androidAutoSettings.mode}
                  onChange={e => onAndroidAutoSettings({ ...androidAutoSettings, mode: e.target.value as AndroidAutoMode })}
                >
                  <option value="all_audio">{autoCopy.modeAll}</option>
                  <option value="subscribed_only">{autoCopy.modeSubscribed}</option>
                </select>
              </label>
              <label className="preference-row justify-between">
                <span>{autoCopy.autoplayLabel}</span>
                <input
                  type="checkbox"
                  role="switch"
                  checked={androidAutoSettings.autoplayQueue}
                  onChange={event => onAndroidAutoSettings({ ...androidAutoSettings, autoplayQueue: event.target.checked })}
                />
              </label>
              <label className="preference-row justify-between">
                <span>{autoCopy.radioLabel}</span>
                <input
                  type="checkbox"
                  role="switch"
                  checked={androidAutoSettings.showLiveRadio}
                  onChange={event => onAndroidAutoSettings({ ...androidAutoSettings, showLiveRadio: event.target.checked })}
                />
              </label>
              <label className="preference-row justify-between">
                <span>{autoCopy.refreshLabel}</span>
                <input
                  type="checkbox"
                  role="switch"
                  checked={androidAutoSettings.directFeedRefresh}
                  onChange={event => onAndroidAutoSettings({ ...androidAutoSettings, directFeedRefresh: event.target.checked })}
                />
              </label>
              <label className="preference-row justify-between">
                <span>{autoCopy.wifiPrebufferLabel}</span>
                <input
                  type="checkbox"
                  role="switch"
                  checked={androidAutoSettings.wifiPrebuffer ?? true}
                  onChange={event => onAndroidAutoSettings({ ...androidAutoSettings, wifiPrebuffer: event.target.checked })}
                />
              </label>
              <p className="px-4 pb-3 text-xs leading-relaxed text-[var(--muted)]">
                {autoCopy.hint}
              </p>
              {onRefreshAndroidAuto && (
                <div className="px-4 pb-3 space-y-1.5">
                  <button
                    type="button"
                    className="choice-pill min-h-[44px]"
                    onClick={() => {
                      setAutoSyncStatus('');
                      void onRefreshAndroidAuto().then(status => {
                        if (status) {
                          setAutoSyncStatus(autoCopy.syncDone(status.cachedEpisodes, status.radioStations));
                        }
                      });
                    }}
                  >
                    {autoCopy.syncNow}
                  </button>
                  {autoSyncStatus && (
                    <p role="status" className="text-xs font-medium text-[var(--accent)]">
                      {autoSyncStatus}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {section === 'ai' && (
        <SettingsAISection
          aiConfig={aiConfig}
          onUpdateAIConfig={onUpdateAIConfig}
          onResetAlgorithm={onResetAlgorithm}
          defaultExpandAdvanced={initialExpandAdvanced}
          persistWebKeys={persistWebKeys}
          onTogglePersistWebKeys={onTogglePersistWebKeys}
        />
      )}

      {section === 'notifications' && (
        <div className="space-y-4">
          {Capacitor.getPlatform() === 'android' && featureFlags.dailyBriefing && (
            <DailyBriefingSettings settings={briefingSettings} onChange={onBriefingSettings} />
          )}
          <SettingsNotificationsSection
            notifications={notifications}
            pushStatus={pushStatus}
            pushPermissionDenied={pushPermissionDenied}
            requestingPushPermission={requestingPushPermission}
            pushMonitorEnabled={featureFlags.pushMonitor}
            onUpdateNotifications={onUpdateNotifications}
            onSendTestNotification={onSendTestNotification}
          />
        </div>
      )}
    </section>
  );
};
