import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  FileText,
  Globe,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { AppLanguage, FeedHealth, NewsCategory, NewsSource, PersonalizationProfile } from '../types/news';
import { APP_LANGUAGES, useI18n } from '../lib/i18n/i18n';
import { STARTER_PACKS, type StarterPack } from '../lib/feeds/catalog';
import { getDiscoverCopy } from '../lib/i18n/discoverCopy';
import { recommendSourcesForYou, type StaleSourceSuggestion } from '../lib/search/personalization';
import {
  formatRegionBadge,
  getFormatLabel,
  isVideoSource,
  type ContentFormat,
  type UserRegion,
} from '../lib/i18n/regionFormat';
import { searchAndFilterSources, type SourceTypeFilter } from '../lib/search/sourceSearch';
import { buildUnifiedIndex, searchUnified } from '../lib/search/unifiedSearch';
import { publicHttpUrl } from '../lib/feeds/nativeFeed';
import { SourceIcon } from './SourceIcon';
import { CustomSourcePanel } from './sources/CustomSourcePanel';

const CUSTOM_CATEGORIES: Array<Exclude<NewsCategory, 'Alle' | 'Für dich'>> = [
  'Politik',
  'Wirtschaft',
  'Technologie',
  'Wissenschaft',
  'Europa',
  'Gesellschaft',
  'Kultur',
  'Sport',
];

export interface SourcesManagerProps {
  sources: NewsSource[];
  feedHealth: Record<string, FeedHealth>;
  profile?: PersonalizationProfile;
  userRegion?: UserRegion;
  contentLanguages?: readonly AppLanguage[];
  preferredFormats?: readonly ContentFormat[];
  staleSources?: readonly StaleSourceSuggestion[];
  onDismissStaleSource?: (sourceId: string) => void;
  fullTextSourceIds?: string[];
  initialOnlyFailed?: boolean;
  onToggleSource: (sourceId: string) => void;
  onSetSourceSubscriptions: (ids: string[], subscribed: boolean) => void;
  onApplyStarterPack?: (pack: StarterPack, subscribe: boolean) => void;
  onAddCustomSource: (source: NewsSource) => void;
  onUpdateSource: (sourceId: string, updates: Partial<NewsSource>) => void;
  onRemoveCustomSource: (sourceId: string) => void;
  onImportSources: (sources: NewsSource[]) => void;
  onToggleFullText?: (sourceId: string, enabled: boolean) => void;
  onRetrySource?: (source: NewsSource) => Promise<void> | void;
}

