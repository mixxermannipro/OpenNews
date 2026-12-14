import assert from 'node:assert/strict';
import test from 'node:test';
import type { NewsArticle } from '../../types/news.ts';
import {
  listOfflineArticleLinks,
  readAllOfflineArticleTexts,
  readOfflineArticle,
  setOfflineStoreAdapterForTests,
  storeOfflineArticle,
  type OfflineArticleRecord,
  type OfflineStoreAdapter,
} from './offlineArticle.ts';
import { downloadArticlesForOffline } from './offlinePack.ts';

function createMemoryAdapter(): OfflineStoreAdapter {
  const map = new Map<string, OfflineArticleRecord>();
  return {
    async get(link) { return map.get(link); },
    async put(record) { map.set(record.link, record); },
    async delete(link) { map.delete(link); },
    async getAll() { return [...map.values()]; },
  };
}

function makeArt(id: string, overrides: Partial<NewsArticle> = {}): NewsArticle {
  return {
    id,
    sourceId: 'tagesschau',
    sourceName: 'Tagesschau',
    sourceShortCode: 'TS',
    sourceColor: '#003875',
    title: `Titel ${id}`,
    summary: `Zusammenfassung für ${id}.`,
    paragraphs: [`Feed-Absatz für ${id}.`],
    link: `https://tagesschau.de/${id}`,
    category: 'Politik',
    publishedAt: '2026-12-11T09:00:00.000Z',
    readingTimeMin: 3,
    keywords: [],
    ...overrides,
  };
}

test('downloadArticlesForOffline saves full text for free articles, falls back to feed text, and skips already cached', async () => {
  const adapter = createMemoryAdapter();
  setOfflineStoreAdapterForTests(adapter);

  try {
    await storeOfflineArticle('https://tagesschau.de/already', ['Schon gespeichert'], [], undefined, { manual: true });

    const articles = [
      makeArt('already'),
      makeArt('free-1'),
      makeArt('fallback-1', { sourceId: 'other-src' }),
    ];

    const progressUpdates: number[] = [];
    const result = await downloadArticlesForOffline(articles, {
      fullTextSourceIds: new Set(['tagesschau']),
      onProgress: p => progressUpdates.push(p.completed),
      extractArticle: async art => {
        if (art.id === 'free-1') {
          return { paragraphs: ['Extrahierter Volltext 1.', 'Extrahierter Volltext 2.'], headingIndexes: [] };
        }
        return null;
      },
    });

    assert.equal(result.alreadyOffline, 1);
    assert.equal(result.newlySaved, 2);
    assert.equal(result.failed, 0);
    assert.ok(progressUpdates.length >= 2);

    const freeStored = await readOfflineArticle('https://tagesschau.de/free-1');
    assert.deepEqual(freeStored?.paragraphs, ['Extrahierter Volltext 1.', 'Extrahierter Volltext 2.']);

    const fallbackStored = await readOfflineArticle('https://tagesschau.de/fallback-1');
    assert.deepEqual(fallbackStored?.paragraphs, ['Feed-Absatz für fallback-1.']);

    const links = await listOfflineArticleLinks();
    assert.equal(links.length, 3);

    const texts = await readAllOfflineArticleTexts();
    assert.ok(texts['https://tagesschau.de/free-1'].includes('Extrahierter Volltext'));
  } finally {
    setOfflineStoreAdapterForTests(null);
  }
});
