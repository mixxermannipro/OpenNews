import { Capacitor } from '@capacitor/core';
import {
  ArrowLeft,
  Bell,
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Compass,
  Globe,
  History,
  Info,
  Layers,
  Mail,
  Palette,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserRound,
  Volume2,
  X,
} from 'lucide-react';
import { lazy, Suspense, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { STARTER_PACKS, type StarterPack } from '../../lib/feeds/catalog';
import { APP_LANGUAGES, useI18n } from '../../lib/i18n/i18n';
import { resolveContentLanguages, type ContentFormat, type UserRegion } from '../../lib/i18n/regionFormat';
import { getSettingsCopy } from '../../lib/i18n/settingsCopy';
import { searchSettings, type SettingsRouteTarget } from '../../lib/search/settingsSearch';
import type { HomeTab } from '../../lib/storage/preferences';
import type {
  AIProviderConfig,
  AppLanguage,
  NewsSource,
  ReaderFontFamily,
  TTSProviderConfig,
} from '../../types/news';
import { Onboarding } from '../onboarding/OnboardingWizard';
import { AboutPage } from './AboutPage';
import { Appearance } from './AppearanceSection';
import { ContentRegionPage } from './ContentRegionPage';
import { LanguageGrid, PreferenceSelect, ThemeChoices, TopicChoices, type AppearanceProps } from './PreferenceControls';
import { PrivacyPage } from './PrivacyPage';
import { PWAInstallButton } from './PWAInstallButton';

export { Onboarding, Appearance, PreferenceSelect, ThemeChoices, LanguageGrid, TopicChoices };

const SUPPORT_EMAIL = (import.meta.env.VITE_SUPPORT_EMAIL ?? '').trim();
const PRIVACY_URL = 'https://opennews-app.pages.dev/datenschutz/';
const IMPRINT_URL = 'https://opennews-app.pages.dev/impressum/';
const SOURCE_URL = (import.meta.env.VITE_SOURCE_URL ?? '').trim() || 'https://github.com/mixxermannipro/OpenNews';
const CONTACT_HREF = SUPPORT_EMAIL ? `mailto:${SUPPORT_EMAIL}?subject=OpenNews%20Beta` : `${SOURCE_URL}/issues`;
const DiagnosticsSettings = lazy(() => import('./DiagnosticsSettings').then(module => ({ default: module.DiagnosticsSettings })));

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
  const devScrollTimerRef = useRef<number | undefined>(undefined);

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

  useEffect(() => () => window.clearTimeout(devScrollTimerRef.current), []);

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
  const subscribedIds = useMemo(() => new Set(sources.filter(s => s.subscribed).map(s => s.id)), [sources]);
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
      if (onOpenSettingsSection) onOpenSettingsSection(target.section, { expandAdvanced: target.expandAdvanced });
      else if (target.section === 'sources') onSources();
      else if (target.section === 'audio') onAudio();
      else if (target.section === 'ai') onAI();
      else onNotifications();
      return;
    }
    setDeveloperOpen(true);
    window.clearTimeout(devScrollTimerRef.current);
    devScrollTimerRef.current = window.setTimeout(() => {
      document.querySelector('[data-testid="settings-developer-drawer"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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

      {page === 'profile' && (
        <>
          <div className="settings-group profile-intro">
            <span className="profile-avatar"><UserRound aria-hidden="true" /></span>
            <div className="min-w-0 space-y-1">
              <p className="whitespace-pre-line leading-snug">{t('profileTagline')}</p>
              {stats && (
                <p className="text-xs font-medium text-[var(--muted)] tabular-nums">{t('profileStats', stats)}</p>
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
        </>
      )}

      {isContentPage && (
        <ContentRegionPage
          preferences={preferences}
          sources={sources}
          subscribedIds={subscribedIds}
          contentStarterPacks={contentStarterPacks}
          homeTabOptions={homeTabOptions}
          copy={copy}
          recommendedStatus={recommendedStatus}
          onPreferences={onPreferences}
          onApplyStarterPack={onApplyStarterPack}
          onApplyTailoredSetup={onApplyTailoredSetup}
          onSetRecommendedStatus={setRecommendedStatus}
        />
      )}

      {page === 'preferences' && (
        <div className="space-y-5">
          <div className="relative">
            <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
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
                        {hit.description && <p className="truncate text-xs text-[var(--muted)]">{hit.description}</p>}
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
                <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">{t('settingsSectionCore')}</h2>
                <div className="settings-group">
                  {link(t('settingsGroupContent'), <Globe aria-hidden="true" />, () => onPage('content'), activeLanguageLabel)}
                  {link(t('sourcesTitle'), <Layers aria-hidden="true" />, onSources, stats ? String(stats.sources) : undefined)}
                  {link(t('settingsGroupAudio'), <Volume2 aria-hidden="true" />, onAudio)}
                  {link(t('settingsNotifications'), <Bell aria-hidden="true" />, onNotifications)}
                </div>
              </div>

              <div className="space-y-2">
                <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">{t('settingsSectionLook')}</h2>
                <div className="settings-group">
                  {link(t('settingsSectionLook'), <Palette aria-hidden="true" />, () => onPage('appearance'))}
                </div>
              </div>

              <div className="space-y-2">
                <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">{t('settingsSectionPrivacy')}</h2>
                <div className="settings-group">
                  {link(t('settingsGroupAIOptional'), <Sparkles aria-hidden="true" />, onAI)}
                  {link(labels.privacy, <ShieldCheck aria-hidden="true" />, () => onPage('privacy'))}
                  {link(labels.about, <Info aria-hidden="true" />, () => onPage('about'))}
                </div>
              </div>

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
                  <ChevronDown size={18} aria-hidden="true" className="shrink-0 text-[var(--muted)] transition-transform group-open:rotate-180" />
                </summary>
                <div className="space-y-4 border-t border-[var(--line)] p-4">
                  {aiConfig && onUpdateAIConfig && (
                    <div>
                      <label htmlFor="ai-endpoint" className="mb-1.5 block text-xs font-semibold text-[var(--muted)]">{t('aiCustomEndpointLabel')}</label>
                      <input
                        id="ai-endpoint"
                        type="url"
                        value={aiConfig.customEndpoint || ''}
                        onChange={e => onUpdateAIConfig({ ...aiConfig, customEndpoint: e.target.value })}
                        placeholder="https://openrouter.ai/api/v1/chat/completions"
                        className="w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--panel)] px-3.5 text-sm text-[var(--ink)]"
                      />
                    </div>
                  )}

                  {ttsConfig && onUpdateTTSConfig && (
                    <div>
                      <label htmlFor="tts-endpoint" className="mb-1.5 block text-xs font-semibold text-[var(--muted)]">{t('ttsCustomEndpointLabel')}</label>
                      <input
                        id="tts-endpoint"
                        type="url"
                        value={ttsConfig.customEndpoint || ''}
                        onChange={e => onUpdateTTSConfig({ ...ttsConfig, customEndpoint: e.target.value })}
                        placeholder="https://api.groq.com/openai/v1/audio/speech"
                        className="w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--panel)] px-3.5 text-sm text-[var(--ink)]"
                      />
                    </div>
                  )}

                  {!Capacitor.isNativePlatform() && onTogglePersistWebKeys && (
                    <div className="flex items-start justify-between gap-4 border-t border-[var(--line)] pt-3">
                      <div className="space-y-1">
                        <p className="text-xs font-bold text-[var(--ink)]">{copy.webKeysPersistLabel}</p>
                        <p className="text-xs leading-relaxed text-[var(--muted)]">{copy.webKeysPersistHelp}</p>
                        {!persistWebKeys && <p className="text-xs font-medium text-[var(--accent)]">{copy.webKeysSessionActive}</p>}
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
                        <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                          persistWebKeys ? 'translate-x-6' : 'translate-x-1'
                        }`} />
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
        <PrivacyPage
          supportEmail={SUPPORT_EMAIL}
          sourceUrl={SOURCE_URL}
          privacyUrl={PRIVACY_URL}
          imprintUrl={IMPRINT_URL}
          allowDirectFetch={allowDirectFetch}
          onAllowDirectFetch={onAllowDirectFetch}
          backupControls={backupControls}
          onResetAlgorithm={onResetAlgorithm}
          preferences={preferences}
          onPreferences={onPreferences}
          onTheme={appearance.onTheme}
          onFontFamily={onFontFamily}
          onNewspaperMode={onNewspaperMode}
          recommendedStatus={recommendedStatus}
          onSetRecommendedStatus={setRecommendedStatus}
          copy={copy}
        />
      )}

      {page === 'about' && <AboutPage sourceUrl={SOURCE_URL} privacyUrl={PRIVACY_URL} imprintUrl={IMPRINT_URL} />}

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
                            allActive ? 'bg-[var(--accent)] text-[var(--accent-ink)]' : 'bg-[var(--control)] text-[var(--ink)]'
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
