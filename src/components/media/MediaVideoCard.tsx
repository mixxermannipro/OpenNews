import { Bookmark, ExternalLink, FileText, Heart, Play, Share2, Video, X } from 'lucide-react';
import { claimAudioChannel, releaseAudioChannel } from '../../lib/audio/audioCoordinator';
import { useI18n } from '../../lib/i18n/i18n';
import type { MediaExtraCopy } from '../../lib/i18n/mediaCopy';
import { safeHref } from '../../lib/reader/contentIdentity';
import { formatDurationLabel, type MediaEntry } from '../../lib/search/clipsEngine';
import type { NewsArticle } from '../../types/news';
import { ArticleImage } from '../home/ArticleImage';
import { SourceIcon } from '../sources/SourceIcon';
import { MediaPlayer } from './MediaPlayer';

function cleanSummaryPreview(article: NewsArticle): string {
  const raw = (article.summary || '').replace(/\s+/g, ' ').trim();
  if (!raw || raw.length < 18) return '';
  if (raw.toLowerCase() === article.title.trim().toLowerCase()) return '';
  return raw;
}

export function MediaVideoCard({
  entry,
  featured = false,
  isPlaying,
  isLiked,
  isSaved,
  background,
  copy,
  onPlayUrl,
  onStopUrl,
  onArticle,
  onLike,
  onSave,
  onShare,
  onEngaged,
}: {
  entry: MediaEntry;
  featured?: boolean;
  isPlaying: boolean;
  isLiked: boolean;
  isSaved: boolean;
  background: boolean;
  copy: MediaExtraCopy;
  onPlayUrl: (url: string) => void;
  onStopUrl: () => void;
  onArticle: (article: NewsArticle) => void;
  onLike: (article: NewsArticle) => void;
  onSave: (article: NewsArticle) => void;
  onShare: (article: NewsArticle, url: string) => void;
  onEngaged: (article: NewsArticle, seconds: number) => void;
}) {
  const { t, formatRelative } = useI18n();
  const { article, media } = entry;
  const artwork = article.imageUrl;
  const durationText = formatDurationLabel(media.durationSec ?? article.durationSec);
  const summaryText = featured ? cleanSummaryPreview(article) : '';

  return (
    <li
      data-media-url={media.url}
      className={`media-video-card group flex flex-col overflow-hidden ${
        featured ? 'sm:col-span-2 lg:col-span-3 rounded-[var(--card-radius)] border border-[var(--line)] bg-[var(--panel)] p-3 sm:p-4' : ''
      }`}
    >
      {featured && isPlaying && (
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--accent)]">
            <span className="h-2 w-2 rounded-full bg-[var(--accent)]" aria-hidden="true" />
            {t('mediaNowPlaying')}
          </span>
          <button
            type="button"
            onClick={() => {
              releaseAudioChannel('video-clips');
              onStopUrl();
            }}
            aria-label={copy.closePlayer}
            className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-xs font-semibold text-[var(--muted)] transition hover:bg-[var(--control)] hover:text-[var(--ink)]"
          >
            <X size={15} aria-hidden="true" />
            <span>{t('close')}</span>
          </button>
        </div>
      )}

      <div className="relative aspect-video overflow-hidden rounded-[var(--card-radius)] bg-black">
        {isPlaying ? (
          <MediaPlayer
            media={media}
            title={article.title}
            poster={artwork}
            background={background}
            autoPlay
            onEngaged={seconds => onEngaged(article, seconds)}
          />
        ) : (
          <button
            type="button"
            aria-label={article.title}
            onClick={() => {
              claimAudioChannel('video-clips', onStopUrl);
              onPlayUrl(media.url);
            }}
            className="relative block h-full w-full text-white"
          >
            {artwork ? (
              <ArticleImage
                src={artwork}
                alt=""
                sourceShortCode={article.sourceShortCode}
                sourceColor={article.sourceColor}
                className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
              />
            ) : (
              <span className="grid h-full w-full place-items-center bg-slate-900">
                <Video size={40} className="text-white/60" aria-hidden="true" />
              </span>
            )}
            <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
            <span className="pointer-events-none absolute inset-0 grid place-items-center">
              <span className="grid size-13 place-items-center rounded-full border border-white/25 bg-black/65 backdrop-blur-md transition-transform duration-200 group-hover:scale-105 group-active:scale-95">
                <Play size={22} fill="currentColor" className="translate-x-0.5" aria-hidden="true" />
              </span>
            </span>
            {durationText && (
              <span className="pointer-events-none absolute right-2.5 bottom-2.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[11px] font-semibold tracking-tight text-white tabular-nums backdrop-blur-xs">
                {durationText}
              </span>
            )}
          </button>
        )}
      </div>

      <div className="mt-3 flex flex-1 flex-col justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <div className="shrink-0 pt-0.5">
            <SourceIcon
              source={{ id: article.sourceId, shortCode: article.sourceShortCode, accentColor: article.sourceColor }}
              size="h-8 w-8"
              rounded="rounded-full"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <button
              type="button"
              onClick={() => onArticle(article)}
              className={`block text-left font-bold leading-snug text-[var(--ink)] transition-colors hover:text-[var(--accent)] [overflow-wrap:anywhere] ${
                featured ? 'text-base sm:text-lg' : 'text-[15px] line-clamp-2'
              }`}
            >
              {article.title}
            </button>
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[var(--muted)]">
              <span className="truncate font-medium text-[var(--ink)]/80">{article.sourceName}</span>
              <span aria-hidden="true">·</span>
              <span className="shrink-0 tabular-nums">{formatRelative(article.publishedAt)}</span>
              {isPlaying && media.type === 'youtube' && safeHref(article.link) && (
                <>
                  <span aria-hidden="true">·</span>
                  <a
                    href={safeHref(article.link)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium underline hover:text-[var(--ink)]"
                  >
                    {t('mediaWatchYoutube')}
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </>
              )}
            </div>
            {summaryText && (
              <p className="pt-1 text-sm leading-relaxed text-[var(--muted)] line-clamp-3">{summaryText}</p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[var(--line)]/70 pt-1.5">
          <button
            type="button"
            onClick={() => onArticle(article)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-[var(--muted)] transition hover:bg-[var(--control)] hover:text-[var(--ink)]"
          >
            <FileText size={14} aria-hidden="true" />
            <span>{t('mediaClipsArticle')}</span>
          </button>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              aria-label={isLiked ? t('unlike') : t('like')}
              aria-pressed={isLiked}
              onClick={() => onLike(article)}
              className={`grid h-9 w-9 place-items-center rounded-full transition hover:bg-[var(--control)] ${
                isLiked ? 'text-[var(--accent)]' : 'text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              <Heart size={16} fill={isLiked ? 'currentColor' : 'none'} aria-hidden="true" />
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
              <Bookmark size={16} fill={isSaved ? 'currentColor' : 'none'} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={t('share')}
              onClick={() => onShare(article, media.url)}
              className="grid h-9 w-9 place-items-center rounded-full text-[var(--muted)] transition hover:bg-[var(--control)] hover:text-[var(--ink)]"
            >
              <Share2 size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </li>
  );
}
