import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Compass,
  FileText,
  Globe,
  Headphones,
  History,
  Info,
  Layers,
  Mail,
  Palette,
  Plus,
  Radio,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserRound,
  Video,
  Volume2,
  X,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { PWAInstallButton } from './PWAInstallButton';
import { TransparencyLogSection } from './settings/TransparencyLogSection';
import { TopicChoices } from './TopicChoices';
export { TopicChoices };
import { formatBuildInfo } from '../lib/appVersion';
import { lazy, Suspense, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  DEFAULT_PREFERENCES,
  resolveHomeTab,
  resolveRetention,
  type AppPreferences,
  type HomeTab,
} from '../lib/preferences';
import { APP_LANGUAGES, resolveLanguage, useI18n, type LanguageSetting } from '../lib/i18n';
import { STARTER_PACKS, type StarterPack } from '../lib/catalog';
import { RADIO_STATIONS } from '../lib/radioCatalog';
import {
  buildOnboardingRecommendations,
  detectUserRegionAndLanguages,
  formatRegionBadge,
  getFormatLabel,
  getRegionDefaultLanguage,
  getRegionName,
  resolveContentLanguages,
  resolvePreferredFormats,
  USER_REGIONS,
  type ContentFormat,
  type UserRegion,
} from '../lib/regionFormat';
import { getSettingsCopy } from '../lib/settingsCopy';
import { triggerHaptic } from '../lib/haptics';
import { searchSettings, type SettingsRouteTarget } from '../lib/settingsSearch';
import type {
  AIProviderConfig,
  AppLanguage,
  NewsSource,
  ReaderFontFamily,
  ThemeMode,
  TTSProviderConfig,
} from '../types/news';


const SUPPORT_EMAIL = (import.meta.env.VITE_SUPPORT_EMAIL ?? '').trim();
const PRIVACY_URL = 'https://opennews-app.pages.dev/datenschutz/';
const IMPRINT_URL = 'https://opennews-app.pages.dev/impressum/';
const SOURCE_URL = (import.meta.env.VITE_SOURCE_URL ?? '').trim() || 'https://github.com/mixxermannipro/OpenNews';
const CONTACT_HREF = SUPPORT_EMAIL ? `mailto:${SUPPORT_EMAIL}?subject=OpenNews%20Beta` : `${SOURCE_URL}/issues`;
const DiagnosticsSettings = lazy(() => import('./DiagnosticsSettings').then(module => ({ default: module.DiagnosticsSettings })));

interface AppearanceProps {
  theme: ThemeMode;
  onTheme: (theme: ThemeMode) => void;
  preferences: AppPreferences;
  onPreferences: (preferences: AppPreferences) => void;
}

export function PreferenceSelect<T extends string>({ label, value, options, onChange }: {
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
        <label className="preference-row min-h-[48px] justify-between">
          <span>{t('settingsCompactMode')}</span>
          <input
            type="checkbox"
            role="switch"
            data-testid="settings-compact-mode-toggle"
            checked={Boolean(preferences.compactMode)}
            aria-describedby="compact-mode-setting-help"
            onChange={event => {
              triggerHaptic('toggle');
              onPreferences({ ...preferences, compactMode: event.target.checked });
            }}
          />
        </label>
        <p id="compact-mode-setting-help" className="px-4 pb-3 text-xs leading-relaxed text-[var(--muted)]">
          {t('settingsCompactModeDesc')}
        </p>
        {onNewspaperMode && (
          <>
            <label className="preference-row min-h-[48px] justify-between">
              <span>{copy.readerNewspaperLabel}</span>
              <input
                type="checkbox"
                role="switch"
                data-testid="settings-newspaper-toggle"
                checked={Boolean(newspaperMode)}
                aria-describedby="newspaper-mode-help"
                onChange={event => {
                  triggerHaptic('toggle');
                  onNewspaperMode(event.target.checked);
                }}
              />
            </label>
            <p id="newspaper-mode-help" className="px-4 pb-3 text-xs leading-relaxed text-[var(--muted)]">
              {copy.readerNewspaperHelp}
            </p>
          </>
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
          <label className="preference-row min-h-[48px] justify-between">
            <span>{copy.autoTranslateAndroid}</span>
            <input
              type="checkbox"
              role="switch"
              checked={Boolean(autoTranslate)}
              onChange={event => {
                triggerHaptic('toggle');
                onAutoTranslate(event.target.checked);
              }}
            />
          </label>
        )}
      </div>
    </div>
  );
}

export type ProfilePage =
  | 'profile'
  | 'preferences'
  | 'content'
  | 'appearance'
  | 'feed'
  | 'reader'
  | 'privacy'
  | 'about'
  | 'topics'
  | 'language';

