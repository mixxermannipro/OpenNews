import assert from 'node:assert/strict';
import test from 'node:test';
import type { NewsArticle } from '../../types/news.ts';
import { createSmartFeed, evaluateSmartFeed, parseKeywordInput, sanitizeSmartFeeds } from './smartFeeds.ts';

function article(overrides: Partial<NewsArticle>): NewsArticle {
  return {
    id: 'a1',
    sourceId: 'tagesschau',
    sourceName: 'Tagesschau',
    sourceShortCode: 'TS',
    sourceColor: '#003875',
    title: 'Bundestag beschließt Digitalpaket',
    summary: 'Das Gesetz soll Behörden modernisieren.',
    paragraphs: ['Viele Städte erhalten Fördermittel für digitale Dienste.'],
    link: 'https://tagesschau.de/a1',
    category: 'Politik',
    publishedAt: '2026-12-11T09:00:00.000Z',
    readingTimeMin: 3,
    keywords: ['Digitalpaket'],
    ...overrides,
  };
}

test('evaluateSmartFeed filters by source, unread status, include/exclude keywords, and offline status', () => {
  const list = [
    article({ id: 'a1', sourceId: 'tagesschau', title: 'KI-Regeln in Brüssel', link: 'https://t.de/1' }),
    article({ id: 'a2', sourceId: 'tagesschau', title: 'KI-Regeln und Sport-Ticker', link: 'https://t.de/2' }),
    article({ id: 'a3', sourceId: 'zdfheute', title: 'KI-Regeln im ZDF', link: 'https://z.de/3' }),
    article({ id: 'a4', sourceId: 'tagesschau', title: 'KI-Gipfel in München', link: 'https://t.de/4' }),
  ];

  const feed = createSmartFeed({
    name: 'Ungelesene Tagesschau KI',
    sourceIds: ['tagesschau'],
    includeKeywords: ['KI'],
    excludeKeywords: ['Ticker'],
    unreadOnly: true,
    offlineOnly: true,
  });

  const matched = evaluateSmartFeed(feed, list, {
    readIds: new Set(['a4']),
    offlineLinks: new Set(['https://t.de/1', 'https://t.de/2', 'https://t.de/4']),
  });

  assert.deepEqual(matched.map(a => a.id), ['a1']);
});

test('evaluateSmartFeed respects muted sources and breaking-only flag', () => {
  const list = [
    article({ id: 'b1', sourceId: 'tagesschau', isBreaking: true, link: 'https://t.de/b1' }),
    article({ id: 'b2', sourceId: 'zdfheute', isBreaking: true, link: 'https://z.de/b2' }),
    article({ id: 'b3', sourceId: 'zdfheute', isBreaking: false, link: 'https://z.de/b3' }),
  ];

  const feed = createSmartFeed({ name: 'Eilmeldungen', breakingOnly: true });
  const matched = evaluateSmartFeed(feed, list, { mutedSourceIds: new Set(['tagesschau']) });
  assert.deepEqual(matched.map(a => a.id), ['b2']);
});

test('parseKeywordInput and sanitizeSmartFeeds clean malformed inputs safely', () => {
  assert.deepEqual(parseKeywordInput('Klima, Energie; KI\nklima'), ['Klima', 'Energie', 'KI']);
  const sanitized = sanitizeSmartFeeds([
    { id: 'sf-1', name: 'Arbeit', categories: ['Wirtschaft', 'Invalid'], includeKeywords: ['Dax'], unreadOnly: true },
    { id: 'sf-1', name: 'Duplicate' },
    null,
    { id: '', name: 'No ID' },
  ]);
  assert.equal(sanitized.length, 1);
  assert.deepEqual(sanitized[0].categories, ['Wirtschaft']);
  assert.equal(sanitized[0].unreadOnly, true);
});
