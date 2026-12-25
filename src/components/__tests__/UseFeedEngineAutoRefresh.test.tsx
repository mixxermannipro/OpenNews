import { act, renderHook } from '@testing-library/react';
import { useRef, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useFeedEngine } from '../../hooks/useFeedEngine';
import { createDefaultProfile } from '../../lib/search/personalization';
import type { FeedHealth, NewsArticle, NewsSource, PersonalizationProfile } from '../../types/news';

const mockFetchWithRetry = vi.hoisted(() => vi.fn());

vi.mock('@capacitor/core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@capacitor/core')>();
  return {
    ...actual,
    Capacitor: { ...actual.Capacitor, isNativePlatform: () => false },
  };
});

vi.mock('../../lib/api/fetchWithRetry', () => ({
  fetchWithRetry: mockFetchWithRetry,
}));

vi.mock('../../lib/feeds/initialFeedPrefetch', () => ({
  consumeInitialFeedPrefetch: () => null,
}));

vi.mock('../../lib/feeds/feedComputeClient', async () => {
  const { buildHomeSections } = await import('../../lib/feeds/newsFeed');
  return {
    computeHomeSectionsAsync: async (
      articles: NewsArticle[],
      profile: PersonalizationProfile,
      sources: NewsSource[],
      nowMs: number,
    ) => buildHomeSections(articles, profile, sources, nowMs),
  };
});

vi.mock('../../hooks/useArticleStorage', () => ({
  useArticleStorage: <T,>(_key: string, initialValue: T) => {
    const [value, setValue] = useState<T>(initialValue);
    return [value, setValue, false, true] as const;
  },
}));

const STALE_MS = 10 * 60_000;

function makeSource(id: string): NewsSource {
  return {
    id,
    name: `Source ${id}`,
    url: `https://example.com/${id}.xml`,
    format: 'rss',
    category: 'Politik',
    description: `Test feed ${id}`,
    language: 'de',
    subscribed: true,
    accentColor: '#123456',
    shortCode: id.toUpperCase().slice(0, 2),
  };
}

function makeOkResponse(sourceIds: string[]): Response {
  return new Response(
    JSON.stringify({
      articles: [],
      feedStatuses: sourceIds.map(sourceId => ({ sourceId, ok: true, count: 0 })),
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
}

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(r => {
    resolve = r;
  });
  return { promise, resolve };
}

function setVisibilityState(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    value: state,
  });
}

function renderEngine(initialSources: NewsSource[]) {
  const emptyMutedIds = new Set<string>();
  const emptyMutedRules: never[] = [];
  const emptyQueue: string[] = [];
  const scrollToTop = vi.fn();
  const baseProfile = createDefaultProfile();

  return renderHook(
    ({ sources }: { sources: NewsSource[] }) => {
      const [feedHealth, setFeedHealth] = useState<Record<string, FeedHealth>>({});
      const [profile, setProfile] = useState<PersonalizationProfile>(baseProfile);
      const checkForAlertRef = useRef<(articles: NewsArticle[]) => void>(() => {});
      return useFeedEngine({
        activeTab: 'home',
        homeCategory: 'Heute',
        activeSources: sources,
        sources,
        feedHealth,
        setFeedHealth,
        allowDirectFetch: false,
        retention: '7',
        mutedSourceIds: emptyMutedIds,
        activeMutedRules: emptyMutedRules,
        normalizedProfile: profile,
        homeProfile: profile,
        readingQueueIds: emptyQueue,
        activeArticle: null,
        setProfile,
        checkForAlertRef,
        scrollToTop,
      });
    },
    { initialProps: { sources: initialSources } },
  );
}

describe('Issue #430 auto-refresh on resume/online and pending-source queue', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-25T12:00:00Z'));
    mockFetchWithRetry.mockReset();
    setVisibilityState('visible');
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      value: true,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  async function flushAsync() {
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
  }

  it('refreshes on visibilitychange when data is older than 10 minutes', async () => {
    mockFetchWithRetry.mockImplementation(async () => makeOkResponse(['s1']));
    renderEngine([makeSource('s1')]);
    await flushAsync();
    expect(mockFetchWithRetry).toHaveBeenCalledTimes(1);

    setVisibilityState('hidden');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await flushAsync();
    expect(mockFetchWithRetry).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(STALE_MS + 1);
    setVisibilityState('visible');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await flushAsync();
    expect(mockFetchWithRetry).toHaveBeenCalledTimes(2);
  });

  it('does not refresh on visibilitychange when data is still fresh (<= 10 minutes)', async () => {
    mockFetchWithRetry.mockImplementation(async () => makeOkResponse(['s1']));
    renderEngine([makeSource('s1')]);
    await flushAsync();
    expect(mockFetchWithRetry).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(STALE_MS);
    setVisibilityState('visible');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await flushAsync();
    expect(mockFetchWithRetry).toHaveBeenCalledTimes(1);
  });

  it('refreshes on online reconnect even when data is fresh', async () => {
    mockFetchWithRetry.mockImplementation(async () => makeOkResponse(['s1']));
    renderEngine([makeSource('s1')]);
    await flushAsync();
    expect(mockFetchWithRetry).toHaveBeenCalledTimes(1);

    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    await flushAsync();
    expect(mockFetchWithRetry).toHaveBeenCalledTimes(2);
  });

  it('queues exactly one follow-up refresh when new sources arrive during an in-flight fetch', async () => {
    const firstFetch = createDeferred<Response>();
    mockFetchWithRetry
      .mockImplementationOnce(() => firstFetch.promise)
      .mockImplementation(async (_url: string, init: RequestInit) => {
        const body = JSON.parse(String(init.body)) as { feeds: NewsSource[] };
        return makeOkResponse(body.feeds.map(f => f.id));
      });

    const s1 = makeSource('s1');
    const s2 = makeSource('s2');
    const s3 = makeSource('s3');
    const { rerender } = renderEngine([s1]);
    await flushAsync();
    expect(mockFetchWithRetry).toHaveBeenCalledTimes(1);

    rerender({ sources: [s1, s2] });
    await flushAsync();
    rerender({ sources: [s1, s2, s3] });
    await flushAsync();
    // Still blocked by the in-flight initial fetch.
    expect(mockFetchWithRetry).toHaveBeenCalledTimes(1);

    await act(async () => {
      firstFetch.resolve(makeOkResponse(['s1']));
      await Promise.resolve();
    });
    await flushAsync();

    // Exactly one coalesced follow-up fetch runs, covering all added sources.
    expect(mockFetchWithRetry).toHaveBeenCalledTimes(2);
    const secondBody = JSON.parse(String(mockFetchWithRetry.mock.calls[1][1].body)) as { feeds: NewsSource[] };
    expect(secondBody.feeds.map(f => f.id).sort()).toEqual(['s1', 's2', 's3']);
  });
});
