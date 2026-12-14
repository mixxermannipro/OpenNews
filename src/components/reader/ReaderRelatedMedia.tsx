import { Headphones, Play, Video } from 'lucide-react';
import { useState } from 'react';
import type { RelatedMediaLink } from '../../lib/audio/relatedMedia';
import { useI18n } from '../../lib/i18n/i18n';
import type { NewsArticle } from '../../types/news';
import { ArticleImage } from '../home/ArticleImage';
import { MediaPlayer } from '../media/MediaPlayer';

export function ReaderRelatedMedia({
  relatedMedia,
  backgroundPlayback,
  onPlayRelatedAudio,
  onOpenRelatedClip,
  onRecordReadingDuration,
}: {
  relatedMedia: readonly RelatedMediaLink[];
  backgroundPlayback: boolean;
  onPlayRelatedAudio: (link: RelatedMediaLink) => void;
  onOpenRelatedClip?: (link: RelatedMediaLink) => void;
  onRecordReadingDuration: (article: NewsArticle, seconds: number) => void;
}) {
  const { t } = useI18n();
  const [inlineMediaUrl, setInlineMediaUrl] = useState<string | null>(null);

  if (relatedMedia.length === 0) return null;

  return (
    <section aria-labelledby="related-media-heading" className="mt-8 space-y-3 border-t border-[var(--line)] pt-6">
      <h2 id="related-media-heading" className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--muted)]">
        {t('readerRelatedMedia')}
      </h2>
      <div className="space-y-2.5">
        {relatedMedia.map(link => {
          const isAudio = link.media.type === 'audio';
          const isExpanded = inlineMediaUrl === link.media.url;
          return (
            <div key={link.media.url} className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--panel)]">
              <div className="flex items-center gap-3 p-3">
                <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-xl bg-slate-900 text-white">
                  {link.article.imageUrl ? (
                    <ArticleImage
                      src={link.article.imageUrl}
                      alt=""
                      sourceShortCode={link.article.sourceShortCode}
                      sourceColor={link.article.sourceColor}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="grid h-full w-full place-items-center">
                      {isAudio ? <Headphones size={20} aria-hidden="true" /> : <Video size={20} aria-hidden="true" />}
                    </span>
                  )}
                  <span className="absolute inset-0 grid place-items-center bg-black/35">
                    {isAudio ? <Headphones size={16} aria-hidden="true" /> : <Play size={16} fill="currentColor" aria-hidden="true" />}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold text-[var(--muted)]">
                    {link.article.sourceName} · {isAudio ? t('mediaFilterAudio') : link.media.portrait ? t('mediaFilterClips') : t('videoLabel')}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-[13.5px] font-bold leading-snug text-[var(--ink)]">
                    {link.article.title}
                  </p>
                </div>
                <button
                  type="button"
                  className="choice-pill shrink-0 text-xs"
                  onClick={() => {
                    if (isAudio) {
                      onPlayRelatedAudio(link);
                    } else if (link.media.portrait && onOpenRelatedClip) {
                      onOpenRelatedClip(link);
                    } else {
                      setInlineMediaUrl(current => (current === link.media.url ? null : link.media.url));
                    }
                  }}
                >
                  {isAudio ? t('readerListenInApp') : t('readerWatchInApp')}
                </button>
              </div>

              {isExpanded && !isAudio && (
                <div className="border-t border-[var(--line)] bg-black">
                  <div className="aspect-video w-full">
                    <MediaPlayer
                      media={link.media}
                      title={link.article.title}
                      poster={link.article.imageUrl}
                      background={backgroundPlayback}
                      autoPlay
                      onEngaged={secs => onRecordReadingDuration(link.article, secs)}
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
