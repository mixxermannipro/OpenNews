import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_SOURCES } from '../feeds/catalog.ts';
import { buildAndroidAutoPayload, DEFAULT_ANDROID_AUTO_SETTINGS } from './androidAuto.ts';
import type { NewsArticle } from '../../types/news.ts';

test('buildAndroidAutoPayload filters audio podcast feeds and excludes YouTube/video feeds', () => {
  const payload = buildAndroidAutoPayload({
    settings: DEFAULT_ANDROID_AUTO_SETTINGS,
    language: 'de',
    sources: DEFAULT_SOURCES,
    articles: [],
    radioFavorites: ['dlf', 'br24'],
    audioPositions: {},
  });

  assert.ok(payload.feeds.some((f) => f.id === 'tagesschau-20-audio' && f.newsUpdate));
  assert.ok(payload.feeds.some((f) => f.id === 'tagesschau-100s-audio' && f.newsUpdate));
  assert.ok(payload.feeds.some((f) => f.id === 'zdf-heute-journal-podcast' && f.newsUpdate));
  assert.ok(!payload.feeds.some((f) => f.id === 'tagesschau-youtube'));
  assert.ok(!payload.feeds.some((f) => f.id === 'tagesschau-20-video'));
  assert.deepEqual(payload.radioFavorites, ['dlf', 'br24']);
});

test('buildAndroidAutoPayload populates queue with HTTPS audio episodes and deduplicates URLs', () => {
  const articles: NewsArticle[] = [
    {
      id: 'ts-yesterday',
      sourceId: 'tagesschau-20-audio',
      sourceName: 'Tagesschau 20 Uhr (Audio)',
      sourceShortCode: 'ARD',
      sourceColor: '#2563EB',
      title: 'tagesschau 20:00 Uhr, Vortag',
      summary: 'Abendausgabe zum Nachhören',
      paragraphs: [],
      link: 'https://www.tagesschau.de/',
      category: 'Politik',
      publishedAt: new Date(Date.now() - 86_400_000).toISOString(),
      readingTimeMin: 1,
      keywords: ['tagesschau'],
      audioUrl: 'https://tagesschau-podcast.ard-mcdn.de/audio/2026/ts2000.mp3',
      durationSec: 900,
    },
    {
      id: 'ts-dup',
      sourceId: 'tagesschau-20-audio',
      sourceName: 'Tagesschau 20 Uhr (Audio)',
      sourceShortCode: 'ARD',
      sourceColor: '#2563EB',
      title: 'Duplikat',
      summary: '',
      paragraphs: [],
      link: 'https://www.tagesschau.de/',
      category: 'Politik',
      publishedAt: new Date(Date.now() - 90_000_000).toISOString(),
      readingTimeMin: 1,
      keywords: [],
      audioUrl: 'https://tagesschau-podcast.ard-mcdn.de/audio/2026/ts2000.mp3',
    },
  ];

  const payload = buildAndroidAutoPayload({
    settings: DEFAULT_ANDROID_AUTO_SETTINGS,
    language: 'de',
    sources: DEFAULT_SOURCES,
    articles,
    radioFavorites: [],
    audioPositions: {
      'https://tagesschau-podcast.ard-mcdn.de/audio/2026/ts2000.mp3': {
        url: 'https://tagesschau-podcast.ard-mcdn.de/audio/2026/ts2000.mp3',
        seconds: 120,
        duration: 900,
        updatedAt: Date.now(),
      },
    },
  });

  assert.equal(payload.queue.length, 1);
  assert.equal(payload.queue[0]?.title, 'tagesschau 20:00 Uhr, Vortag');
  assert.equal(payload.queue[0]?.durationSec, 900);
  assert.equal(payload.queue[0]?.newsUpdate, true);
});

test('TypeScript radio & podcast catalogs stay in strict parity with native/android/AutoAudioCatalog.java', async () => {
  const { readFileSync } = await import('node:fs');
  const { RADIO_STATIONS } = await import('./radioCatalog.ts');

  const javaSource = readFileSync(new URL('../../../native/android/AutoAudioCatalog.java', import.meta.url), 'utf8');

  // 1. Parse all RadioSpec entries: new RadioSpec("id", "name", "subtitle", "streamUrl", ...)
  const javaRadioRe = /new\s+RadioSpec\(\s*"([^"]+)"\s*,\s*"[^"]*"\s*,\s*"[^"]*"\s*,\s*"([^"]+)"/g;
  const javaRadios = new Map<string, string>();
  for (const match of javaSource.matchAll(javaRadioRe)) {
    javaRadios.set(match[1], match[2]);
  }

  assert.equal(
    javaRadios.size,
    RADIO_STATIONS.length,
    `AutoAudioCatalog.java has ${javaRadios.size} radio stations, but radioCatalog.ts has ${RADIO_STATIONS.length}`,
  );
  for (const station of RADIO_STATIONS) {
    assert.equal(
      javaRadios.get(station.id),
      station.streamUrl,
      `Radio stream mismatch for "${station.id}" between radioCatalog.ts and AutoAudioCatalog.java`,
    );
  }

  // 2. Parse all FeedSpec entries: new FeedSpec("id", "name", "url", ...)
  const javaFeedRe = /new\s+FeedSpec\(\s*"([^"]+)"\s*,\s*"[^"]*"\s*,\s*"([^"]+)"/g;
  const catalogById = new Map(DEFAULT_SOURCES.map((s) => [s.id, s]));
  let javaFeedCount = 0;
  for (const match of javaSource.matchAll(javaFeedRe)) {
    javaFeedCount++;
    const [, id, url] = match;
    const tsSource = catalogById.get(id);
    assert.ok(tsSource, `AutoAudioCatalog.java feed "${id}" missing from catalog.ts`);
    assert.equal(tsSource.url, url, `Feed URL mismatch for "${id}" between catalog.ts and AutoAudioCatalog.java`);
  }
  assert.ok(javaFeedCount >= 20, `Expected at least 20 builtin Android Auto feeds, got ${javaFeedCount}`);
});
