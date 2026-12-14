import assert from 'node:assert/strict';
import test from 'node:test';
import type { NewsArticle } from '../../types/news.ts';
import type { HomeStory } from './newsFeed.ts';
import { createDefaultProfile } from '../search/personalization.ts';
import { explainFeedStory } from './feedExplain.ts';

function makeArticle(overrides: Partial<NewsArticle> = {}): NewsArticle {
  return {
    id: 'a1',
    sourceId: 'tagesschau',
    sourceName: 'Tagesschau',
    sourceShortCode: 'TS',
    sourceColor: '#003875',
    title: 'Bundestag entscheidet über Haushalt',
    summary: 'Kurzfassung',
    paragraphs: [],
    link: 'https://tagesschau.de/a1',
    category: 'Politik',
    publishedAt: '2026-12-11T09:00:00.000Z',
    readingTimeMin: 3,
    keywords: [],
    ...overrides,
  };
}

test('explainFeedStory provides clear reasons for breaking, multi-source, personalized, smart-feed, and latest items', () => {
  const profile = createDefaultProfile();
  profile.sourceWeights.tagesschau = 2.4;

  const breakingStory: HomeStory = { lead: makeArticle({ isBreaking: true }), reports: [makeArticle({ isBreaking: true })] };
  assert.match(
    explainFeedStory(breakingStory, { tab: 'Heute', profile, lang: 'de', categoryLabel: c => c }) ?? '',
    /Eilmeldung/i,
  );

  const clusterStory: HomeStory = {
    lead: makeArticle(),
    reports: [makeArticle({ sourceId: 'tagesschau' }), makeArticle({ id: 'a2', sourceId: 'zdfheute' }), makeArticle({ id: 'a3', sourceId: 'dlf' })],
  };
  assert.equal(
    explainFeedStory(clusterStory, { tab: 'Heute', profile, lang: 'de', categoryLabel: c => c }),
    'Top-Thema · 3 Quellen berichten',
  );

  const smartStory: HomeStory = { lead: makeArticle(), reports: [makeArticle()] };
  assert.equal(
    explainFeedStory(smartStory, { tab: 'smart', smartFeedName: 'Mein Politik-Filter', profile, lang: 'de', categoryLabel: c => c }),
    'Aus deinem Smart-Feed „Mein Politik-Filter“',
  );

  const forYouSource: HomeStory = { lead: makeArticle({ category: 'Kultur' }), reports: [makeArticle({ category: 'Kultur' })] };
  assert.equal(
    explainFeedStory(forYouSource, { tab: 'Für dich', profile, lang: 'de', categoryLabel: c => c }),
    'Häufig gelesene Quelle: Tagesschau',
  );

  const plainTodayStory: HomeStory = { lead: makeArticle({ category: 'Politik' }), reports: [makeArticle({ category: 'Politik' })] };
  assert.equal(
    explainFeedStory(plainTodayStory, { tab: 'Heute', profile, lang: 'de', categoryLabel: c => c }),
    undefined,
  );

  const latestStory: HomeStory = { lead: makeArticle({ category: 'Kultur' }), reports: [makeArticle({ category: 'Kultur' })] };
  assert.equal(
    explainFeedStory(latestStory, { tab: 'Neueste', profile, lang: 'de', categoryLabel: c => c }),
    undefined,
  );
});
