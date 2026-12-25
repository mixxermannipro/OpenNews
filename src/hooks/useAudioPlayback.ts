import { useCallback, useEffect, useRef, useState } from 'react';
import { claimAudioChannel, releaseAudioChannel } from '../lib/audio/audioCoordinator';
import { AUDIO_SPEEDS, AUDIO_SPEED_STORAGE_KEY, type ActiveAudioTrack } from '../lib/audio/audioTypes';
import {
  addNativeAudioListener,
  isNativeAudioAvailable,
  pauseNativeAudio,
  playNativeAudio,
  resumeNativeAudio,
  seekNativeAudio,
  seekNativeAudioBy,
  setNativeAudioSpeed,
  stopNativeAudio,
  type NativeAudioPlaybackState,
} from '../lib/audio/nativeAudio';
import { triggerHaptic } from '../lib/platform/haptics';
import { safeStorageGetRaw, safeStorageSetRaw } from '../lib/storage/storage';
import type { NewsArticle } from '../types/news';

export type SleepTimerChoice = null | 15 | 30 | 45 | 'end-of-episode';
const EPISODE_SLEEP_CHOICES: readonly SleepTimerChoice[] = [null, 15, 30, 45, 'end-of-episode'];
const LIVE_SLEEP_CHOICES: readonly SleepTimerChoice[] = [null, 15, 30, 45];

function loadSavedSpeedIndex(): number {
  const raw = safeStorageGetRaw(AUDIO_SPEED_STORAGE_KEY);
  if (!raw) return 1;
  const parsed = Number(raw);
  const idx = AUDIO_SPEEDS.findIndex(s => s === parsed);
  return idx >= 0 ? idx : 1;
}

