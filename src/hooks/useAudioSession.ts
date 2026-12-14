import { useCallback, useReducer, useState, type Dispatch, type SetStateAction } from 'react';
import type { ActiveAudioTrack } from '../components/MiniAudioPlayer';
import { RADIO_PLAY_COUNTS_STORAGE_KEY, recordRadioPlay } from '../lib/audio/radioUsage';
import type { PlayableMedia } from '../lib/reader/articleMedia';
import { normalizeProfile, recordFormatInteraction } from '../lib/search/personalization';
import type { NewsArticle, NewsSource, PersonalizationProfile } from '../types/news';
import { useLocalStorage } from './useLocalStorage';

export interface AudioSessionState {
  activeAudio: ActiveAudioTrack | null;
  audioQueue: ActiveAudioTrack[];
}

export type AudioSessionAction =
  | { type: 'PLAY'; track: ActiveAudioTrack; queue?: ActiveAudioTrack[] }
  | { type: 'NEXT' }
  | { type: 'PLAY_QUEUED'; index: number }
  | { type: 'REMOVE_QUEUED'; index: number }
  | { type: 'CLEAR_QUEUE' }
  | { type: 'CLOSE' };

export const INITIAL_AUDIO_SESSION: AudioSessionState = {
  activeAudio: null,
  audioQueue: [],
};

export function audioSessionReducer(state: AudioSessionState, action: AudioSessionAction): AudioSessionState {
  switch (action.type) {
    case 'PLAY':
      return {
        activeAudio: action.track,
        audioQueue: action.queue ?? [],
      };
    case 'NEXT': {
      if (state.audioQueue.length === 0) return state;
      const [next, ...rest] = state.audioQueue;
      return { activeAudio: next, audioQueue: rest };
    }
    case 'PLAY_QUEUED': {
      const chosen = state.audioQueue[action.index];
      if (!chosen) return state;
      return {
        activeAudio: chosen,
        audioQueue: state.audioQueue.slice(action.index + 1),
      };
    }
    case 'REMOVE_QUEUED':
      return {
        ...state,
        audioQueue: state.audioQueue.filter((_, index) => index !== action.index),
      };
    case 'CLEAR_QUEUE':
      return { ...state, audioQueue: [] };
    case 'CLOSE':
      return INITIAL_AUDIO_SESSION;
  }
}

export function useAudioSession({
  sourcesById,
  setProfile,
}: {
  sourcesById: Map<string, NewsSource>;
  setProfile: Dispatch<SetStateAction<PersonalizationProfile>>;
}) {
  const [session, dispatch] = useReducer(audioSessionReducer, INITIAL_AUDIO_SESSION);
  const [briefingActive, setBriefingActive] = useState(false);
  const [briefingStopSignal, setBriefingStopSignal] = useState(0);
  const [readerStopSignal, setReaderStopSignal] = useState(0);
  const [audioToggleSignal, setAudioToggleSignal] = useState(0);

  const [radioFavorites, setRadioFavorites] = useLocalStorage<string[]>('opennews_radio_favorites', []);
  const [radioPlayCounts, setRadioPlayCounts] = useLocalStorage<Record<string, number>>(RADIO_PLAY_COUNTS_STORAGE_KEY, {});

  const handlePlayPersistentAudio = useCallback((
    article: NewsArticle,
    media: PlayableMedia,
    queue?: ActiveAudioTrack[],
  ) => {
    if (session.activeAudio?.media.url === media.url) {
      setAudioToggleSignal(n => n + 1);
      return;
    }
    setBriefingStopSignal(n => n + 1);
    dispatch({ type: 'PLAY', track: { article, media }, queue: queue ?? [] });
    const src = sourcesById.get(article.sourceId);
    setProfile(prev => recordFormatInteraction(normalizeProfile(prev), 'audio', 0.8, { region: src?.region, sourceId: article.sourceId }));
  }, [session.activeAudio?.media.url, sourcesById, setProfile]);

  const handlePlayRadioStation = useCallback((track: ActiveAudioTrack) => {
    if (session.activeAudio?.media.url === track.media.url) {
      setAudioToggleSignal(n => n + 1);
      return;
    }
    setBriefingStopSignal(n => n + 1);
    dispatch({ type: 'PLAY', track, queue: [] });
    if (track.radioStation) {
      const stationId = track.radioStation.id;
      const stationRegion = track.radioStation.region;
      setRadioPlayCounts(previous => recordRadioPlay(previous, stationId));
      setProfile(prev => recordFormatInteraction(normalizeProfile(prev), 'radio', 0.8, { region: stationRegion }));
    }
  }, [session.activeAudio?.media.url, setRadioPlayCounts, setProfile]);

  const handleToggleRadioFavorite = useCallback((stationId: string) => {
    setRadioFavorites(prev => (
      prev.includes(stationId) ? prev.filter(id => id !== stationId) : [stationId, ...prev]
    ));
  }, [setRadioFavorites]);

  const handleNextAudioTrack = useCallback(() => {
    dispatch({ type: 'NEXT' });
  }, []);

  const handlePlayQueuedTrack = useCallback((index: number) => {
    dispatch({ type: 'PLAY_QUEUED', index });
  }, []);

  const handleRemoveQueuedTrack = useCallback((index: number) => {
    dispatch({ type: 'REMOVE_QUEUED', index });
  }, []);

  const handleClearAudioQueue = useCallback(() => {
    dispatch({ type: 'CLEAR_QUEUE' });
  }, []);

  const closeAudioSession = useCallback(() => {
    dispatch({ type: 'CLOSE' });
  }, []);

  const stopAllForReaderSpeech = useCallback(() => {
    dispatch({ type: 'CLOSE' });
    setBriefingStopSignal(n => n + 1);
  }, []);

  const playRelatedAudio = useCallback((track: ActiveAudioTrack) => {
    setBriefingStopSignal(n => n + 1);
    setReaderStopSignal(n => n + 1);
    dispatch({ type: 'PLAY', track, queue: [] });
  }, []);

  return {
    activeAudio: session.activeAudio,
    audioQueue: session.audioQueue,
    briefingActive,
    setBriefingActive,
    briefingStopSignal,
    readerStopSignal,
    audioToggleSignal,
    radioFavorites,
    setRadioFavorites,
    radioPlayCounts,
    setRadioPlayCounts,
    handlePlayPersistentAudio,
    handlePlayRadioStation,
    handleToggleRadioFavorite,
    handleNextAudioTrack,
    handlePlayQueuedTrack,
    handleRemoveQueuedTrack,
    handleClearAudioQueue,
    closeAudioSession,
    stopAllForReaderSpeech,
    playRelatedAudio,
  };
}
