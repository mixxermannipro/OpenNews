import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Clock, Film, Pause, Play, Plus, Radar, Radio, Search, X } from 'lucide-react';
import type { NewsArticle, NewsSource, PersonalizationProfile } from '../../types/news';
import { useLocalStorage } from '../../hooks/useLocalStorage';
import {
  buildArticleSearchIndex,
  searchIndexedArticles,
  type ArticleMatchField,
  type ArticleSearchIndex,
} from '../../lib/search/articleSearch';
import {
  computeArticleSearchIndexAsync,
  isFeedComputeWorkerReady,
  WORKER_MIN_ARTICLES,
} from '../../lib/feeds/feedComputeClient';
import { getDiscoverCopy, type DiscoverExtraCopy } from '../../lib/i18n/discoverCopy';
import {
  extractLiveSearchSuggestions,
  type DiscoverSort,
} from '../../lib/search/discoverEngine';
import { readAllOfflineArticleTexts } from '../../lib/reader/offlineArticle';
import { RADIO_STATIONS, buildRadioAudioTrack } from '../../lib/audio/radioCatalog';
import {
  buildUnifiedIndex,
  getEmptySearchSuggestions,
  searchUnified,
  type UnifiedResultType,
} from '../../lib/search/unifiedSearch';
import { useI18n, type TranslationKey } from '../../lib/i18n/i18n';
import { CompactArticleCard } from '../home/ArticleCards';
import type { ActiveAudioTrack } from '../media/MiniAudioPlayer';
import { SourceIcon } from '../sources/SourceIcon';
import { ViewStatus } from '../shell/ViewStatus';

const MATCH_FIELD_KEY: Record<ArticleMatchField, TranslationKey> = {
  title: 'searchMatchTitle',
  summary: 'searchMatchSummary',
  body: 'searchMatchBody',
  keyword: 'searchMatchKeyword',
  source: 'searchMatchSource',
  author: 'searchMatchAuthor',
};

interface DiscoverSearchProps {
  articles: NewsArticle[];
  sources: NewsSource[];
  query: string;
  onQuery: (query: string) => void;
  onToggleSubscribe: (id: string) => void;
  trackedKeywords?: string[];
  onAddTrackedKeyword?: (keyword: string) => void;
  radarToggle?: React.ReactNode;
  profile: PersonalizationProfile;
  offlineLinks?: ReadonlySet<string>;
  onOpenArticle: (article: NewsArticle) => void;
  onToggleBookmark: (article: NewsArticle) => void;
  onToggleLike: (article: NewsArticle) => void;
  onMuteSource?: (sourceId: string, sourceName: string) => void;
  activeAudioUrl?: string;
  radioPlayCounts?: Record<string, number>;
  onPlayRadio?: (track: ActiveAudioTrack) => void;
  onOpenSourcesSettings?: () => void;
  onLoadDefaultFeed?: () => void;
}

function typeBadgeLabel(copy: DiscoverExtraCopy, type: UnifiedResultType): string {
  switch (type) {
    case 'radio': return copy.typeRadio;
    case 'podcast': return copy.typePodcast;
    case 'video': return copy.typeVideo;
    case 'custom': return copy.typeCustom;
    default: return copy.typeNews;
  }
}

