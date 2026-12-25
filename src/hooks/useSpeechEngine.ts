import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { claimAudioChannel, releaseAudioChannel } from '../lib/audio/audioCoordinator';
import { buildNativeSpeechOptions, isAndroidNative, NativeSpeech } from '../lib/audio/nativeSpeech';
import { hasCloudTTS, prefetchSpeechClip, splitSpeechChunks, synthesizeSpeechBlob } from '../lib/audio/ttsClient';
import type { AIProviderConfig, AppLanguage, TTSProviderConfig, TTSScenarioId } from '../types/news';

export interface SpeechStep {
  id?: string;
  text: string;
}

export interface SpeechMessages {
  loading: string;
  fallback: string;
  retry: string;
  paused?: string;
  playing?: string;
}

export function useSpeechEngine({
  channel,
  stepsRef,
  aiConfig,
  ttsConfig,
  scenario,
  lang,
  locale,
  rates,
  initialRateIndex = 0,
  stopSignal = 0,
  useNativeAndroidSpeech = false,
  sleepOptions = [0],
  onBeforeSpeak,
  onStepStart,
  onPlaybackChange,
  messages,
}: {
  channel: 'reader-tts' | 'briefing';
  stepsRef: MutableRefObject<readonly SpeechStep[]>;
  aiConfig: AIProviderConfig;
  ttsConfig: TTSProviderConfig;
  scenario: TTSScenarioId;
  lang: AppLanguage;
  locale: string;
  rates: readonly number[];
  initialRateIndex?: number;
  stopSignal?: number;
  useNativeAndroidSpeech?: boolean;
  sleepOptions?: readonly number[];
  onBeforeSpeak?: () => void;
  onStepStart?: (step: SpeechStep, index: number) => void;
  onPlaybackChange?: (active: boolean) => void;
  messages: SpeechMessages;
}) {
  const androidNative = useNativeAndroidSpeech && isAndroidNative();
  const cloudTTSEnabled = hasCloudTTS(ttsConfig, aiConfig);

  const [state, setState] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState(false);
  const [rateIndex, setRateIndex] = useState(initialRateIndex);
  const [sleepIdx, setSleepIdx] = useState(0);

  const rate = rates[rateIndex] ?? 1;
  const rateRef = useRef<number>(rate);
  rateRef.current = rate;
  const sleepMinutes = sleepOptions[sleepIdx] ?? 0;

  const runRef = useRef(0);
  const pausedRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const claimTokenRef = useRef<number | undefined>(undefined);
  const lastStopSignalRef = useRef(stopSignal);
  const sleepTimerRef = useRef<number | undefined>(undefined);
  const sleepStartedAtRef = useRef<number | null>(null);
  const sleepRemainingMsRef = useRef(0);

  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const onStepStartRef = useRef(onStepStart);
  onStepStartRef.current = onStepStart;
  const onBeforeSpeakRef = useRef(onBeforeSpeak);
  onBeforeSpeakRef.current = onBeforeSpeak;

  const cleanupAudio = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setLoading(false);
  }, []);

  const stopSystemVoice = useCallback(() => {
    if (androidNative) {
      void NativeSpeech.stop().catch(() => {});
    } else if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      if (window.speechSynthesis.paused) window.speechSynthesis.resume();
    }
  }, [androidNative]);

  const stop = useCallback(() => {
    runRef.current++;
    pausedRef.current = false;
    window.clearTimeout(sleepTimerRef.current);
    sleepStartedAtRef.current = null;
    sleepRemainingMsRef.current = sleepMinutes * 60_000;
    cleanupAudio();
    stopSystemVoice();
    releaseAudioChannel(channel, claimTokenRef.current);
    setState('idle');
    setActiveIndex(-1);
    setStatus('');
  }, [channel, cleanupAudio, sleepMinutes, stopSystemVoice]);

  useEffect(() => {
    onPlaybackChange?.(state !== 'idle');
  }, [state, onPlaybackChange]);

  useEffect(() => {
    if (stopSignal !== lastStopSignalRef.current) {
      lastStopSignalRef.current = stopSignal;
      stop();
    }
  }, [stopSignal, stop]);

  useEffect(() => () => {
    runRef.current++;
    window.clearTimeout(sleepTimerRef.current);
    cleanupAudio();
    stopSystemVoice();
    releaseAudioChannel(channel, claimTokenRef.current);
  }, [channel, cleanupAudio, stopSystemVoice]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  }, [rate]);

  // Schlummer-Timer pausieren und fortsetzen
  useEffect(() => {
    window.clearTimeout(sleepTimerRef.current);
    if (sleepMinutes <= 0 || state === 'idle') {
      sleepStartedAtRef.current = null;
      sleepRemainingMsRef.current = sleepMinutes * 60_000;
      return;
    }
    if (state === 'paused') {
      if (sleepStartedAtRef.current !== null) {
        const elapsed = Date.now() - sleepStartedAtRef.current;
        sleepRemainingMsRef.current = Math.max(0, sleepRemainingMsRef.current - elapsed);
        sleepStartedAtRef.current = null;
      }
      return;
    }
    const remaining = sleepRemainingMsRef.current > 0 ? sleepRemainingMsRef.current : sleepMinutes * 60_000;
    sleepRemainingMsRef.current = remaining;
    sleepStartedAtRef.current = Date.now();
    sleepTimerRef.current = window.setTimeout(() => {
      sleepRemainingMsRef.current = 0;
      sleepStartedAtRef.current = null;
      stop();
    }, remaining);
    return () => window.clearTimeout(sleepTimerRef.current);
  }, [sleepMinutes, state, stop]);

  const speakFromIndex = useCallback((startIndex: number, rateOverride?: number) => {
    const currentSteps = stepsRef.current;
    if (!currentSteps.length) return;
    if (!cloudTTSEnabled && !androidNative && !('speechSynthesis' in window)) return;
    const bounded = Math.max(0, Math.min(startIndex, currentSteps.length - 1));
    const runId = ++runRef.current;
    pausedRef.current = false;
    cleanupAudio();
    stopSystemVoice();
    claimTokenRef.current = claimAudioChannel(channel, stop);
    onBeforeSpeakRef.current?.();
    setError(false);
    setStatus('');
    setState('playing');

    const playSystemStep = (idx: number) => {
      if (runId !== runRef.current) return;
      const liveSteps = stepsRef.current;
      if (androidNative) {
        const remainingText = liveSteps.slice(idx).map(s => s.text).join(' ').trim().slice(0, 4000);
        if (!remainingText) {
          setState('idle');
          setActiveIndex(-1);
          return;
        }
        setActiveIndex(idx);
        onStepStartRef.current?.(liveSteps[idx], idx);
        void NativeSpeech.speak(buildNativeSpeechOptions(remainingText, lang)).then(
          () => {
            if (runId === runRef.current) {
              setState('idle');
              setActiveIndex(-1);
            }
          },
          () => {
            if (runId === runRef.current) {
              setState('idle');
              setStatus(messagesRef.current.retry);
            }
          },
        );
        return;
      }

      if (!('speechSynthesis' in window) || idx >= liveSteps.length) {
        setState('idle');
        setActiveIndex(-1);
        setStatus('');
        return;
      }
      const step = liveSteps[idx];
      setActiveIndex(idx);
      onStepStartRef.current?.(step, idx);

      const chunks = splitSpeechChunks(step.text);
      if (!chunks.length) {
        playSystemStep(idx + 1);
        return;
      }
      const speakChunk = (chunkIdx: number) => {
        if (runId !== runRef.current) return;
        if (chunkIdx >= chunks.length) {
          playSystemStep(idx + 1);
          return;
        }
        const utterance = new SpeechSynthesisUtterance(chunks[chunkIdx]);
        utterance.lang = locale;
        utterance.rate = rateOverride ?? rateRef.current;
        utterance.onend = () => speakChunk(chunkIdx + 1);
        utterance.onerror = ev => {
          if (runId !== runRef.current) return;
          if (['canceled', 'interrupted'].includes(ev.error)) return;
          setState('idle');
          setActiveIndex(-1);
          setError(true);
          setStatus(messagesRef.current.retry);
        };
        window.speechSynthesis.speak(utterance);
      };
      speakChunk(0);
    };

    if (cloudTTSEnabled && navigator.onLine) {
      const playCloudStep = async (idx: number): Promise<void> => {
        if (runId !== runRef.current) return;
        const liveSteps = stepsRef.current;
        if (idx >= liveSteps.length) {
          cleanupAudio();
          setState('idle');
          setActiveIndex(-1);
          setStatus('');
          return;
        }
        const step = liveSteps[idx];
        setActiveIndex(idx);
        onStepStartRef.current?.(step, idx);
        setLoading(true);
        setStatus(messagesRef.current.loading);

        if (idx + 1 < liveSteps.length) {
          prefetchSpeechClip(liveSteps[idx + 1].text, scenario, ttsConfig, aiConfig, lang);
        }

        const controller = new AbortController();
        abortRef.current = controller;
        try {
          const blob = await synthesizeSpeechBlob(step.text, scenario, ttsConfig, aiConfig, lang, controller.signal);
          if (runId !== runRef.current) return;
          cleanupAudio();
          const url = URL.createObjectURL(blob);
          audioUrlRef.current = url;
          const audio = new Audio(url);
          audio.playbackRate = rateOverride ?? rateRef.current;
          audioRef.current = audio;
          setStatus('');
          audio.onended = () => {
            if (runId === runRef.current) void playCloudStep(idx + 1);
          };
          audio.onerror = () => {
            if (runId !== runRef.current) return;
            cleanupAudio();
            setStatus(messagesRef.current.fallback);
            playSystemStep(idx);
          };
          if (pausedRef.current) return;
          await audio.play();
        } catch {
          if (runId !== runRef.current) return;
          cleanupAudio();
          setStatus(messagesRef.current.fallback);
          if (!pausedRef.current) {
            playSystemStep(idx);
          }
        }
      };

      void playCloudStep(bounded);
      return;
    }

    playSystemStep(bounded);
  }, [stepsRef, cloudTTSEnabled, androidNative, cleanupAudio, stopSystemVoice, channel, stop, locale, scenario, ttsConfig, aiConfig, lang]);

  const togglePause = useCallback(async () => {
    const runId = runRef.current;
    const pause = state === 'playing';
    pausedRef.current = pause;
    try {
      if (audioRef.current) {
        if (pause) audioRef.current.pause();
        else await audioRef.current.play();
      } else if (loading) {
        // Während Cloud-TTS lädt: pausedRef verhindert automatischen Start nach Abschluss
      } else if (androidNative) {
        await (pause ? NativeSpeech.pause() : NativeSpeech.resume());
      } else if ('speechSynthesis' in window) {
        if (pause) window.speechSynthesis.pause();
        else window.speechSynthesis.resume();
      } else {
        return;
      }
      if (runId !== runRef.current) return;
      if (!pause) {
        claimTokenRef.current = claimAudioChannel(channel, stop);
      }
      setState(pause ? 'paused' : 'playing');
      if (pause && messagesRef.current.paused) setStatus(messagesRef.current.paused);
      else if (!pause && messagesRef.current.playing) setStatus(messagesRef.current.playing);
    } catch {
      if (runId === runRef.current) setStatus(messagesRef.current.retry);
    }
  }, [androidNative, channel, loading, state, stop]);

  const cycleRate = useCallback(() => {
    const nextIdx = (rateIndex + 1) % rates.length;
    setRateIndex(nextIdx);
    const nextRate = rates[nextIdx] ?? 1;
    if (audioRef.current) {
      audioRef.current.playbackRate = nextRate;
      return;
    }
    if (state === 'playing' && activeIndex >= 0 && !androidNative) {
      speakFromIndex(activeIndex, nextRate);
    }
  }, [rateIndex, rates, state, activeIndex, androidNative, speakFromIndex]);

  const cycleSleepTimer = useCallback(() => {
    if (sleepOptions.length <= 1) return;
    const nextIdx = (sleepIdx + 1) % sleepOptions.length;
    setSleepIdx(nextIdx);
    sleepRemainingMsRef.current = (sleepOptions[nextIdx] ?? 0) * 60_000;
    sleepStartedAtRef.current = null;
  }, [sleepIdx, sleepOptions]);

  const canSpeak = cloudTTSEnabled || androidNative || (typeof window !== 'undefined' && 'speechSynthesis' in window);
  const canAdjustSpeed = !androidNative || cloudTTSEnabled;

  return {
    state,
    activeIndex,
    setActiveIndex,
    loading,
    status,
    setStatus,
    error,
    rate,
    sleepMinutes,
    canSpeak,
    canAdjustSpeed,
    cloudTTSEnabled,
    androidNative,
    speakFromIndex,
    togglePause,
    stop,
    cleanupAudio,
    cycleRate,
    cycleSleepTimer,
  };
}
