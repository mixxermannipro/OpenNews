import test from 'node:test';
import assert from 'node:assert/strict';
import type { NewsArticle } from '../../types/news';
import { buildLocalWeeklyReview, reviewWeek, selectWeeklyArticles } from './weeklyReview';

const now = Date.parse('2026-12-02T12:00:00Z');

function makeArticle(
  id: string,
  daysAgo: number,
  category: NewsArticle['category'] = 'Politik',
  sourceId = 'src-1',
  sourceName = 'Tagesschau',
): NewsArticle {
  return {
    id,
    sourceId,
    sourceName,
    sourceShortCode: sourceName.slice(0, 2).toUpperCase(),
    sourceColor: '#2563EB',
    title: `Headline ${id}`,
    summary: `Summary ${id}`,
    paragraphs: [],
    link: `https://example.org/${id}`,
    category,
    publishedAt: new Date(now - daysAgo * 86_400_000).toISOString(),
    readingTimeMin: 3,
    keywords: [],
  };
}

test('reviewWeek computes Monday date key for ISO week grouping', () => {
  assert.equal(reviewWeek(new Date('2026-12-02T12:00:00Z')), '2026-11-30');
});

test('selectWeeklyArticles includes read, bookmarked, and liked articles within 7 days and prioritizes likes/saves', () => {
  const articles = [
    makeArticle('old-like', 9),
    makeArticle('read-only', 1, 'Technologie', 'heise', 'heise online'),
    makeArticle('saved-only', 2, 'Wirtschaft', 'hb', 'Handelsblatt'),
    makeArticle('liked-only', 3, 'Politik', 'ts', 'Tagesschau'),
    makeArticle('ignored', 1),
  ];
  const picks = selectWeeklyArticles(
    articles,
    {
      likedIds: ['old-like', 'liked-only'],
      bookmarkedIds: ['saved-only'],
      readIds: ['read-only'],
    },
    now,
  );
  assert.deepEqual(
    picks.map(a => a.id),
    ['liked-only', 'saved-only', 'read-only'],
  );
});

test('buildLocalWeeklyReview summarizes topics, sources, and clickable highlights without Cloud AI', () => {
  const articles = [
    makeArticle('a1', 1, 'Technologie', 'heise', 'heise online'),
    makeArticle('a2', 2, 'Technologie', 'heise', 'heise online'),
    makeArticle('a3', 1, 'Politik', 'ts', 'Tagesschau'),
  ];
  const summary = buildLocalWeeklyReview(
    articles,
    {
      likedIds: ['a1'],
      bookmarkedIds: ['a2'],
      readIds: ['a1', 'a2', 'a3'],
    },
    now,
  );
  assert.equal(summary.totalCount, 3);
  assert.equal(summary.likedCount, 1);
  assert.equal(summary.savedCount, 1);
  assert.equal(summary.readCount, 3);
  assert.deepEqual(summary.topTopics[0], { topic: 'Technologie', count: 2 });
  assert.deepEqual(summary.topSources[0], { sourceId: 'heise', sourceName: 'heise online', count: 2 });
  assert.equal(summary.highlights.length, 3);
});
