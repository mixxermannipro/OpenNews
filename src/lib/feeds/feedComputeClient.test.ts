import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeHomeSectionsAsync, resetFeedComputeWorker } from './feedComputeClient.ts';
import { buildHomeSections } from './newsFeed.ts';
import { createDefaultProfile } from '../search/personalization.ts';
import { DEFAULT_SOURCES } from './catalog.ts';
import type { NewsArticle } from '../../types/news.ts';

function makeSampleArticles(count: number, now: number): NewsArticle[] {
  const source = DEFAULT_SOURCES[0];
  return Array.from({ length: count }, (_, idx) => ({
    id: `art-${idx}`,
    sourceId: source.id,
    sourceName: source.name,
    sourceShortCode: source.shortCode,
    sourceColor: source.accentColor,
    title: `Meldung Nummer ${idx + 1} zu Europa und Wirtschaft`,
    summary: `Zusammenfassung für Artikel ${idx + 1}`,
    paragraphs: [`Absatz für Artikel ${idx + 1}`],
    link: `https://example.org/art-${idx}`,
    category: idx % 2 === 0 ? 'Politik' : 'Wirtschaft',
    publishedAt: new Date(now - idx * 600_000).toISOString(),
    readingTimeMin: 3,
    keywords: ['europa', 'wirtschaft'],
  }));
}

describe('feedComputeClient', () => {
  it('matches synchronous buildHomeSections output for both small and large payloads', async () => {
    resetFeedComputeWorker();
    const now = Date.parse('2026-12-07T12:00:00Z');
    const profile = createDefaultProfile();
    const sources = DEFAULT_SOURCES.slice(0, 6);

    for (const count of [6, 48]) {
      const articles = makeSampleArticles(count, now);
      const expected = buildHomeSections(articles, profile, sources, now);
      const actual = await computeHomeSectionsAsync(articles, profile, sources, now);

      assert.deepEqual(
        actual.Heute.map(s => s.lead.id),
        expected.Heute.map(s => s.lead.id),
      );
      assert.deepEqual(
        actual['Für dich'].map(s => s.lead.id),
        expected['Für dich'].map(s => s.lead.id),
      );
      assert.deepEqual(
        actual.Neueste.map(s => s.lead.id),
        expected.Neueste.map(s => s.lead.id),
      );
    }
  });

  it('rejects immediately when passed an already-aborted AbortSignal', async () => {
    const now = Date.parse('2026-12-07T12:00:00Z');
    const controller = new AbortController();
    controller.abort();

    await assert.rejects(
      () =>
        computeHomeSectionsAsync(
          makeSampleArticles(4, now),
          createDefaultProfile(),
          DEFAULT_SOURCES.slice(0, 2),
          now,
          controller.signal,
        ),
      /Abort/i,
    );
  });
});
