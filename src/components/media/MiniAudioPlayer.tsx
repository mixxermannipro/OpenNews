import { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Headphones,
  ListMusic,
  Moon,
  Pause,
  Play,
  Radio,
  RotateCcw,
  RotateCw,
  SkipForward,
  Trash2,
  X,
} from 'lucide-react';
import { useAudioPlayback } from '../../hooks/useAudioPlayback';
import { isSafeHttpUrl } from '../../lib/api/publicHttpUrl';
import { formatAudioClock, type ActiveAudioTrack } from '../../lib/audio/audioTypes';
import { useI18n } from '../../lib/i18n/i18n';
import { getMediaCopy } from '../../lib/i18n/mediaCopy';
import { triggerHaptic } from '../../lib/platform/haptics';
import { safeHref } from '../../lib/reader/contentIdentity';
import type { AppLanguage, NewsArticle } from '../../types/news';
import { ArticleImage } from '../home/ArticleImage';

export { formatAudioClock, type ActiveAudioTrack };

interface PodcastChapter {
  startTime: number;
  title: string;
}

const CHAPTERS_LABEL: Record<AppLanguage, string> = {
  de: 'Kapitel',
  en: 'Chapters',
  fr: 'Chapitres',
  es: 'Capítulos',
  it: 'Capitoli',
  pt: 'Capítulos',
};

function getSafeChaptersUrl(url: string | undefined): string | null {
  if (!url || !isSafeHttpUrl(url)) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}

function parseChaptersPayload(payload: unknown): PodcastChapter[] {
  if (!payload || typeof payload !== 'object') return [];
  const raw = (payload as { chapters?: unknown }).chapters;
  if (!Array.isArray(raw)) return [];
  const parsed: PodcastChapter[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as { startTime?: unknown; title?: unknown; toc?: unknown };
    if (item.toc === false) continue;
    if (typeof item.startTime !== 'number' || !Number.isFinite(item.startTime) || item.startTime < 0) continue;
    if (typeof item.title !== 'string') continue;
    const title = item.title.trim();
    if (!title) continue;
    parsed.push({ startTime: item.startTime, title });
    if (parsed.length >= 200) break;
  }
  return parsed.sort((a, b) => a.startTime - b.startTime);
}