export const DiscoverSearch: React.FC<DiscoverSearchProps> = ({
  articles,
  sources,
  query,
  onQuery: setQuery,
  onToggleSubscribe,
  trackedKeywords = [],
  onAddTrackedKeyword,
  radarToggle,
  profile,
  offlineLinks,
  onOpenArticle,
  onToggleBookmark,
  onToggleLike,
  onMuteSource,
  activeAudioUrl,
  radioPlayCounts,
  onPlayRadio,
  onOpenSourcesSettings,
  onLoadDefaultFeed,
}) => {
  const { lang, t, categoryLabel } = useI18n();
  const copy = getDiscoverCopy(lang);
  const [recent, setRecent] = useLocalStorage<string[]>('opennews_recent_searches', []);
  const [sort, setSort] = useState<DiscoverSort>('relevance');
  const [mediaOnly, setMediaOnly] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(20);
  const [offlineTexts, setOfflineTexts] = useState<Record<string, string>>({});
  const [searchFocused, setSearchFocused] = useState(false);
  const searchShellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!searchFocused) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!searchShellRef.current?.contains(event.target as Node)) {
        setSearchFocused(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSearchFocused(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [searchFocused]);

  useEffect(() => {
    let active = true;
    void readAllOfflineArticleTexts()
      .then(map => {
        if (active) setOfflineTexts(map);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [offlineLinks?.size]);

  const remember = (value: string) => {
    const term = value.trim();
    if (term) {
      setRecent(previous =>
        [term, ...previous.filter(item => item.toLowerCase() !== term.toLowerCase())].slice(0, 6),
      );
    }
  };

  const deferredQuery = useDeferredValue(query);
  const term = deferredQuery.trim();
  const bookmarkedSet = useMemo(() => new Set(profile.bookmarkedIds), [profile.bookmarkedIds]);
  const likedSet = useMemo(() => new Set(profile.likedIds), [profile.likedIds]);

  const unifiedIndex = useMemo(
    () => buildUnifiedIndex(sources, RADIO_STATIONS),
    [sources],
  );

  const useWorkerIndex =
    articles.length >= WORKER_MIN_ARTICLES && isFeedComputeWorkerReady();

  const syncArticleIndex = useMemo(
    () => (useWorkerIndex ? null : buildArticleSearchIndex(articles, offlineTexts)),
    [useWorkerIndex, articles, offlineTexts],
  );

  const [asyncArticleIndex, setAsyncArticleIndex] = useState<ArticleSearchIndex | null>(null);

  useEffect(() => {
    if (!useWorkerIndex) {
      setAsyncArticleIndex(null);
      return;
    }
    const controller = new AbortController();
    void computeArticleSearchIndexAsync(articles, offlineTexts, controller.signal)
      .then((index) => {
        if (!controller.signal.aborted) {
          setAsyncArticleIndex(index);
        }
      })
      .catch(() => {
        // Ignore aborted stale computations
      });
    return () => controller.abort();
  }, [useWorkerIndex, articles, offlineTexts]);

  const articleIndex = useWorkerIndex ? asyncArticleIndex : syncArticleIndex;

  const searchHits = useMemo(
    () =>
      term && articleIndex
        ? searchIndexedArticles(articleIndex, term, {
            sort,
            mediaOnly,
            dislikedIds: profile.dislikedIds,
          })
        : [],
    [articleIndex, term, sort, mediaOnly, profile.dislikedIds],
  );

  const unifiedOutcome = useMemo(
    () => (term ? searchUnified(unifiedIndex, term, { limit: 6, language: lang, playCounts: radioPlayCounts }) : { results: [] }),
    [unifiedIndex, term, lang, radioPlayCounts],
  );

  const emptySuggestions = useMemo(
    () => (!term ? getEmptySearchSuggestions(unifiedIndex, { language: lang, playCounts: radioPlayCounts, limit: 6 }) : []),
    [unifiedIndex, term, lang, radioPlayCounts],
  );

  const liveSuggestions = useMemo(
    () => extractLiveSearchSuggestions(articles, lang, 6),
    [articles, lang],
  );

  const isAlreadyTracked = useMemo(
    () => Boolean(term && trackedKeywords.some(k => k.toLowerCase() === term.toLowerCase())),
    [term, trackedKeywords],
  );

  const unifiedResults = unifiedOutcome.results;

  const hasSuggestionsPanel = !term && searchFocused && (recent.length > 0 || emptySuggestions.length > 0 || liveSuggestions.length > 0);

  return (
    <div ref={searchShellRef} className="relative space-y-2.5">
      <div className="flex items-center gap-2">
        <form
          className="relative min-w-0 flex-1"
          role="search"
          onSubmit={event => {
            event.preventDefault();
            remember(query);
            setSearchFocused(false);
            event.currentTarget.querySelector('input')?.blur();
          }}
        >
          <Search
            className="pointer-events-none absolute left-4 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[var(--muted)]"
            aria-hidden="true"
          />
          <input
            id="discover-search-input"
            type="search"
            value={query}
            onFocus={() => setSearchFocused(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setVisibleLimit(20);
            }}
            placeholder={t('discoverSearchPlaceholder')}
            aria-label={t('discoverSearchPlaceholder')}
            className={`preference-input discover-search-input w-full rounded-full text-sm text-[var(--ink)] placeholder:text-[var(--muted)] ${query ? 'pr-12' : ''}`}
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setMediaOnly(false);
              }}
              aria-label={t('clear')}
              className="absolute right-1 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-[var(--muted)] transition-colors hover:text-[var(--ink)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </form>
        {radarToggle}
      </div>

      {/* Clear explanation when feed has no loaded articles yet */}
      {!term && articles.length === 0 && (
        <div
          data-testid="search-empty-feed-notice"
          className="settings-group flex flex-wrap items-center justify-between gap-3 p-4"
        >
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="text-sm font-bold text-[var(--ink)]">{t('discoverEmptyFeedTitle')}</p>
            <p className="text-xs leading-relaxed text-[var(--muted)]">{t('discoverEmptyFeedHint')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onLoadDefaultFeed && (
              <button
                type="button"
                className="primary-action px-4 text-xs"
                onClick={onLoadDefaultFeed}
              >
                {t('discoverLoadDefaultFeed')}
              </button>
            )}
            {onOpenSourcesSettings && (
              <button
                type="button"
                className="choice-pill text-xs"
                onClick={onOpenSourcesSettings}
              >
                {t('homeChooseSources')}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Compact focus-only search suggestions drawer (keeps Explore visual & clean when browsing) */}
      {hasSuggestionsPanel && (
        <div
          data-testid="discover-search-suggestions"
          className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-3 shadow-lg space-y-2.5"
        >
          {recent.length > 0 && (
            <div className="flex items-center gap-2">
              <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
                <Clock className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" aria-hidden="true" />
                {recent.slice(0, 5).map(savedTerm => (
                  <button
                    key={savedTerm}
                    type="button"
                    onMouseDown={e => e.preventDefault()}
                    className="inline-flex min-h-8 shrink-0 items-center rounded-full bg-[var(--control)] px-2.5 text-xs font-medium text-[var(--ink)] transition-colors hover:bg-[var(--line)]"
                    onClick={() => {
                      setQuery(savedTerm);
                      remember(savedTerm);
                      setSearchFocused(false);
                    }}
                  >
                    {savedTerm}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onMouseDown={e => e.preventDefault()}
                className="shrink-0 px-1.5 text-[11px] font-medium text-[var(--muted)] hover:text-[var(--ink)]"
                onClick={() => setRecent([])}
              >
                {t('discoverClearRecent')}
              </button>
            </div>
          )}

          {emptySuggestions.length > 0 && (
            <div
              data-testid="unified-empty-suggestions"
              className="no-scrollbar flex items-center gap-1.5 overflow-x-auto"
            >
              <span className="shrink-0 text-[11px] font-medium text-[var(--muted)]">
                {copy.suggestedSourcesLabel}:
              </span>
              {emptySuggestions.slice(0, 5).map((item) => (
                <button
                  key={`${item.type}:${item.id}`}
                  type="button"
                  onMouseDown={e => e.preventDefault()}
                  onClick={() => {
                    setSearchFocused(false);
                    if (item.station && onPlayRadio) {
                      onPlayRadio(buildRadioAudioTrack(item.station));
                      return;
                    }
                    setQuery(item.name);
                    remember(item.name);
                  }}
                  className="inline-flex min-h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[var(--line)] px-2.5 text-xs font-medium text-[var(--ink)] transition-colors hover:bg-[var(--control)]"
                >
                  {item.type === 'radio' && <Radio className="h-3 w-3 shrink-0 text-[var(--accent)]" aria-hidden="true" />}
                  <span>{item.name}</span>
                </button>
              ))}
            </div>
          )}

          {liveSuggestions.length > 0 && (
            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto border-t border-[var(--line)] pt-2">
              <span className="shrink-0 text-[11px] font-medium text-[var(--muted)]">
                {copy.liveTopicsLabel}:
              </span>
              {liveSuggestions.slice(0, 5).map((suggested) => (
                <button
                  key={suggested}
                  type="button"
                  onMouseDown={e => e.preventDefault()}
                  onClick={() => {
                    setQuery(suggested);
                    remember(suggested);
                    setSearchFocused(false);
                  }}
                  className="shrink-0 whitespace-nowrap text-xs font-semibold text-[var(--ink)]/85 transition-colors hover:text-[var(--accent)]"
                >
                  {suggested}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {term && (
        <div className="feed-content space-y-4 pt-1">
          {/* Search Controls: Sort, Media Filter, 1-Tap Track in Radar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                aria-pressed={sort === 'relevance'}
                onClick={() => setSort('relevance')}
                className="choice-pill min-h-9 px-3 text-xs"
              >
                {copy.sortRelevance}
              </button>
              <button
                type="button"
                aria-pressed={sort === 'newest'}
                onClick={() => setSort('newest')}
                className="choice-pill min-h-9 px-3 text-xs"
              >
                {copy.sortNewest}
              </button>
              <button
                type="button"
                aria-pressed={mediaOnly}
                onClick={() => setMediaOnly(prev => !prev)}
                className="choice-pill inline-flex min-h-9 items-center gap-1.5 px-3 text-xs"
              >
                <Film size={13} aria-hidden="true" />
                {copy.filterMediaOnly}
              </button>
            </div>

            {onAddTrackedKeyword && term.length >= 2 && (
              <button
                type="button"
                disabled={isAlreadyTracked}
                onClick={() => {
                  onAddTrackedKeyword(term);
                  remember(term);
                }}
                className="choice-pill inline-flex min-h-9 items-center gap-1.5 px-3 text-xs font-semibold"
                aria-pressed={isAlreadyTracked}
              >
                {isAlreadyTracked ? (
                  <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                ) : (
                  <Radar size={13} aria-hidden="true" />
                )}
                <span>{isAlreadyTracked ? copy.trackedInRadar : copy.trackInRadar}</span>
              </button>
            )}
          </div>

          <p role="status" className="text-xs font-medium text-[var(--muted)] tabular-nums">
            {t('discoverResultsFor', { count: searchHits.length, query: term })}
          </p>

          {searchHits.length === 0 && unifiedResults.length === 0 && articleIndex !== null ? (
            <ViewStatus
              title={articles.length === 0 ? t('discoverEmptyFeedTitle') : t('discoverNoResults', { query: term })}
              action={(
                <div className="flex flex-wrap justify-center gap-2">
                  {articles.length === 0 && onLoadDefaultFeed && (
                    <button
                      type="button"
                      className="primary-action px-4 text-xs"
                      onClick={onLoadDefaultFeed}
                    >
                      {t('discoverLoadDefaultFeed')}
                    </button>
                  )}
                  {mediaOnly && (
                    <button
                      type="button"
                      className="choice-pill"
                      onClick={() => setMediaOnly(false)}
                    >
                      {t('discoverResetSearchFilters')}
                    </button>
                  )}
                  {unifiedOutcome.suggestion && (
                    <button
                      type="button"
                      data-testid="search-did-you-mean"
                      className="choice-pill"
                      onClick={() => {
                        setQuery(unifiedOutcome.suggestion!);
                        remember(unifiedOutcome.suggestion!);
                      }}
                    >
                      {copy.didYouMean(unifiedOutcome.suggestion)}
                    </button>
                  )}
                  <button
                    type="button"
                    className="choice-pill"
                    onClick={() => {
                      setQuery('');
                      setMediaOnly(false);
                    }}
                  >
                    {t('discoverClearSearch')}
                  </button>
                  {onOpenSourcesSettings && (
                    <button
                      type="button"
                      data-testid="search-add-custom-source"
                      className="choice-pill inline-flex items-center gap-1.5"
                      onClick={onOpenSourcesSettings}
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      {copy.addCustomSourceCta}
                    </button>
                  )}
                </div>
              )}
            >
              {articles.length === 0
                ? t('discoverEmptyFeedHint')
                : mediaOnly
                  ? t('discoverNoResultsFilteredHint')
                  : t('discoverNoResultsHint')}
            </ViewStatus>
          ) : (
            <div className="space-y-5">
              {searchHits.length > 0 && (
                <section aria-label={t('searchArticlesSection')} data-testid="article-search-results" className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold tracking-tight text-[var(--ink)] tabular-nums">
                      {t('searchArticlesSection')} · {searchHits.length}
                    </h2>
                  </div>
                  <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
                    {searchHits.slice(0, visibleLimit).map(hit => (
                      <div key={hit.article.id} className="flex min-w-0 flex-col gap-1">
                        <CompactArticleCard
                          article={hit.article}
                          isBookmarked={bookmarkedSet.has(hit.article.id)}
                          isLiked={likedSet.has(hit.article.id)}
                          isOfflineReady={offlineLinks?.has(hit.article.link)}
                          onOpen={item => {
                            remember(query);
                            onOpenArticle(item);
                          }}
                          onToggleBookmark={onToggleBookmark}
                          onToggleLike={onToggleLike}
                          onMuteSource={onMuteSource}
                        />
                        {hit.snippetSegments.length > 0 && (
                          <p
                            data-testid="search-hit-snippet"
                            className="line-clamp-2 px-1.5 text-[12px] leading-relaxed text-[var(--muted)]"
                          >
                            <span className="font-semibold text-[var(--ink)]/80">
                              {t(MATCH_FIELD_KEY[hit.matchField])}:{' '}
                            </span>
                            {hit.snippetSegments.map((seg, idx) =>
                              seg.match ? (
                                <mark
                                  key={idx}
                                  className="rounded bg-[var(--accent)]/18 px-0.5 font-semibold text-[var(--ink)]"
                                >
                                  {seg.text}
                                </mark>
                              ) : (
                                <React.Fragment key={idx}>{seg.text}</React.Fragment>
                              ),
                            )}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                  {searchHits.length > visibleLimit && (
                    <div className="flex justify-center pt-1">
                      <button
                        type="button"
                        className="choice-pill"
                        onClick={() => setVisibleLimit(n => n + 20)}
                      >
                        {copy.loadMore} ({searchHits.length - visibleLimit})
                      </button>
                    </div>
                  )}
                </section>
              )}

              {unifiedResults.length > 0 && (
                <section aria-label={t('searchSourcesSection')} data-testid="unified-search-results" className="space-y-2">
                  <h2 className="text-sm font-bold tracking-tight text-[var(--ink)] tabular-nums">
                    {t('searchSourcesSection')} · {unifiedResults.length}
                  </h2>
                  <div className="settings-group">
                    {unifiedResults.map((item) => {
                      if (item.type === 'radio' && item.station) {
                        const station = item.station;
                        const isPlaying = activeAudioUrl === station.streamUrl;
                        return (
                          <div key={`radio:${station.id}`} data-unified-id={station.id} className="preference-row justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-3">
                              <span
                                className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[10px] font-extrabold tracking-tight text-white"
                                style={{ backgroundColor: station.accentColor }}
                                aria-hidden="true"
                              >
                                {station.shortCode}
                              </span>
                              <div className="min-w-0">
                                <div className="flex min-w-0 items-center gap-1.5">
                                  <span className="truncate font-semibold">{station.name}</span>
                                  <span className="shrink-0 rounded-full bg-[var(--control)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--muted)]">
                                    {copy.typeRadio}
                                  </span>
                                </div>
                                <div className="truncate text-xs text-[var(--muted)]">
                                  {station.region} · {station.language.toUpperCase()} · {station.subtitle}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              data-testid={`unified-radio-play-${station.id}`}
                              className="source-toggle-btn reaction-btn inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold"
                              data-active={isPlaying || undefined}
                              aria-pressed={isPlaying}
                              aria-label={`${isPlaying ? t('mediaClipsPause') : t('mediaClipsPlay')}: ${station.name}`}
                              onClick={() => {
                                remember(query);
                                onPlayRadio?.(buildRadioAudioTrack(station));
                              }}
                            >
                              {isPlaying ? (
                                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              {isPlaying ? t('mediaClipsPause') : t('mediaClipsPlay')}
                            </button>
                          </div>
                        );
                      }

                      const source = item.source;
                      if (!source) return null;
                      return (
                        <div key={`${item.type}:${source.id}`} data-unified-id={source.id} className="preference-row justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <SourceIcon source={source} size="h-9 w-9" />
                            <div className="min-w-0">
                              <div className="flex min-w-0 items-center gap-1.5">
                                <span className="truncate font-semibold">{source.name}</span>
                                <span className="shrink-0 rounded-full bg-[var(--control)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--muted)]">
                                  {typeBadgeLabel(copy, item.type)}
                                </span>
                              </div>
                              <div className="truncate text-xs text-[var(--muted)]">
                                {source.region ? `${source.region} · ` : ''}{source.language.toUpperCase()} · {categoryLabel(source.category)}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="source-toggle-btn reaction-btn inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold"
                            data-active={source.subscribed || undefined}
                            aria-pressed={source.subscribed}
                            aria-label={source.subscribed ? `${source.name}: ${t('discoverFollowing')}` : `${source.name}: ${t('discoverFollow')}`}
                            onClick={() => {
                              remember(query);
                              onToggleSubscribe(source.id);
                            }}
                          >
                            {source.subscribed ? (
                              <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                            ) : (
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            {source.subscribed ? t('discoverFollowing') : t('discoverFollow')}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
