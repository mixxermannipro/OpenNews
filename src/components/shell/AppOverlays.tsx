import { Capacitor } from '@capacitor/core';
import { lazy, Suspense, type Dispatch, type SetStateAction } from 'react';
import type { useAIConfig } from '../../hooks/useAIConfig';
import type { useAppNavigation } from '../../hooks/useAppNavigation';
import type { useAudioSession } from '../../hooks/useAudioSession';
import type { useFeedEngine } from '../../hooks/useFeedEngine';
import type { useGlobalShortcuts } from '../../hooks/useGlobalShortcuts';
import type { useOfflinePack } from '../../hooks/useOfflinePack';
import type { usePersonalizationState } from '../../hooks/usePersonalizationState';
import type { usePreferences } from '../../hooks/usePreferences';
import type { useReaderSettings } from '../../hooks/useReaderSettings';
import type { useSources } from '../../hooks/useSources';
import type { useUserCollections } from '../../hooks/useUserCollections';
import { useI18n } from '../../lib/i18n/i18n';
import type { AppPreferences } from '../../lib/storage/preferences';
import type { NewsArticle } from '../../types/news';
import { ErrorBoundary } from './ErrorBoundary';
import { ShortcutsHelpModal } from './ShortcutsHelpModal';
import { UndoToastHost } from './UndoToastHost';

const AudioBriefing = lazy(() => import('../media/AudioBriefing').then(m => ({ default: m.AudioBriefing })));
const ArticleReaderModal = lazy(() => import('../reader/ArticleReaderModal').then(m => ({ default: m.ArticleReaderModal })));
const MiniAudioPlayer = lazy(() => import('../media/MiniAudioPlayer').then(m => ({ default: m.MiniAudioPlayer })));

