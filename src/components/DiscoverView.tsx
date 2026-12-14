import React, { useMemo, useState } from 'react';
import { BellOff, Check, ChevronRight, Flame, Plus, Radar, SlidersHorizontal, X } from 'lucide-react';
import type { AppLanguage, NewsArticle, NewsCategory, NewsSource, PersonalizationProfile } from '../types/news';
import { STARTER_PACKS } from '../lib/feeds/catalog';
import { getDiscoverCopy } from '../lib/i18n/discoverCopy';
import {
  countDiscoverCategories,
  curateDiscoverFeed,
  selectDiscoverSources,
  selectDiscoverStarterPacks,
  type DiscoverSourceTab,
} from '../lib/search/discoverEngine';
import { useI18n } from '../lib/i18n/i18n';
import { buildKeywordRadarMatches, type MuteDuration, type MutedKeywordRule } from '../lib/search/keywordFilter';
import { buildTrendingTopics } from '../lib/ai/localEditorialAI';
import { TOPICS } from '../lib/storage/preferences';
import { formatRegionBadge, type ContentFormat, type UserRegion } from '../lib/i18n/regionFormat';
import { CompactArticleCard } from './ArticleCards';
import { ExploreMosaicCard } from './DiscoverCards';
import { DiscoverSearch } from './DiscoverSearch';
import type { ActiveAudioTrack } from './MiniAudioPlayer';
import { SourceIcon } from './SourceIcon';
import { ViewStatus } from './ViewStatus';
import type { ReadingProgressEntry } from '../lib/reader/readerExtras';

interface DiscoverViewProps {
  articles: NewsArticle[];
  sources: NewsSource[];
  profile: PersonalizationProfile;
  userRegion?: UserRegion;
  contentLanguages?: readonly AppLanguage[];
  preferredFormats?: readonly ContentFormat[];
  readingQueueIds?: string[];
  readingProgress?: Record<string, ReadingProgressEntry>;
  mutedKeywords: MutedKeywordRule[];
  trackedKeywords: string[];
  onAddMuteKeyword: (keyword: string, duration: MuteDuration) => void;
  onRemoveMuteKeyword: (id: string) => void;
  onAddTrackedKeyword: (keyword: string) => void;
  onRemoveTrackedKeyword: (keyword: string) => void;
  onToggleSubscribe: (sourceId: string) => void;
  onApplyStarterPack?: (sourceIds: readonly string[]) => void;
  onOpenArticle: (article: NewsArticle, contextList?: readonly NewsArticle[]) => void;
  onToggleBookmark: (article: NewsArticle) => void;
  onToggleLike: (article: NewsArticle) => void;
  onToggleQueue?: (article: NewsArticle) => void;
  onOpenSourcesSettings: () => void;
  onLoadDefaultFeed?: () => void;
  activeAudioUrl?: string;
  radioPlayCounts?: Record<string, number>;
  onPlayRadio?: (track: ActiveAudioTrack) => void;
  offlineLinks?: ReadonlySet<string>;
  onMuteSource?: (sourceId: string, sourceName: string) => void;
}

type SourceDiscoveryFilter = DiscoverSourceTab | 'packs';

