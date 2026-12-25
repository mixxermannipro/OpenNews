// SPDX-License-Identifier: AGPL-3.0-or-later
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAudioPlayback } from '../../hooks/useAudioPlayback';
import type { ActiveAudioTrack } from '../../lib/audio/audioTypes';

function makeTrack(overrides?: Partial<ActiveAudioTrack>): ActiveAudioTrack {
  return {
    article: {
      id: 'ep-435',
      sourceId: 'dlf',
      sourceName: 'Deutschlandfunk',
      sourceShortCode: 'DLF',
      sourceColor: '#1E40AF',
      title: 'Audio Gesture Test',
      summary: 'Testepisode.',
      paragraphs: ['Absatz'],
      link: 'https://example.org/ep-435',
      category: 'Politik',
      publishedAt: new Date().toISOString(),
      readingTimeMin: 5,
      keywords: ['audio'],
    },
    media: {
      type: 'audio',
      url: 'https://cdn.example.org/ep-435.mp3',
      durationSec: 320,
    },
    ...overrides,
  };
}

function createMockAudio(readyState = 0, duration = 320) {
  const el = document.createElement('audio');
  Object.defineProperty(el, 'readyState', { configurable: true, get: () => readyState });
  Object.defineProperty(el, 'duration', { configurable: true, get: () => duration });
  let paused = true;
  Object.defineProperty(el, 'paused', { configurable: true, get: () => paused });
  const pauseMock = vi.spyOn(el, 'pause').mockImplementation(() => {
    paused = true;
    el.dispatchEvent(new Event('pause'));
  });
  const playMock = vi.spyOn(el, 'play').mockImplementation(() => {
    paused = false;
    return Promise.resolve();
  });
  return { el, playMock, pauseMock };
}

function renderWithAudio(
  el: HTMLAudioElement,
  options?: { track?: ActiveAudioTrack; initialSeconds?: number },
) {
  const track = options?.track ?? makeTrack();
  const initialSeconds = options?.initialSeconds ?? 0;
  return renderHook(() => {
    const hook = useAudioPlayback({
      track,
      initialSeconds,
      background: true,
      liveBadge: 'LIVE',
      onSavePosition: vi.fn(),
      onEngaged: vi.fn(),
      onClose: vi.fn(),
    });
    (hook.audioRef as { current: HTMLAudioElement | null }).current = el;
    return hook;
  });
}

describe('useAudioPlayback synchronous gesture play (#435)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('calls play() synchronously on mount for a non-live track before loadedmetadata', () => {
    const { el, playMock } = createMockAudio(0, 320);

    renderWithAudio(el);

    expect(playMock).toHaveBeenCalledTimes(1);
  });

  it('does not call play() a second time on loadedmetadata when initial play() succeeds', async () => {
    const { el, playMock } = createMockAudio(0, 320);

    const { result } = renderWithAudio(el, { initialSeconds: 45 });
    expect(playMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      el.dispatchEvent(new Event('loadedmetadata'));
    });

    expect(playMock).toHaveBeenCalledTimes(1);
    expect(el.currentTime).toBe(45);
    expect(result.current.duration).toBe(320);
  });

  it('does not call play() a second time on loadedmetadata while initial play() is still pending', () => {
    const { el, playMock } = createMockAudio(0, 320);
    let resolvePlay: (() => void) | undefined;
    playMock.mockImplementationOnce(
      () => new Promise<void>(resolve => { resolvePlay = resolve; }),
    );

    renderWithAudio(el);
    expect(playMock).toHaveBeenCalledTimes(1);

    act(() => {
      el.dispatchEvent(new Event('loadedmetadata'));
    });

    expect(playMock).toHaveBeenCalledTimes(1);
    resolvePlay?.();
  });

  it('falls back to play() on loadedmetadata when initial synchronous play() rejects', async () => {
    const { el, playMock } = createMockAudio(0, 320);
    playMock.mockRejectedValueOnce(new DOMException('Not ready', 'NotSupportedError'));
    playMock.mockResolvedValueOnce(undefined);

    renderWithAudio(el);
    expect(playMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      el.dispatchEvent(new Event('loadedmetadata'));
    });

    expect(playMock).toHaveBeenCalledTimes(2);
  });

  it('does not call play() again on loadedmetadata if the user paused after initial play() succeeded', async () => {
    const { el, playMock } = createMockAudio(0, 320);

    renderWithAudio(el);
    expect(playMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      await Promise.resolve();
      el.dispatchEvent(new Event('play'));
      el.pause();
    });

    act(() => {
      el.dispatchEvent(new Event('loadedmetadata'));
    });

    expect(playMock).toHaveBeenCalledTimes(1);
  });

  it('does not call play() twice when readyState >= 1 on mount and loadedmetadata fires afterwards', async () => {
    const { el, playMock } = createMockAudio(1, 320);

    renderWithAudio(el);
    expect(playMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      el.dispatchEvent(new Event('loadedmetadata'));
    });

    expect(playMock).toHaveBeenCalledTimes(1);
  });
});
