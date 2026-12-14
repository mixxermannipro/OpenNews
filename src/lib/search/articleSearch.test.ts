import assert from 'node:assert/strict';
import test from 'node:test';
import type { NewsArticle } from '../../types/news.ts';
import {
  buildArticleSearchIndex,
  highlightSnippetSegments,
  searchIndexedArticles,
} from './articleSearch.ts';

function makeArticle(overrides: Partial<NewsArticle>): NewsArticle {
  return {
    id: 'art-1',
    sourceId: 'tagesschau',
    sourceName: 'Tagesschau',
    sourceShortCode: 'TS',
    sourceColor: '#003875',
    title: 'Bundestag berät über neues Energiegesetz',
    summary: 'In Berlin diskutieren die Fraktionen über den Ausbau der Stromnetze.',
    paragraphs: [
      'Der Bundestag hat am Vormittag über das neue Energiegesetz debattiert.',
      'Besonders die Speichertechnologie für Windkraft im Norden stand im Fokus der Anhörung.',
    ],
    link: 'https://www.tagesschau.de/inland/energiegesetz-100.html',
    category: 'Politik',
    publishedAt: '2026-12-11T09:00:00.000Z',
    readingTimeMin: 4,
    keywords: ['Bundestag', 'Energie', 'Stromnetz'],
    ...overrides,
  };
}

test('full-text article search finds keywords deep inside article body paragraphs with highlighted snippet', () => {
  const articles = [
    makeArticle({ id: 'a1' }),
    makeArticle({
      id: 'a2',
      title: 'Kulturfestival in München eröffnet',
      summary: 'Mehr als hundert Künstler zeigen ihre Werke.',
      paragraphs: ['Im Münchner Kunstareal wurde das jährliche Festival eröffnet.'],
      category: 'Kultur',
      link: 'https://www.br.de/kultur/festival-100.html',
      keywords: ['Kultur', 'München'],
    }),
  ];

  const index = buildArticleSearchIndex(articles);
  const hits = searchIndexedArticles(index, 'Speichertechnologie', {
    nowMs: Date.parse('2026-12-11T10:00:00.000Z'),
  });

  assert.equal(hits.length, 1);
  assert.equal(hits[0].article.id, 'a1');
  assert.equal(hits[0].matchField, 'body');
  assert.ok(hits[0].snippet.includes('Speichertechnologie'));
  assert.ok(hits[0].snippetSegments.some(seg => seg.match && seg.text.toLowerCase().includes('speichertechnologie')));
});

test('full-text search includes offline-cached full text and folds German umlauts', () => {
  const art = makeArticle({
    id: 'offline-1',
    title: 'Kurzfassung aus dem Feed',
    summary: 'Nur ein kurzer Teaser.',
    paragraphs: ['Nur ein kurzer Teaser.'],
    link: 'https://example.org/offline-story',
  });

  const index = buildArticleSearchIndex([art], {
    'https://example.org/offline-story':
      'Im heruntergeladenen Volltext geht es um Wärmepumpen und kommunale Wärmeplanung in Südbayern.',
  });

  const hits = searchIndexedArticles(index, 'Waermepumpen');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].matchField, 'body');
  assert.ok(hits[0].snippet.includes('Wärmepumpen'));
  assert.ok(hits[0].snippetSegments.some(s => s.match && s.text.includes('Wärmepumpen')));
});

test('title matches outrank body-only matches and newest sort orders chronologically', () => {
  const olderTitle = makeArticle({
    id: 'title-hit',
    title: 'Quantencomputer erreicht neuen Meilenstein',
    summary: 'Forscher melden Fortschritt.',
    paragraphs: ['Details zur Forschung.'],
    publishedAt: '2026-12-10T09:00:00.000Z',
  });
  const newerBody = makeArticle({
    id: 'body-hit',
    title: 'Wochenüberblick Forschung',
    summary: 'Viele neue Entwicklungen in der Physik.',
    paragraphs: ['Am Rande wurde auch ein Quantencomputer vorgestellt.'],
    publishedAt: '2026-12-11T09:30:00.000Z',
  });

  const index = buildArticleSearchIndex([olderTitle, newerBody]);
  const byRel = searchIndexedArticles(index, 'Quantencomputer', {
    sort: 'relevance',
    nowMs: Date.parse('2026-12-11T10:00:00.000Z'),
  });
  assert.deepEqual(byRel.map(h => h.article.id), ['title-hit', 'body-hit']);

  const byNewest = searchIndexedArticles(index, 'Quantencomputer', {
    sort: 'newest',
    nowMs: Date.parse('2026-12-11T10:00:00.000Z'),
  });
  assert.deepEqual(byNewest.map(h => h.article.id), ['body-hit', 'title-hit']);
});

test('highlightSnippetSegments handles umlauts and multiple tokens safely', () => {
  const segs = highlightSnippetSegments('Neue Förderung für Städte in Bayern.', ['foerderung', 'staedte']);
  const matched = segs.filter(s => s.match).map(s => s.text);
  assert.deepEqual(matched, ['Förderung', 'Städte']);
  assert.equal(segs.map(s => s.text).join(''), 'Neue Förderung für Städte in Bayern.');
});
