import {
  Bookmark,
  ChevronUp,
  ExternalLink,
  FileText,
  Heart,
  Play,
  Repeat,
  Share2,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useI18n } from '../../lib/i18n/i18n';
import { safeHref } from '../../lib/reader/contentIdentity';
import type { MediaEntry } from '../../lib/search/clipsEngine';
import type { NewsArticle } from '../../types/news';
import { ArticleImage } from '../home/ArticleImage';
import { SourceIcon } from '../sources/SourceIcon';
import { MediaPlayer } from './MediaPlayer';

export interface HeartBurst {
  id: number;
  x: number;
  y: number;
}

export function ClipsSlide({
  entry,
  idx,
  renderState,
  isLiked,
  isSaved,
  isExpanded,
  muted,
  autoAdvance,
  progress,
  bursts,
  showHint,
  hasMultipleItems,
  hasNextItem,
  onToggleMute,
  onToggleAutoAdvance,
  onTriggerHeartBurst,
  onProgress,
  onClipEnded,
  onEngaged,
  onToggleExpand,
  onLike,
  onSave,
  onOpenArticle,
  onShare,
}: {
  entry: MediaEntry;
  idx: number;
  renderState: 'active' | 'nearby' | 'idle';
  isLiked: boolean;
  isSaved: boolean;
  isExpanded: boolean;
  muted: boolean;
  autoAdvance: boolean;
  progress: number;
  bursts: readonly HeartBurst[];
  showHint: boolean;
  hasMultipleItems: boolean;
  hasNextItem: boolean;
  onToggleMute: () => void;
  onToggleAutoAdvance: () => void;
  onTriggerHeartBurst: (article: NewsArticle, coords: { x: number; y: number }) => void;
  onProgress: (value: number) => void;
  onClipEnded: () => void;
  onEngaged: (article: NewsArticle, seconds: number) => void;
  onToggleExpand: (articleId: string) => void;
  onLike: (article: NewsArticle) => void;
  onSave: (article: NewsArticle) => void;
  onOpenArticle: (article: NewsArticle) => void;
  onShare: (article: NewsArticle, mediaUrl: string) => void;
}) {
  const { t, formatRelative } = useI18n();
  const { article, media } = entry;
  const isActive = renderState === 'active';
  const isYouTube = media.type === 'youtube';

  return (
    <li
      data-clip-index={idx}
      data-media-url={media.url}
      className={`relative flex h-dvh w-full snap-start snap-always items-center justify-center md:pt-16 md:pb-5 ${isActive ? '' : 'clips-slide-item'}`}
    >
      <div className="relative flex h-full w-full items-center justify-center md:h-auto md:w-auto md:items-end md:gap-4">
        <div
          className={`clips-stage relative h-full w-full overflow-hidden bg-black md:aspect-[9/16] md:h-[min(calc(100dvh-5.5rem),50rem)] md:w-auto md:rounded-[28px] md:border md:border-white/15 md:shadow-2xl ${isYouTube ? 'md:min-w-[calc(200px_+_2px)]' : ''}`}
        >
          <div
            className={
              isYouTube && isActive
                ? 'absolute inset-x-0 top-[calc(4rem+env(safe-area-inset-top))] bottom-[calc(9.5rem+env(safe-area-inset-bottom))] bg-black md:top-0 md:bottom-[clamp(0px,calc(100%_-_200px),9rem)]'
                : 'absolute inset-0 bg-black'
            }
          >
            {isActive ? (
              <MediaPlayer
                media={media}
                title={article.title}
                poster={article.imageUrl}
                background={false}
                clip
                autoPlay
                muted={muted}
                autoAdvance={autoAdvance}
                onToggleMute={onToggleMute}
                onDoubleTapLike={coords => onTriggerHeartBurst(article, coords)}
                onProgress={onProgress}
                onClipEnded={() => { if (hasNextItem) onClipEnded(); }}
                onEngaged={seconds => onEngaged(article, seconds)}
              />
            ) : (
              <div className="relative h-full w-full bg-black">
                {renderState === 'nearby' && article.imageUrl && (
                  <ArticleImage
                    src={article.imageUrl}
                    alt=""
                    sourceShortCode={article.sourceShortCode}
                    sourceColor={article.sourceColor}
                    className="h-full w-full object-cover opacity-85"
                  />
                )}
                <div className="absolute inset-0 grid place-items-center">
                  <span className="grid size-14 place-items-center rounded-full bg-black/55 backdrop-blur-sm">
                    <Play className="h-6 w-6 translate-x-0.5 text-white" fill="currentColor" aria-hidden="true" />
                  </span>
                </div>
              </div>
            )}
          </div>

          {isActive &&
            bursts.map(burst => (
              <span
                key={burst.id}
                aria-hidden="true"
                className="clips-heart-burst pointer-events-none absolute z-30"
                style={{ left: burst.x, top: burst.y }}
              >
                <Heart className="h-20 w-20 fill-rose-500 text-rose-500 drop-shadow-lg" />
              </span>
            ))}

          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black via-black/75 to-transparent px-4 pt-14 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pr-20 md:pr-4 [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
            <div className="flex items-center gap-2 text-xs text-white/80">
              <span className="font-semibold text-white">{article.sourceName}</span>
              <span aria-hidden="true">·</span>
              <span>{formatRelative(article.publishedAt)}</span>
            </div>

            <button
              type="button"
              onClick={() => onOpenArticle(article)}
              className={`mt-1 block text-left text-[15px] font-bold leading-snug text-white [overflow-wrap:anywhere] ${
                isExpanded ? '' : 'line-clamp-2'
              }`}
            >
              {article.title}
            </button>

            {article.summary && article.summary.trim() !== article.title.trim() && (
              <div className="mt-1">
                {isExpanded && (
                  <p className="text-xs leading-relaxed text-white/80 line-clamp-4">{article.summary}</p>
                )}
                <button
                  type="button"
                  onClick={() => onToggleExpand(article.id)}
                  className="mt-0.5 text-xs font-semibold text-white/75 hover:text-white"
                >
                  {isExpanded ? t('mediaLessCaption') : t('mediaMoreCaption')}
                </button>
              </div>
            )}

            {(isYouTube || (showHint && idx === 0 && hasMultipleItems)) && (
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                {isYouTube && safeHref(article.link) && (
                  <a
                    href={safeHref(article.link)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-white/75 hover:text-white"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    {t('mediaWatchYoutube')}
                  </a>
                )}

                {showHint && idx === 0 && hasMultipleItems && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-white/65 md:hidden">
                    <ChevronUp className="h-3.5 w-3.5 animate-bounce" aria-hidden="true" />
                    {t('mediaClipsSwipeHint')}
                  </span>
                )}
              </div>
            )}
          </div>

          {isActive && !isYouTube && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-[3px] bg-white/20">
              <div
                className="h-full origin-left bg-white transition-transform duration-150"
                style={{ transform: `scaleX(${progress})` }}
              />
            </div>
          )}
        </div>

        <div
          className="absolute right-2.5 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 flex flex-col items-center gap-2.5 md:static md:mb-3 md:gap-3.5"
          aria-label={t('readerMoreActions')}
        >
          <button
            type="button"
            onClick={() => onOpenArticle(article)}
            aria-label={`${article.sourceName} – ${t('mediaClipsArticle')}`}
            className="clips-rail-avatar relative rounded-full p-0.5 ring-2 ring-white/80 transition-transform active:scale-90"
          >
            <SourceIcon
              source={{ id: article.sourceId, shortCode: article.sourceShortCode, accentColor: article.sourceColor }}
              size="h-10 w-10"
              rounded="rounded-full"
            />
          </button>

          <button
            type="button"
            data-clip-action="like"
            aria-pressed={isLiked}
            aria-label={isLiked ? t('unlike') : t('like')}
            onClick={() => onLike(article)}
            className="clips-rail-btn flex flex-col items-center gap-1"
          >
            <span
              className={`grid h-11 w-11 place-items-center rounded-full backdrop-blur-md transition-transform active:scale-90 ${
                isLiked ? 'bg-rose-500/90 text-white' : 'bg-black/50 text-white hover:bg-black/70 md:bg-white/12 md:hover:bg-white/20'
              }`}
            >
              <Heart className="h-5 w-5" fill={isLiked ? 'currentColor' : 'none'} aria-hidden="true" />
            </span>
            <span className="text-[11px] font-medium text-white/90 drop-shadow">{t('like')}</span>
          </button>

          <button
            type="button"
            data-clip-action="save"
            aria-pressed={isSaved}
            aria-label={isSaved ? t('unbookmark') : t('bookmark')}
            onClick={() => onSave(article)}
            className="clips-rail-btn flex flex-col items-center gap-1"
          >
            <span
              className={`grid h-11 w-11 place-items-center rounded-full backdrop-blur-md transition-transform active:scale-90 ${
                isSaved ? 'bg-amber-400 text-black' : 'bg-black/50 text-white hover:bg-black/70 md:bg-white/12 md:hover:bg-white/20'
              }`}
            >
              <Bookmark className="h-5 w-5" fill={isSaved ? 'currentColor' : 'none'} aria-hidden="true" />
            </span>
            <span className="text-[11px] font-medium text-white/90 drop-shadow">{t('saveShort')}</span>
          </button>

          <button
            type="button"
            aria-label={t('mediaClipsArticle')}
            onClick={() => onOpenArticle(article)}
            className="clips-rail-btn flex flex-col items-center gap-1"
          >
            <span className="grid h-11 w-11 place-items-center rounded-full bg-black/50 text-white backdrop-blur-md transition-transform hover:bg-black/70 active:scale-90 md:bg-white/12 md:hover:bg-white/20">
              <FileText className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-[11px] font-medium text-white/90 drop-shadow">{t('mediaClipsArticle')}</span>
          </button>

          <button
            type="button"
            aria-label={t('share')}
            onClick={() => onShare(article, media.url)}
            className="clips-rail-btn flex flex-col items-center gap-1"
          >
            <span className="grid h-11 w-11 place-items-center rounded-full bg-black/50 text-white backdrop-blur-md transition-transform hover:bg-black/70 active:scale-90 md:bg-white/12 md:hover:bg-white/20">
              <Share2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-[11px] font-medium text-white/90 drop-shadow">{t('share')}</span>
          </button>

          <button
            type="button"
            aria-pressed={muted}
            aria-label={muted ? t('mediaClipsUnmute') : t('mediaClipsMute')}
            onClick={onToggleMute}
            className="clips-rail-btn grid h-11 w-11 place-items-center rounded-full bg-black/50 text-white backdrop-blur-md transition-transform hover:bg-black/70 active:scale-90 md:bg-white/12 md:hover:bg-white/20"
          >
            {muted ? <VolumeX className="h-5 w-5" aria-hidden="true" /> : <Volume2 className="h-5 w-5" aria-hidden="true" />}
          </button>

          {!isYouTube && (
            <button
              type="button"
              aria-pressed={autoAdvance}
              aria-label={t('mediaClipsAutoNext')}
              onClick={onToggleAutoAdvance}
              className={`clips-rail-btn grid h-11 w-11 place-items-center rounded-full backdrop-blur-md transition-transform active:scale-90 ${
                autoAdvance ? 'bg-white text-black' : 'bg-black/50 text-white md:bg-white/12'
              }`}
            >
              {autoAdvance ? <SkipForward className="h-5 w-5" aria-hidden="true" /> : <Repeat className="h-5 w-5" aria-hidden="true" />}
            </button>
          )}
        </div>
      </div>
    </li>
  );
}
