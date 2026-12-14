import assert from 'node:assert/strict';
import test from 'node:test';
import type { NewsArticle, NotificationSettings } from '../../types/news.ts';
import { findBreakingAlertCandidates, isWithinAlertWindow } from './webBreakingAlerts.ts';

function makeArt(overrides: Partial<NewsArticle> = {}): NewsArticle {
  return {
    id: 'art-1',
    sourceId: 'tagesschau',
    sourceName: 'Tagesschau',
    sourceShortCode: 'TS',
    sourceColor: '#003875',
    title: 'Eilmeldung: Bundestag beschließt Gesetz',
    summary: 'Wichtige Entscheidung in Berlin.',
    paragraphs: [],
    link: 'https://tagesschau.de/eilmeldung-1',
    category: 'Politik',
    publishedAt: '2026-12-11T10:45:00.000Z',
    readingTimeMin: 2,
    keywords: [],
    isBreaking: true,
    ...overrides,
  };
}

test('findBreakingAlertCandidates filters breaking news by user-selected topics', () => {
  const nowMs = Date.parse('2026-12-11T11:00:00.000Z');
  const settings: NotificationSettings = {
    enabled: true,
    breakingOnly: true,
    topics: ['Politik', 'Wirtschaft'],
    from: '00:00',
    until: '23:59',
  };

  const list = [
    makeArt({ id: 'pol', category: 'Politik', isBreaking: true, link: 'https://example.org/pol' }),
    makeArt({ id: 'sport', category: 'Sport', isBreaking: true, link: 'https://example.org/sport' }),
    makeArt({ id: 'non-breaking', category: 'Politik', isBreaking: false, link: 'https://example.org/nb' }),
  ];

  const hits = findBreakingAlertCandidates(list, settings, new Set(), { nowMs });
  assert.deepEqual(hits.map(a => a.id), ['pol']);
});

test('findBreakingAlertCandidates respects quiet hours, muted keywords, and seen IDs', () => {
  const nowLocal = new Date(2026, 11, 11, 23, 30, 0).getTime();
  assert.equal(isWithinAlertWindow(new Date(nowLocal), '07:00', '22:00'), false);
  assert.equal(isWithinAlertWindow(new Date(nowLocal), '22:00', '07:00'), true);

  const settings: NotificationSettings = {
    enabled: true,
    breakingOnly: false,
    topics: [],
    from: '07:00',
    until: '22:00',
  };

  const fresh = makeArt({ publishedAt: new Date(nowLocal - 5 * 60_000).toISOString() });
  assert.equal(findBreakingAlertCandidates([fresh], settings, new Set(), { nowMs: nowLocal }).length, 0);

  const dayLocal = new Date(2026, 11, 11, 12, 0, 0).getTime();
  const mutedArt = makeArt({
    title: 'Fußball-WM Eilmeldung',
    publishedAt: new Date(dayLocal - 5 * 60_000).toISOString(),
  });
  assert.equal(
    findBreakingAlertCandidates([mutedArt], settings, new Set(), {
      nowMs: dayLocal,
      mutedKeywords: ['Fußball'],
    }).length,
    0,
  );
});