export const DiscoverView: React.FC<DiscoverViewProps> = ({
  articles,
  sources,
  profile,
  userRegion,
  contentLanguages,
  preferredFormats,
  readingQueueIds = [],
  readingProgress = {},
  mutedKeywords,
  trackedKeywords,
  onAddMuteKeyword,
  onRemoveMuteKeyword,
  onAddTrackedKeyword,
  onRemoveTrackedKeyword,
  onToggleSubscribe,
  onApplyStarterPack,
  onOpenArticle,
  onToggleBookmark,
  onToggleLike,
  onToggleQueue,
  onOpenSourcesSettings,
  onLoadDefaultFeed,
  activeAudioUrl,
  radioPlayCounts,
  onPlayRadio,
  offlineLinks,
  onMuteSource,
}) => {
  const { lang, t, categoryLabel, formatRelative } = useI18n();
  const copy = getDiscoverCopy(lang);
  const bookmarkedSet = useMemo(() => new Set(profile.bookmarkedIds), [profile.bookmarkedIds]);
  const likedSet = useMemo(() => new Set(profile.likedIds), [profile.likedIds]);
  const readSet = useMemo(() => new Set(profile.readIds), [profile.readIds]);
  const queueSet = useMemo(() => new Set(readingQueueIds), [readingQueueIds]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<NewsCategory>('Alle');
  const [sourceTab, setSourceTab] = useState<SourceDiscoveryFilter>('discover');
  const [radarInput, setRadarInput] = useState('');
  const [muteInput, setMuteInput] = useState('');
  const [muteDuration, setMuteDuration] = useState<MuteDuration>('7d');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [moreLimit, setMoreLimit] = useState(12);

  const sourcesById = useMemo(
    () => new Map(sources.map(source => [source.id, source])),
    [sources],
  );
  const personalizationOpts = useMemo(
    () => ({
      profile,
      sourcesById,
      region: userRegion,
      contentLanguages,
      preferredFormats,
    }),
    [profile, sourcesById, userRegion, contentLanguages, preferredFormats],
  );

  const categoryCounts = useMemo(() => countDiscoverCategories(articles), [articles]);
  const orderedTopics = useMemo(() => {
    const rest = [...TOPICS].sort((a, b) => {
      const weightDiff = (profile.topicWeights[b] ?? 0) - (profile.topicWeights[a] ?? 0);
      if (Math.abs(weightDiff) > 0.25) return weightDiff;
      return (categoryCounts[b] ?? 0) - (categoryCounts[a] ?? 0);
    });
    return ['Alle', ...rest] as const;
  }, [profile.topicWeights, categoryCounts]);

  const curated = useMemo(
    () => curateDiscoverFeed(articles, category, Date.now(), profile.dislikedIds, personalizationOpts),
    [articles, category, profile.dislikedIds, personalizationOpts],
  );

  const trendingTopics = useMemo(() => buildTrendingTopics(articles, 6), [articles]);
  const radarMatches = useMemo(
    () => buildKeywordRadarMatches(articles, trackedKeywords, 4),
    [articles, trackedKeywords],
  );
  const activeRadarMatches = useMemo(
    () => radarMatches.filter(match => match.articles.length > 0),
    [radarMatches],
  );

  // Prioritize articles with photography for the top visual mosaic tiles
  const mosaicOrdered = useMemo(() => {
    const withImg = curated.filter(article => Boolean(article.imageUrl));
    const withoutImg = curated.filter(article => !article.imageUrl);
    return [...withImg, ...withoutImg];
  }, [curated]);

  const primaryHero = mosaicOrdered[0];
  const primaryGridTiles = mosaicOrdered.slice(1, 5);
  const secondaryTiles = mosaicOrdered.slice(5, 9);
  const secondaryTall = mosaicOrdered[9];
  const remainingTiles = mosaicOrdered.slice(10);
  const visibleMoreTiles = remainingTiles.slice(0, moreLimit);

  const subscribedIds = useMemo(
    () => new Set(sources.filter(source => source.subscribed).map(source => source.id)),
    [sources],
  );

  const discoverySources = useMemo(
    () => (sourceTab === 'packs'
      ? []
      : selectDiscoverSources(sources, lang, sourceTab, category, 8, personalizationOpts)),
    [sources, lang, sourceTab, category, personalizationOpts],
  );

  const starterPacks = useMemo(
    () => selectDiscoverStarterPacks(STARTER_PACKS, lang, subscribedIds),
    [lang, subscribedIds],
  );

  const ruleCount = trackedKeywords.length + mutedKeywords.length;

  const submitRadar = (event: React.FormEvent) => {
    event.preventDefault();
    if (radarInput.trim().length < 2) return;
    onAddTrackedKeyword(radarInput.trim());
    setRadarInput('');
  };

  const submitMute = (event: React.FormEvent) => {
    event.preventDefault();
    if (muteInput.trim().length < 2) return;
    onAddMuteKeyword(muteInput.trim(), muteDuration);
    setMuteInput('');
  };

  const handleSelectCategory = (next: NewsCategory) => {
    setCategory(next);
    setMoreLimit(12);
  };

  return (
    <section aria-label={t('discoverTitle')} className="screen-entry space-y-3.5">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="screen-title">{t('discoverTitle')}</h1>
      </div>

      <DiscoverSearch
        articles={articles}
        sources={sources}
        profile={profile}
        query={query}
        onQuery={setQuery}
        trackedKeywords={trackedKeywords}
        onAddTrackedKeyword={onAddTrackedKeyword}
        onToggleSubscribe={onToggleSubscribe}
        onOpenArticle={onOpenArticle}
        onToggleBookmark={onToggleBookmark}
        onToggleLike={onToggleLike}
        offlineLinks={offlineLinks}
        onMuteSource={onMuteSource}
        activeAudioUrl={activeAudioUrl}
        radioPlayCounts={radioPlayCounts}
        onPlayRadio={onPlayRadio}
        onOpenSourcesSettings={onOpenSourcesSettings}
        onLoadDefaultFeed={onLoadDefaultFeed}
        radarToggle={
          <button
            type="button"
            aria-expanded={filtersOpen}
            aria-pressed={filtersOpen}
            aria-label={t('discoverFilterSection')}
            title={t('discoverFilterSection')}
            onClick={() => setFiltersOpen(prev => !prev)}
            className="choice-pill inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap px-3"
          >
            <SlidersHorizontal size={15} aria-hidden="true" />
            {ruleCount > 0 && (
              <span className="text-[11px] font-bold opacity-85 tabular-nums">{ruleCount}</span>
            )}
          </button>
        }
      />

      {!query.trim() && (
        <div className="space-y-4">
          {/* Collapsible Keyword Radar & Mute Filter Drawer */}
          {filtersOpen && (
            <div className="settings-group overflow-hidden">
              <div className="grid gap-5 p-4 md:grid-cols-2">
                <div className="space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--muted)]">
                    <Radar size={13} aria-hidden="true" />
                    <span>{t('discoverRadarTitle')}</span>
                  </div>
                  <form onSubmit={submitRadar} className="flex gap-2">
                    <input
                      type="text"
                      value={radarInput}
                      onChange={e => setRadarInput(e.target.value)}
                      placeholder={t('discoverRadarPlaceholder')}
                      className="preference-input min-w-0 flex-1 text-sm"
                    />
                    <button type="submit" className="choice-pill shrink-0">
                      {t('discoverRadarAdd')}
                    </button>
                  </form>
                  {trackedKeywords.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {trackedKeywords.map(keyword => (
                        <span
                          key={keyword}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--panel-2)] pl-3 pr-1.5 py-1 text-xs font-semibold text-[var(--ink)]"
                        >
                          {keyword}
                          <button
                            type="button"
                            onClick={() => onRemoveTrackedKeyword(keyword)}
                            aria-label={`${keyword} ${t('sourcesDelete')}`}
                            className="grid h-6 w-6 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
                          >
                            <X size={13} aria-hidden="true" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--muted)]">
                    <BellOff size={13} aria-hidden="true" />
                    <span>{t('discoverMuteTitle')}</span>
                  </div>
                  <form onSubmit={submitMute} className="space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={muteInput}
                        onChange={e => setMuteInput(e.target.value)}
                        placeholder={t('discoverMutePlaceholder')}
                        className="preference-input min-w-0 flex-1 text-sm"
                      />
                      <button type="submit" className="choice-pill shrink-0">
                        {t('discoverMuteAdd')}
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {([
                        ['24h', t('discoverMute24h')],
                        ['7d', t('discoverMute7d')],
                        ['forever', t('discoverMuteForever')],
                      ] as const).map(([dur, label]) => (
                        <button
                          key={dur}
                          type="button"
                          aria-pressed={muteDuration === dur}
                          onClick={() => setMuteDuration(dur)}
                          className="choice-pill min-h-9 px-3 text-xs"
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </form>
                  {mutedKeywords.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {mutedKeywords.map(rule => (
                        <span
                          key={rule.id}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--panel-2)] pl-3 pr-1.5 py-1 text-xs font-medium text-[var(--muted)]"
                        >
                          <span className="line-through text-[var(--ink)]">{rule.keyword}</span>
                          <button
                            type="button"
                            onClick={() => onRemoveMuteKeyword(rule.id)}
                            aria-label={`${rule.keyword} ${t('sourcesDelete')}`}
                            className="grid h-6 w-6 place-items-center rounded-full hover:bg-[var(--control)] hover:text-[var(--ink)]"
                          >
                            <X size={13} aria-hidden="true" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Minimal Broadsheet Topic Tab Rail (slim underline tabs, zero fat pills) */}
          <div
            role="group"
            aria-label={t('profileTopics')}
            className="no-scrollbar flex items-center gap-4 overflow-x-auto border-b border-[var(--line)]"
          >
            {orderedTopics.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleSelectCategory(cat)}
                  className={`relative shrink-0 whitespace-nowrap py-2.5 text-[13.5px] transition-colors ${
                    active
                      ? 'font-bold text-[var(--ink)] after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:rounded-full after:bg-[var(--ink)]'
                      : 'font-medium text-[var(--muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {categoryLabel(cat)}
                </button>
              );
            })}
          </div>

          {/* Active Keyword Radar Matches (compact, only when user tracks active keywords) */}
          {activeRadarMatches.length > 0 && category === 'Alle' && (
            <section aria-labelledby="discover-radar-matches-heading" className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Radar size={14} className="text-[var(--accent)]" aria-hidden="true" />
                  <h2 id="discover-radar-matches-heading" className="text-sm font-bold tracking-tight text-[var(--ink)]">
                    {copy.radarActiveMatches}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setFiltersOpen(true)}
                  className="text-xs font-semibold text-[var(--muted)] hover:text-[var(--ink)]"
                >
                  {t('sourcesEdit')}
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {activeRadarMatches.slice(0, 2).flatMap(match =>
                  match.articles.slice(0, 1).map(article => (
                    <CompactArticleCard
                      key={`${match.keyword}:${article.id}`}
                      article={article}
                      rankingReason={`#${match.keyword} · ${match.articles.length}`}
                      isBookmarked={bookmarkedSet.has(article.id)}
                      isLiked={likedSet.has(article.id)}
                      inQueue={queueSet.has(article.id)}
                      isRead={readSet.has(article.id)}
                      isOfflineReady={offlineLinks?.has(article.link)}
                      readingProgress={readingProgress[article.id]?.ratio}
                      onOpen={item => onOpenArticle(item, match.articles)}
                      onToggleBookmark={onToggleBookmark}
                      onToggleLike={onToggleLike}
                      onToggleQueue={onToggleQueue}
                      onMuteSource={onMuteSource}
                    />
                  )),
                )}
              </div>
            </section>
          )}

          {/* Instagram-Explore-Inspired Visual Discovery Mosaic — Immediate Above-the-Fold */}
          <div className="feed-content space-y-5" key={category}>
            {primaryHero && (
              <div
                data-testid="discover-explore-mosaic"
                className="grid grid-cols-2 gap-2 sm:gap-2.5 md:grid-cols-4"
              >
                <ExploreMosaicCard
                  article={primaryHero}
                  variant="hero"
                  className="col-span-2 row-span-2"
                  onOpen={item => onOpenArticle(item, mosaicOrdered)}
                />
                {primaryGridTiles.map(article => (
                  <ExploreMosaicCard
                    key={article.id}
                    article={article}
                    variant="square"
                    onOpen={item => onOpenArticle(item, mosaicOrdered)}
                  />
                ))}
              </div>
            )}

            {/* Slim Horizontal Multi-Source Strip ("Gerade viel besprochen") */}
            {trendingTopics.length > 0 && category === 'Alle' && (
              <section aria-labelledby="discover-trending-heading" className="space-y-2.5">
                <div className="flex items-center gap-1.5">
                  <Flame size={15} className="text-[var(--accent)]" aria-hidden="true" />
                  <h2 id="discover-trending-heading" className="text-sm font-bold tracking-tight text-[var(--ink)]">
                    {t('discoverTrending')}
                  </h2>
                </div>
                <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-0.5 lg:grid lg:grid-cols-4">
                  {trendingTopics.slice(0, 4).map(topic => (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => onOpenArticle(topic.lead, trendingTopics.map(entry => entry.lead))}
                      className="settings-group article-card-interactive flex w-[236px] shrink-0 lg:w-auto flex-col justify-between gap-2.5 p-3 text-left"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--muted)] tabular-nums">
                          <span className="font-semibold text-[var(--accent)]">
                            {categoryLabel(topic.category)}
                          </span>
                          <span>{t('discoverSourcesCount', { count: topic.sourceCount })}</span>
                        </div>
                        <h3 className="line-clamp-2 text-[13.5px] font-bold leading-snug text-[var(--ink)]">
                          {topic.lead.title}
                        </h3>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center -space-x-1">
                          {topic.sources.slice(0, 3).map(src => (
                            <span key={src.id} className="rounded-md ring-1 ring-[var(--panel)]">
                              <SourceIcon
                                source={{ id: src.id, shortCode: src.shortCode, accentColor: src.color }}
                                size="h-4 w-4 rounded-[4px] text-[6.5px]"
                              />
                            </span>
                          ))}
                        </div>
                        <span className="text-[10.5px] text-[var(--muted)] tabular-nums">
                          {formatRelative(topic.lead.publishedAt)}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Alternating Second Visual Explore Mosaic (Tall Feature on the Right) */}
            {secondaryTiles.length > 0 && (
              <div className="grid grid-cols-2 gap-2 sm:gap-2.5 md:grid-cols-4">
                {secondaryTiles.slice(0, 2).map(article => (
                  <ExploreMosaicCard
                    key={article.id}
                    article={article}
                    variant="square"
                    onOpen={item => onOpenArticle(item, mosaicOrdered)}
                  />
                ))}
                {secondaryTall && (
                  <ExploreMosaicCard
                    article={secondaryTall}
                    variant="tall"
                    className="col-span-2 md:col-span-2 md:row-span-2"
                    onOpen={item => onOpenArticle(item, mosaicOrdered)}
                  />
                )}
                {secondaryTiles.slice(2, 4).map(article => (
                  <ExploreMosaicCard
                    key={article.id}
                    article={article}
                    variant="square"
                    onOpen={item => onOpenArticle(item, mosaicOrdered)}
                  />
                ))}
              </div>
            )}

            {/* Compact Suggested Sources Strip (Instagram "Suggested for you" style) */}
            <section aria-labelledby="discover-sources-heading" className="space-y-2.5 border-t border-[var(--line)] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <h2 id="discover-sources-heading" className="text-sm font-bold tracking-tight text-[var(--ink)]">
                    {category === 'Alle'
                      ? copy.discoverSourcesTitle
                      : copy.discoverSourcesForTopic(categoryLabel(category))}
                  </h2>
                  <div className="flex items-center gap-3 text-xs" role="group" aria-label={copy.discoverSourcesTitle}>
                    {([
                      ['discover', copy.sourceTabNew],
                      ['international', copy.sourceTabInternational],
                      ['media', copy.sourceTabMedia],
                      ...(onApplyStarterPack ? [['packs', copy.sourceTabPacks] as const] : []),
                    ] as const).map(([tabKey, label]) => (
                      <button
                        key={tabKey}
                        type="button"
                        aria-pressed={sourceTab === tabKey}
                        onClick={() => setSourceTab(tabKey)}
                        className={`transition-colors ${
                          sourceTab === tabKey
                            ? 'font-bold text-[var(--ink)]'
                            : 'font-medium text-[var(--muted)] hover:text-[var(--ink)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenSourcesSettings}
                  className="inline-flex min-h-9 items-center gap-0.5 text-xs font-semibold text-[var(--muted)] transition-colors hover:text-[var(--ink)]"
                >
                  {t('discoverAllSources')}
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              {sourceTab === 'packs' && onApplyStarterPack ? (
                <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-2 lg:grid-cols-3">
                  {starterPacks.map(pack => {
                    const allActive = pack.newCount === 0;
                    return (
                      <button
                        key={pack.id}
                        type="button"
                        disabled={allActive}
                        onClick={() => onApplyStarterPack(pack.sourceIds)}
                        className="source-pack-card flex w-[230px] shrink-0 sm:w-auto flex-col justify-between gap-2 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-3 text-left transition hover:border-[var(--accent)]/50 disabled:opacity-65"
                      >
                        <div className="space-y-0.5">
                          <span className="block text-xs font-bold text-[var(--ink)]">{pack.label}</span>
                          <span className="block line-clamp-2 text-[11px] leading-snug text-[var(--muted)]">
                            {pack.subtitle}
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent)] tabular-nums">
                          {allActive ? (
                            <>
                              <Check className="h-3 w-3" aria-hidden="true" />
                              {copy.packAllActive}
                            </>
                          ) : (
                            <>
                              <Plus className="h-3 w-3" aria-hidden="true" />
                              {copy.packNewSources(pack.newCount)}
                            </>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                  {discoverySources.map((src) => {
                    const regionBadge = formatRegionBadge(src.region);
                    return (
                      <div
                        key={src.id}
                        data-selected={src.subscribed || undefined}
                        className="source-card flex w-[144px] shrink-0 flex-col items-center justify-between gap-2 rounded-2xl border p-3 text-center"
                      >
                        <div className="flex flex-col items-center gap-1.5 min-w-0 w-full">
                          <SourceIcon source={src} size="h-10 w-10 rounded-xl" />
                          <h3 className="w-full truncate text-xs font-bold text-[var(--ink)]">
                            {src.name}
                          </h3>
                          <p className="w-full truncate text-[10.5px] text-[var(--muted)]">
                            {regionBadge ? `${regionBadge} · ` : ''}{categoryLabel(src.category)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onToggleSubscribe(src.id)}
                          aria-label={src.subscribed ? `${src.name}: ${t('discoverFollowing')}` : `${src.name}: ${t('discoverFollow')}`}
                          aria-pressed={src.subscribed}
                          data-active={src.subscribed || undefined}
                          className="source-toggle-btn reaction-btn inline-flex min-h-9 w-full items-center justify-center gap-1 rounded-full px-2.5 text-[11.5px] font-semibold"
                        >
                          {src.subscribed ? (
                            <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                          ) : (
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>{src.subscribed ? t('discoverFollowing') : t('discoverFollow')}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Remaining Visual Explore Grid */}
            {visibleMoreTiles.length > 0 && (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-2 gap-2 sm:gap-2.5 md:grid-cols-3 lg:grid-cols-4">
                  {visibleMoreTiles.map(article => (
                    <ExploreMosaicCard
                      key={article.id}
                      article={article}
                      variant="square"
                      onOpen={item => onOpenArticle(item, mosaicOrdered)}
                    />
                  ))}
                </div>
                {remainingTiles.length > moreLimit && (
                  <div className="flex justify-center pt-1">
                    <button
                      type="button"
                      className="choice-pill text-xs"
                      onClick={() => setMoreLimit(n => n + 12)}
                    >
                      {copy.loadMore} ({remainingTiles.length - moreLimit})
                    </button>
                  </div>
                )}
              </div>
            )}

            {curated.length === 0 && (
              <ViewStatus
                title={t('discoverEmptyTopic')}
                action={
                  <button type="button" className="choice-pill" onClick={onOpenSourcesSettings}>
                    {t('homeChooseSources')}
                  </button>
                }
              >
                {t('discoverEmptyTopicHint')}
              </ViewStatus>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
