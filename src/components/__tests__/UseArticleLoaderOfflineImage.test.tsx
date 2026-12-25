import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getReaderCopy } from '../../lib/i18n/readerCopy';
import * as offlineArticle from '../../lib/reader/offlineArticle';
import type { NewsArticle } from '../../types/news';
import { useArticleLoader } from '../reader/useArticleLoader';

function createMemoryAdapter(): offlineArticle.OfflineStoreAdapter & {
  map: Map<string, offlineArticle.OfflineArticleRecord>;
} {
  const map = new Map<string, offlineArticle.OfflineArticleRecord>();
  return {
    map,
    async get(link) {
      return map.get(link);
    },
    async put(record) {
      map.set(record.link, record);
    },
    async delete(link) {
      map.delete(link);
    },
    async getAll() {
      return [...map.values()];
    },
  };
}

const IMAGE_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
const COVER_URL = 'https://cdn.example.org/cover.jpg';
const OG_COVER_URL = 'https://cdn.example.org/og-cover.jpg';

function makeArticle(overrides: Partial<NewsArticle> = {}): NewsArticle {
  return {
    id: 'offline-cover-1',
    title: 'Offline Cover Test',
    summary: 'Kurze Zusammenfassung.',
    paragraphs: ['Erster Absatz.'],
    link: 'https://publisher.example.org/story-cover',
    imageUrl: COVER_URL,
    sourceId: 'tagesschau',
    sourceName: 'Tagesschau',
    sourceShortCode: 'TS',
    sourceColor: '#1D4ED8',
    category: 'Politik',
    publishedAt: new Date().toISOString(),
    readingTimeMin: 2,
    keywords: ['politik'],
    ...overrides,
  };
}

describe('Issue #360 offline cover image source URL preservation', () => {
  let adapter: ReturnType<typeof createMemoryAdapter>;
  const originalFetch = globalThis.fetch;
  const originalCreateObjectUrl = URL.createObjectURL;
  const originalRevokeObjectUrl = URL.revokeObjectURL;

  beforeEach(() => {
    adapter = createMemoryAdapter();
    offlineArticle.setOfflineStoreAdapterForTests(adapter);
    URL.createObjectURL = vi.fn(() => 'blob:https://app.example.org/cached-cover-uuid');
    URL.revokeObjectURL = vi.fn();
    globalThis.fetch = vi.fn(async () =>
      new Response(IMAGE_BYTES, {
        status: 200,
        headers: { 'content-type': 'image/jpeg' },
      }),
    ) as unknown as typeof fetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    globalThis.fetch = originalFetch;
    URL.createObjectURL = originalCreateObjectUrl;
    URL.revokeObjectURL = originalRevokeObjectUrl;
    offlineArticle.setOfflineStoreAdapterForTests(null);
  });

  it('passes HTTPS sourceImageUrl (not blob:) to storeOfflineArticle when removing and re-saving an offline article', async () => {
    const article = makeArticle();
    const copy = getReaderCopy('de');
    const storeSpy = vi.spyOn(offlineArticle, 'storeOfflineArticle');

    // Initial offline save with original HTTPS cover image
    expect(
      await offlineArticle.storeOfflineArticle(article.link, article.paragraphs, [], COVER_URL, { manual: true }),
    ).toBe(true);
    storeSpy.mockClear();

    const { result } = renderHook(() =>
      useArticleLoader({
        article,
        translate: false,
        allowFullText: false,
        reducedMotion: true,
        isBookmarked: true,
        copy,
        scrollContainerRef: { current: null },
        onToggleBookmark: vi.fn(),
        onFullTextParagraphs: vi.fn(),
      }),
    );

    // Reader loads cached image as blob: URL for display
    await waitFor(() => {
      expect(result.current.offlineSaved).toBe(true);
      expect(result.current.heroImage).toBe('blob:https://app.example.org/cached-cover-uuid');
    });

    // Remove offline copy without closing reader
    await act(async () => {
      await result.current.saveOffline();
    });
    expect(result.current.offlineSaved).toBe(false);
    expect(adapter.map.get(article.link)).toBeUndefined();

    // Re-save offline without closing reader
    await act(async () => {
      await result.current.saveOffline();
    });

    expect(storeSpy).toHaveBeenCalledTimes(1);
    expect(storeSpy).toHaveBeenCalledWith(
      article.link,
      article.paragraphs,
      [],
      COVER_URL,
      { manual: true },
    );
    expect(result.current.offlineSaved).toBe(true);
    expect(result.current.offlineStatus).toBe(copy.offlineSavedFull);

    const reloaded = await offlineArticle.readOfflineArticle(article.link);
    expect(reloaded?.image?.size).toBe(IMAGE_BYTES.byteLength);
    expect(reloaded?.imageUrl).toBe(COVER_URL);
  });

  it('restores HTTPS imageUrl from offline metadata when article.imageUrl is missing (ogImage case)', async () => {
    const article = makeArticle({ id: 'offline-og-1', imageUrl: undefined });
    const copy = getReaderCopy('de');
    const storeSpy = vi.spyOn(offlineArticle, 'storeOfflineArticle');

    expect(
      await offlineArticle.storeOfflineArticle(article.link, article.paragraphs, [], OG_COVER_URL, { manual: true }),
    ).toBe(true);
    storeSpy.mockClear();

    const { result } = renderHook(() =>
      useArticleLoader({
        article,
        translate: false,
        allowFullText: false,
        reducedMotion: true,
        isBookmarked: true,
        copy,
        scrollContainerRef: { current: null },
        onToggleBookmark: vi.fn(),
        onFullTextParagraphs: vi.fn(),
      }),
    );

    await waitFor(() => {
      expect(result.current.offlineSaved).toBe(true);
      expect(result.current.heroImage).toBe('blob:https://app.example.org/cached-cover-uuid');
    });

    await act(async () => {
      await result.current.saveOffline();
    });
    expect(result.current.offlineSaved).toBe(false);

    await act(async () => {
      await result.current.saveOffline();
    });

    expect(storeSpy).toHaveBeenCalledWith(
      article.link,
      article.paragraphs,
      [],
      OG_COVER_URL,
      { manual: true },
    );
    expect(result.current.offlineStatus).toBe(copy.offlineSavedFull);
    expect((await offlineArticle.readOfflineArticle(article.link))?.imageUrl).toBe(OG_COVER_URL);
  });

  it('never overwrites stored HTTPS imageUrl or image blob when storeOfflineArticle receives a blob: URL', async () => {
    const link = 'https://publisher.example.org/story-blob-guard';
    expect(await offlineArticle.storeOfflineArticle(link, ['Text'], [], COVER_URL, { manual: true })).toBe(true);

    const hasImage = await offlineArticle.storeOfflineArticle(
      link,
      ['Text aktualisiert'],
      [],
      'blob:https://app.example.org/should-be-ignored',
      { manual: true },
    );
    expect(hasImage).toBe(true);

    const loaded = await offlineArticle.readOfflineArticle(link);
    expect(loaded?.image?.size).toBe(IMAGE_BYTES.byteLength);
    expect(loaded?.imageUrl).toBe(COVER_URL);

    // Also guard readOfflineArticle if a corrupt record contains a blob: imageUrl
    adapter.map.set(link, {
      ...adapter.map.get(link)!,
      imageUrl: 'blob:https://app.example.org/corrupt',
    });
    expect((await offlineArticle.readOfflineArticle(link))?.imageUrl).toBeUndefined();
  });
});
