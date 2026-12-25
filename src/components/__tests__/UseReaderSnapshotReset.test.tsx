import { act, renderHook } from '@testing-library/react';
import { useRef, useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useFeedEngine } from '../../hooks/useFeedEngine';
import { usePersonalizationState } from '../../hooks/usePersonalizationState';
import type { HomeStory } from '../../lib/feeds/newsFeed';
import type { MutedKeywordRule } from '../../lib/search/keywordFilter';
import { createDefaultProfile } from '../../lib/search/personalization';
import { DEFAULT_PREFERENCES } from '../../lib/storage/preferences';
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

const mockStorageArticles = vi.hoisted(() => ({ current: [] as NewsArticle[] }));

vi.mock('../../hooks/useArticleStorage', () => ({
  useArticleStorage: <T,>(key: string, initialValue: T) => {
    const [value, setValue] = useState<T>(
      key === 'opennews_cached_articles' ? (mockStorageArticles.current as T) : initialValue,
    );
    return [value, setValue, false, true] as const;
  },
}));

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

function makeArticle(id: string, sourceId = 's1', overrides: Partial<NewsArticle> = {}): NewsArticle {
  return {
    id,
    sourceId,
    sourceName: `Source ${sourceId}`,
    sourceShortCode: sourceId.toUpperCase().slice(0, 2),
    sourceColor: '#123456',
    title: `Artikel ${id} zur Haushaltspolitik`,
    summary: `Kurzfassung ${id}.`,
    paragraphs: [`Textabschnitt ${id}.`],
    link: `https://example.com/${id}`,
    category: 'Politik',
    publishedAt: new Date(Date.now() - 10 * 60_000).toISOString(),
    readingTimeMin: 2,
    keywords: ['politik', id],
    ...overrides,
  };
}

function makeStory(article: NewsArticle): HomeStory {
  return {
    lead: article,
    reports: [article],
  };
}

function renderEngineHarness(initialProps: {
  sources: NewsSource[];
  mutedRules: MutedKeywordRule[];
  activeArticle: NewsArticle | null;
}) {
  const emptyMutedIds = new Set<string>();
  const emptyQueue: string[] = [];
  const scrollToTop = vi.fn();
  const baseProfile = createDefaultProfile();

  return renderHook(
    ({ sources, mutedRules, activeArticle }: typeof initialProps) => {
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
        activeMutedRules: mutedRules,
        normalizedProfile: profile,
        homeProfile: profile,
        readingQueueIds: emptyQueue,
        activeArticle,
        setProfile,
        checkForAlertRef,
        scrollToTop,
      });
    },
    { initialProps },
  );
}