export function ProfileView({
  page,
  expandAdvanced = false,
  onPage,
  onBack,
  onSaved,
  onHistory,
  onSources,
  onAudio,
  onAI,
  onNotifications,
  onOpenSettingsSection,
  onResetAlgorithm,
  onApplyTailoredSetup,
  sources = [],
  onApplyStarterPack,
  backupControls,
  autoTranslate,
  onAutoTranslate,
  fontFamily,
  onFontFamily,
  newspaperMode,
  onNewspaperMode,
  aiConfig,
  onUpdateAIConfig,
  ttsConfig,
  onUpdateTTSConfig,
  persistWebKeys = false,
  onTogglePersistWebKeys,
  allowDirectFetch = false,
  onAllowDirectFetch,
  androidAutoUsed = false,
  stats,
  ...appearance
}: AppearanceProps & {
  page: ProfilePage;
  expandAdvanced?: boolean;
  onPage: (page: ProfilePage, opts?: { expandAdvanced?: boolean }) => void;
  onBack: () => void;
  onSaved: () => void;
  onHistory: () => void;
  onSources: () => void;
  onAudio: () => void;
  onAI: () => void;
  onNotifications: () => void;
  onOpenSettingsSection?: (section: 'sources' | 'audio' | 'ai' | 'notifications', opts?: { expandAdvanced?: boolean }) => void;
  onResetAlgorithm?: () => void;
  onApplyTailoredSetup?: (opts: { region: UserRegion; contentLanguages: AppLanguage[]; preferredFormats: ContentFormat[] }) => void;
  sources?: NewsSource[];
  onApplyStarterPack?: (pack: StarterPack, subscribe: boolean) => void;
  backupControls: ReactNode;
  autoTranslate: boolean;
  onAutoTranslate: (enabled: boolean) => void;
  fontFamily: ReaderFontFamily;
  onFontFamily: (value: ReaderFontFamily) => void;
  newspaperMode?: boolean;
  onNewspaperMode?: (value: boolean) => void;
  aiConfig?: AIProviderConfig;
  onUpdateAIConfig?: (config: AIProviderConfig) => void;
  ttsConfig?: TTSProviderConfig;
  onUpdateTTSConfig?: (config: TTSProviderConfig) => void;
  persistWebKeys?: boolean;
  onTogglePersistWebKeys?: (persist: boolean) => void;
  allowDirectFetch?: boolean;
  onAllowDirectFetch?: (enabled: boolean) => void;
  androidAutoUsed?: boolean;
  stats?: { sources: number; saved: number; read: number };
}) {
  const { lang, t, homeTabLabel } = useI18n();
  const copy = getSettingsCopy(lang);
  const { preferences, onPreferences } = appearance;
  const activeLanguageLabel = APP_LANGUAGES.find(item => item.code === lang)?.label ?? 'Deutsch';
  const [recommendedStatus, setRecommendedStatus] = useState('');
  const [settingsQuery, setSettingsQuery] = useState('');
  const [developerOpen, setDeveloperOpen] = useState(expandAdvanced);
  const [showAllContentRegions, setShowAllContentRegions] = useState(false);

  const isContentPage = page === 'content' || page === 'language' || page === 'feed';
  const isLookPage = page === 'appearance' || page === 'reader';

  const labels: Record<ProfilePage, string> = {
    profile: t('profileTitle'),
    preferences: t('profileSettings'),
    content: t('settingsGroupContent'),
    appearance: t('settingsSectionLook'),
    feed: t('settingsGroupContent'),
    reader: t('settingsSectionLook'),
    privacy: t('settingsGroupDataPrivacy'),
    about: t('settingsAbout'),
    topics: t('profileTopics'),
    language: t('settingsGroupContent'),
  };
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    setRecommendedStatus('');
    if (page !== 'preferences') setSettingsQuery('');
  }, [page]);

  useEffect(() => {
    if (expandAdvanced) setDeveloperOpen(true);
  }, [expandAdvanced]);

  const deferredSettingsQuery = useDeferredValue(settingsQuery);

  const searchHits = useMemo(
    () => searchSettings(deferredSettingsQuery, t, {
      isAndroid: Capacitor.getPlatform() === 'android',
      isNative: Capacitor.isNativePlatform(),
      androidAutoUsed,
    }),
    [deferredSettingsQuery, t, androidAutoUsed],
  );

  const subscribedIds = useMemo(
    () => new Set(sources.filter(s => s.subscribed).map(s => s.id)),
    [sources],
  );

  const contentStarterPacks = useMemo(() => {
    const activeLangs = resolveContentLanguages(preferences.contentLanguages, lang);
    return STARTER_PACKS
      .filter(pack => pack.language === 'all' || activeLangs.includes(pack.language as AppLanguage))
      .slice(0, 4);
  }, [preferences.contentLanguages, lang]);

  const handleOpenSearchTarget = (target: SettingsRouteTarget) => {
    setSettingsQuery('');
    if (target.kind === 'profile') {
      onPage(target.page, { expandAdvanced: target.expandAdvanced });
      return;
    }
    if (target.kind === 'settings') {
      if (onOpenSettingsSection) {
        onOpenSettingsSection(target.section, { expandAdvanced: target.expandAdvanced });
      } else if (target.section === 'sources') {
        onSources();
      } else if (target.section === 'audio') {
        onAudio();
      } else if (target.section === 'ai') {
        onAI();
      } else {
        onNotifications();
      }
      return;
    }
    setDeveloperOpen(true);
    window.setTimeout(() => {
      const drawer = document.querySelector('[data-testid="settings-developer-drawer"]');
      drawer?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const link = (label: string, icon: ReactNode, action: () => void, meta?: string) => (
    <button type="button" className="preference-row settings-link min-h-[48px]" onClick={action}>
      {icon}
      <span>{label}</span>
      {meta && <span className="flex-none text-xs font-medium text-[var(--muted)] tabular-nums">{meta}</span>}
      <ChevronRight aria-hidden="true" />
    </button>
  );

  const homeTabOptions: Record<HomeTab, string> = {
    Heute: homeTabLabel('Heute'),
    'Für dich': homeTabLabel('Für dich'),
    Neueste: homeTabLabel('Neueste'),
  };

  return (
    <section key={page} className={page === 'profile' ? 'screen-entry settings-page profile-page' : 'screen-entry settings-page'}>
      {page !== 'profile' && (
        <button className="choice-pill inline-flex min-h-[44px] w-fit items-center gap-2" onClick={onBack} type="button">
          <ArrowLeft size={16} aria-hidden="true" /> {t('back')}
        </button>
      )}
      <header>
        <h1 ref={title} tabIndex={-1} className="screen-title">{labels[page]}</h1>
        {page === 'profile' && <p className="screen-subtitle">{t('profileSubtitle')}</p>}
        {isContentPage && <p className="screen-subtitle">{t('settingsGroupContentDesc')}</p>}
        {isLookPage && <p className="screen-subtitle">{t('settingsUnifiedLookDesc')}</p>}
      </header>
      {page === 'profile' && <>
        <div className="settings-group profile-intro">
          <span className="profile-avatar"><UserRound aria-hidden="true" /></span>
          <div className="min-w-0 space-y-1">
            <p className="whitespace-pre-line leading-snug">{t('profileTagline')}</p>
            {stats && (
              <p className="text-xs font-medium text-[var(--muted)] tabular-nums">
                {t('profileStats', stats)}
              </p>
            )}
          </div>
        </div>
        <div className="settings-group">
          {link(t('profileSaved'), <Bookmark aria-hidden="true" />, onSaved, stats && stats.saved > 0 ? String(stats.saved) : undefined)}
          {link(t('profileHistory'), <History aria-hidden="true" />, onHistory, stats && stats.read > 0 ? String(stats.read) : undefined)}
        </div>
        <div className="settings-group">
          {link(t('profileSources'), <Layers aria-hidden="true" />, onSources, stats ? String(stats.sources) : undefined)}
          {link(t('profileTopics'), <Compass aria-hidden="true" />, () => onPage('topics'), preferences.topics.length ? String(preferences.topics.length) : undefined)}
          {link(t('settingsGroupContent'), <Globe aria-hidden="true" />, () => onPage('content'), activeLanguageLabel)}
          {link(t('profileSettings'), <SlidersHorizontal aria-hidden="true" />, () => onPage('preferences'))}
        </div>
        <div className="settings-group">
          <a
            className="preference-row settings-link min-h-[48px]"
            href={CONTACT_HREF}
            target={SUPPORT_EMAIL ? undefined : '_blank'}
            rel={SUPPORT_EMAIL ? undefined : 'noopener noreferrer'}
          >
            <Mail aria-hidden="true" /><span>{t('profileContact')}</span><ChevronRight aria-hidden="true" />
          </a>
        </div>
      </>}
      {isContentPage && (() => {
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
            {/* Unified Language & Region Card (only place where App Language, Content Languages & Region live) */}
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
                    setRecommendedStatus(copy.recommendedApplied);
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

            {/* Single path for Topics + Starter Packs */}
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

            {/* Start view, Retention, and single Hide Media switch */}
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
              <label className="preference-row min-h-[48px] justify-between">
                <span>{t('offlinePackAutoLabel')}</span>
                <input
                  type="checkbox"
                  role="switch"
                  data-testid="settings-auto-offline-toggle"
                  checked={Boolean(preferences.autoOfflinePreload)}
                  aria-describedby="auto-offline-setting-help"
                  onChange={event => {
                    triggerHaptic('toggle');
                    onPreferences({ ...preferences, autoOfflinePreload: event.target.checked });
                  }}
                />
              </label>
              <p id="auto-offline-setting-help" className="px-4 pb-3 text-xs leading-relaxed text-[var(--muted)]">
                {t('offlinePackAutoDesc')}
              </p>
              <label className="preference-row min-h-[48px] justify-between">
                <span>{t('settingsHidePaywalled')}</span>
                <input
                  type="checkbox"
                  role="switch"
                  data-testid="settings-hide-paywalled-toggle"
                  checked={Boolean(preferences.hidePaywalled)}
                  aria-describedby="hide-paywalled-setting-help"
                  onChange={event => {
                    triggerHaptic('toggle');
                    onPreferences({ ...preferences, hidePaywalled: event.target.checked });
                  }}
                />
              </label>
              <p id="hide-paywalled-setting-help" className="px-4 pb-3 text-xs leading-relaxed text-[var(--muted)]">
                {t('settingsHidePaywalledDesc')}
              </p>
              <label className="preference-row min-h-[48px] justify-between">
                <span>{t('settingsHideMedia')}</span>
                <input
                  type="checkbox"
                  role="switch"
                  data-testid="settings-hide-media-toggle"
                  checked={Boolean(preferences.hideMedia)}
                  aria-describedby="hide-media-setting-help"
                  onChange={event => {
                    triggerHaptic('toggle');
                    onPreferences({ ...preferences, hideMedia: event.target.checked });
                  }}
                />
              </label>
              <p id="hide-media-setting-help" className="px-4 pb-3 text-xs leading-relaxed text-[var(--muted)]">
                {t('settingsHideMediaDesc')}
              </p>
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
      })()}
      {page === 'preferences' && (
        <div className="space-y-5">
          {/* Settings Search */}
          <div className="relative">
            <Search
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]"
            />
            <input
              type="search"
              data-testid="settings-search-input"
              value={settingsQuery}
              onChange={event => setSettingsQuery(event.target.value)}
              placeholder={t('settingsSearchPlaceholder')}
              aria-label={t('settingsSearchAria')}
              className="w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--panel)] pl-10 pr-11 text-sm text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none [&::-webkit-search-cancel-button]:appearance-none"
            />
            {settingsQuery && (
              <button
                type="button"
                onClick={() => setSettingsQuery('')}
                aria-label={t('close')}
                className="absolute right-1 top-1/2 flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center rounded-xl text-[var(--muted)] hover:text-[var(--ink)]"
              >
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </div>

          {settingsQuery.trim().length > 0 ? (
            <div data-testid="settings-search-results" className="space-y-2">
              {searchHits.length === 0 ? (
                <p className="settings-group p-4 text-sm text-[var(--muted)]">{t('settingsSearchEmpty')}</p>
              ) : (
                <div className="settings-group">
                  {searchHits.map(hit => (
                    <button
                      key={hit.item.id}
                      type="button"
                      data-settings-hit={hit.item.id}
                      onClick={() => handleOpenSearchTarget(hit.item.target)}
                      className="preference-row settings-link min-h-[52px] text-left"
                    >
                      <div className="min-w-0 flex-1 py-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[var(--ink)]">{hit.title}</span>
                          <span className="rounded-full bg-[var(--control)] px-2 py-0.5 text-[11px] font-medium text-[var(--muted)]">
                            {hit.groupLabel}
                          </span>
                        </div>
                        {hit.description && (
                          <p className="truncate text-xs text-[var(--muted)]">{hit.description}</p>
                        )}
                      </div>
                      <ChevronRight aria-hidden="true" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                  {t('settingsSectionCore')}
                </h2>
                <div className="settings-group">
                  {link(t('settingsGroupContent'), <Globe aria-hidden="true" />, () => onPage('content'), activeLanguageLabel)}
                  {link(t('sourcesTitle'), <Layers aria-hidden="true" />, onSources, stats ? String(stats.sources) : undefined)}
                  {link(t('settingsGroupAudio'), <Volume2 aria-hidden="true" />, onAudio)}
                  {link(t('settingsNotifications'), <Bell aria-hidden="true" />, onNotifications)}
                </div>
              </div>

              <div className="space-y-2">
                <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                  {t('settingsSectionLook')}
                </h2>
                <div className="settings-group">
                  {link(t('settingsSectionLook'), <Palette aria-hidden="true" />, () => onPage('appearance'))}
                </div>
              </div>

              <div className="space-y-2">
                <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                  {t('settingsSectionPrivacy')}
                </h2>
                <div className="settings-group">
                  {link(t('settingsGroupAIOptional'), <Sparkles aria-hidden="true" />, onAI)}
                  {link(labels.privacy, <ShieldCheck aria-hidden="true" />, () => onPage('privacy'))}
                  {link(labels.about, <Info aria-hidden="true" />, () => onPage('about'))}
                </div>
              </div>

              {/* Hidden Developer Options */}
              <details
                data-testid="settings-developer-drawer"
                open={developerOpen}
                onToggle={event => setDeveloperOpen(event.currentTarget.open)}
                className="group settings-group"
              >
                <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Code2 size={18} aria-hidden="true" className="shrink-0 text-[var(--muted)]" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[var(--ink)]">{t('settingsDeveloperTitle')}</p>
                      <p className="text-xs text-[var(--muted)]">{t('settingsDeveloperDesc')}</p>
                    </div>
                  </div>
                  <ChevronDown
                    size={18}
                    aria-hidden="true"
                    className="shrink-0 text-[var(--muted)] transition-transform group-open:rotate-180"
                  />
                </summary>
                <div className="space-y-4 border-t border-[var(--line)] p-4">
                  {aiConfig && onUpdateAIConfig && (
                    <div>
                      <label htmlFor="ai-endpoint" className="mb-1.5 block text-xs font-semibold text-[var(--muted)]">
                        {t('aiCustomEndpointLabel')}
                      </label>
                      <input
                        id="ai-endpoint"
                        type="url"
                        value={aiConfig.customEndpoint || ''}
                        onChange={(e) => onUpdateAIConfig({ ...aiConfig, customEndpoint: e.target.value })}
                        placeholder="https://openrouter.ai/api/v1/chat/completions"
                        className="w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--panel)] px-3.5 text-sm text-[var(--ink)]"
                      />
                    </div>
                  )}

                  {ttsConfig && onUpdateTTSConfig && (
                    <div>
                      <label htmlFor="tts-endpoint" className="mb-1.5 block text-xs font-semibold text-[var(--muted)]">
                        {t('ttsCustomEndpointLabel')}
                      </label>
                      <input
                        id="tts-endpoint"
                        type="url"
                        value={ttsConfig.customEndpoint || ''}
                        onChange={(e) => onUpdateTTSConfig({ ...ttsConfig, customEndpoint: e.target.value })}
                        placeholder="https://api.groq.com/openai/v1/audio/speech"
                        className="w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--panel)] px-3.5 text-sm text-[var(--ink)]"
                      />
                    </div>
                  )}

                  {!Capacitor.isNativePlatform() && onTogglePersistWebKeys && (
                    <div className="flex items-start justify-between gap-4 border-t border-[var(--line)] pt-3">
                      <div className="space-y-1">
                        <p className="text-xs font-bold text-[var(--ink)]">{copy.webKeysPersistLabel}</p>
                        <p className="text-xs leading-relaxed text-[var(--muted)]">
                          {copy.webKeysPersistHelp}
                        </p>
                        {!persistWebKeys && (
                          <p className="text-xs font-medium text-[var(--accent)]">
                            {copy.webKeysSessionActive}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        role="switch"
                        data-testid="developer-persist-web-keys-toggle"
                        aria-checked={persistWebKeys}
                        aria-label={copy.webKeysPersistLabel}
                        onClick={() => onTogglePersistWebKeys(!persistWebKeys)}
                        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                          persistWebKeys ? 'bg-amber-600 dark:bg-amber-500' : 'bg-[var(--control)] ring-1 ring-inset ring-[var(--line)]'
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                            persistWebKeys ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>
                  )}

                  <div className="liquid-glass rounded-[22px] p-4 space-y-2">
                    <h3 className="text-sm font-semibold text-[var(--ink)]">{t('settingsDiagnosticsTitle')}</h3>
                    <Suspense fallback={null}><DiagnosticsSettings /></Suspense>
                  </div>
                </div>
              </details>

              {!Capacitor.isNativePlatform() && <PWAInstallButton />}
            </>
          )}
        </div>
      )}
      {isLookPage && (
        <Appearance
          {...appearance}
          fontFamily={fontFamily}
          onFontFamily={onFontFamily}
          newspaperMode={newspaperMode}
          onNewspaperMode={onNewspaperMode}
          autoTranslate={autoTranslate}
          onAutoTranslate={onAutoTranslate}
        />
      )}
      {page === 'privacy' && (
        <div className="space-y-4">
          <div className="settings-group p-5 space-y-3 leading-relaxed">
            <p>{t('settingsPrivacyNote1')}</p>
            <p>{t('settingsPrivacyNote2')}</p>
            <p>
              {t('settingsPrivacyContact')}{' '}
              {SUPPORT_EMAIL ? (
                <a className="break-all underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
              ) : (
                <a className="break-all underline" href={`${SOURCE_URL}/issues`} target="_blank" rel="noopener noreferrer">{`${SOURCE_URL}/issues`}</a>
              )}
            </p>
            <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              <a className="underline" href={PRIVACY_URL} target="_blank" rel="noopener noreferrer">{t('settingsPrivacyPolicy')}</a>
              <a className="underline" href={IMPRINT_URL} target="_blank" rel="noopener noreferrer">{t('settingsImprint')}</a>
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
                  <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                    allowDirectFetch ? 'translate-x-6' : 'translate-x-1'
                  }`} />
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
                  appearance.onTheme('system');
                  onFontFamily('sans');
                  onNewspaperMode?.(false);
                  setRecommendedStatus(copy.recommendedApplied);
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
      )}
      {page === 'about' && (
        <div className="settings-group p-5 space-y-3 leading-relaxed">
          <p className="font-semibold">OpenNews</p>
          <p className="text-xs font-mono text-[var(--muted)]" data-testid="about-app-version">
            {formatBuildInfo()}
          </p>
          <p className="text-sm text-[var(--muted)]">Copyright (c) 2026 Manuel Blasaditsch</p>
          <p className="text-sm">{t('settingsAboutLicense')}</p>
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <a className="underline" href={SOURCE_URL} target="_blank" rel="noopener noreferrer">{t('settingsSourceCode')}</a>
            <a className="underline" href={PRIVACY_URL} target="_blank" rel="noopener noreferrer">{t('settingsPrivacyPolicy')}</a>
            <a className="underline" href={IMPRINT_URL} target="_blank" rel="noopener noreferrer">{t('settingsImprint')}</a>
          </p>
        </div>
      )}
      {page === 'topics' && (
        <div className="space-y-4">
          <div className="settings-group space-y-4 p-4">
            <TopicChoices topics={preferences.topics} onChange={topics => onPreferences({ ...preferences, topics })} />
            {onApplyStarterPack && contentStarterPacks.length > 0 && (
              <div className="space-y-2 border-t border-[var(--line)] pt-3">
                <p className="text-xs leading-relaxed text-[var(--muted)]">{t('settingsStarterPacksHint')}</p>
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
        </div>
      )}
    </section>
  );
}

const FORMAT_CARD_META: ReadonlyArray<{
  id: ContentFormat;
  icon: typeof FileText;
  descKey: 'onboardingFormatTextDesc' | 'onboardingFormatAudioDesc' | 'onboardingFormatVideoDesc' | 'onboardingFormatRadioDesc';
}> = [
  { id: 'text', icon: FileText, descKey: 'onboardingFormatTextDesc' },
  { id: 'audio', icon: Headphones, descKey: 'onboardingFormatAudioDesc' },
  { id: 'video', icon: Video, descKey: 'onboardingFormatVideoDesc' },
  { id: 'radio', icon: Radio, descKey: 'onboardingFormatRadioDesc' },
];

export function Onboarding({
  sources,
  onToggleSource: _onToggleSource,
  onSetSourceSubscriptions,
  onApplyStarterPack,
  onCompleteTailored,
  onFinish,
  onConfigure,
  ...appearance
}: AppearanceProps & {
  sources: NewsSource[];
  onToggleSource: (sourceId: string) => void;
  onSetSourceSubscriptions: (ids: string[], subscribed: boolean) => void;
  onApplyStarterPack?: (pack: StarterPack, subscribe: boolean) => void;
  onCompleteTailored?: (opts: {
    region: UserRegion;
    contentLanguages: AppLanguage[];
    preferredFormats: ContentFormat[];
    sourceIds: string[];
    radioFavoriteIds: string[];
    enablePodcastsFormat: boolean;
  }) => void;
  onFinish: () => void;
  onConfigure: () => void;
}) {
  const { lang, t } = useI18n();
  const [step, setStep] = useState(0);
  const [showAllRegions, setShowAllRegions] = useState(false);
  const [manualSourcesTouched, setManualSourcesTouched] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (step > 0) title.current?.focus(); }, [step]);
  const { preferences, onPreferences } = appearance;
  const StepIcon = [Globe, Layers, Palette][step];

  const detected = useMemo(() => detectUserRegionAndLanguages(), []);
  const selectedRegion: UserRegion = preferences.region ?? detected.region;
  const selectedContentLanguages: AppLanguage[] = useMemo(
    () => resolveContentLanguages(preferences.contentLanguages, preferences.language && preferences.language !== 'system' ? resolveLanguage(preferences.language) : detected.primaryLanguage),
    [preferences.contentLanguages, preferences.language, detected.primaryLanguage],
  );
  const selectedFormats: ContentFormat[] = useMemo(
    () => resolvePreferredFormats(preferences.preferredFormats),
    [preferences.preferredFormats],
  );

  const recommendation = useMemo(
    () => buildOnboardingRecommendations({
      region: selectedRegion,
      contentLanguages: selectedContentLanguages,
      preferredFormats: selectedFormats,
      sources,
      radioStations: RADIO_STATIONS,
    }),
    [selectedRegion, selectedContentLanguages, selectedFormats, sources],
  );

  const subscribedSet = useMemo(
    () => new Set(sources.filter(s => s.subscribed).map(s => s.id)),
    [sources],
  );

  const effectiveSourceCount = manualSourcesTouched && subscribedSet.size > 0
    ? subscribedSet.size
    : recommendation.sourceIds.length;

  const visibleRegions = useMemo(() => {
    if (showAllRegions) return USER_REGIONS;
    const base: UserRegion[] = ['DE', 'AT', 'CH', 'UK', 'US', 'FR'];
    if (!base.includes(selectedRegion)) {
      return [selectedRegion, ...base.slice(0, 5)];
    }
    return base;
  }, [showAllRegions, selectedRegion]);

  const onboardingPacks = useMemo(() => {
    const primaryLang = selectedContentLanguages[0] ?? lang;
    return [...STARTER_PACKS]
      .filter(pack => pack.language === primaryLang || selectedContentLanguages.includes(pack.language as AppLanguage))
      .sort((a, b) => {
        const aPrimary = a.language === primaryLang ? 1 : 0;
        const bPrimary = b.language === primaryLang ? 1 : 0;
        return bPrimary - aPrimary;
      })
      .slice(0, 2);
  }, [selectedContentLanguages, lang]);

  const handleSelectRegion = (region: UserRegion) => {
    const defaultLang = getRegionDefaultLanguage(region);
    const nextLangs = selectedContentLanguages.includes(defaultLang)
      ? [defaultLang, ...selectedContentLanguages.filter(l => l !== defaultLang)]
      : [defaultLang];
    onPreferences({
      ...preferences,
      region,
      contentLanguages: nextLangs,
      language: defaultLang,
    });
  };

  const handleToggleContentLanguage = (code: AppLanguage) => {
    const exists = selectedContentLanguages.includes(code);
    const next = exists
      ? (selectedContentLanguages.length > 1 ? selectedContentLanguages.filter(l => l !== code) : selectedContentLanguages)
      : [...selectedContentLanguages, code];
    onPreferences({
      ...preferences,
      region: selectedRegion,
      contentLanguages: next,
      language: next[0],
    });
  };

  const handleToggleFormat = (fmt: ContentFormat) => {
    const exists = selectedFormats.includes(fmt);
    const next = exists
      ? (selectedFormats.length > 1 ? selectedFormats.filter(f => f !== fmt) : selectedFormats)
      : [...selectedFormats, fmt];
    onPreferences({
      ...preferences,
      region: selectedRegion,
      contentLanguages: selectedContentLanguages,
      preferredFormats: next,
    });
  };

  const completeWithTailoredSelection = (after?: () => void) => {
    const finalSourceIds = manualSourcesTouched && subscribedSet.size > 0
      ? [...subscribedSet]
      : recommendation.sourceIds;

    if (onCompleteTailored) {
      onCompleteTailored({
        region: selectedRegion,
        contentLanguages: selectedContentLanguages,
        preferredFormats: selectedFormats,
        sourceIds: finalSourceIds,
        radioFavoriteIds: recommendation.radioFavoriteIds,
        enablePodcastsFormat: recommendation.enablePodcastsFormat,
      });
    } else {
      onPreferences({
        ...preferences,
        region: selectedRegion,
        contentLanguages: selectedContentLanguages,
        preferredFormats: selectedFormats,
      });
      if (!manualSourcesTouched || subscribedSet.size === 0) {
        onSetSourceSubscriptions(recommendation.sourceIds, true);
      }
      onFinish();
    }
    after?.();
  };

  const stepTitles = [t('onboardingTitle0'), t('onboardingFormatsTitle'), t('onboardingTitle2')];
  const stepDescs = [t('onboardingDesc0'), t('onboardingFormatsDesc'), t('onboardingDesc2')];

  return (
    <main className="onboarding">
      <div className="flex items-center justify-between gap-4">
        <span className="onboarding-step-icon"><StepIcon size={30} aria-hidden="true" /></span>
        <div className="flex items-center gap-1.5" aria-label={t('onboardingStepAria', { current: step + 1, total: 3 })} role="img">
          {[0, 1, 2].map(index => <span key={index} className="onboarding-progress" data-current={index === step} />)}
        </div>
      </div>

      <div key={step} className="screen-entry space-y-5">
        <div className="space-y-3">
          <p className="text-sm font-bold tracking-wide text-[var(--accent)]">OpenNews</p>
          <h1 ref={title} tabIndex={-1} className="screen-title">
            {stepTitles[step]}
          </h1>
          <p className="leading-relaxed text-[var(--muted)]">
            {stepDescs[step]}
          </p>
        </div>

        {step === 0 && (
          <div className="space-y-5">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-1">
                <p className="text-xs font-semibold text-[var(--muted)]">{t('onboardingRegionLabel')}</p>
                <span className="text-[11px] text-[var(--muted)]">{t('onboardingRegionDetected')}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label={t('onboardingRegionLabel')}>
                {visibleRegions.map(code => {
                  const active = selectedRegion === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      data-region-code={code}
                      aria-pressed={active}
                      onClick={() => handleSelectRegion(code)}
                      className="source-card flex min-h-[46px] items-center justify-between gap-1.5 rounded-2xl border px-2.5 py-2 text-left"
                      data-selected={active || undefined}
                    >
                      <span className="min-w-0 text-[13px] font-semibold leading-tight text-[var(--ink)]">{getRegionName(code, lang)}</span>
                      <span className="shrink-0 text-[10.5px] font-bold tracking-wider text-[var(--muted)]">
                        {formatRegionBadge(code)}
                      </span>
                    </button>
                  );
                })}
              </div>
              {USER_REGIONS.length > 6 && (
                <button
                  type="button"
                  aria-expanded={showAllRegions}
                  onClick={() => setShowAllRegions(prev => !prev)}
                  className="choice-pill text-xs text-[var(--muted)]"
                >
                  {showAllRegions ? t('lessLabel') : `${t('moreLabel')} (+${USER_REGIONS.length - visibleRegions.length})`}
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[var(--muted)]">{t('onboardingContentLangsLabel')}</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label={t('onboardingContentLangsLabel')}>
                {APP_LANGUAGES.map(item => {
                  const active = selectedContentLanguages.includes(item.code);
                  return (
                    <button
                      key={item.code}
                      type="button"
                      data-content-lang={item.code}
                      aria-pressed={active}
                      onClick={() => handleToggleContentLanguage(item.code)}
                      className="source-card flex min-h-[46px] items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-left"
                      data-selected={active || undefined}
                    >
                      <span className="text-sm font-semibold text-[var(--ink)]">{item.label}</span>
                      <span className="text-[11px] font-bold tracking-wider text-[var(--muted)]">{item.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" role="group" aria-label={t('onboardingFormatsTitle')}>
              {FORMAT_CARD_META.map(({ id, icon: Icon, descKey }) => {
                const active = selectedFormats.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    data-format-option={id}
                    aria-pressed={active}
                    data-selected={active || undefined}
                    onClick={() => handleToggleFormat(id)}
                    className="source-card flex min-h-[68px] items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 text-left"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                        active ? 'bg-[var(--accent)] text-[var(--accent-ink)]' : 'bg-[var(--control)] text-[var(--muted)]'
                      }`}>
                        <Icon size={18} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[var(--ink)]">{getFormatLabel(id, lang)}</p>
                        <p className="text-xs text-[var(--muted)]">{t(descKey)}</p>
                      </div>
                    </div>
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                      active ? 'bg-[var(--accent)] text-[var(--accent-ink)]' : 'bg-[var(--control)] text-[var(--muted)]'
                    }`}>
                      {active ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : <Plus className="h-3.5 w-3.5" />}
                    </span>
                  </button>
                );
              })}
            </div>

            <div
              role="status"
              data-testid="onboarding-auto-summary"
              className="rounded-xl border border-[var(--accent)]/25 bg-[var(--accent-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--ink)] tabular-nums"
            >
              {t('onboardingAutoSummary', {
                sources: effectiveSourceCount,
                stations: recommendation.radioFavoriteIds.length,
              })}
            </div>

            {onboardingPacks.length > 0 && (
              <div className="space-y-2">
                <span className="text-xs font-semibold text-[var(--muted)]">{t('onboardingCustomizePacks')}</span>
                <div className="grid grid-cols-1 gap-2">
                  {onboardingPacks.map(pack => {
                    const allActive = pack.sourceIds.every(id => subscribedSet.has(id));
                    return (
                      <button
                        key={pack.id}
                        type="button"
                        aria-pressed={allActive}
                        data-selected={allActive || undefined}
                        onClick={() => {
                          setManualSourcesTouched(true);
                          if (onApplyStarterPack) {
                            onApplyStarterPack(pack, !allActive);
                          } else {
                            onSetSourceSubscriptions([...pack.sourceIds], !allActive);
                          }
                        }}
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
            <p className="text-xs text-[var(--muted)]">{t('onboardingAllSourcesHint')}</p>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <TopicChoices topics={preferences.topics} onChange={topics => onPreferences({ ...preferences, topics })} />
            <ThemeChoices {...appearance} />
            <div className="settings-group space-y-2 p-4">
              <p className="text-xs font-bold tracking-wide text-[var(--accent)]">{t('onboardingPreview')}</p>
              <p className="text-lg font-bold tracking-tight">
                {formatRegionBadge(selectedRegion)} · {getRegionName(selectedRegion, lang)}
              </p>
              <p className="text-xs text-[var(--muted)]">
                {selectedContentLanguages.map(c => APP_LANGUAGES.find(l => l.code === c)?.label ?? c).join(', ')} ·{' '}
                {selectedFormats.map(f => getFormatLabel(f, lang)).join(', ')}
              </p>
              <p className="text-xs font-semibold text-[var(--ink)] tabular-nums">
                {t('onboardingAutoSummary', {
                  sources: effectiveSourceCount,
                  stations: recommendation.radioFavoriteIds.length,
                })}
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-3 pt-1">
        {step === 0 && (
          <div className="space-y-2 rounded-2xl border border-[var(--accent)]/25 bg-[var(--accent-soft)] p-3.5">
            <p className="text-xs font-medium text-[var(--ink)] tabular-nums">
              {t('onboardingInstantHint', {
                region: getRegionName(selectedRegion, lang),
                count: effectiveSourceCount,
              })}
            </p>
            <button
              type="button"
              data-testid="onboarding-instant-start"
              className="primary-action w-full"
              onClick={() => completeWithTailoredSelection()}
            >
              {t('onboardingInstantStart')} <ArrowRight size={18} aria-hidden="true" />
            </button>
          </div>
        )}
        <button
          className={step === 0 ? 'choice-pill w-full justify-center py-2.5 text-sm font-semibold' : 'primary-action w-full'}
          type="button"
          onClick={() => {
            if (step < 2) {
              setStep(step + 1);
            } else {
              completeWithTailoredSelection();
            }
          }}
        >
          {step === 2 ? t('onboardingStart') : t('onboardingNext')} <ArrowRight size={18} aria-hidden="true" />
        </button>
        <div className="flex flex-wrap justify-between gap-2">
          {step > 0 && <button className="choice-pill" type="button" onClick={() => setStep(step - 1)}>{t('back')}</button>}
          <button
            className="choice-pill"
            type="button"
            onClick={() => completeWithTailoredSelection(step === 2 ? onConfigure : undefined)}
          >
            {step === 2 ? t('onboardingMoreSettings') : t('onboardingSkip')}
          </button>
        </div>
      </div>
    </main>
  );
}