export function AppOverlays({
  prefs,
  nav,
  src,
  ai,
  reader,
  audio,
  personalization,
  collections,
  feeds,
  offlinePack,
  shortcuts,
  reducedMotion,
  briefingAutoPlayRequest,
  setPendingClipUrl,
  updatePreferences,
  handleOpenArticle,
}: {
  prefs: ReturnType<typeof usePreferences>;
  nav: ReturnType<typeof useAppNavigation>;
  src: ReturnType<typeof useSources>;
  ai: ReturnType<typeof useAIConfig>;
  reader: ReturnType<typeof useReaderSettings>;
  audio: ReturnType<typeof useAudioSession>;
  personalization: ReturnType<typeof usePersonalizationState>;
  collections: ReturnType<typeof useUserCollections>;
  feeds: ReturnType<typeof useFeedEngine>;
  offlinePack: ReturnType<typeof useOfflinePack>;
  shortcuts: ReturnType<typeof useGlobalShortcuts>;
  reducedMotion: boolean;
  briefingAutoPlayRequest: number;
  setPendingClipUrl: Dispatch<SetStateAction<string | undefined>>;
  updatePreferences: (next: AppPreferences) => void;
  handleOpenArticle: (article: NewsArticle, contextList?: readonly NewsArticle[]) => void;
}) {
  const { t } = useI18n();
  const activeArticleSourceLanguage = nav.activeArticle
    ? src.sources.find(s => s.id === nav.activeArticle?.sourceId)?.language
    : undefined;
  return (
    <>
      {(Boolean(nav.location.briefing) || audio.briefingActive) && (
        <ErrorBoundary inline resetKey="briefing" onDismiss={nav.goBack}><Suspense fallback={null}>
          <AudioBriefing
            articles={feeds.todayLeadArticles}
            config={ai.aiConfig}
            ttsConfig={ai.ttsConfig}
            open={Boolean(nav.location.briefing)}
            stopSignal={audio.briefingStopSignal}
            autoPlayRequest={briefingAutoPlayRequest}
            onOpen={() => nav.navigate({ briefing: true })}
            onClose={nav.goBack}
            onOpenArticle={handleOpenArticle}
            onBeforeSpeak={audio.closeAudioSession}
            onPlaybackChange={audio.setBriefingActive}
          />
        </Suspense></ErrorBoundary>
      )}

      {audio.activeAudio && (
        <ErrorBoundary inline resetKey={audio.activeAudio.media.url} onDismiss={audio.closeAudioSession}><Suspense fallback={null}>
          <MiniAudioPlayer
            track={audio.activeAudio}
            initialSeconds={audio.activeAudio.isLive ? 0 : (reader.audioPositions[audio.activeAudio.media.url]?.seconds ?? 0)}
            background={prefs.backgroundPlayback}
            togglePlaySignal={audio.audioToggleSignal}
            nextTrack={audio.audioQueue[0]}
            queue={audio.audioQueue}
            onNextTrack={audio.audioQueue.length > 0 ? audio.handleNextAudioTrack : undefined}
            onPlayQueuedTrack={audio.handlePlayQueuedTrack}
            onRemoveQueuedTrack={audio.handleRemoveQueuedTrack}
            onClearQueue={audio.handleClearAudioQueue}
            onSavePosition={reader.saveAudioPosition}
            onEngaged={personalization.handleRecordReadingDuration}
            onOpenArticle={handleOpenArticle}
            onClose={audio.closeAudioSession}
          />
        </Suspense></ErrorBoundary>
      )}

      <UndoToastHost
        hidden={Boolean(nav.activeArticle)}
        mutedSourceToast={personalization.mutedSourceToast}
        undoDismiss={personalization.undoDismiss}
        onUndoMuteSource={personalization.handleUndoMuteSource}
        onUndoDismiss={personalization.handleUndoDismiss}
      />

      <ShortcutsHelpModal
        open={shortcuts.showShortcutsHelp}
        closing={shortcuts.shortcutsClosing}
        reducedMotion={reducedMotion}
        onClose={shortcuts.closeShortcutsHelp}
      />

      {nav.activeArticle && (
        <ErrorBoundary inline resetKey={nav.activeArticle.id}><Suspense fallback={(
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px]" onClick={nav.goBack}>
            <div className="reader-surface flex h-[100dvh] sm:h-[92vh] w-full max-w-3xl items-center justify-center sm:rounded-[30px] shadow-2xl">
              <p className="text-sm font-medium text-[var(--muted)]">{t('loadingView')}</p>
            </div>
          </div>
        )}>
          <ArticleReaderModal
            key={nav.activeArticle.id}
            article={nav.activeArticle}
            allArticles={feeds.allArticles}
            perspectiveArticles={feeds.perspectiveArticles}
            sourceLanguage={activeArticleSourceLanguage}
            translate={Boolean(
              prefs.autoTranslate
              && Capacitor.getPlatform() === 'android'
              && activeArticleSourceLanguage
              && activeArticleSourceLanguage !== prefs.activeLanguage,
            )}
            backgroundPlayback={prefs.backgroundPlayback}
            reducedMotion={reducedMotion}
            isBookmarked={personalization.normalizedProfile.bookmarkedIds.includes(nav.activeArticle.id)}
            isLiked={personalization.normalizedProfile.likedIds.includes(nav.activeArticle.id)}
            isDisliked={personalization.normalizedProfile.dislikedIds.includes(nav.activeArticle.id)}
            isRead={personalization.normalizedProfile.readIds.includes(nav.activeArticle.id)}
            inQueue={reader.readingQueueIds.includes(nav.activeArticle.id)}
            nextQueuedArticle={feeds.nextQueuedArticle}
            highlights={reader.highlights}
            aiConfig={ai.aiConfig}
            ttsConfig={ai.ttsConfig}
            textScale={prefs.preferences.textScale}
            onTextScale={textScale => updatePreferences({ ...prefs.preferences, textScale })}
            theme={prefs.theme}
            onTheme={prefs.setTheme}
            fontFamily={reader.fontFamily}
            newspaperMode={reader.newspaperMode}
            onFontFamily={reader.setFontFamily}
            onNewspaperMode={reader.setNewspaperMode}
            onToggleBookmark={personalization.handleToggleBookmark}
            onToggleLike={personalization.handleToggleLike}
            onToggleDislike={personalization.handleToggleDislike}
            onToggleRead={personalization.handleToggleRead}
            onToggleQueue={collections.handleToggleQueue}
            onAddHighlight={collections.handleAddHighlight}
            onOpenArticle={handleOpenArticle}
            onPlayRelatedAudio={link => audio.playRelatedAudio({ article: link.article, media: link.media })}
            onOpenRelatedClip={link => { setPendingClipUrl(link.media.url); nav.navigate({ tab: 'media' }); }}
            onRecordReadingDuration={personalization.handleRecordReadingDuration}
            onOpenAISettings={() => nav.openSettings('ai')}
            onBeforeSpeak={audio.stopAllForReaderSpeech}
            stopSpeechSignal={audio.readerStopSignal}
            showSummary={Boolean(nav.location.summary)}
            onOpenSummary={() => nav.navigate({ article: nav.activeArticle, summary: true })}
            onClose={nav.goBack}
            initialReadingRatio={reader.readingProgress[nav.activeArticle.id]?.ratio}
            onSaveReadingProgress={reader.saveReadingProgress}
            previousArticle={feeds.readerNeighbors.previous}
            nextArticle={feeds.readerNeighbors.next}
            articlePosition={feeds.readerNeighbors.index >= 0 ? { current: feeds.readerNeighbors.index + 1, total: feeds.readerNeighbors.total } : undefined}
            onSearchTopic={() => nav.navigate({ tab: 'discover' })}
            allowFullText={Boolean(nav.activeArticle.sourceId && (prefs.preferences.fullTextSourceIds ?? []).includes(nav.activeArticle.sourceId))}
            onEnableFullText={prefs.enableFullTextSource}
            onDisableFullText={prefs.disableFullTextSource}
            onOfflineChange={() => void offlinePack.refreshOfflineLinks()}
            bookmarkCollections={collections.bookmarkCollections}
            onSetBookmarkFolder={collections.handleSetBookmarkFolder}
            onAddBookmarkTag={collections.handleAddBookmarkTag}
            onRemoveBookmarkTag={collections.handleRemoveBookmarkTag}
            sources={src.sources}
            isSourceSubscribed={Boolean(nav.activeArticle.sourceId && src.sources.find(s => s.id === nav.activeArticle?.sourceId)?.subscribed)}
            onToggleSubscribeSource={src.toggleSubscribe}
          />
        </Suspense></ErrorBoundary>
      )}
    </>
  );
}