export function useAudioPlayback({
  track,
  initialSeconds,
  background,
  togglePlaySignal = 0,
  liveBadge,
  nextTrack,
  onNextTrack,
  onSavePosition,
  onEngaged,
  onClose,
}: {
  track: ActiveAudioTrack;
  initialSeconds: number;
  background: boolean;
  togglePlaySignal?: number;
  liveBadge: string;
  nextTrack?: ActiveAudioTrack;
  onNextTrack?: () => void;
  onSavePosition: (url: string, seconds: number, duration: number) => void;
  onEngaged: (article: NewsArticle, seconds: number) => void;
  onClose: () => void;
}) {
  const nativeMode = isNativeAudioAvailable();
  const audioRef = useRef<HTMLAudioElement>(null);
  const isLive = Boolean(track.isLive);

  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(isLive);
  const [audioError, setAudioError] = useState(false);
  const [currentTime, setCurrentTime] = useState(isLive ? 0 : initialSeconds);
  const [duration, setDuration] = useState(isLive ? 0 : (track.media.durationSec || track.article.durationSec || 0));
  const [speedIndex, setSpeedIndex] = useState(loadSavedSpeedIndex);
  const [sleepChoice, setSleepChoice] = useState<SleepTimerChoice>(null);
  const [sleepRemainingMin, setSleepRemainingMin] = useState<number | null>(null);

  const sleepEndsAtRef = useRef<number | null>(null);
  const sleepChoiceRef = useRef<SleepTimerChoice>(sleepChoice);
  sleepChoiceRef.current = sleepChoice;
  const lastSavedRef = useRef(0);
  const engagedRef = useRef(false);
  const playStartRef = useRef<number | null>(null);
  const onNextTrackRef = useRef(onNextTrack);
  onNextTrackRef.current = onNextTrack;
  const onSavePositionRef = useRef(onSavePosition);
  onSavePositionRef.current = onSavePosition;
  const onEngagedRef = useRef(onEngaged);
  onEngagedRef.current = onEngaged;
  const durationRef = useRef(duration);
  durationRef.current = duration;
  const currentTimeRef = useRef(currentTime);
  currentTimeRef.current = currentTime;
  const claimTokenRef = useRef<number | undefined>(undefined);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const onExternalSpeed = () => setSpeedIndex(loadSavedSpeedIndex());
    window.addEventListener('opennews:audio-speed', onExternalSpeed);
    return () => window.removeEventListener('opennews:audio-speed', onExternalSpeed);
  }, []);

  const stopForYield = useCallback(() => {
    if (nativeMode) void stopNativeAudio().catch(() => {});
    else audioRef.current?.pause();
    onCloseRef.current();
  }, [nativeMode]);

  const claimPlaybackChannel = useCallback(() => {
    claimTokenRef.current = claimAudioChannel('podcast-radio', stopForYield);
    document.querySelectorAll<HTMLMediaElement>('video').forEach(video => video.pause());
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }, [stopForYield]);

  useEffect(() => () => {
    if (nativeMode) void stopNativeAudio().catch(() => {});
    releaseAudioChannel('podcast-radio', claimTokenRef.current);
  }, [nativeMode]);

  const speed = isLive ? 1 : AUDIO_SPEEDS[speedIndex];
  const progress = !isLive && duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  useEffect(() => {
    if (isLive && sleepChoice === 'end-of-episode') setSleepChoice(null);
  }, [isLive, sleepChoice]);

  useEffect(() => {
    if (typeof sleepChoice !== 'number') {
      sleepEndsAtRef.current = null;
      setSleepRemainingMin(null);
      return;
    }
    const endAt = Date.now() + sleepChoice * 60_000;
    sleepEndsAtRef.current = endAt;
    setSleepRemainingMin(sleepChoice);
    const id = window.setInterval(() => {
      const target = sleepEndsAtRef.current;
      if (!target) return;
      const remMs = target - Date.now();
      if (remMs <= 0) {
        window.clearInterval(id);
        sleepEndsAtRef.current = null;
        setSleepRemainingMin(null);
        setSleepChoice(null);
        if (nativeMode) void pauseNativeAudio().catch(() => {});
        else audioRef.current?.pause();
        return;
      }
      setSleepRemainingMin(Math.max(1, Math.ceil(remMs / 60_000)));
    }, 15_000);
    return () => window.clearInterval(id);
  }, [sleepChoice, nativeMode]);

  const cycleSleepTimer = useCallback(() => {
    triggerHaptic('selection');
    const choices = isLive ? LIVE_SLEEP_CHOICES : EPISODE_SLEEP_CHOICES;
    const idx = choices.indexOf(sleepChoice);
    setSleepChoice(choices[(idx + 1) % choices.length]);
  }, [isLive, sleepChoice]);

  useEffect(() => {
    engagedRef.current = false;
    lastSavedRef.current = 0;
    setAudioError(false);
    const initialDur = isLive ? 0 : (track.media.durationSec || track.article.durationSec || 0);
    const safeInitial = !isLive && initialDur > 0 && initialSeconds >= initialDur - 5 ? 0 : (isLive ? 0 : initialSeconds);
    setCurrentTime(safeInitial);
    setDuration(initialDur);
    setPlaying(false);
    setBuffering(isLive);

    if (nativeMode) {
      let active = true;
      let handlePromise: ReturnType<typeof addNativeAudioListener> | undefined;
      const applyNativeState = (state: NativeAudioPlaybackState) => {
        if (!active || (state.url && state.url !== track.media.url)) return;
        setPlaying(state.playing);
        setBuffering(state.buffering);
        setAudioError(state.error);
        if (!isLive) {
          setCurrentTime(state.currentTime);
          if (state.duration > 0) setDuration(state.duration);
          const now = Date.now();
          if (state.playing && now - lastSavedRef.current >= 3000) {
            lastSavedRef.current = now;
            onSavePositionRef.current(track.media.url, state.currentTime, state.duration || durationRef.current);
          }
        }
        if (state.playing && !playStartRef.current) {
          playStartRef.current = Date.now();
        } else if (!state.playing && playStartRef.current) {
          if (!engagedRef.current) {
            const secs = Math.round((Date.now() - playStartRef.current) / 1000);
            if (secs >= 5) {
              engagedRef.current = true;
              onEngagedRef.current(track.article, secs);
            }
          }
          playStartRef.current = null;
        }
        if (state.ended) {
          if (!isLive) {
            onSavePositionRef.current(track.media.url, state.duration || state.currentTime, state.duration || state.currentTime);
          }
          if (sleepChoiceRef.current === 'end-of-episode') {
            setSleepChoice(null);
            return;
          }
          onNextTrackRef.current?.();
        }
      };

      handlePromise = addNativeAudioListener(applyNativeState);
      claimPlaybackChannel();
      void playNativeAudio({
        url: track.media.url,
        title: track.article.title,
        artist: isLive ? `${track.article.sourceName} · ${liveBadge}` : track.article.sourceName,
        artworkUrl: track.article.imageUrl,
        isLive,
        initialSeconds: safeInitial,
        speed: isLive ? 1 : AUDIO_SPEEDS[speedIndex],
        stationId: track.radioStation?.id,
      }).then(applyNativeState).catch(() => {
        if (active) {
          setBuffering(false);
          setAudioError(true);
        }
      });

      return () => {
        active = false;
        if (!isLive) onSavePositionRef.current(track.media.url, currentTimeRef.current, durationRef.current || 0);
        void handlePromise?.then(h => h.remove()).catch(() => {});
      };
    }

    const el = audioRef.current;
    if (!el) return;
    if (el.getAttribute('src') !== track.media.url) el.setAttribute('src', track.media.url);

    let disposed = false;
    let playInFlight = false;
    let playStarted = false;

    const attemptPlay = () => {
      if (disposed || playInFlight || playStarted) return;
      playInFlight = true;
      let result: Promise<void> | undefined;
      try {
        result = el.play();
      } catch {
        playInFlight = false;
        return;
      }
      if (result && typeof result.then === 'function') {
        result.then(
          () => {
            playInFlight = false;
            if (!disposed) playStarted = true;
          },
          () => {
            playInFlight = false;
          },
        );
      } else {
        playInFlight = false;
        playStarted = true;
      }
    };

    const handleLoaded = () => {
      setAudioError(false);
      if (isLive) {
        setDuration(0);
        el.playbackRate = 1;
        void el.play().catch(() => {});
        return;
      }
      const dur = Number.isFinite(el.duration) && el.duration > 0
        ? el.duration
        : (track.media.durationSec || track.article.durationSec || 0);
      setDuration(dur);
      if (initialSeconds > 3 && (!dur || initialSeconds < dur - 5)) {
        try {
          el.currentTime = initialSeconds;
          setCurrentTime(initialSeconds);
        } catch {
          // Ungepufferte Streams können Seek zunächst ablehnen
        }
      } else if (dur > 0 && initialSeconds >= dur - 5) {
        setCurrentTime(0);
      }
      el.playbackRate = speed;
      attemptPlay();
    };

    const handleWaiting = () => setBuffering(true);
    const handleCanPlay = () => setBuffering(false);
    const handlePlay = () => {
      playStarted = true;
      claimPlaybackChannel();
      setAudioError(false);
      setBuffering(false);
      setPlaying(true);
      playStartRef.current = Date.now();
    };
    const handlePause = () => {
      setPlaying(false);
      setBuffering(false);
      if (playStartRef.current && !engagedRef.current) {
        const secs = Math.round((Date.now() - playStartRef.current) / 1000);
        if (secs >= 5) {
          engagedRef.current = true;
          onEngagedRef.current(track.article, secs);
        }
      }
      playStartRef.current = null;
      if (!isLive) onSavePositionRef.current(track.media.url, el.currentTime, el.duration || durationRef.current);
    };
    const handleTime = () => {
      if (isLive) return;
      setCurrentTime(el.currentTime);
      if (Number.isFinite(el.duration) && el.duration > 0) setDuration(el.duration);
      const now = Date.now();
      if (now - lastSavedRef.current >= 3000) {
        lastSavedRef.current = now;
        onSavePositionRef.current(track.media.url, el.currentTime, el.duration || 0);
      }
    };
    const handleEnded = () => {
      setPlaying(false);
      setBuffering(false);
      if (!isLive) {
        const finalPos = el.duration || currentTimeRef.current;
        onSavePositionRef.current(track.media.url, finalPos, finalPos);
      }
      if (sleepChoiceRef.current === 'end-of-episode') {
        setSleepChoice(null);
        return;
      }
      onNextTrackRef.current?.();
    };
    const handleError = () => {
      setPlaying(false);
      setBuffering(false);
      setAudioError(true);
    };

    el.addEventListener('loadedmetadata', handleLoaded);
    el.addEventListener('waiting', handleWaiting);
    el.addEventListener('canplay', handleCanPlay);
    el.addEventListener('play', handlePlay);
    el.addEventListener('pause', handlePause);
    el.addEventListener('timeupdate', handleTime);
    el.addEventListener('ended', handleEnded);
    el.addEventListener('error', handleError);

    if (isLive) {
      el.load();
      void el.play().catch(() => {});
    } else if (el.readyState >= 1) {
      handleLoaded();
    } else {
      el.playbackRate = speed;
      attemptPlay();
    }

    return () => {
      disposed = true;
      if (!isLive) onSavePositionRef.current(track.media.url, el.currentTime, el.duration || 0);
      el.pause();
      if (isLive) {
        el.removeAttribute('src');
        el.load();
      }
      el.removeEventListener('loadedmetadata', handleLoaded);
      el.removeEventListener('waiting', handleWaiting);
      el.removeEventListener('canplay', handleCanPlay);
      el.removeEventListener('play', handlePlay);
      el.removeEventListener('pause', handlePause);
      el.removeEventListener('timeupdate', handleTime);
      el.removeEventListener('ended', handleEnded);
      el.removeEventListener('error', handleError);
    };
  }, [track.media.url, isLive, nativeMode, claimPlaybackChannel]);

  useEffect(() => {
    if (nativeMode) {
      if (!isLive) void setNativeAudioSpeed(speed).catch(() => {});
      return;
    }
    if (audioRef.current) audioRef.current.playbackRate = speed;
  }, [speed, isLive, nativeMode]);

  useEffect(() => {
    if (background) return;
    const onHide = () => {
      if (!document.hidden) return;
      if (nativeMode) void pauseNativeAudio().catch(() => {});
      else audioRef.current?.pause();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [background, nativeMode]);

  useEffect(() => {
    if (nativeMode || !('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.article.title,
      artist: isLive ? `${track.article.sourceName} · ${liveBadge}` : track.article.sourceName,
      artwork: track.article.imageUrl ? [{ src: track.article.imageUrl }] : undefined,
    });
    const seekByDelta = (delta: number) => {
      const el = audioRef.current;
      if (!el || isLive) return;
      el.currentTime = Math.max(0, Math.min(el.duration || Infinity, el.currentTime + delta));
    };
    navigator.mediaSession.setActionHandler('play', () => { void audioRef.current?.play().catch(() => {}); });
    navigator.mediaSession.setActionHandler('pause', () => audioRef.current?.pause());
    navigator.mediaSession.setActionHandler('seekbackward', isLive ? null : () => seekByDelta(-15));
    navigator.mediaSession.setActionHandler('seekforward', isLive ? null : () => seekByDelta(30));
    navigator.mediaSession.setActionHandler('nexttrack', !isLive && nextTrack && onNextTrack ? () => onNextTrack() : null);
    return () => {
      navigator.mediaSession.setActionHandler('play', null);
      navigator.mediaSession.setActionHandler('pause', null);
      navigator.mediaSession.setActionHandler('seekbackward', null);
      navigator.mediaSession.setActionHandler('seekforward', null);
      navigator.mediaSession.setActionHandler('nexttrack', null);
    };
  }, [track, nextTrack, onNextTrack, isLive, liveBadge, nativeMode]);

  useEffect(() => {
    safeStorageSetRaw(AUDIO_SPEED_STORAGE_KEY, String(AUDIO_SPEEDS[speedIndex]));
  }, [speedIndex]);

  const togglePlay = useCallback(() => {
    if (nativeMode) {
      if (playing) {
        void pauseNativeAudio().catch(() => {});
      } else {
        if (isLive) setBuffering(true);
        claimPlaybackChannel();
        void resumeNativeAudio().catch(() => {
          setBuffering(false);
          setAudioError(true);
        });
      }
      return;
    }
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      if (isLive) {
        setBuffering(true);
        if (!el.getAttribute('src')) {
          el.setAttribute('src', track.media.url);
          el.load();
        }
      }
      void el.play().catch(() => {
        setBuffering(false);
        setAudioError(true);
      });
    } else {
      el.pause();
    }
  }, [nativeMode, playing, isLive, claimPlaybackChannel, track.media.url]);

  const togglePlayRef = useRef(togglePlay);
  togglePlayRef.current = togglePlay;
  const lastToggleSignalRef = useRef(togglePlaySignal);
  useEffect(() => {
    if (togglePlaySignal !== lastToggleSignalRef.current) {
      lastToggleSignalRef.current = togglePlaySignal;
      togglePlayRef.current();
    }
  }, [togglePlaySignal]);

  const retryLiveStream = useCallback(() => {
    if (nativeMode) {
      setAudioError(false);
      setBuffering(true);
      void playNativeAudio({
        url: track.media.url,
        title: track.article.title,
        artist: `${track.article.sourceName} · ${liveBadge}`,
        artworkUrl: track.article.imageUrl,
        isLive: true,
        speed: 1,
        stationId: track.radioStation?.id,
      }).catch(() => {
        setBuffering(false);
        setAudioError(true);
      });
      return;
    }
    const el = audioRef.current;
    if (!el) return;
    setAudioError(false);
    setBuffering(true);
    el.setAttribute('src', track.media.url);
    el.load();
    void el.play().catch(() => {
      setBuffering(false);
      setAudioError(true);
    });
  }, [nativeMode, track, liveBadge]);

  const seekBy = useCallback((delta: number) => {
    if (isLive) return;
    if (nativeMode) {
      void seekNativeAudioBy(delta).then(state => setCurrentTime(state.currentTime)).catch(() => {});
      return;
    }
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, Math.min(el.duration || duration || Infinity, el.currentTime + delta));
    setCurrentTime(el.currentTime);
  }, [isLive, nativeMode, duration]);

  const seekTo = useCallback((nextSeconds: number) => {
    if (isLive) return;
    if (nativeMode) {
      const clamped = Math.max(0, Math.min(duration || nextSeconds, nextSeconds));
      void seekNativeAudio(clamped).then(state => setCurrentTime(state.currentTime)).catch(() => {});
      return;
    }
    const el = audioRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(el.duration || duration || Infinity, nextSeconds));
    el.currentTime = clamped;
    setCurrentTime(clamped);
  }, [isLive, nativeMode, duration]);

  const cycleSpeed = useCallback(() => {
    setSpeedIndex(idx => (idx + 1) % AUDIO_SPEEDS.length);
  }, []);

  const closePlayback = useCallback(() => {
    if (nativeMode) void stopNativeAudio().catch(() => {});
    releaseAudioChannel('podcast-radio', claimTokenRef.current);
    onCloseRef.current();
  }, [nativeMode]);

  return {
    nativeMode,
    audioRef,
    isLive,
    playing,
    buffering,
    audioError,
    currentTime,
    duration,
    speed,
    progress,
    sleepChoice,
    sleepRemainingMin,
    togglePlay,
    retryLiveStream,
    seekBy,
    seekTo,
    cycleSpeed,
    cycleSleepTimer,
    closePlayback,
  };
}
