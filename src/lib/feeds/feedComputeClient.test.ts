import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeArticleSearchIndexAsync,
  computeDiscoverDataAsync,
  computeHomeSectionsAsync,
  resetFeedComputeWorker,
  warmFeedComputeWorker,
  WORKER_MIN_ARTICLES,
} from './feedComputeClient.ts';
import { buildHomeSections } from './newsFeed.ts';
import { createDefaultProfile } from '../search/personalization.ts';
import { DEFAULT_SOURCES } from './catalog.ts';
import { curateDiscoverFeed } from '../search/discoverEngine.ts';
import { buildTrendingTopics } from '../ai/localEditorialAI.ts';
import { buildArticleSearchIndex } from '../search/articleSearch.ts';
import { clusterStories } from '../search/storyClusters.ts';
import { computeDiscoverData } from '../../workers/feedCompute.worker.ts';
import type { NewsArticle } from '../../types/news.ts';

function makeSampleArticles(count: number, now: number): NewsArticle[] {
  const sources = DEFAULT_SOURCES.slice(0, 4);
  return Array.from({ length: count }, (_, idx) => {
    const source = sources[idx % sources.length];
    const isPairedCluster = idx < 4;
    const title = isPairedCluster
      ? 'Bundestag beschließt neues Klimapaket für Energie und Industrie'
      : `Meldung Nummer ${idx + 1} zu Europa und Wirtschaft ${idx}`;
    return {
      id: `art-${idx}`,
      sourceId: source.id,
      sourceName: source.name,
      sourceShortCode: source.shortCode,
      sourceColor: source.accentColor,
      title,
      summary: `Ausführliche Zusammenfassung für Artikel ${idx + 1} über aktuelle Entwicklungen in Europa und Wirtschaft.`,
      paragraphs: [`Absatz für Artikel ${idx + 1}`],
      link: `https://example.org/art-${idx}`,
      category: idx % 2 === 0 ? 'Politik' : 'Wirtschaft',
      publishedAt: new Date(now - idx * 600_000).toISOString(),
      readingTimeMin: 3,
      keywords: ['europa', 'wirtschaft'],
      imageUrl: idx % 3 === 0 ? `https://example.org/img-${idx}.jpg` : undefined,
    };
  });
}