export const SourcesManager: React.FC<SourcesManagerProps> = ({
  sources,
  feedHealth,
  profile,
  userRegion,
  contentLanguages,
  preferredFormats,
  staleSources = [],
  onDismissStaleSource,
  fullTextSourceIds = [],
  initialOnlyFailed = false,
  onToggleSource,
  onSetSourceSubscriptions,
  onApplyStarterPack,
  onAddCustomSource,
  onUpdateSource,
  onRemoveCustomSource,
  onImportSources,
  onToggleFullText,
  onRetrySource,
}) => {
  const { lang, locale, t, categoryLabel } = useI18n();

  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [selectedLang, setSelectedLang] = useState<'all' | AppLanguage>('all');
  const [showAllLangs, setShowAllLangs] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<'all' | Exclude<NewsCategory, 'Alle' | 'Für dich'>>('all');
  const [sourceType, setSourceType] = useState<SourceTypeFilter>('all');
  const [onlySelected, setOnlySelected] = useState(false);
  const [onlyFailed, setOnlyFailed] = useState(initialOnlyFailed);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  useEffect(() => {
    if (initialOnlyFailed) setOnlyFailed(true);
  }, [initialOnlyFailed]);

  const [showCustomPanel, setShowCustomPanel] = useState(false);
  const [discoverRequest, setDiscoverRequest] = useState<{ query: string; seq: number } | null>(null);

  const [editingFeedId, setEditingFeedId] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    name: string;
    url: string;
    category: Exclude<NewsCategory, 'Alle' | 'Für dich'>;
    format: NewsSource['format'];
  }>({ name: '', url: '', category: 'Politik', format: 'rss' });

  const fullTextSet = useMemo(() => new Set(fullTextSourceIds), [fullTextSourceIds]);
  const isSourceFailing = (src: NewsSource): boolean => {
    const health = feedHealth[src.id];
    return Boolean(health && health.url === src.url && !health.ok);
  };
  const failedSourcesCount = useMemo(
    () => sources.reduce((count, src) => count + (isSourceFailing(src) ? 1 : 0), 0),
    [sources, feedHealth],
  );

  const totalSelectedCount = useMemo(
    () => sources.reduce((count, src) => count + (src.subscribed ? 1 : 0), 0),
    [sources],
  );

  const languageCounts = useMemo(() => {
    const counts: Record<string, number> = { all: sources.length };
    for (const src of sources) {
      counts[src.language] = (counts[src.language] ?? 0) + 1;
    }
    return counts;
  }, [sources]);

  const filteredSources = useMemo(
    () => {
      const base = searchAndFilterSources(sources, {
        query: deferredQuery,
        language: selectedLang,
        category: selectedCategory,
        type: sourceType,
        onlySubscribed: onlySelected,
        locale,
      });
      if (!onlyFailed) return base;
      return base.filter(src => isSourceFailing(src));
    },
    [sources, deferredQuery, selectedLang, selectedCategory, sourceType, onlySelected, onlyFailed, feedHealth, locale],
  );

  const sourcesIndex = useMemo(() => buildUnifiedIndex(sources), [sources]);
  const didYouMean = useMemo(
    () =>
      filteredSources.length === 0 && deferredQuery.trim()
        ? searchUnified(sourcesIndex, deferredQuery, { limit: 1, language: lang, allowSuggestion: true }).suggestion
        : undefined,
    [filteredSources.length, deferredQuery, sourcesIndex, lang],
  );

  const orderedPacks = useMemo(() => {
    return [...STARTER_PACKS].sort((a, b) => {
      const aMatch = a.language === lang ? 0 : a.language === 'all' ? 1 : 2;
      const bMatch = b.language === lang ? 0 : b.language === 'all' ? 1 : 2;
      return aMatch - bMatch;
    });
  }, [lang]);

  const subscribedIds = useMemo(
    () => new Set(sources.filter(s => s.subscribed).map(s => s.id)),
    [sources],
  );

  const hasActiveFilters = Boolean(
    query.trim() || selectedLang !== 'all' || selectedCategory !== 'all' || sourceType !== 'all' || onlySelected || onlyFailed,
  );

  const resetFilters = () => {
    setQuery('');
    setSelectedLang('all');
    setSelectedCategory('all');
    setSourceType('all');
    setOnlySelected(false);
    setOnlyFailed(false);
  };

  const handleTogglePack = (pack: StarterPack) => {
    const allActive = pack.sourceIds.every(id => subscribedIds.has(id));
    if (onApplyStarterPack) {
      onApplyStarterPack(pack, !allActive);
    } else {
      onSetSourceSubscriptions([...pack.sourceIds], !allActive);
    }
  };

  const startEditingSource = (src: NewsSource) => {
    setEditingFeedId(src.id);
    setEditError(null);
    setEditDraft({
      name: src.name,
      url: src.url,
      category: src.category,
      format: src.format,
    });
  };

  const saveEditedSource = (sourceId: string) => {
    const trimmedName = editDraft.name.trim();
    const url = publicHttpUrl(editDraft.url.trim());
    if (!trimmedName || !url) {
      setEditError(t('sourcesEditInvalidError'));
      return;
    }
    if (sources.some(source => source.id !== sourceId && publicHttpUrl(source.url) === url)) {
      setEditError(t('sourcesCustomDupError'));
      return;
    }
    setEditError(null);
    onUpdateSource(sourceId, {
      name: trimmedName,
      url,
      category: editDraft.category,
      format: editDraft.format,
      shortCode: trimmedName.slice(0, 3).toUpperCase(),
    });
    setEditingFeedId(null);
  };

  const formatHealthText = (source: NewsSource): string | null => {
    const health = feedHealth[source.id];
    if (!health || health.url !== source.url) {
      return null;
    }
    if (!source.subscribed && health.consecutiveFailures >= 5) {
      return t('sourcesHealthPaused');
    }
    if (!health.ok) {
      return t('sourcesHealthFailed', { count: health.consecutiveFailures });
    }
    return health.count
      ? t('sourcesHealthArticles', { count: health.count })
      : t('sourcesHealthReachable');
  };

  const unselectedVisibleIds = useMemo(
    () => filteredSources.filter(s => !s.subscribed).map(s => s.id),
    [filteredSources],
  );

  const primaryLanguages = useMemo(() => {
    const preferred = contentLanguages && contentLanguages.length > 0 ? contentLanguages : [lang];
    const set = new Set<AppLanguage>(preferred);
    if (selectedLang !== 'all') set.add(selectedLang);
    return APP_LANGUAGES.filter(item => set.has(item.code));
  }, [contentLanguages, lang, selectedLang]);

  const visibleLanguages = showAllLangs ? APP_LANGUAGES : primaryLanguages;
  const hiddenLanguageCount = Math.max(0, APP_LANGUAGES.length - primaryLanguages.length);

  const forYouSources = useMemo(() => {
    if (!profile) return [];
    return recommendSourcesForYou(
      sources,
      profile,
      {
        region: userRegion,
        contentLanguages: contentLanguages && contentLanguages.length > 0 ? contentLanguages : [lang],
        preferredFormats,
      },
      4,
    );
  }, [sources, profile, userRegion, contentLanguages, lang, preferredFormats]);

  return (
    <div className="space-y-5">
      {/* Search + Quick Actions Bar */}
      <div className="settings-group space-y-3.5 p-4 sm:p-5">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]"
            aria-hidden="true"
          />
          <input
            id="source-search"
            type="search"
            value={query}
            placeholder={t('sourcesSearchPlaceholder')}
            aria-label={t('sourcesSearchAria')}
            onChange={event => setQuery(event.target.value)}
            className={`preference-input discover-search-input w-full rounded-full text-sm text-[var(--ink)] placeholder:text-[var(--muted)] ${query ? 'discover-search-input-clear' : ''}`}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={t('clear')}
              className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-[var(--muted)] transition-colors hover:text-[var(--ink)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Language Filter Bar (primary languages first, remaining behind "Mehr") */}
        <div
          role="group"
          aria-label={t('profileLanguage')}
          className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5"
        >
          <button
            type="button"
            className="choice-pill shrink-0 whitespace-nowrap text-xs"
            aria-pressed={selectedLang === 'all'}
            onClick={() => setSelectedLang('all')}
          >
            {t('sourcesLangAll')}
            <span className="ml-1.5 opacity-70 tabular-nums">{languageCounts.all ?? 0}</span>
          </button>
          {visibleLanguages.map(item => (
            <button
              key={item.code}
              type="button"
              className="choice-pill shrink-0 whitespace-nowrap text-xs"
              aria-pressed={selectedLang === item.code}
              onClick={() => setSelectedLang(selectedLang === item.code ? 'all' : item.code)}
            >
              {item.label}
              <span className="ml-1.5 opacity-70 tabular-nums">{languageCounts[item.code] ?? 0}</span>
            </button>
          ))}
          {hiddenLanguageCount > 0 && (
            <button
              type="button"
              className="choice-pill shrink-0 whitespace-nowrap text-xs"
              aria-expanded={showAllLangs}
              onClick={() => setShowAllLangs(prev => !prev)}
            >
              {showAllLangs ? t('lessLabel') : `${t('moreLabel')} (+${hiddenLanguageCount})`}
            </button>
          )}
        </div>

        {/* Type + Selected + Category Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto" role="group" aria-label={t('sourcesTitle')}>
            <button
              type="button"
              className="choice-pill shrink-0 whitespace-nowrap text-xs"
              aria-pressed={onlySelected}
              onClick={() => setOnlySelected(prev => !prev)}
            >
              <Check className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
              {t('sourcesFilterSelected')}
              <span className="ml-1.5 tabular-nums opacity-75">{totalSelectedCount}</span>
            </button>
            {(failedSourcesCount > 0 || onlyFailed) && (
              <button
                type="button"
                className="choice-pill shrink-0 whitespace-nowrap text-xs"
                aria-pressed={onlyFailed}
                onClick={() => setOnlyFailed(prev => !prev)}
              >
                <AlertTriangle className="mr-1 inline h-3.5 w-3.5 text-rose-500" aria-hidden="true" />
                {t('sourcesFilterFailed')}
                <span className="ml-1.5 tabular-nums opacity-75">{failedSourcesCount}</span>
              </button>
            )}
            {(['all', 'news', 'podcast', 'custom'] as const).map(type => (
              <button
                key={type}
                type="button"
                className="choice-pill shrink-0 whitespace-nowrap text-xs"
                aria-pressed={!onlySelected && sourceType === type}
                onClick={() => {
                  setOnlySelected(false);
                  setSourceType(type);
                }}
              >
                {{
                  all: t('sourcesFilterAll'),
                  news: t('sourcesFilterNews'),
                  podcast: t('sourcesFilterMedia'),
                  custom: t('sourcesFilterCustom'),
                }[type]}
              </button>
            ))}
          </div>

          <select
            value={selectedCategory}
            onChange={event =>
              setSelectedCategory(event.target.value as 'all' | Exclude<NewsCategory, 'Alle' | 'Für dich'>)
            }
            aria-label={t('sourcesCatAll')}
            className="preference-input min-h-[44px] rounded-full px-3.5 text-xs font-semibold"
          >
            <option value="all">{t('sourcesCatAll')}</option>
            {CUSTOM_CATEGORIES.map(cat => (
              <option key={cat} value={cat}>
                {categoryLabel(cat)}
              </option>
            ))}
          </select>
        </div>

        {/* Status & Bulk Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-3">
          <p role="status" className="text-xs font-medium text-[var(--muted)] tabular-nums">
            <strong className="font-semibold text-[var(--ink)]">
              {t('sourcesSelectedCounter', { count: totalSelectedCount })}
            </strong>
            <span aria-hidden="true"> · </span>
            <span>{t('sourcesResultCounter', { shown: filteredSources.length, total: sources.length })}</span>
          </p>

          <div className="flex flex-wrap items-center gap-1.5">
            {hasActiveFilters && unselectedVisibleIds.length > 0 && unselectedVisibleIds.length <= 25 && (
              <button
                type="button"
                className="choice-pill text-xs"
                onClick={() => onSetSourceSubscriptions(unselectedVisibleIds, true)}
              >
                {t('sourcesSelectVisible')} ({unselectedVisibleIds.length})
              </button>
            )}
            {totalSelectedCount > 0 && (
              <button
                type="button"
                className="choice-pill text-xs"
                onClick={() =>
                  onSetSourceSubscriptions(
                    sources.filter(s => s.subscribed).map(s => s.id),
                    false,
                  )
                }
              >
                {t('sourcesDeselectAll')}
              </button>
            )}
            <button
              type="button"
              className="choice-pill inline-flex items-center gap-1.5 text-xs"
              aria-expanded={showCustomPanel}
              onClick={() => setShowCustomPanel(prev => !prev)}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {t('sourcesAddCustomBtn')}
            </button>
          </div>
        </div>
      </div>

      {/* Collapsible Custom Source / Website Discovery / OPML Panel */}
      {showCustomPanel && (
        <CustomSourcePanel
          sources={sources}
          discoverRequest={discoverRequest}
          onAddCustomSource={onAddCustomSource}
          onImportSources={onImportSources}
        />
      )}

      {/* Advisory Unsubscribe Suggestions for Long-Unopened Sources (never automatic) */}
      {!hasActiveFilters && staleSources.length > 0 && (
        <section
          aria-labelledby="stale-sources-heading"
          data-testid="stale-sources-card"
          className="settings-group space-y-3 p-4"
        >
          <div className="space-y-0.5">
            <h2 id="stale-sources-heading" className="text-sm font-bold tracking-tight text-[var(--ink)]">
              {t('sourcesStaleTitle')}
            </h2>
            <p className="text-xs leading-relaxed text-[var(--muted)]">{t('sourcesStaleDesc')}</p>
          </div>
          <ul className="divide-y divide-[var(--line)]">
            {staleSources.slice(0, 5).map(({ source, daysSinceLastOpen }) => {
              const regionBadge = formatRegionBadge(source.region);
              return (
                <li
                  key={source.id}
                  data-stale-source-id={source.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <SourceIcon source={source} size="h-9 w-9" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[var(--ink)]">{source.name}</p>
                      <p className="truncate text-xs text-[var(--muted)]">
                        {regionBadge ? `${regionBadge} · ` : ''}
                        {t('sourcesStaleDays', { days: daysSinceLastOpen })}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {onDismissStaleSource && (
                      <button
                        type="button"
                        onClick={() => onDismissStaleSource(source.id)}
                        className="choice-pill min-h-[38px] px-3 text-xs"
                      >
                        {t('sourcesStaleKeep')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleSource(source.id)}
                      className="choice-pill min-h-[38px] px-3 text-xs text-rose-600 dark:text-rose-400"
                    >
                      {t('sourcesStaleUnsubscribe')}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Personalized "Für dich" Source Recommendations */}
      {!hasActiveFilters && forYouSources.length > 0 && (
        <section
          aria-labelledby="for-you-sources-heading"
          data-testid="for-you-sources-section"
          className="space-y-2.5"
        >
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <h2 id="for-you-sources-heading" className="text-sm font-bold tracking-tight text-[var(--ink)]">
                {t('sourcesForYouTitle')}
              </h2>
            </div>
            <p className="text-xs text-[var(--muted)]">{t('sourcesForYouDesc')}</p>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {forYouSources.map(({ source: src }) => {
              const regionBadge = formatRegionBadge(src.region);
              return (
                <div
                  key={src.id}
                  className="source-card flex items-center justify-between gap-3 rounded-[var(--card-radius)] border p-3"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <SourceIcon source={src} size="h-9 w-9" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[var(--ink)]">{src.name}</p>
                      <p className="truncate text-[11px] font-medium text-[var(--muted)]">
                        {regionBadge ? `${regionBadge} · ` : ''}{categoryLabel(src.category)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleSource(src.id)}
                    aria-label={`${src.name}: ${t('sourcesSelectAction')}`}
                    className="source-toggle-btn reaction-btn inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full px-3 text-xs font-semibold"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Curated 1-Tap Starter Packs */}
      {!hasActiveFilters && (
        <section aria-label={t('sourcesStarterPacks')} className="space-y-2.5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <h2 className="text-sm font-bold tracking-tight text-[var(--ink)]">{t('sourcesStarterPacks')}</h2>
          </div>
          <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
            {orderedPacks.map(pack => {
              const activeCount = pack.sourceIds.filter(id => subscribedIds.has(id)).length;
              const allActive = activeCount === pack.sourceIds.length;
              return (
                <button
                  key={pack.id}
                  type="button"
                  aria-pressed={allActive}
                  onClick={() => handleTogglePack(pack)}
                  className="source-pack-card article-card-interactive flex w-[232px] shrink-0 flex-col justify-between gap-2.5 rounded-[var(--card-radius)] border p-3.5 text-left"
                  data-selected={allActive || undefined}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[var(--ink)]">{pack.label}</span>
                      <span
                        className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums transition-colors ${
                          allActive
                            ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                            : 'bg-[var(--control)] text-[var(--muted)]'
                        }`}
                      >
                        {allActive ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : `${activeCount}/${pack.sourceIds.length}`}
                      </span>
                    </div>
                    <p className="line-clamp-2 text-xs leading-snug text-[var(--muted)]">{pack.subtitle}</p>
                  </div>
                  <span className="text-xs font-semibold text-[var(--accent)]">
                    {allActive ? t('sourcesStarterApplied') : `+ ${t('sourcesStarterApply')}`}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Sources Directory Grid */}
      {filteredSources.length === 0 ? (
        <div className="view-status space-y-3">
          <p className="view-status-title">{t('sourcesEmptyTitle')}</p>
          <p className="view-status-detail mx-auto max-w-md">{t('sourcesEmptyDesc')}</p>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            {didYouMean && (
              <button
                type="button"
                data-testid="sources-did-you-mean"
                className="choice-pill"
                onClick={() => setQuery(didYouMean)}
              >
                {getDiscoverCopy(lang).didYouMean(didYouMean)}
              </button>
            )}
            {hasActiveFilters && (
              <button type="button" className="choice-pill inline-flex items-center gap-1.5" onClick={resetFilters}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                {t('sourcesResetFilters')}
              </button>
            )}
            {query.trim() && (
              <button
                type="button"
                className="primary-action min-h-[44px] px-5 text-xs"
                onClick={() => {
                  setShowCustomPanel(true);
                  setDiscoverRequest(prev => ({ query: query.trim(), seq: (prev?.seq ?? 0) + 1 }));
                }}
              >
                <Globe className="h-4 w-4" aria-hidden="true" />
                {t('sourcesTryWebDiscover', { query: query.trim() })}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {filteredSources.map(src => {
            const isEditing = editingFeedId === src.id;
            const healthText = formatHealthText(src);
            return (
              <div
                key={src.id}
                data-selected={src.subscribed || undefined}
                className="source-card flex flex-col justify-between gap-2.5 rounded-[var(--card-radius)] border p-3.5"
              >
                <div className="flex items-start gap-3">
                  {/* Main 1-tap toggle area */}
                  <button
                    type="button"
                    onClick={() => onToggleSource(src.id)}
                    aria-pressed={src.subscribed}
                    className="flex min-w-0 flex-1 items-start gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-xl"
                  >
                    <SourceIcon source={src} size="h-10 w-10 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-1.5">
                        <span className="truncate text-[15px] font-bold tracking-[-0.015em] text-[var(--ink)]">
                          {src.name}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs font-medium text-[var(--muted)] truncate">
                        {formatRegionBadge(src.region) ? `${formatRegionBadge(src.region)} · ` : ''}
                        {src.language.toUpperCase()} · {categoryLabel(src.category)}
                        {src.format === 'podcast'
                          ? ` · ${isVideoSource(src) ? getFormatLabel('video', lang) : getFormatLabel('podcast', lang)}`
                          : ''}
                      </p>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--muted)]">
                        {src.description}
                      </p>
                      {healthText && (
                        <p className={`mt-1 text-[11px] font-medium tabular-nums ${isSourceFailing(src) ? 'text-rose-500' : 'text-[var(--muted)]'}`}>
                          {healthText}
                        </p>
                      )}
                    </div>
                  </button>

                  {/* Oversized Tactile Toggle Pill */}
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <button
                      type="button"
                      onClick={() => onToggleSource(src.id)}
                      aria-pressed={src.subscribed}
                      aria-label={src.subscribed ? `${src.name}: ${t('sourcesSelectedAction')}` : `${src.name}: ${t('sourcesSelectAction')}`}
                      className="source-toggle-btn reaction-btn inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-semibold"
                      data-active={src.subscribed || undefined}
                    >
                      {src.subscribed ? (
                        <>
                          <Check className="h-4 w-4 shrink-0" strokeWidth={2.5} aria-hidden="true" />
                          <span className="hidden sm:inline">{t('sourcesSelectedAction')}</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-4 w-4 shrink-0" strokeWidth={2.25} aria-hidden="true" />
                          <span className="hidden sm:inline">{t('sourcesSelectAction')}</span>
                        </>
                      )}
                    </button>

                    {(src.subscribed || src.isCustom) && (
                      <div className="flex items-center gap-0.5">
                        {isSourceFailing(src) && onRetrySource && (
                          <button
                            type="button"
                            disabled={retryingId === src.id}
                            onClick={() => {
                              setRetryingId(src.id);
                              void Promise.resolve(onRetrySource(src)).finally(() => setRetryingId(null));
                            }}
                            aria-label={`${src.name} ${t('sourcesRetry')}`}
                            title={t('sourcesRetry')}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-rose-500 transition-colors hover:bg-rose-500/10 disabled:opacity-50"
                          >
                            <RefreshCw className={`h-3.5 w-3.5 ${retryingId === src.id ? 'animate-spin' : ''}`} aria-hidden="true" />
                          </button>
                        )}
                        {onToggleFullText && (
                          <button
                            type="button"
                            aria-pressed={fullTextSet.has(src.id)}
                            onClick={() => onToggleFullText(src.id, !fullTextSet.has(src.id))}
                            aria-label={`${src.name}: ${t('sourcesFullTextToggle')}`}
                            title={t('sourcesFullTextToggle')}
                            className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                              fullTextSet.has(src.id)
                                ? 'bg-[var(--accent)]/15 text-[var(--accent)]'
                                : 'text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]'
                            }`}
                          >
                            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (isEditing) {
                              setEditingFeedId(null);
                              setEditError(null);
                            } else {
                              startEditingSource(src);
                            }
                          }}
                          aria-label={`${src.name} ${t('sourcesEdit')}`}
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--muted)] transition-colors hover:bg-[var(--control)] hover:text-[var(--ink)]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        {src.isCustom && (
                          <button
                            type="button"
                            onClick={() => onRemoveCustomSource(src.id)}
                            aria-label={`${src.name} ${t('sourcesDelete')}`}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-rose-500 transition-colors hover:bg-rose-500/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {isEditing && (
                  <div className="grid grid-cols-1 gap-2 rounded-2xl border border-[var(--line)] bg-[var(--control)] p-3 sm:grid-cols-2">
                    <input
                      type="text"
                      value={editDraft.name}
                      onChange={event => {
                        setEditError(null);
                        setEditDraft({ ...editDraft, name: event.target.value });
                      }}
                      aria-label={t('sourcesEdit')}
                      className="rounded-xl border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-xs text-[var(--ink)]"
                    />
                    <input
                      type="url"
                      value={editDraft.url}
                      onChange={event => {
                        setEditError(null);
                        setEditDraft({ ...editDraft, url: event.target.value });
                      }}
                      aria-label="URL"
                      className="rounded-xl border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-xs text-[var(--ink)]"
                    />
                    <select
                      value={editDraft.category}
                      onChange={event =>
                        setEditDraft({
                          ...editDraft,
                          category: event.target.value as Exclude<NewsCategory, 'Alle' | 'Für dich'>,
                        })
                      }
                      aria-label={t('sourcesCatAll')}
                      className="rounded-xl border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-xs text-[var(--ink)]"
                    >
                      {CUSTOM_CATEGORIES.map(c => (
                        <option key={c} value={c}>
                          {categoryLabel(c)}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingFeedId(null);
                          setEditError(null);
                        }}
                        className="min-h-[44px] rounded-xl px-3 text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)]"
                      >
                        {t('cancel')}
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEditedSource(src.id)}
                        className="primary-action min-h-[44px] px-4 text-xs"
                      >
                        {t('saveChanges')}
                      </button>
                    </div>
                    {editError && (
                      <p role="alert" className="text-xs font-medium text-rose-500 sm:col-span-2">
                        {editError}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
