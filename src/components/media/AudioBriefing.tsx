import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSpeechEngine } from '../../hooks/useSpeechEngine';
import { hasCloudAI } from '../../lib/ai/aiClient';
import { synthesizeLocalBriefing } from '../../lib/audio/dailyBriefingSynth';
import { useI18n } from '../../lib/i18n/i18n';
import { getReaderCopy } from '../../lib/i18n/readerCopy';
import type { AIProviderConfig, NewsArticle, TTSProviderConfig } from '../../types/news';
import { BriefingDialog } from './BriefingDialog';
import { BriefingMiniBar } from './BriefingMiniBar';

const BRIEFING_SPEEDS = [0.9, 1, 1.15, 1.35] as const;

interface BriefingSegment {
  text: string;
  label: string;
  bulletIdx: number;
  article?: NewsArticle;
}

export function AudioBriefing({
  articles,
  config,
  ttsConfig,
  open,
  stopSignal = 0,
  autoPlayRequest = 0,
  onOpen,
  onClose,
  onOpenArticle,
  onBeforeSpeak,
  onPlaybackChange,
}: {
  articles: NewsArticle[];
  config: AIProviderConfig;
  ttsConfig: TTSProviderConfig;
  open: boolean;
  stopSignal?: number;
  autoPlayRequest?: number;
  onOpen: () => void;
  onClose: () => void;
  onOpenArticle?: (article: NewsArticle, contextList?: readonly NewsArticle[]) => void;
  onBeforeSpeak?: () => void;
  onPlaybackChange?: (active: boolean) => void;
}) {
  const { lang, locale, t } = useI18n();
  const copy = getReaderCopy(lang);
  const dialog = useRef<HTMLDialogElement>(null);
  const [aiBriefing, setAiBriefing] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const cloud = hasCloudAI(config);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const restoreFocusRef = useRef(true);

  const localBriefing = useMemo(
    () => synthesizeLocalBriefing(articles, lang, new Date(), 5),
    [articles, lang],
  );

  const briefingArticles = useMemo(() => {
    const items: NewsArticle[] = [];
    const seen = new Set<string>();
    for (const bullet of localBriefing.bullets) {
      if (!seen.has(bullet.leadArticle.id)) {
        seen.add(bullet.leadArticle.id);
        items.push(bullet.leadArticle);
      }
    }
    for (const note of localBriefing.quickNotes) {
      if (!seen.has(note.article.id)) {
        seen.add(note.article.id);
        items.push(note.article);
      }
    }
    return items;
  }, [localBriefing]);

  const segments = useMemo<BriefingSegment[]>(() => {
    if (aiBriefing) {
      return [{ text: aiBriefing.trim().slice(0, 2800), label: copy.briefingAiLabel, bulletIdx: -1 }];
    }
    return [
      { text: `${localBriefing.greeting}. ${localBriefing.intro}`, label: copy.briefingIntroLabel, bulletIdx: -1 },
      ...localBriefing.bullets.map((b, idx) => ({
        text: `${b.sources[0] ? `${b.sources[0]}: ` : ''}${b.headline}. ${b.detail !== b.headline ? b.detail : ''}`.trim(),
        label: b.headline,
        bulletIdx: idx,
        article: b.leadArticle,
      })),
      ...(localBriefing.quickNotes.length
        ? [{
            text: `${t('briefingQuickNotes')}: ${localBriefing.quickNotes.map(q => `${q.sourceName}: ${q.title}`).join('. ')}.`,
            label: copy.briefingQuickNotesLabel,
            bulletIdx: -1,
            article: localBriefing.quickNotes[0]?.article,
          }]
        : []),
    ].filter(seg => seg.text.trim().length > 0);
  }, [aiBriefing, localBriefing, copy.briefingAiLabel, copy.briefingIntroLabel, copy.briefingQuickNotesLabel, t]);

  const segmentsRef = useRef(segments);
  segmentsRef.current = segments;

  const speech = useSpeechEngine({
    channel: 'briefing',
    stepsRef: segmentsRef,
    aiConfig: config,
    ttsConfig,
    scenario: 'briefing',
    lang,
    locale,
    rates: BRIEFING_SPEEDS,
    initialRateIndex: 1,
    stopSignal,
    useNativeAndroidSpeech: true,
    onBeforeSpeak,
    onPlaybackChange,
    messages: {
      loading: t('ttsLoadingAudio'),
      fallback: t('ttsFallbackHint'),
      retry: t('retry'),
      paused: t('briefingPause'),
      playing: t('briefingTrigger'),
    },
  });

  useEffect(() => () => {
    const target = previousFocusRef.current;
    previousFocusRef.current = null;
    if (restoreFocusRef.current && target && target.isConnected) {
      target.focus({ preventScroll: true });
    }
  }, []);

  const lastAutoPlayRef = useRef(0);
  useEffect(() => {
    if (open && autoPlayRequest > 0 && autoPlayRequest !== lastAutoPlayRef.current) {
      lastAutoPlayRef.current = autoPlayRequest;
      if (speech.state === 'idle' && segments.length > 0) {
        speech.speakFromIndex(0);
      }
    }
  }, [open, autoPlayRequest, speech.state, segments.length, speech.speakFromIndex]);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (open) {
      restoreFocusRef.current = true;
      if (!previousFocusRef.current && document.activeElement instanceof HTMLElement) {
        previousFocusRef.current = document.activeElement;
      }
      if (element && !element.open) element.showModal();
    } else {
      if (element?.open) element.close();
      const target = previousFocusRef.current;
      previousFocusRef.current = null;
      if (restoreFocusRef.current && target && target.isConnected) {
        target.focus({ preventScroll: true });
      }
    }
  }, [open]);

  const enhanceWithAI = async () => {
    if (!cloud || !articles.length) return;
    setAiLoading(true);
    speech.setStatus(t('readerAnalyzing'));
    try {
      const { createAudioBriefing } = await import('../../lib/ai/aiClient');
      const text = await createAudioBriefing(config, articles, lang);
      setAiBriefing(text);
      speech.setActiveIndex(prev => (prev >= 0 ? 0 : -1));
      speech.setStatus('');
    } catch {
      speech.setStatus(t('retry'));
    } finally {
      setAiLoading(false);
    }
  };

  const handleOpenBulletArticle = (article: NewsArticle) => {
    restoreFocusRef.current = false;
    if (onOpenArticle) onOpenArticle(article, briefingArticles);
    else onClose();
  };

  const activeSegment = speech.activeIndex >= 0 ? segments[speech.activeIndex] : undefined;
  const activeBulletIndex = activeSegment?.bulletIdx ?? -1;
  const progressPct = segments.length > 0 && speech.activeIndex >= 0
    ? Math.min(100, Math.round(((speech.activeIndex + 1) / segments.length) * 100))
    : 0;

  return (
    <>
      <BriefingDialog
        dialogRef={dialog}
        articlesCount={articles.length}
        localBriefing={localBriefing}
        aiBriefing={aiBriefing}
        aiLoading={aiLoading}
        cloud={cloud}
        canSpeak={speech.canSpeak}
        canAdjustSpeed={speech.canAdjustSpeed}
        state={speech.state}
        ttsLoading={speech.loading}
        activeSegmentIndex={speech.activeIndex}
        activeBulletIndex={activeBulletIndex}
        segmentsLength={segments.length}
        speed={speech.rate}
        status={speech.status}
        copy={copy}
        onClose={onClose}
        onPlayFromIndex={idx => speech.speakFromIndex(idx)}
        onTogglePause={() => void speech.togglePause()}
        onStop={speech.stop}
        onCycleSpeed={speech.cycleRate}
        onEnhanceWithAI={() => void enhanceWithAI()}
        onOpenBulletArticle={handleOpenBulletArticle}
      />

      {!open && speech.state !== 'idle' && (
        <BriefingMiniBar
          copy={copy}
          label={activeSegment?.label}
          activeSegmentArticle={activeSegment?.article}
          canOpenArticle={Boolean(onOpenArticle)}
          state={speech.state}
          ttsLoading={speech.loading}
          activeSegmentIndex={speech.activeIndex}
          segmentsLength={segments.length}
          canAdjustSpeed={speech.canAdjustSpeed}
          speed={speech.rate}
          progressPct={progressPct}
          onOpen={onOpen}
          onPlayFromIndex={idx => speech.speakFromIndex(idx)}
          onTogglePause={() => void speech.togglePause()}
          onStop={speech.stop}
          onCycleSpeed={speech.cycleRate}
          onOpenArticle={handleOpenBulletArticle}
        />
      )}
    </>
  );
}
