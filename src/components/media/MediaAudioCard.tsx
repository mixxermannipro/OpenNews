import { Bookmark, FileText, Headphones, Heart, Play, Share2 } from 'lucide-react';
import { formatAudioClock } from '../../lib/audio/audioTypes';
import { useI18n } from '../../lib/i18n/i18n';
import type { MediaExtraCopy } from '../../lib/i18n/mediaCopy';
import type { PlayableMedia } from '../../lib/reader/articleMedia';
import type { AudioPositionEntry } from '../../lib/reader/readerExtras';
import { formatDurationLabel, type MediaEntry } from '../../lib/search/clipsEngine';
import type { NewsArticle } from '../../types/news';
import { ArticleImage } from '../home/ArticleImage';
import { MediaPlayer } from './MediaPlayer';

function cleanSummaryPreview(article: NewsArticle): string {
  const raw = (article.summary || '').replace(/\s+/g, ' ').trim();
  if (!raw || raw.length < 18) return '';
  if (raw.toLowerCase() === article.title.trim().toLowerCase()) return '';
  return raw;
}

export function MediaAudioCard({
  entry,
  activeAudioUrl,
  playingUrl,
  hasPersistentPlayer,
  savedPos,
  isLiked,
  isSaved,
  background,
  copy,
  onPlayAudioWithQueue,
  onArticle,
  onLike,
  onSave,
  onShare,
  onEngaged,
}: {
  entry: MediaEntry;
  activeAudioUrl?: string;
  playingUrl?: string;
  hasPersistentPlayer: boolean;
  savedPos?: AudioPositionEntry;
  isLiked: boolean;
  isSaved: boolean;
  background: boolean;
  copy: MediaExtraCopy;
  onPlayAudioWithQueue: (article: NewsArticle, media: PlayableMedia) => void;
  onArticle: (article: NewsArticle) => void;
  onLike: (article: NewsArticle) => void;
  onSave: (article: NewsArticle) => void;
  onShare: (article: NewsArticle, url: string) => void;
  onEngaged: (article: NewsArticle, seconds: number) => void;
}) {
  const { t, formatRelative } = useI18n();
  const { article, media } = entry;
  const isPlayingPersistent = activeAudioUrl === media.url;
  const isPlayingInline = !hasPersistentPlayer && playingUrl === media.url;
  const isPlaying = isPlayingPersistent || isPlayingInline;
  const artwork = article.imageUrl;
  const totalDuration = media.durationSec ?? article.durationSec ?? (savedPos?.duration || undefined);
  const durationText = formatDurationLabel(totalDuration);
  const summaryText = cleanSummaryPreview(article);
  const hasProgress = Boolean(savedPos && savedPos.seconds >= 10);
  const progressPct = hasProgress && totalDuration && totalDuration > 0
    ? Math.min(100, Math.round((savedPos!.seconds / totalDuration) * 100))
    : 0;

  return (
    <li
      data-media-url={media.url}
      className={`settings-group media-audio-card flex flex-col justify-between overflow-hidden p-3.5 transition-colors ${
        isPlaying ? 'ring-1 ring-[var(--accent)]/45' : ''
      }`}
    >
      <div className="flex items-start gap-3.5">
        <button
          type="button"
          aria-label={article.title}
          onClick={() => onPlayAudioWithQueue(article, media)}
          className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-slate-900 text-white shadow-sm transition-transform active:scale-95"
        >
          {artwork ? (
            <ArticleImage
              src={artwork}
              alt=""
              sourceShortCode={article.sourceShortCode}
              sourceColor={article.sourceColor}
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <span className="grid h-full w-full place-items-center">
              <Headphones size={26} aria-hidden="true" />
            </span>
          )}
          <span className="absolute inset-0 grid place-items-center bg-black/30 transition-colors hover:bg-black/40">
            {isPlaying ? (
              <span className="media-eq" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
            ) : (
              <span className="grid size-10 place-items-center rounded-full bg-black/70 backdrop-blur-sm">
                <Play size={17} fill="currentColor" className="translate-x-0.5" aria-hidden="true" />
              </span>
            )}
          </span>
        </button>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
            <span className="truncate font-semibold text-[var(--ink)]/85">{article.sourceName}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0 tabular-nums">{formatRelative(article.publishedAt)}</span>
            {durationText && (
              <>
                <span aria-hidden="true">·</span>
                <span className="shrink-0 font-semibold text-[var(--ink)]/75 tabular-nums">{durationText}</span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => onArticle(article)}
            className="block text-left text-[15px] font-bold leading-snug text-[var(--ink)] line-clamp-2 [overflow-wrap:anywhere] hover:text-[var(--accent)]"
          >
            {article.title}
          </button>
          {summaryText && (
            <p className="text-xs leading-relaxed text-[var(--muted)] line-clamp-2">{summaryText}</p>
          )}
          {hasProgress && !isPlaying && (
            <div className="pt-1 space-y-1">
              <p className="text-[11px] font-semibold text-[var(--accent)] tabular-nums">
                {t('miniPlayerResume', { time: formatAudioClock(savedPos!.seconds) })}
              </p>
              {progressPct > 0 && (
                <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--control)]">
                  <div className="h-full bg-[var(--accent)]" style={{ width: `${progressPct}%` }} />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[var(--line)]/70 pt-1.5">
        <button
          type="button"
          onClick={() => onPlayAudioWithQueue(article, media)}
          className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition hover:bg-[var(--control)] ${
            isPlaying ? 'text-[var(--accent)]' : 'text-[var(--ink)]'
          }`}
        >
          <Headphones size={14} aria-hidden="true" />
          <span>{isPlaying ? t('mediaNowPlaying') : hasProgress ? copy.resumeEpisode : t('readerListenInApp')}</span>
        </button>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            aria-label={t('openArticle')}
            onClick={() => onArticle(article)}
            className="grid h-9 w-9 place-items-center rounded-full text-[var(--muted)] transition hover:bg-[var(--control)] hover:text-[var(--ink)]"
          >
            <FileText size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={isLiked ? t('unlike') : t('like')}
            aria-pressed={isLiked}
            onClick={() => onLike(article)}
            className={`grid h-9 w-9 place-items-center rounded-full transition hover:bg-[var(--control)] ${
              isLiked ? 'text-[var(--accent)]' : 'text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            <Heart size={15} fill={isLiked ? 'currentColor' : 'none'} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={isSaved ? t('unbookmark') : t('bookmark')}
            aria-pressed={isSaved}
            onClick={() => onSave(article)}
            className={`grid h-9 w-9 place-items-center rounded-full transition hover:bg-[var(--control)] ${
              isSaved ? 'text-[var(--accent)]' : 'text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            <Bookmark size={15} fill={isSaved ? 'currentColor' : 'none'} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={t('share')}
            onClick={() => onShare(article, media.url)}
            className="grid h-9 w-9 place-items-center rounded-full text-[var(--muted)] transition hover:bg-[var(--control)] hover:text-[var(--ink)]"
          >
            <Share2 size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      {isPlayingInline && (
        <div className="mt-3 border-t border-[var(--line)] pt-3">
          <MediaPlayer
            media={media}
            title={article.title}
            background={background}
            autoPlay
            onEngaged={seconds => onEngaged(article, seconds)}
          />
        </div>
      )}
    </li>
  );
}
