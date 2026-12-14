import assert from 'node:assert/strict';
import test from 'node:test';
import type { NewsArticle, NewsSource } from '../../types/news.ts';
import { buildPerspectiveComparison } from './perspectiveAnalysis.ts';

function makeSource(id: string, name: string, region: string, language: NewsSource['language'] = 'de'): NewsSource {
  return {
    id,
    name,
    url: `https://example.org/${id}.xml`,
    format: 'rss',
    category: 'Politik',
    description: `${name} Feed`,
    language,
    region,
    accentColor: '#1d4ed8',
    shortCode: id.slice(0, 2).toUpperCase(),
    subscribed: true,
  };
}

function makeArticle(overrides: Partial<NewsArticle>): NewsArticle {
  return {
    id: 'a1',
    sourceId: 'tagesschau',
    sourceName: 'Tagesschau',
    sourceShortCode: 'TS',
    sourceColor: '#003875',
    title: 'Energiegipfel in Berlin',
    summary: 'Stromnetze und Speicher stehen im Mittelpunkt.',
    paragraphs: [],
    link: 'https://www.tagesschau.de/wirtschaft/energiegipfel.html',
    category: 'Politik',
    publishedAt: '2026-12-14T08:00:00.000Z',
    readingTimeMin: 3,
    keywords: [],
    ...overrides,
  };
}

test('buildPerspectiveComparison deduplicates sources, sorts free reports first, and extracts distinctive focus terms', () => {
  const current = makeArticle({
    id: 'cur',
    sourceId: 'spiegel',
    sourceName: 'DER SPIEGEL',
    title: '(S+) Energiegipfel in Berlin: Streit um Industriestrompreis',
    summary: 'Die Koalition diskutiert Subventionen.',
    link: 'https://www.spiegel.de/politik/plus-energie.html',
  });
  const free1 = makeArticle({
    id: 'free-1',
    sourceId: 'tagesschau',
    sourceName: 'Tagesschau',
    title: 'Energiegipfel in Berlin: Ausbau der Windkraft im Norden',
    summary: 'Neue Trassen für erneuerbare Energie.',
    link: 'https://www.tagesschau.de/inland/energie-windkraft.html',
    publishedAt: '2026-12-14T09:00:00.000Z',
  });
  const free2 = makeArticle({
    id: 'free-2',
    sourceId: 'srf',
    sourceName: 'SRF News',
    title: 'Energiegipfel in Berlin: Auswirkungen auf Schweizer Stromhandel',
    summary: 'Auch die Nachbarländer beobachten den Gipfel.',
    link: 'https://www.srf.ch/news/energie-gipfel',
    publishedAt: '2026-12-14T08:30:00.000Z',
  });
  const duplicatePaywall = makeArticle({
    id: 'dup-pay',
    sourceId: 'faz',
    sourceName: 'FAZ',
    title: 'FAZ+: Energiegipfel und Haushalt',
    link: 'https://www.faz.net/aktuell/wirtschaft/energie.html',
    publishedAt: '2026-12-14T10:00:00.000Z',
  });

  const sources = [
    makeSource('spiegel', 'DER SPIEGEL', 'DE'),
    makeSource('tagesschau', 'Tagesschau', 'DE'),
    makeSource('srf', 'SRF News', 'CH'),
    makeSource('faz', 'FAZ', 'DE'),
  ];

  const result = buildPerspectiveComparison(current, [duplicatePaywall, free2, free1, free1], sources);
  assert.equal(result.sourceCount, 4);
  assert.equal(result.freeCount, 2);
  assert.equal(result.paywalledCount, 2);
  assert.deepEqual(result.regions, ['DE', 'CH']);

  // Current first, then free reports sorted ahead of other paywalled reports
  assert.equal(result.items[0].article.id, 'cur');
  assert.equal(result.items[0].isCurrent, true);
  assert.equal(result.items[1].article.id, 'free-1');
  assert.equal(result.items[2].article.id, 'free-2');
  assert.equal(result.items[3].article.id, 'dup-pay');

  // Shared word "Energiegipfel" / "Berlin" excluded from focusTerms; distinctive words kept
  const srfItem = result.items.find(i => i.article.sourceId === 'srf');
  assert.ok(srfItem);
  assert.ok(srfItem.focusTerms.some(t => /Schweizer|Stromhandel|Nachbarländer/i.test(t)));
  assert.equal(srfItem.focusTerms.some(t => /^Energiegipfel$/i.test(t)), false);
});
