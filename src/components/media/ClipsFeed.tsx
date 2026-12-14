import { ArrowLeft, ChevronDown, ChevronUp } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '../../lib/i18n/i18n';
import type { UserRegion } from '../../lib/i18n/regionFormat';
import { shareArticle } from '../../lib/platform/shareArticle';
import {
  buildClipsPlaylist,
  getClipRenderState,
  resolveClipStep,
  type ClipsFeedMode,
  type MediaEntry,
} from '../../lib/search/clipsEngine';
import type { AppLanguage, NewsArticle, NewsSource, PersonalizationProfile } from '../../types/news';
import { ClipsSlide, type HeartBurst } from './ClipsSlide';
import { useClipsModalLifecycle } from './useClipsModalLifecycle';

export function ClipsFeed({
  entries,
  initialUrl,
  loading,
  liked,
  saved,
  profile,
  sources,
  userRegion,
  contentLanguages,
  onClose,
  onArticle,
  onSources,
  onLike,
  onSave,
  onEngaged,
  onSkip,
}: {
  entries: MediaEntry[];
  initialUrl?: string;
  loading: boolean;
  liked: string[];
  saved: string[];
  profile?: PersonalizationProfile;
  sources?: readonly NewsSource[];
  userRegion?: UserRegion;
  contentLanguages?: readonly AppLanguage[];
  onClose: () => void;
  onArticle: (article: NewsArticle) => void;
  onSources: () => void;
  onLike: (article: NewsArticle) => void;
  onSave: (article: NewsArticle) => void;
  onEngaged: (article: NewsArticle, seconds: number) => void;
  onSkip?: (article: NewsArticle) => void;
}) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const paneRef = useRef<HTMLUListElement>(null);
  const { requestClose } = useClipsModalLifecycle({ dialogRef, paneRef, onClose });

  const [mode, setMode] = useState<ClipsFeedMode>('shorts');
  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [progress, setProgress] = useState(0);
  const [expandedCaption, setExpandedCaption] = useState<string | null>(null);
  const [shareFeedback, setShareFeedback] = useState('');
  const [bursts, setBursts] = useState<HeartBurst[]>([]);
  const [showHint, setShowHint] = useState(true);

  const likedSet = useMemo(() => new Set(liked), [liked]);
  const savedSet = useMemo(() => new Set(saved), [saved]);
  const likedSetRef = useRef(likedSet);
  likedSetRef.current = likedSet;
  const savedSetRef = useRef(savedSet);
  savedSetRef.current = savedSet;
  const onSkipRef = useRef(onSkip);
  onSkipRef.current = onSkip;

  const playlist = useMemo(
    () => buildClipsPlaylist(entries, mode, true, { profile, sources, region: userRegion, contentLanguages }),
    [entries, mode, profile, sources, userRegion, contentLanguages],
  );
  const items = playlist.items;
  const hasLandscapeVideos = useMemo(
    () => entries.some(({ media }) => !media.portrait && media.type !== 'audio'),
    [entries],
  );

  const activeEnteredRef = useRef<{ index: number; enteredAt: number }>({ index: 0, enteredAt: Date.now() });
  useEffect(() => {
    const prev = activeEnteredRef.current;
    const now = Date.now();
    if (prev.index !== activeIndex && prev.index >= 0 && prev.index < items.length) {
      const dwellMs = now - prev.enteredAt;
      const prevArticle = items[prev.index]?.article;
      if (
        prevArticle
        && dwellMs >= 250
        && dwellMs < 2500
        && !likedSetRef.current.has(prevArticle.id)
        && !savedSetRef.current.has(prevArticle.id)
      ) {
        onSkipRef.current?.(prevArticle);
      }
    }
    activeEnteredRef.current = { index: activeIndex, enteredAt: now };
  }, [activeIndex, items]);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowHint(false), 3500);
    return () => window.clearTimeout(timer);
  }, []);

  const appliedInitialUrlRef = useRef<string | undefined>(undefined);
  const timersRef = useRef<Set<number>>(new Set());
  useEffect(() => () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current.clear();
  }, []);

  useEffect(() => {
    if (!initialUrl || !items.length || appliedInitialUrlRef.current === initialUrl) return;
    const idx = items.findIndex(({ media }) => media.url === initialUrl);
    if (idx >= 0) {
      appliedInitialUrlRef.current = initialUrl;
      setActiveIndex(idx);
      const pane = paneRef.current;
      if (pane) pane.scrollTo({ top: idx * pane.clientHeight, behavior: 'instant' });
    }
  }, [initialUrl, items]);

  const scrollToIndex = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(items.length - 1, nextIndex));
      const pane = paneRef.current;
      if (pane) pane.scrollTo({ top: clamped * pane.clientHeight, behavior: 'smooth' });
      setActiveIndex(clamped);
      setProgress(0);
      setShowHint(false);
    },
    [items.length],
  );

  useEffect(() => {
    const pane = paneRef.current;
    if (!pane || !items.length) return;
    const observer = new IntersectionObserver(
      changes => {
        const visible = changes.find(change => change.intersectionRatio >= 0.6);
        if (visible) {
          const idx = Number((visible.target as HTMLElement).dataset.clipIndex);
          if (Number.isFinite(idx)) {
            setActiveIndex(idx);
            setProgress(0);
            if (idx > 0) setShowHint(false);
          }
        }
      },
      { root: pane, threshold: 0.6 },
    );
    for (const child of pane.children) observer.observe(child);
    return () => observer.disconnect();
  }, [items]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        requestClose();
      } else if (event.key === 'ArrowDown' || event.key === 'j') {
        event.preventDefault();
        scrollToIndex(resolveClipStep(activeIndex, 1, items.length));
      } else if (event.key === 'ArrowUp' || event.key === 'k') {
        event.preventDefault();
        scrollToIndex(resolveClipStep(activeIndex, -1, items.length));
      } else if (event.key === 'm' || event.key === 'M') {
        event.preventDefault();
        setMuted(value => !value);
      } else if ((event.key === 'l' || event.key === 'L') && items[activeIndex]) {
        event.preventDefault();
        onLike(items[activeIndex].article);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [activeIndex, items, onLike, requestClose, scrollToIndex]);

  const scheduleTimer = (fn: () => void, ms: number) => {
    const timer = window.setTimeout(() => {
      timersRef.current.delete(timer);
      fn();
    }, ms);
    timersRef.current.add(timer);
  };

  const triggerHeartBurst = (article: NewsArticle, coords: { x: number; y: number }) => {
    if (!likedSet.has(article.id)) onLike(article);
    const id = Date.now() + Math.random();
    setBursts(prev => [...prev, { id, x: coords.x, y: coords.y }]);
    scheduleTimer(() => setBursts(prev => prev.filter(item => item.id !== id)), 750);
  };

  const handleShare = (article: NewsArticle, mediaUrl: string) => {
    setShareFeedback('');
    void shareArticle(article, article.linkIsFeed ? mediaUrl : article.link)
      .then(copied => {
        if (copied) {
          setShareFeedback(t('linkCopied'));
          scheduleTimer(() => setShareFeedback(''), 2200);
        }
      })
      .catch(error => {
        if (!(error instanceof DOMException && error.name === 'AbortError')) {
          setShareFeedback(t('shareUnavailable'));
          scheduleTimer(() => setShareFeedback(''), 2200);
        }
      });
  };

  const activeEntry = items[activeIndex];
  const ambientBgUrl = (() => {
    const raw = activeEntry?.article.imageUrl;
    if (!raw) return null;
    try {
      const parsed = new URL(raw);
      return ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : null;
    } catch {
      return null;
    }
  })();

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-label={t('mediaFilterClips')}
      className="clips-dialog fixed inset-0 m-0 h-dvh max-h-none w-dvw max-w-none overflow-hidden bg-black text-white"
      onCancel={event => {
        event.preventDefault();
        requestClose();
      }}
    >
      {ambientBgUrl && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 hidden scale-110 bg-cover bg-center opacity-25 blur-3xl transition-opacity duration-500 md:block"
          style={{ backgroundImage: `url("${ambientBgUrl.replace(/"/g, '%22')}")` }}
        />
      )}

      <div className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-2 px-3 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3 sm:px-6">
        <button
          type="button"
          onClick={() => requestClose()}
          aria-label={t('close')}
          className="pointer-events-auto tactile-press grid h-11 w-11 place-items-center rounded-full border border-white/15 bg-black/45 text-white backdrop-blur-md transition hover:bg-black/65"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>

        {hasLandscapeVideos && (
          <div className="pointer-events-auto inline-flex rounded-full border border-white/15 bg-black/50 p-1 backdrop-blur-md">
            <button
              type="button"
              aria-pressed={mode === 'shorts'}
              onClick={() => { setMode('shorts'); scrollToIndex(0); }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                mode === 'shorts' ? 'bg-white text-black' : 'text-white/80 hover:text-white'
              }`}
            >
              {t('mediaClipsShortsOnly')}
            </button>
            <button
              type="button"
              aria-pressed={mode === 'all-video'}
              onClick={() => { setMode('all-video'); scrollToIndex(0); }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                mode === 'all-video' ? 'bg-white text-black' : 'text-white/80 hover:text-white'
              }`}
            >
              {t('mediaClipsAllVideos')}
            </button>
          </div>
        )}

        <div className="flex min-w-11 justify-end">
          {items.length > 0 && (
            <span className="rounded-full border border-white/15 bg-black/45 px-2.5 py-1 text-xs font-semibold text-white/90 tabular-nums backdrop-blur-md">
              {activeIndex + 1} / {items.length}
            </span>
          )}
        </div>
      </div>

      {shareFeedback && (
        <p
          role="status"
          className="fixed top-[calc(4.25rem+env(safe-area-inset-top))] left-1/2 z-40 -translate-x-1/2 rounded-full border border-white/15 bg-black/80 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md"
        >
          {shareFeedback}
        </p>
      )}

      {items.length > 1 && (
        <div className="fixed right-6 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-3 md:flex">
          <button
            type="button"
            disabled={activeIndex <= 0}
            aria-label={t('mediaClipsPrev')}
            onClick={() => scrollToIndex(activeIndex - 1)}
            className="tactile-press grid h-12 w-12 place-items-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-md transition-[transform,opacity,background-color] duration-200 hover:bg-white/20 disabled:opacity-30"
          >
            <ChevronUp className="h-6 w-6" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={activeIndex >= items.length - 1}
            aria-label={t('mediaClipsNext')}
            onClick={() => scrollToIndex(activeIndex + 1)}
            className="tactile-press grid h-12 w-12 place-items-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-md transition-[transform,opacity,background-color] duration-200 hover:bg-white/20 disabled:opacity-30"
          >
            <ChevronDown className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>
      )}

      {items.length > 0 ? (
        <ul
          ref={paneRef}
          tabIndex={0}
          aria-label={t('mediaFilterClips')}
          className="clips-scroller relative z-10 h-full w-full snap-y snap-mandatory overflow-y-auto touch-pan-y overscroll-y-contain"
        >
          {items.map((entry, idx) => (
            <ClipsSlide
              key={entry.media.url}
              entry={entry}
              idx={idx}
              renderState={getClipRenderState(idx, activeIndex)}
              isLiked={likedSet.has(entry.article.id)}
              isSaved={savedSet.has(entry.article.id)}
              isExpanded={expandedCaption === entry.article.id}
              muted={muted}
              autoAdvance={autoAdvance}
              progress={progress}
              bursts={bursts}
              showHint={showHint}
              hasMultipleItems={items.length > 1}
              hasNextItem={activeIndex < items.length - 1}
              onToggleMute={() => setMuted(v => !v)}
              onToggleAutoAdvance={() => setAutoAdvance(v => !v)}
              onTriggerHeartBurst={triggerHeartBurst}
              onProgress={setProgress}
              onClipEnded={() => scrollToIndex(activeIndex + 1)}
              onEngaged={onEngaged}
              onToggleExpand={id => setExpandedCaption(prev => (prev === id ? null : id))}
              onLike={onLike}
              onSave={onSave}
              onOpenArticle={article => requestClose(() => onArticle(article))}
              onShare={handleShare}
            />
          ))}
        </ul>
      ) : (
        <div className="relative z-10 grid h-full place-content-center gap-4 p-6 text-center">
          <p role="status" className="text-base text-white/85">
            {loading ? t('mediaLoading') : t('mediaEmptyNoSources')}
          </p>
          {!loading && (
            <button
              type="button"
              className="mx-auto min-h-[44px] rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black"
              onClick={() => requestClose(onSources)}
            >
              {t('mediaManageSources')}
            </button>
          )}
        </div>
      )}
    </dialog>,
    document.body,
  );
}
