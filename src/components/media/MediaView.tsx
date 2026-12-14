import { Check, ChevronDown, ChevronRight, Globe, Headphones, Layers, Play, Plus, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../../lib/i18n/i18n';
import { getMediaCopy } from '../../lib/i18n/mediaCopy';
import {
  formatRegionBadge,
  getFormatLabel,
  partitionByRegionAndLanguage,
  type ContentFormat,
  type UserRegion,
} from '../../lib/i18n/regionFormat';
import { claimAudioChannel } from '../../lib/audio/audioCoordinator';
import { formatAudioClock, type ActiveAudioTrack } from '../../lib/audio/audioTypes';
import {
  buildRadioAudioTrack,
  filterRadioStations,
  RADIO_STATIONS,
  type RadioFilterGroup,
  type RadioStation,
} from '../../lib/audio/radioCatalog';
import { STARTER_PACKS } from '../../lib/feeds/catalog';
import { shareArticle } from '../../lib/platform/shareArticle';
import { collectDistinctMedia, type PlayableMedia } from '../../lib/reader/articleMedia';
import type { AudioPositionEntry } from '../../lib/reader/readerExtras';
import {
  buildClipsPlaylist,
  extractContinueListening,
  extractMediaChannels,
  filterMediaEntries,
  rankMediaEntries,
  selectMediaDiscoverySources,
  selectMediaStarterPacks,
  type MediaEntry,
  type MediaTabFilter,
} from '../../lib/search/clipsEngine';
import type { AppLanguage, NewsArticle, NewsSource, PersonalizationProfile } from '../../types/news';
import { ArticleImage } from '../home/ArticleImage';
import { ViewStatus } from '../shell/ViewStatus';
import { SourceIcon } from '../sources/SourceIcon';
import { ClipsFeed } from './ClipsFeed';
import { MediaAudioCard } from './MediaAudioCard';
import { MediaChannelStrip } from './MediaChannelStrip';
import { MediaVideoCard } from './MediaVideoCard';
import { RadioHub } from './RadioHub';

const FILTER_KEYS: MediaTabFilter[] = ['all', 'video', 'audio', 'radio', 'clips'];

export function MediaView({
  articles,
  sources = [],
  profile,
  userRegion,
  contentLanguages,
  preferredFormats,
  hasActiveSources,
  loading,
  background,
  activeAudioUrl,
  audioPositions = {},
  radioFavorites = [],
  radioPlayCounts,
  initialClipUrl,
  onClearInitialClip,
  onPlayAudio,
  onPlayRadio,
  onToggleRadioFavorite,
  onArticle,
  onSources,
  onToggleSubscribe,
  onApplyStarterPack,
  onLike,
  onSave,
  onEngaged,
  onSkipClip,
  liked,
  saved,
}: {
  articles: NewsArticle[];
  sources?: NewsSource[];
  profile?: PersonalizationProfile;
  userRegion?: UserRegion;
  contentLanguages?: readonly AppLanguage[];
  preferredFormats?: readonly ContentFormat[];
  hasActiveSources?: boolean;
  loading: boolean;
  background: boolean;
  activeAudioUrl?: string;
  audioPositions?: Record<string, AudioPositionEntry>;
  radioFavorites?: string[];
  radioPlayCounts?: Record<string, number>;
  initialClipUrl?: string;
  onClearInitialClip?: () => void;
  onPlayAudio?: (article: NewsArticle, media: PlayableMedia, queue?: ActiveAudioTrack[]) => void;
  onPlayRadio?: (track: ActiveAudioTrack) => void;
  onToggleRadioFavorite?: (stationId: string) => void;
  onArticle: (article: NewsArticle) => void;
  onSources: () => void;
  onToggleSubscribe?: (sourceId: string) => void;
  onApplyStarterPack?: (sourceIds: readonly string[]) => void;
  onLike: (article: NewsArticle) => void;
  onSave: (article: NewsArticle) => void;
  onEngaged: (article: NewsArticle, seconds: number) => void;
  onSkipClip?: (article: NewsArticle) => void;
  liked: string[];
  saved: string[];
}) {
  const { lang, t, categoryLabel } = useI18n();
  const copy = getMediaCopy(lang);
  const radioOnlyPreferred = Boolean(
    preferredFormats
      && preferredFormats.includes('radio')
      && !preferredFormats.includes('video')
      && !preferredFormats.includes('audio'),
  );
  const [filter, setFilter] = useState<MediaTabFilter>(
    initialClipUrl
      ? 'clips'
      : radioOnlyPreferred && articles.length === 0
        ? 'radio'
        : 'all',
  );
  const [radioGroup, setRadioGroup] = useState<RadioFilterGroup>('all');
  const [selectedChannel, setSelectedChannel] = useState<string | null>(null);
  const [showAllChannels, setShowAllChannels] = useState(false);
  const [mediaQuery, setMediaQuery] = useState('');
  const [playingUrl, setPlayingUrl] = useState<string>();
  const [startClipUrl, setStartClipUrl] = useState<string | undefined>(initialClipUrl);
  const [shareFeedback, setShareFeedback] = useState('');
  const [videoLimit, setVideoLimit] = useState(12);
  const [audioLimit, setAudioLimit] = useState(12);
  const clipsButtonRef = useRef<HTMLButtonElement>(null);
  const shareTimerRef = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(shareTimerRef.current), []);
  useEffect(() => {
    setVideoLimit(12);
    setAudioLimit(12);
  }, [selectedChannel, mediaQuery]);

  const likedSet = useMemo(() => new Set(liked), [liked]);
  const savedSet = useMemo(() => new Set(saved), [saved]);
  const radioFavoritesSet = useMemo(() => new Set(radioFavorites), [radioFavorites]);

  useEffect(() => {
    if (initialClipUrl) {
      setStartClipUrl(initialClipUrl);
      setFilter('clips');
      onClearInitialClip?.();
    }
  }, [initialClipUrl, onClearInitialClip]);

  const sourcesById = useMemo(() => new Map(sources.map(source => [source.id, source])), [sources]);
  const effectiveLangs = useMemo(
    () => (contentLanguages && contentLanguages.length > 0 ? contentLanguages : [lang]),
    [contentLanguages, lang],
  );
  const mediaRanking = useMemo(
    () => ({ profile, sources, region: userRegion, contentLanguages: effectiveLangs }),
    [profile, sources, userRegion, effectiveLangs],
  );

  const allEntries = useMemo(() => collectDistinctMedia(articles), [articles]);
  const searchedEntries = useMemo(
    () => rankMediaEntries(filterMediaEntries(allEntries, mediaQuery), mediaRanking),
    [allEntries, mediaQuery, mediaRanking],
  );
  const channels = useMemo(() => extractMediaChannels(searchedEntries, filter), [searchedEntries, filter]);

  const visibleChannels = useMemo(() => {
    if (showAllChannels || channels.length <= 6) return channels;
    const base = channels.slice(0, 6);
    if (selectedChannel && !base.some(c => c.sourceId === selectedChannel)) {
      const chosen = channels.find(c => c.sourceId === selectedChannel);
      if (chosen) return [...base.slice(0, 5), chosen];
    }
    return base;
  }, [channels, showAllChannels, selectedChannel]);

  useEffect(() => {
    if (selectedChannel && !channels.some(channel => channel.sourceId === selectedChannel)) {
      setSelectedChannel(null);
    }
  }, [channels, selectedChannel]);

  const filteredEntries = useMemo(
    () => (selectedChannel
      ? searchedEntries.filter(({ article }) => (article.sourceId || article.sourceName) === selectedChannel)
      : searchedEntries),
    [searchedEntries, selectedChannel],
  );

  const hasSearchQuery = mediaQuery.trim().length > 0;
  const { primaryEntries, otherCountryEntries } = useMemo(() => {
    if (hasSearchQuery || selectedChannel || (!userRegion && (!contentLanguages || contentLanguages.length === 0))) {
      return { primaryEntries: filteredEntries, otherCountryEntries: [] as MediaEntry[] };
    }
    const { primary, otherCountries } = partitionByRegionAndLanguage(
      filteredEntries,
      ({ article }) => {
        const src = sourcesById.get(article.sourceId);
        return { region: src?.region, language: src?.language };
      },
      { region: userRegion, contentLanguages: effectiveLangs },
    );
    return primary.length === 0
      ? { primaryEntries: filteredEntries, otherCountryEntries: [] as MediaEntry[] }
      : { primaryEntries: primary, otherCountryEntries: otherCountries };
  }, [filteredEntries, hasSearchQuery, selectedChannel, userRegion, contentLanguages, effectiveLangs, sourcesById]);

  const allClipsCount = useMemo(
    () => buildClipsPlaylist(searchedEntries, 'shorts', false, mediaRanking).items.length,
    [searchedEntries, mediaRanking],
  );
  const allVideoCount = useMemo(
    () => searchedEntries.filter(({ media }) => media.type !== 'audio' && !media.portrait).length,
    [searchedEntries],
  );
  const allAudioCount = useMemo(
    () => searchedEntries.filter(({ media }) => media.type === 'audio').length,
    [searchedEntries],
  );

  const clipsPreview = useMemo(
    () => buildClipsPlaylist(primaryEntries, 'shorts', false, mediaRanking).items,
    [primaryEntries, mediaRanking],
  );
  const clipsPlaylist = useMemo(
    () => buildClipsPlaylist(filteredEntries, 'shorts', true, mediaRanking).items,
    [filteredEntries, mediaRanking],
  );
  const videoItems = useMemo(
    () => primaryEntries.filter(({ media }) => media.type !== 'audio' && !media.portrait),
    [primaryEntries],
  );
  const audioItems = useMemo(
    () => primaryEntries.filter(({ media }) => media.type === 'audio'),
    [primaryEntries],
  );
  const otherCountryVideoItems = useMemo(
    () => otherCountryEntries.filter(({ media }) => media.type !== 'audio' && !media.portrait),
    [otherCountryEntries],
  );
  const otherCountryAudioItems = useMemo(
    () => otherCountryEntries.filter(({ media }) => media.type === 'audio'),
    [otherCountryEntries],
  );
  const continueListening = useMemo(
    () => extractContinueListening(filteredEntries, audioPositions, 6),
    [filteredEntries, audioPositions],
  );
  const subscribedIds = useMemo(
    () => new Set(sources.filter(source => source.subscribed).map(source => source.id)),
    [sources],
  );
  const contextualPacks = useMemo(() => {
    const packs = selectMediaStarterPacks(STARTER_PACKS, lang, filter);
    return packs.filter(pack => pack.sourceIds.some(id => !subscribedIds.has(id)));
  }, [lang, filter, subscribedIds]);
  const discoverChannels = useMemo(
    () => selectMediaDiscoverySources(sources, lang, filter, 6, {
      region: userRegion,
      contentLanguages: effectiveLangs,
      regionWeights: profile?.regionWeights,
    }),
    [sources, lang, filter, userRegion, effectiveLangs, profile?.regionWeights],
  );

  const filterLabels: Record<MediaTabFilter, string> = {
    all: t('mediaFilterAll'),
    video: getFormatLabel('video', lang),
    audio: getFormatLabel('audio', lang),
    radio: getFormatLabel('radio', lang),
    clips: getFormatLabel('clips', lang),
  };
  const visibleRadioStations = useMemo(
    () => filterRadioStations(RADIO_STATIONS, {
      query: mediaQuery,
      group: radioGroup,
      language: lang,
      region: userRegion,
      contentLanguages: effectiveLangs,
      regionWeights: profile?.regionWeights,
      favoriteIds: radioFavorites,
      playCounts: radioPlayCounts,
    }),
    [mediaQuery, radioGroup, lang, userRegion, effectiveLangs, profile?.regionWeights, radioFavorites, radioPlayCounts],
  );
  const filterCounts: Record<MediaTabFilter, number> = {
    all: searchedEntries.length,
    video: allVideoCount,
    audio: allAudioCount,
    radio: RADIO_STATIONS.length,
    clips: allClipsCount,
  };

  const triggerRadioStation = (station: RadioStation) => {
    const track = buildRadioAudioTrack(station);
    if (onPlayRadio) onPlayRadio(track);
    else if (onPlayAudio) onPlayAudio(track.article, track.media);
  };

  const handleShare = (article: NewsArticle, mediaUrl: string) => {
    setShareFeedback('');
    void shareArticle(article, article.linkIsFeed ? mediaUrl : article.link)
      .then(copied => {
        if (copied) {
          setShareFeedback(t('linkCopied'));
          window.clearTimeout(shareTimerRef.current);
          shareTimerRef.current = window.setTimeout(() => setShareFeedback(''), 2400);
        }
      })
      .catch(error => {
        if (!(error instanceof DOMException && error.name === 'AbortError')) {
          setShareFeedback(t('shareUnavailable'));
          window.clearTimeout(shareTimerRef.current);
          shareTimerRef.current = window.setTimeout(() => setShareFeedback(''), 2400);
        }
      });
  };

  const openClipTheater = (url?: string) => {
    claimAudioChannel('video-clips', () => setPlayingUrl(undefined));
    setPlayingUrl(undefined);
    setStartClipUrl(url);
    setFilter('clips');
  };

  const playAudioWithQueue = (article: NewsArticle, media: PlayableMedia) => {
    if (!onPlayAudio) {
      setPlayingUrl(playingUrl === media.url ? undefined : media.url);
      return;
    }
    const idx = audioItems.findIndex(item => item.media.url === media.url);
    const upcoming: ActiveAudioTrack[] = idx >= 0
      ? audioItems.slice(idx + 1, idx + 10).map(item => ({ article: item.article, media: item.media }))
      : audioItems.filter(item => item.media.url !== media.url).slice(0, 8).map(item => ({ article: item.article, media: item.media }));
    onPlayAudio(article, media, upcoming);
  };

  const activeVideoEntry = useMemo(
    () => videoItems.find(({ media }) => media.url === playingUrl),
    [videoItems, playingUrl],
  );

  const renderVideoCard = (entry: MediaEntry, featured = false) => (
    <MediaVideoCard
      key={entry.media.url}
      entry={entry}
      featured={featured}
      isPlaying={playingUrl === entry.media.url}
      isLiked={likedSet.has(entry.article.id)}
      isSaved={savedSet.has(entry.article.id)}
      background={background}
      copy={copy}
      onPlayUrl={setPlayingUrl}
      onStopUrl={() => setPlayingUrl(undefined)}
      onArticle={onArticle}
      onLike={onLike}
      onSave={onSave}
      onShare={handleShare}
      onEngaged={onEngaged}
    />
  );

  const renderAudioCard = (entry: MediaEntry) => (
    <MediaAudioCard
      key={entry.media.url}
      entry={entry}
      activeAudioUrl={activeAudioUrl}
      playingUrl={playingUrl}
      hasPersistentPlayer={Boolean(onPlayAudio)}
      savedPos={audioPositions[entry.media.url]}
      isLiked={likedSet.has(entry.article.id)}
      isSaved={savedSet.has(entry.article.id)}
      background={background}
      copy={copy}
      onPlayAudioWithQueue={playAudioWithQueue}
      onArticle={onArticle}
      onLike={onLike}
      onSave={onSave}
      onShare={handleShare}
      onEngaged={onEngaged}
    />
  );

  const renderStarterPackGrid = (packs: readonly typeof STARTER_PACKS[number][]) => {
    if (!onApplyStarterPack || packs.length === 0) return null;
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {packs.map(pack => (
          <button
            key={pack.id}
            type="button"
            onClick={() => onApplyStarterPack(pack.sourceIds)}
            className="source-pack-card flex flex-col justify-between gap-2.5 rounded-[var(--card-radius)] border border-[var(--line)] bg-[var(--panel)] p-4 text-left transition hover:border-[var(--accent)]/50"
          >
            <div className="space-y-1">
              <span className="block text-sm font-bold text-[var(--ink)]">{pack.label}</span>
              <span className="block text-xs leading-relaxed text-[var(--muted)]">{pack.subtitle}</span>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)]">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {t('sourcesStarterApply')}
            </span>
          </button>
        ))}
      </div>
    );
  };

  const hasAnyMedia = allEntries.length > 0;
  const prefersVideo = !preferredFormats
    || preferredFormats.includes('video')
    || (profile?.formatWeights?.video ?? 0) > 1.5
    || (profile?.formatWeights?.clips ?? 0) > 1.5;
  const prefersAudio = !preferredFormats
    || preferredFormats.includes('audio')
    || (profile?.formatWeights?.audio ?? 0) > 1.5;
  const suppressVideoInAll = filter === 'all' && !prefersVideo && audioItems.length > 0;
  const suppressAudioInAll = filter === 'all' && !prefersAudio && (videoItems.length > 0 || clipsPreview.length > 0);
  const showClipsDialog = filter === 'clips' && clipsPlaylist.length > 0;
  const showEmptyClipsInline = filter === 'clips' && clipsPlaylist.length === 0;
  const showRadioHub = filter === 'radio';
  const showShortsShelf = (filter === 'all' || filter === 'video') && !suppressVideoInAll && clipsPreview.length > 0;
  const showVideos = (filter === 'all' || filter === 'video') && !suppressVideoInAll && videoItems.length > 0;
  const showAudio = (filter === 'all' || filter === 'audio') && !suppressAudioInAll && audioItems.length > 0;
  const showContinueListening = (filter === 'all' || filter === 'audio') && !suppressAudioInAll && continueListening.length > 0;
  const showSearchEmpty = !showRadioHub && hasAnyMedia && hasSearchQuery && filteredEntries.length === 0;
  const showFormatEmpty = !showRadioHub && !showSearchEmpty && filter !== 'clips' && hasAnyMedia && !showShortsShelf && !showVideos && !showAudio;
  const visibleOtherCountryVideos = (filter === 'all' || filter === 'video') && !suppressVideoInAll ? otherCountryVideoItems : [];
  const visibleOtherCountryAudio = (filter === 'all' || filter === 'audio') && !suppressAudioInAll ? otherCountryAudioItems : [];
  const otherCountryMediaCount = visibleOtherCountryVideos.length + visibleOtherCountryAudio.length;

  return (
    <section aria-labelledby="media-heading" className="screen-entry space-y-6">
      <p role="status" className={shareFeedback ? 'text-sm font-medium text-[var(--accent)]' : 'sr-only'}>
        {shareFeedback}
      </p>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 id="media-heading" className="screen-title">{t('mediaTitle')}</h1>
          <p className="screen-subtitle">{t('mediaSubtitle')}</p>
        </div>
        {hasAnyMedia && (
          <button
            type="button"
            className="choice-pill inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap"
            onClick={onSources}
          >
            <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{t('mediaManageSources')}</span>
            <span className="sm:hidden">{t('sourcesTitle')}</span>
          </button>
        )}
      </header>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="overflow-x-auto -mx-1 px-1">
          <div
            className="segmented-control sliding-tabs media-tabs min-w-max"
            role="group"
            aria-label={t('mediaTitle')}
            style={{
              '--tab-count': FILTER_KEYS.length,
              '--tab-index': Math.max(0, FILTER_KEYS.indexOf(filter)),
            } as React.CSSProperties}
          >
            <span className="tab-track" aria-hidden="true">
              <span className="tab-selection" />
            </span>
            {FILTER_KEYS.map(key => {
              const count = filterCounts[key];
              return (
                <button
                  key={key}
                  ref={key === 'clips' ? clipsButtonRef : undefined}
                  type="button"
                  className="choice-pill whitespace-nowrap"
                  aria-pressed={filter === key}
                  onClick={() => {
                    if (key === 'clips') {
                      openClipTheater(undefined);
                    } else {
                      setFilter(key);
                      setPlayingUrl(undefined);
                    }
                  }}
                >
                  <span>{filterLabels[key]}</span>
                  {(hasAnyMedia || key === 'radio') && key !== 'all' && count > 0 && (
                    <span className="ml-1 hidden text-[11px] opacity-65 tabular-nums sm:inline">{count}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {(hasAnyMedia || showRadioHub) && (
          <div className="relative w-full sm:w-64 lg:w-72">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[var(--muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={mediaQuery}
              onChange={e => setMediaQuery(e.target.value)}
              placeholder={copy.searchPlaceholder}
              aria-label={copy.searchPlaceholder}
              className="preference-input discover-search-input w-full rounded-full pr-10 text-sm"
            />
            {mediaQuery && (
              <button
                type="button"
                onClick={() => setMediaQuery('')}
                aria-label={t('clear')}
                className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-[var(--muted)] hover:text-[var(--ink)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>

      {channels.length > 1 && filter !== 'clips' && filter !== 'radio' && (
        <MediaChannelStrip
          channels={channels}
          visibleChannels={visibleChannels}
          selectedChannel={selectedChannel}
          showAllChannels={showAllChannels}
          filter={filter}
          onSelectChannel={id => {
            setSelectedChannel(id);
            setPlayingUrl(undefined);
          }}
          onToggleShowAll={() => setShowAllChannels(prev => !prev)}
        />
      )}

      {showClipsDialog && (
        <ClipsFeed
          entries={filteredEntries}
          initialUrl={startClipUrl}
          loading={loading}
          liked={liked}
          saved={saved}
          profile={profile}
          sources={sources}
          userRegion={userRegion}
          contentLanguages={effectiveLangs}
          onClose={() => {
            setFilter('all');
            setStartClipUrl(undefined);
            clipsButtonRef.current?.focus({ preventScroll: true });
          }}
          onArticle={onArticle}
          onSources={onSources}
          onLike={onLike}
          onSave={onSave}
          onEngaged={onEngaged}
          onSkip={onSkipClip}
        />
      )}

      {showEmptyClipsInline && (
        loading ? (
          <ViewStatus title={t('mediaLoading')} />
        ) : (
          <div className="space-y-5 border-t border-[var(--line)] pt-5">
            <div className="space-y-1.5">
              <h2 className="text-xl font-bold tracking-tight text-[var(--ink)]">{copy.emptyClipsTitle}</h2>
              <p className="max-w-xl text-sm leading-relaxed text-[var(--muted)]">{copy.emptyClipsHint}</p>
            </div>
            {renderStarterPackGrid(selectMediaStarterPacks(STARTER_PACKS, lang, 'clips'))}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="primary-action inline-flex items-center gap-2" onClick={onSources}>
                <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
                {t('mediaManageSources')}
              </button>
              {hasAnyMedia && (
                <button type="button" className="choice-pill" onClick={() => setFilter('all')}>
                  {t('mediaFilterAll')}
                </button>
              )}
            </div>
          </div>
        )
      )}

      {!hasAnyMedia && filter !== 'clips' && filter !== 'radio' && (
        loading ? (
          <ViewStatus title={t('mediaLoading')} />
        ) : (
          <div className="space-y-5 border-t border-[var(--line)] pt-5">
            <div className="space-y-1.5">
              <h2 className="text-xl font-extrabold tracking-tight text-[var(--ink)]">
                {hasActiveSources === false ? t('mediaEmptyNoSources') : t('mediaEmpty')}
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-[var(--muted)]">{t('mediaStarterHint')}</p>
            </div>
            {renderStarterPackGrid(selectMediaStarterPacks(STARTER_PACKS, lang, filter))}
            <div className="pt-1">
              <button type="button" className="primary-action inline-flex items-center gap-2" onClick={onSources}>
                <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
                {t('mediaManageSources')}
              </button>
            </div>
          </div>
        )
      )}

      {showRadioHub && (
        <RadioHub
          copy={copy}
          radioGroup={radioGroup}
          onSelectGroup={setRadioGroup}
          visibleStations={visibleRadioStations}
          radioFavorites={radioFavorites}
          radioFavoritesSet={radioFavoritesSet}
          hasSearchQuery={hasSearchQuery}
          activeAudioUrl={activeAudioUrl}
          userRegion={userRegion}
          contentLanguages={effectiveLangs}
          onClearSearch={() => setMediaQuery('')}
          onTriggerStation={triggerRadioStation}
          onToggleFavorite={onToggleRadioFavorite}
        />
      )}

      {showSearchEmpty && (
        <ViewStatus
          title={copy.searchNoResults}
          action={(
            <button
              type="button"
              className="choice-pill"
              onClick={() => {
                setMediaQuery('');
                setSelectedChannel(null);
              }}
            >
              {copy.clearSearch}
            </button>
          )}
        />
      )}

      {showFormatEmpty && (
        <div className="space-y-5 border-t border-[var(--line)] pt-5">
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold tracking-tight text-[var(--ink)]">
              {filter === 'audio' ? copy.emptyAudioTitle : copy.emptyVideoTitle}
            </h2>
            <p className="max-w-xl text-sm leading-relaxed text-[var(--muted)]">
              {filter === 'audio' ? copy.emptyAudioHint : copy.emptyVideoHint}
            </p>
          </div>
          {renderStarterPackGrid(selectMediaStarterPacks(STARTER_PACKS, lang, filter))}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="primary-action inline-flex items-center gap-2" onClick={onSources}>
              <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t('mediaManageSources')}
            </button>
            <button
              type="button"
              className="choice-pill"
              onClick={() => {
                setSelectedChannel(null);
                setFilter('all');
              }}
            >
              {t('sourcesResetFilters')}
            </button>
          </div>
        </div>
      )}

      {showContinueListening && (
        <section aria-labelledby="media-continue-heading" className="screen-entry space-y-3">
          <h2 id="media-continue-heading" className="text-lg font-bold tracking-tight text-[var(--ink)]">
            {copy.continueListening}
          </h2>
          <ul className="media-shorts-shelf -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
            {continueListening.map(({ entry: { article, media }, progressPct, remainingSec, seconds }) => {
              const isPlaying = activeAudioUrl === media.url;
              const remainingMin = Math.max(1, Math.ceil(remainingSec / 60));
              return (
                <li key={media.url} className="w-[17rem] shrink-0 sm:w-[19rem]">
                  <button
                    type="button"
                    onClick={() => playAudioWithQueue(article, media)}
                    className={`settings-group article-card-interactive flex w-full items-center gap-3 p-3 text-left ${
                      isPlaying ? 'ring-1 ring-[var(--accent)]/50' : ''
                    }`}
                  >
                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-slate-900 text-white">
                      {article.imageUrl ? (
                        <ArticleImage
                          src={article.imageUrl}
                          alt=""
                          sourceShortCode={article.sourceShortCode}
                          sourceColor={article.sourceColor}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="grid h-full w-full place-items-center">
                          <Headphones size={20} aria-hidden="true" />
                        </span>
                      )}
                      <span className="absolute inset-0 grid place-items-center bg-black/30">
                        <Play size={15} fill="currentColor" className="translate-x-0.5" aria-hidden="true" />
                      </span>
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="truncate text-[11px] font-semibold text-[var(--muted)]">{article.sourceName}</p>
                      <p className="line-clamp-1 text-sm font-bold text-[var(--ink)]">{article.title}</p>
                      <div className="flex items-center gap-2">
                        <div className="h-1 flex-1 overflow-hidden rounded-full bg-[var(--control)]">
                          <div className="h-full bg-[var(--accent)]" style={{ width: `${progressPct}%` }} />
                        </div>
                        <span className="shrink-0 text-[10.5px] font-semibold text-[var(--accent)] tabular-nums">
                          {remainingSec > 0 ? copy.remainingMin(remainingMin) : formatAudioClock(seconds)}
                        </span>
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {showShortsShelf && (
        <section aria-labelledby="clips-shelf-heading" className="screen-entry space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 id="clips-shelf-heading" className="text-xl font-bold tracking-tight text-[var(--ink)]">
              {t('mediaShortClips')}
            </h2>
            <button
              type="button"
              className="choice-pill inline-flex items-center gap-1"
              onClick={() => openClipTheater(undefined)}
            >
              {t('mediaAllClips')}
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>

          <ul className="media-shorts-shelf -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
            {clipsPreview.slice(0, 12).map(({ article, media }) => (
              <li key={media.url} className="w-[9.75rem] shrink-0 snap-start sm:w-[11.25rem]">
                <button
                  type="button"
                  aria-label={article.title}
                  onClick={() => openClipTheater(media.url)}
                  className="media-short-card group relative block aspect-[9/16] w-full overflow-hidden rounded-[var(--card-radius)] bg-slate-900 text-left text-white shadow-sm"
                >
                  <ArticleImage
                    src={article.imageUrl}
                    alt=""
                    sourceShortCode={article.sourceShortCode}
                    sourceColor={article.sourceColor}
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                  />
                  <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/15" />
                  <span className="absolute top-2.5 right-2.5 grid h-8 w-8 place-items-center rounded-full bg-black/55 backdrop-blur-sm transition-transform group-hover:scale-110">
                    <Play size={14} fill="currentColor" className="translate-x-0.5" aria-hidden="true" />
                  </span>
                  <div className="absolute inset-x-0 bottom-0 space-y-1 p-3">
                    <div className="flex items-center gap-1.5">
                      <SourceIcon
                        source={{ id: article.sourceId, shortCode: article.sourceShortCode, accentColor: article.sourceColor }}
                        size="h-5 w-5"
                        rounded="rounded-full"
                      />
                      <span className="truncate text-[11px] font-semibold text-white/90">{article.sourceName}</span>
                    </div>
                    <p className="line-clamp-2 text-xs font-bold leading-snug text-white">{article.title}</p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {showVideos && (
        <section aria-labelledby="media-video-heading" className="screen-entry space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 id="media-video-heading" className="text-xl font-bold tracking-tight text-[var(--ink)]">
              {t('mediaVideoSection')}
            </h2>
            {filter === 'all' && videoItems.length > 6 && (
              <button
                type="button"
                className="choice-pill inline-flex items-center gap-1"
                onClick={() => {
                  setFilter('video');
                  setPlayingUrl(undefined);
                }}
              >
                {t('mediaAllVideo')}
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            )}
          </div>

          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {activeVideoEntry && renderVideoCard(activeVideoEntry, true)}
            {(filter === 'all' ? videoItems.slice(0, 6) : videoItems.slice(0, videoLimit))
              .filter(({ media }) => media.url !== activeVideoEntry?.media.url)
              .map(entry => renderVideoCard(entry, false))}
          </ul>

          {filter === 'video' && videoItems.length > videoLimit && (
            <div className="flex justify-center pt-1">
              <button type="button" className="choice-pill" onClick={() => setVideoLimit(n => n + 12)}>
                {copy.showMore} ({videoItems.length - videoLimit})
              </button>
            </div>
          )}
        </section>
      )}

      {showAudio && (
        <section aria-labelledby="media-audio-heading" className="screen-entry space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <h2 id="media-audio-heading" className="text-xl font-bold tracking-tight text-[var(--ink)]">
              {t('mediaAudioSection')}
            </h2>
            {filter === 'all' && audioItems.length > 4 && (
              <button
                type="button"
                className="choice-pill inline-flex items-center gap-1"
                onClick={() => {
                  setFilter('audio');
                  setPlayingUrl(undefined);
                }}
              >
                {t('mediaAllAudio')}
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            )}
          </div>

          <ul className="grid gap-3.5 md:grid-cols-2">
            {(filter === 'all' ? audioItems.slice(0, 4) : audioItems.slice(0, audioLimit)).map(renderAudioCard)}
          </ul>

          {filter === 'audio' && audioItems.length > audioLimit && (
            <div className="flex justify-center pt-1">
              <button type="button" className="choice-pill" onClick={() => setAudioLimit(n => n + 12)}>
                {copy.showMore} ({audioItems.length - audioLimit})
              </button>
            </div>
          )}
        </section>
      )}

      {otherCountryMediaCount > 0 && filter !== 'clips' && filter !== 'radio' && !hasSearchQuery && (
        <details data-testid="more-other-countries" className="cluster-disclosure settings-group overflow-hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 text-sm font-semibold text-[var(--ink)] select-none hover:bg-[var(--control)]/40">
            <span className="flex items-center gap-2 min-w-0">
              <Globe size={15} className="shrink-0 text-[var(--muted)]" aria-hidden="true" />
              <span className="truncate">{t('moreOtherCountries')}</span>
              <span className="shrink-0 text-xs font-medium text-[var(--muted)] tabular-nums">({otherCountryMediaCount})</span>
            </span>
            <ChevronDown size={16} className="shrink-0 text-[var(--muted)]" aria-hidden="true" />
          </summary>
          <div className="space-y-5 border-t border-[var(--line)] p-4">
            <p className="text-xs text-[var(--muted)]">{t('moreOtherCountriesHint')}</p>
            {visibleOtherCountryVideos.length > 0 && (
              <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {visibleOtherCountryVideos.slice(0, 6).map(entry => renderVideoCard(entry, false))}
              </ul>
            )}
            {visibleOtherCountryAudio.length > 0 && (
              <ul className="grid gap-3.5 md:grid-cols-2">
                {visibleOtherCountryAudio.slice(0, 6).map(renderAudioCard)}
              </ul>
            )}
          </div>
        </details>
      )}

      {hasAnyMedia && filter !== 'clips' && filter !== 'radio' && !hasSearchQuery && (discoverChannels.length > 0 || contextualPacks.length > 0) && (
        <section aria-labelledby="media-discover-channels-heading" className="space-y-4 border-t border-[var(--line)] pt-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="media-discover-channels-heading" className="text-lg font-bold tracking-tight text-[var(--ink)]">
                {copy.discoverChannels}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--muted)]">{copy.discoverChannelsHint}</p>
            </div>
            <button
              type="button"
              onClick={onSources}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-0.5 text-xs font-semibold text-[var(--muted)] transition-colors hover:text-[var(--ink)]"
            >
              {t('discoverAllSources')}
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {renderStarterPackGrid(contextualPacks)}

          {onToggleSubscribe && discoverChannels.length > 0 && (
            <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-2 lg:grid-cols-3">
              {discoverChannels.map(src => {
                const regionBadge = formatRegionBadge(src.region);
                return (
                  <div
                    key={src.id}
                    className="source-card flex w-[230px] shrink-0 sm:w-auto items-center justify-between gap-3 rounded-[var(--card-radius)] border p-3"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <SourceIcon source={src} size="h-9 w-9" rounded="rounded-full" />
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-bold text-[var(--ink)]">{src.name}</h3>
                        <p className="truncate text-[11px] font-medium text-[var(--muted)]">
                          {regionBadge ? `${regionBadge} · ` : ''}{categoryLabel(src.category)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleSubscribe(src.id)}
                      aria-label={src.subscribed ? `${src.name}: ${t('discoverFollowing')}` : `${src.name}: ${t('discoverFollow')}`}
                      aria-pressed={src.subscribed}
                      data-active={src.subscribed || undefined}
                      className="source-toggle-btn reaction-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                    >
                      {src.subscribed ? (
                        <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                      ) : (
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </section>
  );
}