export function MiniAudioPlayer({
  track,
  initialSeconds = 0,
  background,
  togglePlaySignal = 0,
  nextTrack,
  queue = [],
  onNextTrack,
  onPlayQueuedTrack,
  onRemoveQueuedTrack,
  onClearQueue,
  onSavePosition,
  onEngaged,
  onOpenArticle,
  onClose,
}: {
  track: ActiveAudioTrack;
  initialSeconds?: number;
  background: boolean;
  togglePlaySignal?: number;
  nextTrack?: ActiveAudioTrack;
  queue?: ActiveAudioTrack[];
  onNextTrack?: () => void;
  onPlayQueuedTrack?: (index: number) => void;
  onRemoveQueuedTrack?: (index: number) => void;
  onClearQueue?: () => void;
  onSavePosition: (url: string, seconds: number, duration: number) => void;
  onEngaged: (article: NewsArticle, seconds: number) => void;
  onOpenArticle: (article: NewsArticle) => void;
  onClose: () => void;
}) {
  const { lang, t } = useI18n();
  const copy = getMediaCopy(lang);
  const [expanded, setExpanded] = useState(false);
  const [chapters, setChapters] = useState<PodcastChapter[]>([]);

  const chaptersUrl = track.isLive ? null : getSafeChaptersUrl(track.article.chapters?.url);

  useEffect(() => {
    if (!chaptersUrl) {
      setChapters([]);
      return;
    }
    const controller = new AbortController();
    setChapters([]);
    void fetch(chaptersUrl, { signal: controller.signal, credentials: 'omit' })
      .then(async response => {
        if (!response.ok) return [];
        return parseChaptersPayload(await response.json());
      })
      .then(nextChapters => {
        if (!controller.signal.aborted) setChapters(nextChapters);
      })
      .catch(() => {
        if (!controller.signal.aborted) setChapters([]);
      });
    return () => controller.abort();
  }, [chaptersUrl]);

  const {
    nativeMode,
    audioRef,
    isLive,
    playing,
    buffering,
    audioError,
    currentTime,
    duration,
    speed,
    progress,
    sleepChoice,
    sleepRemainingMin,
    togglePlay,
    retryLiveStream,
    seekBy,
    seekTo,
    cycleSpeed,
    cycleSleepTimer,
    closePlayback,
  } = useAudioPlayback({
    track,
    initialSeconds,
    background,
    togglePlaySignal,
    liveBadge: copy.liveBadge,
    nextTrack,
    onNextTrack,
    onSavePosition,
    onEngaged,
    onClose,
  });

  const sleepBadge =
    typeof sleepChoice === 'number'
      ? copy.sleepRemaining(sleepRemainingMin ?? sleepChoice)
      : sleepChoice === 'end-of-episode'
        ? copy.sleepEndOfEpisode
        : '';

  const externalHref = safeHref(track.article.linkIsFeed ? track.media.url : track.article.link) ?? safeHref(track.media.url);

  const activeChapterIndex = !isLive && chapters.length > 0
    ? chapters.reduce((acc, chapter, idx) => (currentTime >= chapter.startTime ? idx : acc), 0)
    : -1;

  return (
    <aside aria-label={t('mediaNowPlaying')} className={`mini-audio-player${expanded && !isLive ? ' mini-audio-player--expanded' : ''}`}>
      {!nativeMode && (
        <audio
          ref={audioRef}
          src={track.media.url}
          preload={isLive ? 'none' : 'metadata'}
          playsInline
        />
      )}

      {expanded && !isLive && (
        <div className="max-h-[42vh] space-y-3 overflow-y-auto border-b border-[var(--line)] px-3.5 py-3 text-xs">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold uppercase tracking-wider text-[11px] text-[var(--muted)]">
                {t('miniPlayerShownotes')}
              </span>
              <button
                type="button"
                onClick={() => onOpenArticle(track.article)}
                className="font-semibold text-[var(--accent)] hover:underline"
              >
                {t('openArticle')}
              </button>
            </div>
            {(track.article.summary || track.article.paragraphs[0]) && (
              <p className="leading-relaxed text-[var(--ink)]">
                {track.article.summary || track.article.paragraphs[0]}
              </p>
            )}
          </div>

          <div className="space-y-2 border-t border-[var(--line)] pt-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-bold text-[var(--ink)] tabular-nums">
                <ListMusic size={14} aria-hidden="true" />
                {t('miniPlayerQueueTitle', { count: queue.length })}
              </span>
              {queue.length > 0 && onClearQueue && (
                <button
                  type="button"
                  onClick={onClearQueue}
                  className="text-[11px] font-semibold text-[var(--muted)] hover:text-rose-500"
                >
                  {t('miniPlayerClearQueue')}
                </button>
              )}
            </div>
            {queue.length === 0 ? (
              <p className="text-[var(--muted)]">{t('miniPlayerQueueEmpty')}</p>
            ) : (
              <ul className="divide-y divide-[var(--line)]">
                {queue.map((item, idx) => (
                  <li key={`${item.media.url}-${idx}`} className="flex items-center justify-between gap-2 py-1.5">
                    <button
                      type="button"
                      onClick={() => onPlayQueuedTrack?.(idx)}
                      className="min-w-0 flex-1 text-left transition-colors hover:text-[var(--accent)]"
                    >
                      <p className="truncate font-semibold text-[var(--ink)]">{item.article.title}</p>
                      <p className="truncate text-[11px] text-[var(--muted)]">{item.article.sourceName}</p>
                    </button>
                    {onRemoveQueuedTrack && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('selection');
                          onRemoveQueuedTrack(idx);
                        }}
                        aria-label={`${item.article.title}: ${t('sourcesDelete')}`}
                        className="tactile-press grid h-11 w-11 shrink-0 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      <div className="px-3.5 pt-3 pb-2.5 space-y-2">
        <div className="flex items-center gap-3">
          {isLive && track.radioStation ? (
            <div
              className="relative grid h-11 w-11 shrink-0 place-items-center rounded-xl text-xs font-extrabold tracking-tight text-white shadow-sm"
              style={{ backgroundColor: track.radioStation.accentColor }}
              aria-hidden="true"
            >
              {track.radioStation.shortCode}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenArticle(track.article)}
              className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-slate-900 text-white"
              aria-label={`${t('openArticle')}: ${track.article.title}`}
            >
              {track.article.imageUrl ? (
                <ArticleImage
                  src={track.article.imageUrl}
                  alt=""
                  sourceShortCode={track.article.sourceShortCode}
                  sourceColor={track.article.sourceColor}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="grid h-full w-full place-items-center">
                  <Headphones size={18} aria-hidden="true" />
                </span>
              )}
            </button>
          )}

          {isLive ? (
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-extrabold tracking-wider text-white">
                  <span className={`h-1.5 w-1.5 rounded-full bg-white ${playing ? 'animate-pulse motion-reduce:animate-none' : ''}`} aria-hidden="true" />
                  {copy.liveBadge}
                </span>
                <p className="truncate text-[13.5px] font-bold leading-snug text-[var(--ink)]">
                  {track.article.title}
                </p>
              </div>
              <p className="mt-0.5 truncate text-[11.5px] font-medium text-[var(--muted)]">
                {buffering ? copy.radioConnecting : playing ? copy.radioPlaying : copy.radioPaused}
                {track.radioStation?.region ? ` · ${track.radioStation.region}` : ''}
              </p>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenArticle(track.article)}
              className="min-w-0 flex-1 text-left"
            >
              <p className="truncate text-[13.5px] font-bold leading-snug text-[var(--ink)]">
                {track.article.title}
              </p>
              <p className="mt-0.5 truncate text-[11.5px] font-medium text-[var(--muted)]">
                {track.article.sourceName}
              </p>
            </button>
          )}

          <div className="mini-player-transport flex shrink-0 items-center gap-0.5">
            {!isLive && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  seekBy(-15);
                }}
                aria-label={t('mediaAudioBack15')}
                className="tactile-press grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
              >
                <RotateCcw size={15} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('toggle');
                togglePlay();
              }}
              aria-label={playing ? t('mediaClipsPause') : t('mediaClipsPlay')}
              className="tactile-press grid h-11 w-11 place-items-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)] shadow-sm"
            >
              {playing ? (
                <Pause size={16} fill="currentColor" aria-hidden="true" />
              ) : (
                <Play size={16} fill="currentColor" className="translate-x-0.5" aria-hidden="true" />
              )}
            </button>
            {!isLive && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  seekBy(30);
                }}
                aria-label={t('mediaAudioForward30')}
                className="tactile-press grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
              >
                <RotateCw size={15} aria-hidden="true" />
              </button>
            )}
            {!isLive && nextTrack && onNextTrack && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  onNextTrack();
                }}
                title={`${copy.nextEpisode}: ${nextTrack.article.title}`}
                aria-label={`${copy.nextEpisode}: ${nextTrack.article.title}`}
                className="tactile-press grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
              >
                <SkipForward size={15} aria-hidden="true" />
              </button>
            )}
            {!isLive && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  cycleSpeed();
                }}
                aria-label={t('mediaAudioSpeed')}
                className="tactile-press grid h-11 min-w-[2.75rem] place-items-center rounded-full px-1.5 text-[11px] font-bold tabular-nums text-[var(--ink)] hover:bg-[var(--control)]"
              >
                {speed}×
              </button>
            )}
            {isLive && externalHref && (
              <a
                href={externalHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={copy.openOriginal}
                className="tactile-press grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
              >
                <Radio size={15} aria-hidden="true" />
              </a>
            )}
            <button
              type="button"
              onClick={cycleSleepTimer}
              aria-label={copy.sleepTimer}
              title={sleepBadge ? `${copy.sleepTimer}: ${sleepBadge}` : copy.sleepTimer}
              className={`tactile-press inline-flex h-11 min-w-[2.75rem] items-center justify-center gap-1 rounded-full px-2 text-[11px] font-bold ${
                sleepChoice
                  ? 'bg-[var(--accent)]/15 text-[var(--accent)]'
                  : 'text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]'
              }`}
            >
              <Moon size={14} aria-hidden="true" />
              {sleepBadge && <span className="tabular-nums">{sleepBadge}</span>}
            </button>
            {!isLive && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('toggle');
                  setExpanded(prev => !prev);
                }}
                aria-expanded={expanded}
                aria-label={t('miniPlayerExpand')}
                title={t('miniPlayerExpand')}
                className={`tactile-press inline-flex h-11 min-w-[2.75rem] items-center justify-center gap-1 rounded-full px-2 text-[11px] font-bold ${
                  expanded
                    ? 'bg-[var(--accent)]/15 text-[var(--accent)]'
                    : 'text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]'
                }`}
              >
                {expanded ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronUp size={14} aria-hidden="true" />}
                {queue.length > 0 && <span className="tabular-nums">{queue.length}</span>}
              </button>
            )}
            <button
              type="button"
              onClick={closePlayback}
              aria-label={t('miniPlayerClose')}
              className="tactile-press grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        {!isLive && chapters.length > 0 && (
          <div
            role="group"
            aria-label={CHAPTERS_LABEL[lang]}
            data-testid="mini-player-chapters"
            className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pt-0.5"
          >
            {chapters.map((chapter, idx) => {
              const active = idx === activeChapterIndex;
              return (
                <button
                  key={`${chapter.startTime}-${idx}`}
                  type="button"
                  data-testid="mini-player-chapter-btn"
                  aria-current={active ? 'true' : undefined}
                  onClick={() => {
                    triggerHaptic('selection');
                    seekTo(chapter.startTime);
                  }}
                  className={`tactile-press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold transition-colors ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent)]/12 text-[var(--accent)]'
                      : 'border-[var(--line)] bg-[var(--control)]/60 text-[var(--ink)] hover:bg-[var(--control)]'
                  }`}
                >
                  <span className="tabular-nums opacity-75">{formatAudioClock(chapter.startTime)}</span>
                  <span className="max-w-[14rem] truncate">{chapter.title}</span>
                </button>
              );
            })}
          </div>
        )}

        {audioError ? (
          <div className="flex items-center justify-between gap-2 text-xs text-[var(--muted)]">
            <span className="truncate">{copy.audioLoadError}</span>
            <div className="flex shrink-0 items-center gap-2">
              {isLive && (
                <button
                  type="button"
                  onClick={retryLiveStream}
                  className="font-semibold text-[var(--accent)] hover:underline"
                >
                  {copy.radioRetry}
                </button>
              )}
              {externalHref && (
                <a
                  href={externalHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[var(--accent)] hover:underline"
                >
                  {copy.openOriginal}
                  <ExternalLink size={12} aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        ) : !isLive ? (
          <div className="flex items-center gap-2.5">
            <span className="w-10 shrink-0 text-right text-[11px] font-medium text-[var(--muted)] tabular-nums">
              {formatAudioClock(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={duration > 0 ? Math.floor(duration) : 100}
              step={1}
              value={duration > 0 ? Math.min(Math.floor(currentTime), Math.floor(duration)) : 0}
              disabled={duration <= 0}
              aria-label={copy.seekLabel}
              onChange={e => seekTo(Number(e.target.value))}
              className="audio-scrubber min-w-0 flex-1"
              style={{ '--audio-progress': `${progress}%` } as React.CSSProperties}
            />
            <span className="w-10 shrink-0 text-[11px] font-medium text-[var(--muted)] tabular-nums">
              {duration > 0 ? formatAudioClock(duration) : '—'}
            </span>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
