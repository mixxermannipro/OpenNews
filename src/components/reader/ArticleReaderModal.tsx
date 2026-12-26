import {
  Bookmark,
  Check,
  CheckCircle2,
  Download,
  Ellipsis,
  ExternalLink,
  Folder,
  Heart,
  Highlighter,
  ListPlus,
  Share2,
  Sparkles,
  Square,
  Tag,
  ThumbsDown,
  Volume2,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSpeechEngine, type SpeechStep } from '../../hooks/useSpeechEngine';
import { hasCloudAI } from '../../lib/ai/aiClient';
import { classifyArticleType } from '../../lib/ai/localEditorialAI';
import { findRelatedMediaForArticle, type RelatedMediaLink } from '../../lib/audio/relatedMedia';
import { TYPE_LABEL_KEY } from '../../lib/i18n/articleLabels';
import { useI18n } from '../../lib/i18n/i18n';
import { getReaderCopy } from '../../lib/i18n/readerCopy';
import type { ShareCardInput } from '../../lib/platform/shareCard';
import { shareArticle } from '../../lib/platform/shareArticle';
import { safeHref } from '../../lib/reader/contentIdentity';
import { isOfflineStorageSupported } from '../../lib/reader/offlineArticle';
import { buildSpeechBlocks, selectFreeAlternatives, type ArticleHighlight } from '../../lib/reader/readerExtras';
import { splitTextWithHighlights } from '../../lib/reader/readerHighlights';
import type { BookmarkCollectionsState } from '../../lib/storage/bookmarkCollections';
import type { TextScale } from '../../lib/storage/preferences';
import { computeReadingProgress } from '../../lib/ui/pullPhysics';
import { trackNavigationScroll } from '../../lib/ui/scrollNavigation';
import type {
  AIProviderConfig,
  AppLanguage,
  NewsArticle,
  NewsSource,
  ReaderFontFamily,
  ThemeMode,
  TTSProviderConfig,
} from '../../types/news';
import { ArticleImage } from '../home/ArticleImage';
import { ArticleMedia } from './ArticleMedia';
import { ReaderAudioBar } from './ReaderAudioBar';
import { ReaderChapterBar } from './ReaderChapterBar';
import { ReaderFeedNav } from './ReaderFeedNav';
import { ReaderHeader } from './ReaderHeader';
import { ReaderPaywallNotice } from './ReaderPaywallNotice';
import { ReaderPerspectivesStrip } from './ReaderPerspectivesStrip';
import { ReaderRelatedMedia } from './ReaderRelatedMedia';
import { ReaderSummaryDialog } from './ReaderSummaryDialog';
import { ReaderToolbar } from './ReaderToolbar';
import { useArticleLoader } from './useArticleLoader';
import { useReaderKeyboard } from './useReaderKeyboard';
import { useReaderSummary } from './useReaderSummary';

const LazyShareCardModal = React.lazy(() =>
  import('./ShareCardModal').then(module => ({ default: module.ShareCardModal })),
);

const SPEECH_RATES = [0.85, 1, 1.15, 1.35, 1.5] as const;
const SLEEP_OPTIONS = [0, 5, 15, 30] as const;

interface ArticleReaderModalProps {
  article: NewsArticle;
  allArticles: NewsArticle[];
  perspectiveArticles: NewsArticle[];
  sourceLanguage?: AppLanguage;
  translate: boolean;
  backgroundPlayback: boolean;
  reducedMotion: boolean;
  isBookmarked: boolean;
  isLiked: boolean;
  isDisliked: boolean;
  isRead?: boolean;
  inQueue: boolean;
  nextQueuedArticle?: NewsArticle;
  highlights: ArticleHighlight[];
  aiConfig: AIProviderConfig;
  ttsConfig: TTSProviderConfig;
  textScale: TextScale;
  fontFamily: ReaderFontFamily;
  theme: ThemeMode;
  newspaperMode: boolean;
  onTextScale: (value: TextScale) => void;
  onFontFamily: (value: ReaderFontFamily) => void;
  onTheme: (value: ThemeMode) => void;
  onNewspaperMode: (value: boolean) => void;
  onToggleBookmark: (article: NewsArticle) => void;
  onToggleLike: (article: NewsArticle) => void;
  onToggleDislike: (article: NewsArticle) => void;
  onToggleRead?: (article: NewsArticle) => void;
  onToggleQueue: (article: NewsArticle) => void;
  onAddHighlight: (article: NewsArticle, quote: string) => void;
  onOpenArticle: (article: NewsArticle) => void;
  onPlayRelatedAudio: (link: RelatedMediaLink) => void;
  onOpenRelatedClip?: (link: RelatedMediaLink) => void;
  onRecordReadingDuration: (article: NewsArticle, seconds: number) => void;
  onOpenAISettings: () => void;
  onBeforeSpeak?: () => void;
  stopSpeechSignal?: number;
  showSummary: boolean;
  onOpenSummary: () => void;
  onClose: () => void;
  initialReadingRatio?: number;
  onSaveReadingProgress?: (articleId: string, ratio: number) => void;
  previousArticle?: NewsArticle;
  nextArticle?: NewsArticle;
  articlePosition?: { current: number; total: number };
  onSearchTopic?: () => void;
  allowFullText?: boolean;
  onEnableFullText?: (sourceId: string) => void;
  onDisableFullText?: (sourceId: string) => void;
  onOfflineChange?: () => void;
  bookmarkCollections?: BookmarkCollectionsState;
  onSetBookmarkFolder?: (articleId: string, folderId: string | undefined) => void;
  onAddBookmarkTag?: (articleId: string, tag: string) => void;
  onRemoveBookmarkTag?: (articleId: string, tag: string) => void;
  sources?: NewsSource[];
  isSourceSubscribed?: boolean;
  onToggleSubscribeSource?: (sourceId: string) => void;
}

