import { Capacitor } from '@capacitor/core';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { translateToGerman } from '../../lib/ai/localTranslation';
import { isLikelyPaywalledArticle } from '../../lib/api/publisherPolicy';
import { extractNativeArticle } from '../../lib/feeds/nativeFeed';
import type { ReaderCopy } from '../../lib/i18n/readerCopy';
import {
  isOfflineStorageSupported,
  readOfflineArticle,
  removeOfflineArticle,
  resolveSafeImageUrl,
  storeOfflineArticle,
} from '../../lib/reader/offlineArticle';
import { recipientHostOf, recordTransfer } from '../../lib/storage/transparencyLog';
import type { NewsArticle } from '../../types/news';

export function useArticleLoader({
  article,
  translate,
  allowFullText,
  reducedMotion,
  initialReadingRatio,
  isBookmarked,
  copy,
  scrollContainerRef,
  onToggleBookmark,
  onOfflineChange,
  onSaveReadingProgress,
  onFullTextParagraphs,
}: {
  article: NewsArticle;
  translate: boolean;
  allowFullText: boolean;
  reducedMotion: boolean;
  initialReadingRatio?: number;
  isBookmarked: boolean;
  copy: ReaderCopy;
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  onToggleBookmark: (article: NewsArticle) => void;
  onOfflineChange?: () => void;
  onSaveReadingProgress?: (articleId: string, ratio: number) => void;
  onFullTextParagraphs: (paragraphs: string[]) => void;
}) {
  const [originalParagraphs, setParagraphs] = useState<string[]>(article.paragraphs);
  const [translation, setTranslation] = useState<{ source: string[]; texts: string[] }>();
  const [translationError, setTranslationError] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);
  const [headingIndexes, setHeadingIndexes] = useState<number[]>([]);
  const [sourceImageUrl, setSourceImageUrl] = useState<string | undefined>(() => resolveSafeImageUrl(article.imageUrl));
  const [offlineBlobUrl, setOfflineBlobUrl] = useState<string | undefined>(undefined);
  const heroImage = offlineBlobUrl ?? sourceImageUrl;

  const likelyPaywalled = useMemo(() => isLikelyPaywalledArticle(article), [article]);
  const effectiveAllowFullText = Boolean(allowFullText) && !likelyPaywalled;

  const [loadingFullText, setLoadingFullText] = useState(effectiveAllowFullText);
  const [fullTextSettled, setFullTextSettled] = useState(!effectiveAllowFullText);
  const [fullTextUnavailable, setFullTextUnavailable] = useState(false);
  const [blockedWall, setBlockedWall] = useState(false);
  const [publisherOptOut, setPublisherOptOut] = useState(false);
  const [offlineSaved, setOfflineSaved] = useState(false);
  const [offlineBusy, setOfflineBusy] = useState(false);
  const [offlineStatus, setOfflineStatus] = useState('');
  const [resumeBannerPct, setResumeBannerPct] = useState<number | null>(null);

  const restoredScrollRef = useRef(false);
  const lastRatioRef = useRef<number>(initialReadingRatio ?? 0);
  const progressSaveTimerRef = useRef<number | undefined>(undefined);
  const onFullTextRef = useRef(onFullTextParagraphs);
  onFullTextRef.current = onFullTextParagraphs;

  const translated = translate && !showOriginal && translation?.source === originalParagraphs ? translation.texts : undefined;
  const title = translated?.[0] ?? article.title;
  const summary = translated?.[1] ?? article.summary;
  const paragraphs = translated?.slice(2) ?? originalParagraphs;

  useEffect(() => {
    if (!translate) return;
    let active = true;
    setTranslationError(false);
    void translateToGerman([article.title, article.summary, ...originalParagraphs]).then(texts => {
      if (active) setTranslation({ source: originalParagraphs, texts });
    }).catch(() => {
      if (active) setTranslationError(true);
    });
    return () => { active = false; };
  }, [translate, article.title, article.summary, originalParagraphs]);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    restoredScrollRef.current = false;
    setFullTextSettled(!effectiveAllowFullText);
    setFullTextUnavailable(false);
    setBlockedWall(false);
    setPublisherOptOut(false);
    setOfflineSaved(false);
    const articleImageUrl = resolveSafeImageUrl(article.imageUrl);
    setSourceImageUrl(articleImageUrl);
    setOfflineBlobUrl(undefined);
    let offlineImage: string | undefined;

    const load = async () => {
      try {
        const cached = isOfflineStorageSupported()
          ? await readOfflineArticle(article.link).catch(() => undefined)
          : undefined;
        if (cancelled) return;
        if (cached) {
          setOfflineSaved(true);
          setParagraphs(cached.paragraphs);
          setHeadingIndexes(cached.headingIndexes);
          const cachedImageUrl = resolveSafeImageUrl(cached.imageUrl);
          if (!articleImageUrl && cachedImageUrl) setSourceImageUrl(cachedImageUrl);
          if (cached.image) {
            offlineImage = URL.createObjectURL(cached.image);
            setOfflineBlobUrl(offlineImage);
          }
          if (!navigator.onLine) {
            setFullTextSettled(true);
            return;
          }
        }
        if (!effectiveAllowFullText) {
          setLoadingFullText(false);
          setFullTextSettled(true);
          return;
        }
        setLoadingFullText(true);
        const extractTimeout = window.setTimeout(() => controller.abort(), 15_000);
        const data: {
          paragraphs: string[];
          headingIndexes?: number[];
          ogImage?: string;
          unavailable?: boolean;
          blockedWall?: boolean;
          optOut?: boolean;
        } | null = await (async () => {
          try {
            return Capacitor.isNativePlatform()
              ? await extractNativeArticle(article.link, article.title)
              : await fetch(
                `/api/article/extract?url=${encodeURIComponent(article.link)}&title=${encodeURIComponent(article.title.slice(0, 200))}`,
                { signal: controller.signal },
              ).then(response => (response.ok ? response.json() : null));
          } finally {
            window.clearTimeout(extractTimeout);
          }
        })();
        if (cancelled) return;
        recordTransfer(Capacitor.isNativePlatform()
          ? { category: 'extract', recipient: recipientHostOf(article.link), path: 'direct' }
          : { category: 'extract', recipient: 'OpenNews-Server', path: 'server' });
        if (data?.optOut) setPublisherOptOut(true);
        if (data?.blockedWall) setBlockedWall(true);
        const contentLength = (items: string[]) => items.join(' ').length;
        if (
          !data?.unavailable
          && !data?.blockedWall
          && !data?.optOut
          && data?.paragraphs?.length
          && contentLength(data.paragraphs) > contentLength(article.paragraphs)
        ) {
          setParagraphs(data.paragraphs);
          setHeadingIndexes(data.headingIndexes ?? []);
          onFullTextRef.current(data.paragraphs);
        } else if (!cached) {
          setFullTextUnavailable(true);
        }
        const extractedImageUrl = resolveSafeImageUrl(data?.ogImage);
        if (!articleImageUrl && extractedImageUrl) setSourceImageUrl(extractedImageUrl);
      } catch {
        if (!cancelled) setFullTextUnavailable(true);
      } finally {
        if (!cancelled) {
          setLoadingFullText(false);
          setFullTextSettled(true);
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
      controller.abort();
      if (offlineImage) URL.revokeObjectURL(offlineImage);
    };
  }, [article, effectiveAllowFullText]);

  useEffect(() => {
    if (!fullTextSettled || loadingFullText || restoredScrollRef.current) return;
    restoredScrollRef.current = true;
    if (!initialReadingRatio || initialReadingRatio < 0.12 || initialReadingRatio >= 0.92) return;
    const raf = window.requestAnimationFrame(() => {
      const container = scrollContainerRef.current;
      if (!container) return;
      const scrollable = container.scrollHeight - container.clientHeight;
      if (scrollable < 320) return;
      container.scrollTo({
        top: Math.round(scrollable * initialReadingRatio),
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
      setResumeBannerPct(Math.round(initialReadingRatio * 100));
    });
    return () => window.cancelAnimationFrame(raf);
  }, [fullTextSettled, loadingFullText, initialReadingRatio, reducedMotion, scrollContainerRef]);

  useEffect(() => () => {
    window.clearTimeout(progressSaveTimerRef.current);
    if (onSaveReadingProgress && lastRatioRef.current > 0) {
      onSaveReadingProgress(article.id, lastRatioRef.current);
    }
  }, [article.id, onSaveReadingProgress]);

  const scheduleProgressSave = (progress: number) => {
    lastRatioRef.current = progress;
    if (!onSaveReadingProgress) return;
    window.clearTimeout(progressSaveTimerRef.current);
    progressSaveTimerRef.current = window.setTimeout(() => {
      onSaveReadingProgress(article.id, progress);
    }, 600);
  };

  const saveOffline = async () => {
    setOfflineBusy(true);
    try {
      if (offlineSaved) {
        await removeOfflineArticle(article.link);
        setOfflineSaved(false);
        setOfflineStatus(copy.offlineRemoved);
        onOfflineChange?.();
      } else {
        const hasImage = await storeOfflineArticle(
          article.link,
          originalParagraphs.length ? originalParagraphs : [article.summary],
          headingIndexes,
          sourceImageUrl,
          { manual: true },
        );
        if (!isBookmarked) onToggleBookmark(article);
        setOfflineSaved(true);
        setOfflineStatus(hasImage ? copy.offlineSavedFull : copy.offlineSavedText);
        onOfflineChange?.();
      }
    } catch {
      setOfflineStatus(copy.offlineError);
    } finally {
      setOfflineBusy(false);
    }
  };

  return {
    originalParagraphs,
    translation,
    translationError,
    showOriginal,
    setShowOriginal,
    title,
    summary,
    paragraphs,
    headingIndexes,
    heroImage,
    likelyPaywalled,
    effectiveAllowFullText,
    loadingFullText,
    fullTextUnavailable,
    blockedWall,
    publisherOptOut,
    offlineSaved,
    offlineBusy,
    offlineStatus,
    resumeBannerPct,
    setResumeBannerPct,
    scheduleProgressSave,
    saveOffline,
  };
}