async function flushAsync() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe('Issue #431 readerFeedSnapshot reset', () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockStorageArticles.current = [];
    mockFetchWithRetry.mockReset();
    mockFetchWithRetry.mockImplementation(async () => new Response(JSON.stringify({ articles: [], feedStatuses: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }));
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      value: true,
    });
  });

  it('removes a disliked article from readerFeedSnapshot when adding a dislike, but not when undoing', () => {
    const article = makeArticle('dislike-me');
    const other = makeArticle('keep-me');
    const onRemoveFromReaderSnapshot = vi.fn();
    const onClearReaderSnapshot = vi.fn();
    const onGoBack = vi.fn();

    const { result } = renderHook(() =>
      usePersonalizationState({
        feedClock: Date.now(),
        sourcesById: new Map(),
        preferences: DEFAULT_PREFERENCES,
        setPreferences: vi.fn(),
        setSavedArticles: vi.fn(),
        onClearReaderSnapshot,
        onRemoveFromReaderSnapshot,
        onGoBack,
      }),
    );

    const engine = renderEngineHarness({
      sources: [makeSource('s1')],
      mutedRules: [],
      activeArticle: article,
    });

    act(() => {
      engine.result.current.setReaderFeedSnapshot([makeStory(article), makeStory(other)]);
    });

    act(() => {
      result.current.handleToggleDislike(article);
    });

    expect(result.current.profile.dislikedIds).toContain(article.id);
    expect(onRemoveFromReaderSnapshot).toHaveBeenCalledTimes(1);
    expect(onRemoveFromReaderSnapshot).toHaveBeenCalledWith(article.id);
    expect(onGoBack).toHaveBeenCalledTimes(1);

    act(() => {
      engine.result.current.removeArticleFromReaderSnapshot(article.id);
    });
    expect(engine.result.current.readerFeedSnapshot?.map(story => story.lead.id)).toEqual([other.id]);

    // Toggling again undoes the dislike and must not trigger snapshot removal.
    act(() => {
      result.current.handleToggleDislike(article);
    });

    expect(result.current.profile.dislikedIds).not.toContain(article.id);
    expect(onRemoveFromReaderSnapshot).toHaveBeenCalledTimes(1);
    expect(onClearReaderSnapshot).not.toHaveBeenCalled();
  });

  it('clears readerFeedSnapshot on reader close when pendingNewCount is 0', async () => {
    const s1 = makeSource('s1');
    const a1 = makeArticle('a1');
    const mutedRules: MutedKeywordRule[] = [];
    mockStorageArticles.current = [a1];

    const { result, rerender } = renderEngineHarness({
      sources: [s1],
      mutedRules,
      activeArticle: a1,
    });
    await flushAsync();

    act(() => {
      result.current.setReaderFeedSnapshot([makeStory(a1)]);
    });
    expect(result.current.pendingNewCount).toBe(0);
    expect(result.current.readerFeedSnapshot).not.toBeNull();

    rerender({ sources: [s1], mutedRules, activeArticle: null });
    await flushAsync();

    expect(result.current.readerFeedSnapshot).toBeNull();
  });

  it('keeps readerFeedSnapshot on reader close when pendingNewCount > 0', async () => {
    const s1 = makeSource('s1');
    const a1 = makeArticle('a1');
    const a2 = makeArticle('a2');
    const mutedRules: MutedKeywordRule[] = [];
    mockStorageArticles.current = [a1, a2];

    const { result, rerender } = renderEngineHarness({
      sources: [s1],
      mutedRules,
      activeArticle: a1,
    });
    await flushAsync();

    act(() => {
      result.current.setReaderFeedSnapshot([makeStory(a1)]);
    });
    expect(result.current.pendingNewCount).toBeGreaterThan(0);

    rerender({ sources: [s1], mutedRules, activeArticle: null });
    await flushAsync();

    expect(result.current.readerFeedSnapshot?.map(story => story.lead.id)).toEqual([a1.id]);
  });

  it('clears readerFeedSnapshot when activeSourceKey or activeMutedRules changes', async () => {
    const s1 = makeSource('s1');
    const s2 = makeSource('s2');
    const a1 = makeArticle('a1');
    const initialRules: MutedKeywordRule[] = [];
    const updatedRules: MutedKeywordRule[] = [
      { id: 'm1', keyword: 'haushalt', createdAt: Date.now() },
    ];
    mockStorageArticles.current = [a1];

    const { result, rerender } = renderEngineHarness({
      sources: [s1],
      mutedRules: initialRules,
      activeArticle: null,
    });
    await flushAsync();

    act(() => {
      result.current.setReaderFeedSnapshot([makeStory(a1)]);
    });
    expect(result.current.readerFeedSnapshot).not.toBeNull();

    rerender({ sources: [s1, s2], mutedRules: initialRules, activeArticle: null });
    await flushAsync();
    expect(result.current.readerFeedSnapshot).toBeNull();

    act(() => {
      result.current.setReaderFeedSnapshot([makeStory(a1)]);
    });
    expect(result.current.readerFeedSnapshot).not.toBeNull();

    rerender({ sources: [s1, s2], mutedRules: updatedRules, activeArticle: null });
    await flushAsync();
    expect(result.current.readerFeedSnapshot).toBeNull();
  });
});