function withMockWorkerEnv(
  handlePostMessage: (
    msg: unknown,
    emit: (event: string, data?: unknown) => void,
  ) => void,
  fn: (posted: unknown[]) => Promise<void>,
): Promise<void> {
  const origWorker = globalThis.Worker;
  const origWindow = (globalThis as { window?: unknown }).window;
  const posted: unknown[] = [];

  class MockWorker {
    private listeners = new Map<string, Array<(event: unknown) => void>>();

    addEventListener(type: string, listener: (event: unknown) => void): void {
      const list = this.listeners.get(type) ?? [];
      list.push(listener);
      this.listeners.set(type, list);
    }

    postMessage(msg: unknown): void {
      posted.push(msg);
      const emit = (event: string, data?: unknown) => {
        for (const listener of this.listeners.get(event) ?? []) {
          listener(data);
        }
      };
      queueMicrotask(() => handlePostMessage(msg, emit));
    }

    terminate(): void {}
  }

  resetFeedComputeWorker();
  (globalThis as { Worker?: unknown }).Worker = MockWorker;
  (globalThis as { window?: unknown }).window = {
    requestIdleCallback: (cb: () => void) => {
      cb();
      return 1;
    },
    setTimeout: (cb: () => void) => {
      cb();
      return 1;
    },
  };

  return fn(posted).finally(() => {
    resetFeedComputeWorker();
    (globalThis as { Worker?: unknown }).Worker = origWorker;
    if (origWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = origWindow;
    }
  });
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
    await assert.rejects(
      () =>
        computeDiscoverDataAsync(
          {
            articles: makeSampleArticles(4, now),
            category: 'Alle',
            nowMs: now,
            dislikedIds: [],
          },
          controller.signal,
        ),
      /Abort/i,
    );
    await assert.rejects(
      () => computeArticleSearchIndexAsync(makeSampleArticles(4, now), {}, controller.signal),
      /Abort/i,
    );
  });

  it('keeps Discover and search index on the main thread when articles.length < 36', async () => {
    const now = Date.parse('2026-12-07T12:00:00Z');
    const articles = makeSampleArticles(WORKER_MIN_ARTICLES - 1, now);
    const profile = createDefaultProfile();
    const sources = DEFAULT_SOURCES.slice(0, 4);

    await withMockWorkerEnv(
      () => {
        throw new Error('Worker should not be called for small payloads');
      },
      async (posted) => {
        warmFeedComputeWorker();
        const discover = await computeDiscoverDataAsync({
          articles,
          category: 'Alle',
          nowMs: now,
          dislikedIds: [],
          maxTopics: 6,
          profile,
          sources,
        });
        const index = await computeArticleSearchIndexAsync(articles, {});

        assert.equal(posted.length, 0);
        assert.deepEqual(
          discover.curated.map(a => a.id),
          curateDiscoverFeed(articles, 'Alle', now, [], {
            profile,
            sourcesById: new Map(sources.map(s => [s.id, s])),
          }).map(a => a.id),
        );
        assert.deepEqual(
          discover.trendingTopics.map(t => t.id),
          buildTrendingTopics(articles, 6, now).map(t => t.id),
        );
        assert.equal(index.entries.length, buildArticleSearchIndex(articles, {}).entries.length);
      },
    );
  });

  it('offloads Discover compute and search index to the worker when articles.length >= 36', async () => {
    const now = Date.parse('2026-12-07T12:00:00Z');
    const articles = makeSampleArticles(WORKER_MIN_ARTICLES, now);
    const profile = createDefaultProfile();
    const sources = DEFAULT_SOURCES.slice(0, 4);

    await withMockWorkerEnv(
      (msg, emit) => {
        const req = msg as { id: number; type: string; articles: NewsArticle[]; offlineTextByLink?: Record<string, string> };
        if (req.type === 'computeDiscoverData') {
          emit('message', {
            data: {
              id: req.id,
              ok: true,
              discover: computeDiscoverData({
                articles: req.articles,
                category: 'Alle',
                nowMs: now,
                dislikedIds: [],
                maxTopics: 6,
                profile,
                sources,
              }),
            },
          });
        } else if (req.type === 'buildArticleSearchIndex') {
          emit('message', {
            data: {
              id: req.id,
              ok: true,
              searchIndex: buildArticleSearchIndex(req.articles, req.offlineTextByLink),
            },
          });
        }
      },
      async (posted) => {
        warmFeedComputeWorker();
        const discover = await computeDiscoverDataAsync({
          articles,
          category: 'Alle',
          nowMs: now,
          dislikedIds: [],
          maxTopics: 6,
          profile,
          sources,
        });
        const index = await computeArticleSearchIndexAsync(articles, {});

        assert.equal(posted.length, 2);
        assert.equal((posted[0] as { type: string }).type, 'computeDiscoverData');
        assert.equal((posted[1] as { type: string }).type, 'buildArticleSearchIndex');
        assert.ok(discover.curated.length > 0);
        assert.ok(discover.trendingTopics.length > 0);
        assert.equal(index.entries.length, articles.length);
      },
    );
  });

  it('falls back cleanly to main thread with identical output on worker error', async () => {
    const now = Date.parse('2026-12-07T12:00:00Z');
    const articles = makeSampleArticles(42, now);
    const profile = createDefaultProfile();
    const sources = DEFAULT_SOURCES.slice(0, 4);
    const expectedDiscover = computeDiscoverData({
      articles,
      category: 'Alle',
      nowMs: now,
      dislikedIds: [],
      maxTopics: 6,
      profile,
      sources,
    });
    const expectedIndex = buildArticleSearchIndex(articles, {});

    await withMockWorkerEnv(
      (msg, emit) => {
        const req = msg as { id: number; type: string };
        if (req.type === 'computeDiscoverData') {
          emit('message', { data: { id: req.id, ok: false, error: 'boom' } });
        } else {
          emit('error', {});
        }
      },
      async (posted) => {
        warmFeedComputeWorker();
        const actualDiscover = await computeDiscoverDataAsync({
          articles,
          category: 'Alle',
          nowMs: now,
          dislikedIds: [],
          maxTopics: 6,
          profile,
          sources,
        });
        const actualIndex = await computeArticleSearchIndexAsync(articles, {});

        assert.equal(posted.length, 2);
        assert.deepEqual(
          actualDiscover.curated.map(a => a.id),
          expectedDiscover.curated.map(a => a.id),
        );
        assert.deepEqual(
          actualDiscover.trendingTopics.map(t => t.id),
          expectedDiscover.trendingTopics.map(t => t.id),
        );
        assert.equal(actualIndex.entries.length, expectedIndex.entries.length);
      },
    );
  });

  it('runs clusterStories at most once per Discover compute pass and matches standalone helpers', () => {
    const now = Date.parse('2026-12-07T12:00:00Z');
    const articles = makeSampleArticles(40, now);
    const profile = createDefaultProfile();
    const sources = DEFAULT_SOURCES.slice(0, 4);
    let calls = 0;
    const countingCluster: typeof clusterStories = (input) => {
      calls += 1;
      return clusterStories(input);
    };

    const result = computeDiscoverData(
      {
        articles,
        category: 'Alle',
        nowMs: now,
        dislikedIds: [],
        maxTopics: 6,
        profile,
        sources,
      },
      countingCluster,
    );

    assert.equal(calls, 1);
    assert.deepEqual(
      result.curated.map(a => a.id),
      curateDiscoverFeed(articles, 'Alle', now, [], {
        profile,
        sourcesById: new Map(sources.map(s => [s.id, s])),
      }).map(a => a.id),
    );
    assert.deepEqual(
      result.trendingTopics.map(t => t.id),
      buildTrendingTopics(articles, 6, now).map(t => t.id),
    );
  });
});