function renderWithHighlights(text: string, quotes: string[]): React.ReactNode {
  const segments = splitTextWithHighlights(text, quotes);
  if (segments.length <= 1 && !segments[0]?.highlighted) return text;
  return (
    <>
      {segments.map((seg, idx) =>
        seg.highlighted ? <mark key={idx} className="reader-highlight-mark">{seg.text}</mark> : <React.Fragment key={idx}>{seg.text}</React.Fragment>,
      )}
    </>
  );
}

export const ArticleReaderModal: React.FC<ArticleReaderModalProps> = ({
  article,
  allArticles,
  perspectiveArticles,
  sourceLanguage,
  translate,
  backgroundPlayback,
  reducedMotion,
  isBookmarked,
  isLiked,
  isDisliked,
  isRead = true,
  inQueue,
  nextQueuedArticle,
  highlights,
  aiConfig,
  ttsConfig,
  textScale,
  fontFamily,
  theme,
  newspaperMode,
  onTextScale,
  onFontFamily,
  onTheme,
  onNewspaperMode,
  onToggleBookmark,
  onToggleLike,
  onToggleDislike,
  onToggleRead,
  onToggleQueue,
  onAddHighlight,
  onOpenArticle,
  onPlayRelatedAudio,
  onOpenRelatedClip,
  onRecordReadingDuration,
  onOpenAISettings,
  onBeforeSpeak,
  stopSpeechSignal = 0,
  showSummary,
  onOpenSummary,
  onClose,
  initialReadingRatio,
  onSaveReadingProgress,
  previousArticle,
  nextArticle,
  articlePosition,
  onSearchTopic,
  allowFullText = false,
  onEnableFullText,
  onDisableFullText,
  onOfflineChange,
  bookmarkCollections,
  onSetBookmarkFolder,
  onAddBookmarkTag,
  onRemoveBookmarkTag,
  sources = [],
  isSourceSubscribed,
  onToggleSubscribeSource,
}) => {
  const { lang, locale, t, categoryLabel } = useI18n();
  const copy = getReaderCopy(lang);
  const openTimestampRef = useRef<number>(Date.now());
  const recordedRef = useRef<boolean>(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const articleRef = useRef<HTMLElement>(null);
  const typographyRef = useRef<HTMLDivElement>(null);
  const summaryDialog = useRef<HTMLDialogElement>(null);
  const summaryButton = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  const bookmarkOrganizeButton = useRef<HTMLButtonElement>(null);
  const shareCardOpenerRef = useRef<HTMLElement | null>(null);
  const readerRootRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  // Capture the opener during the first render, before child autoFocus
  // (e.g. ReaderSummaryDialog) steals focus during commit.
  const openerCapturedRef = useRef(false);
  if (!openerCapturedRef.current) {
    openerCapturedRef.current = true;
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }
  const blockNodesRef = useRef<Map<string, HTMLElement>>(new Map());

  const [trackActionsScroll] = useState(() => trackNavigationScroll(0));
  const [actionsHidden, setActionsHidden] = useState(false);
  const [compactHeader, setCompactHeader] = useState(false);
  const [showTypography, setShowTypography] = useState(false);
  const [twoColumns, setTwoColumns] = useState(true);
  const [bookmarkOrganizeOpen, setBookmarkOrganizeOpen] = useState(false);
  const [readerTagDraft, setReaderTagDraft] = useState('');
  const [shareCardInput, setShareCardInput] = useState<ShareCardInput | null>(null);
  const [selectedQuote, setSelectedQuote] = useState('');
  const [quoteToast, setQuoteToast] = useState('');
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [isClosing, setIsClosing] = useState(false);

  const quoteTimerRef = useRef<number | undefined>(undefined);
  const shareTimerRef = useRef<number | undefined>(undefined);
  const closeTimerRef = useRef<number | undefined>(undefined);
  const refreshLocalFallbackRef = useRef<(paragraphs: string[]) => void>(() => {});

  useEffect(() => () => {
    window.clearTimeout(quoteTimerRef.current);
    window.clearTimeout(shareTimerRef.current);
    window.clearTimeout(closeTimerRef.current);
  }, []);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, []);

  useEffect(() => {
    openTimestampRef.current = Date.now();
    recordedRef.current = false;
    return () => {
      if (!recordedRef.current) {
        const secs = Math.round((Date.now() - openTimestampRef.current) / 1000);
        if (secs >= 3) {
          recordedRef.current = true;
          onRecordReadingDuration(article, secs);
        }
      }
    };
  }, [article, onRecordReadingDuration]);

  const loader = useArticleLoader({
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
    onFullTextParagraphs: p => refreshLocalFallbackRef.current(p),
  });

  const summaryState = useReaderSummary({
    article,
    allArticles,
    originalParagraphs: loader.originalParagraphs,
    aiConfig,
    sourceLanguage,
    lang,
    showSummary,
    loadingFullText: loader.loadingFullText,
    fallbackErrorLabel: t('retry'),
    onOpenAISettings,
  });
  refreshLocalFallbackRef.current = summaryState.refreshLocalFallback;

  const hasLeadMetaLine = /^(?:Stand:\s*\d{1,2}[./]\d{1,2}[./]\d{2,4}\b|Online seit\b|\d{1,2}\.\d{1,2}\.\d{2,4}(?:[\s,-]+\d{1,2}[:.]\d{2})?)/i.test(loader.paragraphs[0] ?? '');
  const firstTextIndex = hasLeadMetaLine ? 1 : 0;
  const leadIsHeading = loader.headingIndexes.includes(firstTextIndex);
  const lead = (leadIsHeading ? loader.summary : loader.paragraphs[firstTextIndex]) || loader.summary;
  const bodyStart = firstTextIndex + (leadIsHeading ? 0 : 1);
  const bodyParagraphs = useMemo(() => loader.paragraphs.slice(bodyStart), [loader.paragraphs, bodyStart]);

  const speechBlocks = useMemo(() => buildSpeechBlocks(loader.title, lead, bodyParagraphs), [loader.title, lead, bodyParagraphs]);
  const speechBlocksRef = useRef<readonly SpeechStep[]>(speechBlocks);
  speechBlocksRef.current = speechBlocks;

  const speech = useSpeechEngine({
    channel: 'reader-tts',
    stepsRef: speechBlocksRef,
    aiConfig,
    ttsConfig,
    scenario: newspaperMode ? 'focus' : 'article',
    lang,
    locale,
    rates: SPEECH_RATES,
    initialRateIndex: 1,
    stopSignal: stopSpeechSignal,
    sleepOptions: SLEEP_OPTIONS,
    onBeforeSpeak,
    onStepStart: step => {
      if (!step.id) return;
      blockNodesRef.current.get(step.id)?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
    },
    messages: {
      loading: t('ttsLoadingAudio'),
      fallback: t('ttsFallbackHint'),
      retry: copy.speechError,
    },
  });

  const relatedMedia = useMemo(() => findRelatedMediaForArticle(article, allArticles, 3), [article, allArticles]);
  const articleQuotes = useMemo(() => highlights.filter(h => h.articleId === article.id).map(h => h.quote), [highlights, article.id]);

  useEffect(() => {
    const checkSelection = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !articleRef.current) { setSelectedQuote(''); return; }
      const anchor = sel.anchorNode;
      if (!anchor || !articleRef.current.contains(anchor)) { setSelectedQuote(''); return; }
      const text = sel.toString().replace(/\s+/g, ' ').trim();
      setSelectedQuote(text.length >= 12 && text.length <= 420 ? text : '');
    };
    document.addEventListener('selectionchange', checkSelection);
    return () => document.removeEventListener('selectionchange', checkSelection);
  }, []);

  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      if (menu.current?.open && event.target instanceof Node && !menu.current.contains(event.target)) menu.current.open = false;
      if (showTypography && typographyRef.current && event.target instanceof Node && !typographyRef.current.contains(event.target)) {
        setShowTypography(false);
      }
    };
    document.addEventListener('pointerdown', dismiss, true);
    return () => document.removeEventListener('pointerdown', dismiss, true);
  }, [showTypography]);

  useEffect(() => {
    backButton.current?.focus();
    return () => {
      const target = openerRef.current;
      openerRef.current = null;
      if (target && target.isConnected) target.focus({ preventScroll: true });
    };
  }, []);

  const requestClose = useCallback(() => {
    if (isClosing) return;
    if (reducedMotion) { onClose(); return; }
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(onClose, 200);
  }, [isClosing, reducedMotion, onClose]);

  const closeShareCard = useCallback(() => {
    setShareCardInput(null);
    const target = shareCardOpenerRef.current;
    shareCardOpenerRef.current = null;
    if (target?.isConnected) target.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (showSummary) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (shareCardInput) {
          closeShareCard();
          return;
        }
        if (showTypography) {
          setShowTypography(false);
          typographyRef.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
          return;
        }
        if (menu.current?.open) {
          menu.current.open = false;
          menu.current.querySelector<HTMLElement>('summary')?.focus({ preventScroll: true });
          return;
        }
        if (bookmarkOrganizeOpen) {
          setBookmarkOrganizeOpen(false);
          bookmarkOrganizeButton.current?.focus({ preventScroll: true });
          return;
        }
        requestClose();
        return;
      }
      if (event.key !== 'Tab' || showSummary || Boolean(shareCardInput)) return;
      const root = readerRootRef.current;
      if (!root) return;
      const focusables = Array.from(
        root.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter(el => el.offsetParent !== null && !el.closest('dialog:not([open])'));
      if (focusables.length < 2) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [showSummary, shareCardInput, showTypography, bookmarkOrganizeOpen, requestClose, closeShareCard]);

  useEffect(() => {
    const dialog = summaryDialog.current;
    if (showSummary && !dialog?.open) dialog?.showModal();
    if (!showSummary && dialog?.open) {
      dialog.close();
      summaryButton.current?.focus({ preventScroll: true });
    }
  }, [showSummary]);

  useReaderKeyboard({
    showSummary, shareCardOpen: Boolean(shareCardInput), showTypography, setShowTypography, previousArticle, nextArticle,
    article, newspaperMode, onOpenArticle, onToggleBookmark, onToggleQueue, onNewspaperMode,
  });

  const handleSaveQuote = () => {
    if (!selectedQuote) return;
    onAddHighlight(article, selectedQuote);
    window.getSelection()?.removeAllRanges();
    setSelectedQuote('');
    setQuoteToast(t('readerHighlightSaved'));
    window.clearTimeout(quoteTimerRef.current);
    quoteTimerRef.current = window.setTimeout(() => setQuoteToast(''), 2200);
  };

  const handleShare = async () => {
    try {
      if (!await shareArticle(article)) return;
      window.clearTimeout(shareTimerRef.current);
      setShareFeedback(t('linkCopied'));
      shareTimerRef.current = window.setTimeout(() => setShareFeedback(null), 2200);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      window.clearTimeout(shareTimerRef.current);
      setShareFeedback(t('shareUnavailable'));
      shareTimerRef.current = window.setTimeout(() => setShareFeedback(null), 2200);
    }
  };

  const registerBlockNode = (id: string) => (el: HTMLElement | null) => {
    if (el) blockNodesRef.current.set(id, el);
    else blockNodesRef.current.delete(id);
  };

  const textSizeClass = textScale === 'large' ? 'text-[19px] leading-[1.82]' : textScale === 'small' ? 'text-[15px] leading-[1.68]' : 'text-[16.5px] leading-[1.76]';
  const readingMinutes = useMemo(() => Math.max(1, Math.ceil((loader.paragraphs.join(' ').match(/\S+/g)?.length ?? 0) / 220)), [loader.paragraphs]);
  const effectiveSerif = newspaperMode || fontFamily === 'serif';
  const activeBlockId = speech.activeIndex >= 0 ? speechBlocks[speech.activeIndex]?.id : undefined;
  const articleType = useMemo(() => classifyArticleType(article), [article]);
  const typeKey = TYPE_LABEL_KEY[articleType];
  const kicker = typeKey ? `${t(typeKey)} · ${categoryLabel(article.category)}` : categoryLabel(article.category);
  const safeArticleHref = useMemo(() => safeHref(article.link), [article.link]);
  const headingSet = useMemo(() => new Set(loader.headingIndexes), [loader.headingIndexes]);
  const headingItems = useMemo(
    () => bodyParagraphs.map((text, index) => ({ blockId: `body-${index}`, text: text.trim(), isHeading: headingSet.has(index + bodyStart) }))
      .filter(item => item.isHeading && item.text.length >= 4),
    [bodyParagraphs, headingSet, bodyStart],
  );
  const freeAlternatives = useMemo(() => selectFreeAlternatives(article, perspectiveArticles, 3), [article, perspectiveArticles]);
  const firstProseIndex = useMemo(
    () => (newspaperMode ? bodyParagraphs.findIndex((p, i) => !headingSet.has(i + bodyStart) && p.trim().length >= 110 && /^\p{L}/u.test(p.trim())) : -1),
    [newspaperMode, bodyParagraphs, headingSet, bodyStart],
  );

  return (
    <div ref={readerRootRef} role="dialog" aria-modal="true" aria-label={copy.readArticleAria(loader.title)}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div aria-hidden="true" onClick={requestClose}
        className={`absolute inset-0 bg-black/60 backdrop-blur-[2px] ${reducedMotion ? '' : isClosing ? 'reader-backdrop-exit' : 'reader-backdrop-enter'}`} />
      <div onClick={event => event.stopPropagation()}
        className={`relative flex h-[100dvh] sm:h-[92vh] w-full flex-col overflow-hidden rounded-none sm:rounded-[30px] reader-surface shadow-2xl ring-1 ring-black/10 dark:ring-white/12 ${
          reducedMotion ? '' : isClosing ? 'reader-sheet-exit' : 'reader-sheet-enter'
        } ${newspaperMode && twoColumns ? 'max-w-5xl' : 'max-w-3xl'}`}>
        <div ref={scrollContainerRef} className="flex-1 overflow-y-auto overscroll-y-contain scroll-smooth"
          onScroll={event => {
            const { scrollTop, scrollHeight, clientHeight } = event.currentTarget;
            setActionsHidden(trackActionsScroll(scrollTop, scrollHeight - clientHeight));
            const nextCompact = scrollTop > 120;
            if (nextCompact !== compactHeader) setCompactHeader(nextCompact);
            const progress = computeReadingProgress(scrollTop, scrollHeight, clientHeight);
            if (progressBarRef.current) progressBarRef.current.style.transform = `scaleX(${progress})`;
            loader.scheduleProgressSave(progress);
          }}>
          <ReaderToolbar backButtonRef={backButton} typographyRef={typographyRef} progressBarRef={progressBarRef}
            title={loader.title} compactHeader={compactHeader} newspaperMode={newspaperMode} showTypography={showTypography}
            theme={theme} fontFamily={fontFamily} textScale={textScale} twoColumns={twoColumns} copy={copy}
            onClose={requestClose} onNewspaperMode={onNewspaperMode} onToggleTypography={() => setShowTypography(o => !o)}
            onTheme={onTheme} onFontFamily={onFontFamily} onTextScale={onTextScale} onToggleTwoColumns={() => setTwoColumns(v => !v)} />

          <article ref={articleRef} data-audio-active={speech.state !== 'idle' || undefined}
            className={`reader-body mx-auto px-5 pt-6 sm:px-8 ${newspaperMode ? `reader-newspaper ${twoColumns ? 'max-w-[58rem]' : 'max-w-[44rem]'}` : 'max-w-[44rem]'}`}>
            <ReaderHeader article={article} title={loader.title} kicker={kicker} newspaperMode={newspaperMode}
              effectiveSerif={effectiveSerif} readingMinutes={readingMinutes} offlineSaved={loader.offlineSaved}
              activeBlockId={activeBlockId} registerBlockNode={registerBlockNode} translate={translate}
              translationError={loader.translationError} hasTranslation={loader.translation?.source === loader.originalParagraphs}
              showOriginal={loader.showOriginal} onToggleOriginal={() => loader.setShowOriginal(c => !c)}
              resumeBannerPct={loader.resumeBannerPct}
              onBackToTop={() => { scrollContainerRef.current?.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' }); loader.setResumeBannerPct(null); }}
              onDismissResumeBanner={() => loader.setResumeBannerPct(null)}
              perspectiveCount={new Set([article.sourceId, ...perspectiveArticles.map(a => a.sourceId)]).size}
              onJumpToPerspectives={() => {
                scrollContainerRef.current?.querySelector('#reader-perspectives')?.scrollIntoView({
                  behavior: reducedMotion ? 'auto' : 'smooth',
                  block: 'start',
                });
              }}
              isSourceSubscribed={isSourceSubscribed}
              onToggleSubscribeSource={onToggleSubscribeSource}
              copy={copy} />

            {isBookmarked && bookmarkCollections && (onSetBookmarkFolder || onAddBookmarkTag) && (() => {
              const meta = bookmarkCollections.items[article.id];
              const activeFolderName = meta?.folderId
                ? bookmarkCollections.folders.find(f => f.id === meta.folderId)?.name
                : undefined;
              const tagCount = meta?.tags?.length ?? 0;
              return (
                <div className="mb-4 space-y-2">
                  <button
                    ref={bookmarkOrganizeButton}
                    type="button"
                    data-testid="reader-bookmark-organize-toggle"
                    aria-expanded={bookmarkOrganizeOpen}
                    onClick={() => setBookmarkOrganizeOpen(prev => !prev)}
                    className="choice-pill inline-flex min-h-9 items-center gap-1.5 px-3 text-xs font-semibold"
                  >
                    <Folder size={13} className="text-[var(--accent)]" aria-hidden="true" />
                    <span>
                      {activeFolderName || t('bookmarkOrganizeBtn')}
                      {tagCount > 0 ? ` · ${tagCount} ${t('bookmarkTagsLabel')}` : ''}
                    </span>
                  </button>
                  {bookmarkOrganizeOpen && (
                    <div data-testid="reader-bookmark-organize" className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--line)] bg-[var(--panel-2)] px-3 py-2 text-xs">
                      {onSetBookmarkFolder && (
                        <select data-testid="reader-bookmark-folder-select" aria-label={t('bookmarkFolderLabel')}
                          value={meta?.folderId ?? ''} onChange={e => onSetBookmarkFolder(article.id, e.target.value || undefined)}
                          className="preference-input min-h-8 rounded-full px-2.5 text-xs font-semibold">
                          <option value="">{t('bookmarkNoFolder')}</option>
                          {bookmarkCollections.folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                        </select>
                      )}
                      {(meta?.tags ?? []).map(tag => (
                        <span key={tag} className="inline-flex items-center gap-0.5 rounded-full bg-[var(--control)] px-2 py-0.5 font-medium text-[var(--accent)]">
                          #{tag}
                          {onRemoveBookmarkTag && (
                            <button type="button" onClick={() => onRemoveBookmarkTag(article.id, tag)}
                              aria-label={`#${tag} ${t('sourcesDelete')}`} className="ml-0.5 text-[var(--muted)] hover:text-rose-500">
                              <X size={11} aria-hidden="true" />
                            </button>
                          )}
                        </span>
                      ))}
                      {onAddBookmarkTag && (
                        <form onSubmit={e => { e.preventDefault(); if (!readerTagDraft.trim()) return; onAddBookmarkTag(article.id, readerTagDraft); setReaderTagDraft(''); }}
                          className="inline-flex items-center gap-1">
                          <Tag size={12} className="text-[var(--muted)]" aria-hidden="true" />
                          <input type="text" data-testid="reader-bookmark-tag-input" value={readerTagDraft}
                            onChange={e => setReaderTagDraft(e.target.value)} placeholder={t('bookmarkTagPlaceholder')}
                            className="preference-input min-h-8 w-28 rounded-full px-2.5 text-xs sm:w-36" />
                          <button type="submit" data-testid="reader-bookmark-tag-add" disabled={!readerTagDraft.trim()}
                            className="choice-pill min-h-8 px-2.5 text-xs disabled:opacity-50">+</button>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}

            <ReaderChapterBar items={headingItems} label={copy.chaptersLabel(headingItems.length)}
              onJumpTo={blockId => blockNodesRef.current.get(blockId)?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })} />

            <div className={`reader-prose mt-6 space-y-5 ${textSizeClass} ${effectiveSerif ? 'font-editorial-serif' : ''}`}>
              {lead && (
                <p ref={registerBlockNode('lead')} className={`reader-speech-para reader-lead ${activeBlockId === 'lead' ? 'reader-speaking-active' : ''}`}>
                  {renderWithHighlights(lead, articleQuotes)}
                </p>
              )}
              {loader.heroImage && (
                <ArticleImage key={loader.heroImage} src={loader.heroImage} alt="" sourceShortCode={article.sourceShortCode}
                  sourceColor={article.sourceColor} priority className="aspect-video w-full overflow-hidden rounded-2xl" />
              )}
              <ArticleMedia key={article.id} article={article} heroImage={loader.heroImage} background={backgroundPlayback} />
              <div className={`space-y-5 ${newspaperMode ? `reader-newspaper-body ${twoColumns ? 'reader-newspaper-columns' : ''}` : ''}`}>
                {bodyParagraphs.map((paragraph, index) => {
                  const blockId = `body-${index}`;
                  const isSpeakingBlock = activeBlockId === blockId;
                  const isHeading = headingSet.has(index + bodyStart);
                  const isFirstProse = newspaperMode && !isHeading && index === firstProseIndex;
                  return isHeading ? (
                    <h2 key={index} ref={registerBlockNode(blockId)} className={`reader-speech-para text-[1.2em] ${isSpeakingBlock ? 'reader-speaking-active' : ''}`}>
                      {paragraph}
                    </h2>
                  ) : (
                    <p key={index} ref={registerBlockNode(blockId)} className={`reader-speech-para ${isFirstProse ? 'reader-dropcap' : ''} ${isSpeakingBlock ? 'reader-speaking-active' : ''}`}>
                      {renderWithHighlights(paragraph, articleQuotes)}
                    </p>
                  );
                })}
              </div>
            </div>

            {loader.loadingFullText && (
              <div className="mt-6 space-y-3" role="status">
                <span className="sr-only">{t('readerLoadingText')}</span>
                <div className="image-shimmer h-4 w-full rounded-md" aria-hidden="true" />
                <div className="image-shimmer h-4 w-11/12 rounded-md" aria-hidden="true" />
                <div className="image-shimmer h-4 w-4/5 rounded-md" aria-hidden="true" />
              </div>
            )}

            <ReaderPaywallNotice allowFullText={loader.effectiveAllowFullText} offlineSaved={loader.offlineSaved}
              loadingFullText={loader.loadingFullText} likelyPaywalled={loader.likelyPaywalled}
              publisherOptOut={loader.publisherOptOut} blockedWall={loader.blockedWall}
              fullTextUnavailable={loader.fullTextUnavailable} sourceId={article.sourceId} safeArticleHref={safeArticleHref}
              freeAlternatives={freeAlternatives} copy={copy} onEnableFullText={onEnableFullText}
              onOpenArticle={onOpenArticle} onSearchTopic={onSearchTopic} />

            <ReaderPerspectivesStrip
              currentArticle={article}
              perspectiveArticles={perspectiveArticles}
              sources={sources}
              hasBYOKKey={hasCloudAI(aiConfig)}
              onOpenArticle={onOpenArticle}
              onOpenAISummary={onOpenSummary}
            />

            <ReaderRelatedMedia relatedMedia={relatedMedia} backgroundPlayback={backgroundPlayback}
              onPlayRelatedAudio={onPlayRelatedAudio} onOpenRelatedClip={onOpenRelatedClip}
              onRecordReadingDuration={onRecordReadingDuration} />

            <ReaderFeedNav nextQueuedArticle={nextQueuedArticle} previousArticle={previousArticle} nextArticle={nextArticle}
              articlePosition={articlePosition} copy={copy} onOpenArticle={onOpenArticle} />

            <footer className="mt-8 space-y-3 border-t border-[var(--line)] pt-5 pb-20">
              <div className="flex flex-wrap items-center gap-2.5">
                <button type="button" className="choice-pill inline-flex items-center gap-2" aria-pressed={inQueue} onClick={() => onToggleQueue(article)}>
                  {inQueue ? <Check size={15} aria-hidden="true" /> : <ListPlus size={15} aria-hidden="true" />}
                  {inQueue ? t('readerQueueAdded') : t('readerQueueAdd')}
                </button>
                {isOfflineStorageSupported() && !article.linkIsFeed && (
                  <button type="button" className="choice-pill inline-flex items-center gap-2" disabled={loader.offlineBusy || loader.loadingFullText}
                    onClick={() => void loader.saveOffline()}>
                    <Download size={15} aria-hidden="true" />
                    {loader.offlineSaved ? t('readerRemoveOffline') : t('readerSaveOffline')}
                  </button>
                )}
                {loader.effectiveAllowFullText && onDisableFullText && article.sourceId && (
                  <button type="button" className="choice-pill inline-flex items-center gap-2" onClick={() => onDisableFullText(article.sourceId)}>
                    {copy.fullTextOptInDisable}
                  </button>
                )}
                {loader.fullTextUnavailable && safeArticleHref && (
                  <a href={safeArticleHref} target="_blank" rel="noopener noreferrer" className="choice-pill inline-flex items-center gap-2">
                    <ExternalLink size={15} aria-hidden="true" />{t('readerContinueAtSource')}
                  </a>
                )}
              </div>
              {loader.offlineStatus && <p className="text-sm text-[var(--muted)]" role="status">{loader.offlineStatus}</p>}
              {speech.error && <p role="status" className="text-sm text-[var(--muted)]">{copy.speechError}</p>}
            </footer>
          </article>
        </div>

        {(selectedQuote || quoteToast) && (
          <div className="pointer-events-none absolute inset-x-0 bottom-24 z-30 flex justify-center px-4">
            {selectedQuote ? (
              <div className="pointer-events-auto flex items-center gap-1.5">
                <button type="button" onClick={handleSaveQuote} className="primary-action inline-flex min-h-11 items-center gap-2 px-4 shadow-xl">
                  <Highlighter size={16} aria-hidden="true" />{t('readerHighlightAdd')}
                </button>
                <button
                  type="button"
                  data-testid="reader-quote-card-btn"
                  onClick={() => {
                    const quoteText = selectedQuote;
                    window.getSelection()?.removeAllRanges();
                    setSelectedQuote('');
                    setShareCardInput({
                      quote: quoteText,
                      title: loader.title,
                      sourceName: article.sourceName,
                      categoryLabel: categoryLabel(article.category),
                      publishedLabel: article.publishedAt ? new Date(article.publishedAt).toLocaleDateString(locale) : undefined,
                    });
                  }}
                  className="liquid-glass-dock inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-[var(--ink)] shadow-xl"
                >
                  <Share2 size={15} aria-hidden="true" />
                  <span>{t('readerQuoteAsCard')}</span>
                </button>
              </div>
            ) : (
              <span role="status" className="liquid-glass-dock rounded-full px-4 py-2 text-xs font-semibold text-[var(--ink)] shadow-lg">{quoteToast}</span>
            )}
          </div>
        )}

        <div className="reader-bottom-dock">
          {speech.state !== 'idle' && (
            <ReaderAudioBar speechState={speech.state} speechLoading={speech.loading} speechIndex={speech.activeIndex}
              totalBlocks={speechBlocks.length} speechStatus={speech.status} speechRate={speech.rate} sleepMinutes={speech.sleepMinutes}
              onPrev={() => speech.speakFromIndex(Math.max(0, speech.activeIndex - 1))} onTogglePause={() => void speech.togglePause()}
              onNext={() => speech.speakFromIndex(Math.min(speechBlocks.length - 1, speech.activeIndex + 1))}
              onCycleRate={speech.cycleRate} onCycleSleep={speech.cycleSleepTimer} onStop={speech.stop} />
          )}
          <div role="toolbar" className="reader-actions" aria-label={t('readerMoreActions')}
            data-scroll-hidden={actionsHidden && !showSummary && !shareFeedback && speech.state === 'idle'}>
            <button ref={summaryButton} type="button" className="glass-icon" aria-label={t('readerSummary')}
              aria-haspopup="dialog" aria-controls="reader-summary" onClick={onOpenSummary}>
              <Sparkles size={19} aria-hidden="true" />
            </button>
            {speech.canSpeak && (
              <button type="button" className="glass-icon" aria-label={speech.state !== 'idle' ? t('readerStopAloud') : t('readerReadAloud')}
                aria-pressed={speech.state !== 'idle'}
                onClick={() => (speech.state !== 'idle' ? speech.stop() : speech.speakFromIndex(0))}>
                {speech.state !== 'idle'
                  ? <Square size={17} className="text-[var(--accent)]" fill="currentColor" aria-hidden="true" />
                  : <Volume2 size={19} aria-hidden="true" />}
              </button>
            )}
            <button type="button" className="glass-icon reaction-btn" data-active={isLiked || undefined}
              aria-label={isLiked ? t('unlike') : t('like')} aria-pressed={isLiked} onClick={() => onToggleLike(article)}>
              <Heart size={19} className={isLiked ? 'fill-current text-rose-500 dark:text-rose-400' : undefined} aria-hidden="true" />
            </button>
            <button type="button" className="glass-icon reaction-btn" data-active={isBookmarked || undefined}
              aria-label={isBookmarked ? t('unbookmark') : t('bookmark')} aria-pressed={isBookmarked} onClick={() => onToggleBookmark(article)}>
              <Bookmark size={19} className={isBookmarked ? 'fill-current text-[var(--accent)]' : undefined} aria-hidden="true" />
            </button>
            <button type="button" className="glass-icon" aria-label={t('share')} onClick={handleShare}>
              <Share2 size={19} aria-hidden="true" />
            </button>
            {shareFeedback && <span className="reader-share-feedback" role="status">{shareFeedback}</span>}
            <details ref={menu} className="reader-menu">
              <summary className="glass-icon" aria-label={t('readerMoreActions')}><Ellipsis size={20} aria-hidden="true" /></summary>
              <div className="settings-group">
                <button type="button" className="preference-row settings-link" aria-pressed={inQueue}
                  onClick={() => { onToggleQueue(article); if (menu.current) menu.current.open = false; }}>
                  {inQueue ? <Check aria-hidden="true" /> : <ListPlus aria-hidden="true" />}
                  <span>{inQueue ? t('readerQueueAdded') : t('readerQueueAdd')}</span>
                </button>
                {onToggleRead && (
                  <button type="button" className="preference-row settings-link" aria-pressed={isRead}
                    onClick={() => { onToggleRead(article); if (menu.current) menu.current.open = false; }}>
                    <CheckCircle2 aria-hidden="true" />
                    <span>{isRead ? t('markUnread') : t('markRead')}</span>
                  </button>
                )}
                <button type="button" className="preference-row settings-link" aria-pressed={isDisliked} onClick={() => onToggleDislike(article)}>
                  <ThumbsDown aria-hidden="true" /><span>{t('readerLessLikeThis')}</span>
                </button>
                <button
                  type="button"
                  data-testid="reader-share-card-btn"
                  className="preference-row settings-link"
                  onClick={() => {
                    shareCardOpenerRef.current = menu.current?.querySelector<HTMLElement>('summary') ?? null;
                    if (menu.current) menu.current.open = false;
                    setShareCardInput({
                      title: loader.title,
                      summary: loader.summary,
                      sourceName: article.sourceName,
                      categoryLabel: categoryLabel(article.category),
                      publishedLabel: article.publishedAt ? new Date(article.publishedAt).toLocaleDateString(locale) : undefined,
                    });
                  }}
                >
                  <Share2 aria-hidden="true" /><span>{t('readerShareAsCard')}</span>
                </button>
                {safeArticleHref && (
                  <a href={safeArticleHref} target="_blank" rel="noopener noreferrer" className="preference-row settings-link">
                    <ExternalLink aria-hidden="true" /><span>{t('readerOpenOriginal')}</span>
                  </a>
                )}
              </div>
            </details>
          </div>
        </div>
      </div>

      <ReaderSummaryDialog dialogRef={summaryDialog} article={article} originalParagraphs={loader.originalParagraphs}
        perspectiveArticles={perspectiveArticles} aiConfig={aiConfig} aiLoading={summaryState.aiLoading}
        aiResult={summaryState.aiResult} aiError={summaryState.aiError} hasBYOKKey={summaryState.hasBYOKKey}
        deviceSummary={summaryState.deviceSummary} style={summaryState.style} showSummary={showSummary}
        priorCoverage={summaryState.priorCoverage} contextBullets={summaryState.contextBullets}
        contextLoading={summaryState.contextLoading} contextError={summaryState.contextError}
        loadingFullText={loader.loadingFullText} copy={copy} onChangeStyle={summaryState.handleChangeStyle}
        onRunBYOK={summaryState.handleRunBYOK} onOpenAISettings={onOpenAISettings}
        onLoadContext={() => void summaryState.handleLoadContext()} onOpenArticle={onOpenArticle} onClose={onClose} />

      {shareCardInput && (
        <React.Suspense fallback={null}>
          <LazyShareCardModal
            input={shareCardInput}
            initialTheme={theme === 'dark' ? 'dark' : 'light'}
            onClose={closeShareCard}
          />
        </React.Suspense>
      )}
    </div>
  );
};
