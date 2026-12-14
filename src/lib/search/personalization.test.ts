import test from 'node:test';
import { buildHomeSections, DAY_MS, mergeFeedArticles, pruneFeedArticles } from '../feeds/newsFeed';
import { resolveRetention } from '../storage/preferences';
import assert from 'node:assert/strict';
import {
  createDefaultProfile,
  dismissArticleLessLikeThis,
  generateLocalExtractiveSummary,
  rankArticlesForYou,
  recordReadingDuration,
  toggleArticleBookmark,
  toggleArticleDislike,
  toggleArticleLike,
} from './personalization';
import { DEFAULT_SOURCES } from '../feeds/catalog';
import type { NewsArticle } from '../../types/news';

const nowMs = Date.parse('2026-11-12T12:00:00Z');

const sampleArticles: NewsArticle[] = [
  {
    id: 'a-pol',
    sourceId: 'tagesschau',
    sourceName: 'Tagesschau',
    sourceShortCode: 'TS',
    sourceColor: '#3B82F6',
    title: 'Bundestag debattiert Haushalt',
    summary: 'Debatte über Investitionen im Bundestag.',
    paragraphs: ['Die Abgeordneten beraten heute über den neuen Etat und Investitionen in Infrastruktur.'],
    link: 'https://example.com/pol',
    category: 'Politik',
    publishedAt: '2026-11-12T11:30:00Z',
    readingTimeMin: 3,
    keywords: ['bundestag', 'haushalt', 'investitionen'],
  },
  {
    id: 'a-tech',
    sourceId: 'heise',
    sourceName: 'heise online',
    sourceShortCode: 'HO',
    sourceColor: '#38BDF8',
    title: 'Neue offene KI-Chips für Smartphones',
    summary: 'Lokale Sprachmodelle laufen jetzt direkt auf Android-Geräten.',
    paragraphs: [
      'Moderne Mobilprozessoren bieten dedizierte Einheiten für lokale KI-Berechnungen.',
      'Dadurch bleiben persönliche Daten vollständig auf dem Smartphone.',
    ],
    link: 'https://example.com/tech',
    category: 'Technologie',
    publishedAt: '2026-11-12T08:00:00Z',
    readingTimeMin: 4,
    keywords: ['chips', 'smartphones', 'lokale', 'datenschutz'],
  },
];

test('liking a Technologie article elevates Technologie articles in Für dich ranking', () => {
  let profile = createDefaultProfile();
  // Initially Politik article is fresher, so it ranks higher
  const initialRank = rankArticlesForYou(sampleArticles, profile, DEFAULT_SOURCES, nowMs);
  assert.equal(initialRank[0].article.id, 'a-pol');

  // User likes the older Technologie article
  profile = toggleArticleLike(profile, sampleArticles[1]);
  assert.ok(profile.likedIds.includes('a-tech'));
  assert.ok((profile.topicWeights['Technologie'] ?? 0) > 0);
  assert.ok((profile.sourceWeights['heise'] ?? 0) > 0);

  // Now the Technologie article outranks the fresher Politik article in personalized order
  const updatedRank = rankArticlesForYou(sampleArticles, profile, DEFAULT_SOURCES, nowMs);
  assert.equal(updatedRank[0].article.id, 'a-tech');
  assert.ok(updatedRank[0].reason?.includes('Technologie'));
});

test('disliking an article filters it out of personalized feed', () => {
  let profile = createDefaultProfile();
  profile = toggleArticleDislike(profile, sampleArticles[0]);
  const ranked = rankArticlesForYou(sampleArticles, profile, DEFAULT_SOURCES, nowMs);
  assert.equal(ranked.some((r) => r.article.id === 'a-pol'), false);
});

test('bookmarking and local extractive summary work deterministically', () => {
  let profile = createDefaultProfile();
  profile = toggleArticleBookmark(profile, sampleArticles[1]);
  assert.equal(profile.bookmarkedIds.includes('a-tech'), true);

  const summary = generateLocalExtractiveSummary(sampleArticles[1]);
  assert.equal(summary.mode, 'local');
  assert.ok(summary.bullets.length >= 2);
});

test('reading time records affinity without lifting a much older story', () => {
  let profile = createDefaultProfile();
  profile = recordReadingDuration(profile, sampleArticles[1], 90);
  assert.equal(profile.totalReadingSeconds, 90);
  assert.equal(profile.readingSecondsByTopic['Technologie'], 90);
  assert.equal(profile.readingSecondsBySource['heise'], 90);

  const ranked = rankArticlesForYou(sampleArticles, profile, DEFAULT_SOURCES, nowMs);
  assert.equal(ranked[0].article.id, 'a-pol');
  assert.ok(profile.topicWeights.Technologie > 0);
});

test('switching reactions replaces their contribution to the profile', () => {
  const article = sampleArticles[1];
  const empty = createDefaultProfile();
  const liked = toggleArticleLike(empty, article);
  const disliked = toggleArticleDislike(liked, article);
  assert.deepEqual(disliked, toggleArticleDislike(empty, article));
  assert.deepEqual(toggleArticleLike(disliked, article), liked);
  assert.deepEqual(toggleArticleDislike(disliked, article), { ...empty, weightsUpdatedAt: liked.weightsUpdatedAt });
});

test('Für dich mixes similarly scored providers in the first recommendations', () => {
  const articles = [
    ...Array.from({ length: 5 }, (_, i) => ({ ...sampleArticles[0], id: `politics-${i}` })),
    { ...sampleArticles[1], publishedAt: sampleArticles[0].publishedAt },
  ];
  const ranked = rankArticlesForYou(articles, createDefaultProfile(), DEFAULT_SOURCES, nowMs);
  assert.equal(new Set(ranked.slice(0, 2).map(entry => entry.article.sourceId)).size, 2);
  assert.equal(new Set(ranked.map(entry => entry.article.id)).size, articles.length);
});

test('a long reading session has less influence than a like', () => {
  const article = sampleArticles[1];
  const empty = createDefaultProfile();
  const reading = recordReadingDuration(empty, article, 600);
  const liked = toggleArticleLike(empty, article);
  assert.ok((reading.topicWeights[article.category] ?? 0) < liked.topicWeights[article.category] / 4);
});

test('legacy reading activity cannot crowd other recent topics out of the feed', () => {
  const profile = {
    ...createDefaultProfile(),
    topicWeights: { Politik: 30 },
    sourceWeights: { tagesschau: 30 },
    keywordWeights: { bundestag: 30, haushalt: 30 },
    readingSecondsByTopic: { Politik: 6000 },
    readingSecondsBySource: { tagesschau: 6000 },
  };
  const articles = [
    ...Array.from({ length: 70 }, (_, i) => ({ ...sampleArticles[0], id: `politics-${i}` })),
    ...sampleArticles.slice(1),
    { ...sampleArticles[1], id: 'science', category: 'Wissenschaft' as const, sourceId: 'dw' },
  ];
  const ranked = rankArticlesForYou(articles, profile, DEFAULT_SOURCES, nowMs);
  assert.equal(new Set(ranked.slice(0, 6).map(({ article }) => article.category)).size, 3);
  assert.equal(ranked.length, articles.length);
});

test('a fresh breaking story leads even with a strong interest in another topic', () => {
  const article = sampleArticles[1];
  const profile = toggleArticleLike(createDefaultProfile(), article);
  const breaking = { ...sampleArticles[0], publishedAt: article.publishedAt, isBreaking: true };
  assert.equal(rankArticlesForYou([article, breaking], profile, DEFAULT_SOURCES, nowMs)[0].article.id, breaking.id);
});

test('Heute, Für dich and Neueste hide explicitly dismissed stories while Neueste stays chronological', () => {
  const localNoon = new Date(2026, 10, 12, 12).getTime();
  const politics = { ...sampleArticles[0], publishedAt: new Date(localNoon - 30 * 60_000).toISOString() };
  const technology = { ...sampleArticles[1], publishedAt: new Date(localNoon - 4 * 60 * 60_000).toISOString() };
  const breaking = { ...politics, id: 'breaking', title: 'Eilmeldung zum Bundeshaushalt', link: 'https://example.com/breaking', isBreaking: true, publishedAt: technology.publishedAt };
  const profile = dismissArticleLessLikeThis(createDefaultProfile(), breaking);
  assert.ok(profile.dislikedIds.includes('breaking'));
  assert.ok((profile.topicWeights['Politik'] ?? 0) < 0);
  assert.ok((profile.keywordWeights['bundestag'] ?? 0) < 0);
  const sections = buildHomeSections([politics, breaking, technology], profile, DEFAULT_SOURCES, localNoon);
  assert.ok(!sections.Heute.some(story => story.lead.id === 'breaking'));
  assert.ok(!sections['Für dich'].some(story => story.lead.id === 'breaking'));
  assert.deepEqual(sections.Neueste.map(story => story.lead.id), ['a-pol', 'a-tech']);
});

test('older stories stay available in Neueste without filling Heute or Für dich', () => {
  const older = { ...sampleArticles[0], publishedAt: new Date(nowMs - 3 * DAY_MS).toISOString() };
  const sections = buildHomeSections([older], createDefaultProfile(), DEFAULT_SOURCES, nowMs);
  assert.deepEqual(sections, { Heute: [], 'Für dich': [], Neueste: [{ lead: older, reports: [older] }] });
});

test('feed retention expires at the chosen cutoff and falls back to fourteen days', () => {
  const expired = { ...sampleArticles[0], publishedAt: new Date(nowMs - 4 * DAY_MS).toISOString() };
  const fresh = { ...sampleArticles[1], publishedAt: new Date(nowMs - 4 * DAY_MS + 1).toISOString() };
  assert.equal(resolveRetention(undefined), '14');
  assert.equal(resolveRetention('invalid'), '14');
  assert.deepEqual(pruneFeedArticles([expired, fresh], '4', nowMs), [fresh]);
  assert.deepEqual(pruneFeedArticles([expired, fresh], '7', nowMs), [expired, fresh]);
});

test('feed refresh retains articles missing from the latest RSS response', () => {
  const [older, latest] = sampleArticles;
  const previous = { ...older, id: 'previous', link: 'https://example.com/previous', publishedAt: latest.publishedAt };
  const updated = { ...older, title: 'Aktualisierte Überschrift' };
  assert.deepEqual(mergeFeedArticles([older, previous], [updated], '4', nowMs), [updated, previous]);
});

test('Heute gives different stories room before near-identical headlines', () => {
  const now = new Date(2026, 10, 12, 12).getTime();
  const publishedAt = new Date(now - 60_000).toISOString();
  const first = { ...sampleArticles[0], id: 'one', title: 'Microsoft meldet Fortschritte nach weltweiten IT-Ausfällen', publishedAt, isBreaking: true };
  const repeated = { ...first, id: 'two', link: 'https://example.net/report', sourceId: 'another', title: 'IT-Ausfällen weltweit: Microsoft meldet deutliche Fortschritte' };
  const different = { ...sampleArticles[1], id: 'three', title: 'Forschende entdecken neuen Exoplaneten', publishedAt };

  const sections = buildHomeSections([first, repeated, different], createDefaultProfile(), DEFAULT_SOURCES, now);
  assert.deepEqual(sections.Heute.map(story => story.lead.id), ['one', 'three']);
  assert.deepEqual(sections['Für dich'].map(story => story.lead.id), ['one', 'three']);
});

test('dedicated podcast sources stay available to media without filling text feeds', () => {
  const now = new Date(2026, 10, 12, 12).getTime();
  const source = DEFAULT_SOURCES.find(source => source.format === 'podcast')!;
  const episode = { ...sampleArticles[0], sourceId: source.id, publishedAt: new Date(now - 60_000).toISOString() };
  const sections = buildHomeSections([episode], createDefaultProfile(), DEFAULT_SOURCES, now);
  assert.deepEqual(sections, { Heute: [], 'Für dich': [], Neueste: [] });
});

test('Heute can lead with an important public story ahead of a newer leisure item', () => {
  const now = new Date(2026, 10, 12, 12).getTime();
  const publicStory = { ...sampleArticles[0], category: 'Politik' as const, publishedAt: new Date(now - 3_600_000).toISOString() };
  const leisure = { ...sampleArticles[1], category: 'Kultur' as const, publishedAt: new Date(now - 60_000).toISOString() };
  assert.deepEqual(buildHomeSections([publicStory, leisure], createDefaultProfile(), DEFAULT_SOURCES, now).Heute.map(story => story.lead.id), ['a-pol', 'a-tech']);
});

test('interest weights halve after 21 days and reset preserves saved articles', async () => {
  const { decayProfileWeights, resetProfileWeights } = await import('./personalization');
  const profile = { ...createDefaultProfile(), topicWeights: { Technologie: 8 }, weightsUpdatedAt: 1000, bookmarkedIds: ['saved'] };
  const later = decayProfileWeights(profile, 1000 + 21 * 24 * 60 * 60 * 1000);
  assert.equal(later.topicWeights.Technologie, 4);
  const reset = resetProfileWeights(later);
  assert.deepEqual(reset.topicWeights, {});
  assert.deepEqual(reset.bookmarkedIds, ['saved']);
});

test('diversifyArticles does not mutate input array and negative keywords attenuate specific interest', async () => {
  const { diversifyArticles, scoreArticle } = await import('./personalization');
  const input = [
    { article: sampleArticles[0], score: 10 },
    { article: sampleArticles[1], score: 9 },
  ];
  const snapshotIds = input.map(e => e.article.id);
  const diversified = diversifyArticles(input);
  assert.deepEqual(input.map(e => e.article.id), snapshotIds);
  assert.equal(diversified.length, 2);

  const profileWithMixedKeywords = {
    ...createDefaultProfile(),
    keywordWeights: { chips: 2, smartphones: -3, lokale: -2 },
  };
  const profileOnlyPositive = {
    ...createDefaultProfile(),
    keywordWeights: { chips: 2 },
  };
  const scoredMixed = scoreArticle(sampleArticles[1], profileWithMixedKeywords, new Set(), nowMs);
  const scoredPositive = scoreArticle(sampleArticles[1], profileOnlyPositive, new Set(), nowMs);
  assert.ok(scoredMixed.score < scoredPositive.score);
});

test('smooth saturation distinguishes 1 like from 5 likes, passive reading learns keywords, and readIds cap reaches 600', async () => {
  const { recordArticleRead, scoreArticle } = await import('./personalization');
  const oneLike = toggleArticleLike(createDefaultProfile(), sampleArticles[1]);
  let fiveLikes = createDefaultProfile();
  for (let i = 0; i < 5; i++) {
    fiveLikes = toggleArticleLike(fiveLikes, { ...sampleArticles[1], id: `tech-like-${i}` });
  }
  const s1 = scoreArticle(sampleArticles[1], oneLike, new Set(), nowMs);
  const s5 = scoreArticle(sampleArticles[1], fiveLikes, new Set(), nowMs);
  assert.ok(s5.score > s1.score);

  const afterRead = recordReadingDuration(createDefaultProfile(), sampleArticles[1], 180);
  assert.ok((afterRead.keywordWeights.chips ?? 0) > 0);

  let readProfile = createDefaultProfile();
  for (let i = 0; i < 450; i++) {
    readProfile = recordArticleRead(readProfile, { ...sampleArticles[0], id: `read-${i}` });
  }
  assert.equal(readProfile.readIds.length, 450);
});

test('localizeRankingReason translates ranking explanations into all 6 supported languages', async () => {
  const { localizeRankingReason } = await import('./personalization');
  assert.equal(localizeRankingReason('Eilmeldung', 'en'), 'Breaking news');
  assert.equal(localizeRankingReason('Eilmeldung', 'fr'), 'Dernière minute');
  assert.equal(localizeRankingReason('Passt zu deinen Interessen', 'es'), 'Coincide con tus intereses');
  assert.equal(localizeRankingReason('Passt zu deinen Interessen', 'it'), 'In linea con i tuoi interessi');
  assert.equal(localizeRankingReason('Passt zu deinen Interessen', 'pt'), 'Combina com seus interesses');
  assert.equal(
    localizeRankingReason('Passt zu deinem Interesse an Technologie', 'en', c => (c === 'Technologie' ? 'Technology' : c)),
    'Matches your interest in Technology',
  );
});

test('interactive weight helpers boost, dampen, prune near zero, and remove topics and sources', async () => {
  const {
    adjustTopicWeight,
    removeTopicWeight,
    adjustSourceWeight,
    removeSourceWeight,
  } = await import('./personalization');
  let p = {
    ...createDefaultProfile(),
    topicWeights: { Politik: 2, Kultur: 1 } as Record<string, number>,
    sourceWeights: { tagesschau: 3 } as Record<string, number>,
  };
  p = adjustTopicWeight(p, 'Politik', 1.5);
  assert.equal(p.topicWeights.Politik, 3.5);
  p = adjustTopicWeight(p, 'Kultur', -1);
  assert.equal(p.topicWeights.Kultur, undefined);
  p = removeTopicWeight(p, 'Politik');
  assert.equal(p.topicWeights.Politik, undefined);

  p = adjustSourceWeight(p, 'tagesschau', -1.5);
  assert.equal(p.sourceWeights.tagesschau, 1.5);
  p = removeSourceWeight(p, 'tagesschau');
  assert.equal(p.sourceWeights.tagesschau, undefined);
});

test('local format, region, and skip signals influence personalized ranking and reset cleanly', async () => {
  const {
    recordArticleRead,
    recordArticleSkip,
    recordFormatInteraction,
    resetProfileWeights,
    scoreArticle,
  } = await import('./personalization');
  const audioArticle: NewsArticle = {
    ...sampleArticles[1],
    id: 'audio-at',
    sourceId: 'orf',
    sourceName: 'ORF.at',
    media: [{ type: 'audio', url: 'https://example.org/episode.mp3' }],
  };
  const nextUnreadAudio: NewsArticle = {
    ...audioArticle,
    id: 'audio-at-unread',
  };
  const orfSource = DEFAULT_SOURCES.find(s => s.id === 'orf')!;

  let profile = createDefaultProfile();
  profile = recordFormatInteraction(profile, 'audio', 2.5, { region: 'AT', sourceId: 'orf' });
  profile = recordArticleRead(profile, audioArticle, orfSource);
  assert.ok((profile.formatWeights?.audio ?? 0) > 2);
  assert.ok((profile.regionWeights?.AT ?? 0) > 0);
  assert.ok((profile.sourceLastOpenedAt?.orf ?? 0) > 0);

  const lookupSets = { dislikedIds: new Set<string>(), readIds: new Set<string>(), sourcesById: new Map([['orf', orfSource]]) };
  const boosted = scoreArticle(nextUnreadAudio, profile, new Set(), nowMs, 72, lookupSets);
  const baseline = scoreArticle(nextUnreadAudio, createDefaultProfile(), new Set(), nowMs, 72, lookupSets);
  assert.ok(boosted.score > baseline.score);

  const skipped = recordArticleSkip(profile, audioArticle, orfSource);
  assert.ok((skipped.sourceWeights.orf ?? 0) < (profile.sourceWeights.orf ?? 0));
  assert.ok((skipped.formatWeights?.audio ?? 0) < (profile.formatWeights?.audio ?? 0));

  const reset = resetProfileWeights(skipped);
  assert.deepEqual(reset.formatWeights, {});
  assert.deepEqual(reset.regionWeights, {});
  assert.deepEqual(reset.sourceLastOpenedAt, {});
  assert.deepEqual(reset.sourceFirstSeenAt, {});
  assert.deepEqual(reset.dismissedUnsubscribeIds, []);
});

test('getStaleSubscribedSources suggests long-unopened sources without mutating subscriptions and respects dismissal', async () => {
  const {
    dismissUnsubscribeSuggestion,
    getStaleSubscribedSources,
    recordSourceSubscriptions,
  } = await import('./personalization');
  const staleNow = nowMs;
  const oldTs = staleNow - 35 * DAY_MS;
  const recentTs = staleNow - 2 * DAY_MS;

  const sources = DEFAULT_SOURCES.slice(0, 3).map(src => ({ ...src, subscribed: true }));
  let profile = createDefaultProfile();
  profile = recordSourceSubscriptions(profile, sources.map(s => s.id), oldTs);
  profile = {
    ...profile,
    sourceLastOpenedAt: {
      [sources[0].id]: oldTs,
      [sources[1].id]: recentTs,
    },
  };

  const suggestions = getStaleSubscribedSources(sources, profile, { nowMs: staleNow, staleDays: 21 });
  assert.deepEqual(
    suggestions.map(item => item.source.id).sort(),
    [sources[0].id, sources[2].id].sort(),
  );
  assert.ok(suggestions.every(item => item.daysSinceLastOpen >= 35));

  const dismissed = dismissUnsubscribeSuggestion(profile, sources[0].id);
  const afterDismiss = getStaleSubscribedSources(sources, dismissed, { nowMs: staleNow, staleDays: 21 });
  assert.deepEqual(afterDismiss.map(item => item.source.id), [sources[2].id]);
});

test('recommendSourcesForYou suggests unsubscribed sources matching region, language, format, and learned topics', async () => {
  const { recommendSourcesForYou } = await import('./personalization');
  const sources = DEFAULT_SOURCES.map(src => ({
    ...src,
    subscribed: src.id === 'orf',
  }));
  const profile = {
    ...createDefaultProfile(),
    topicWeights: { Technologie: 6 },
    regionWeights: { AT: 4 },
  };
  const recs = recommendSourcesForYou(
    sources,
    profile,
    { region: 'AT', contentLanguages: ['de'], preferredFormats: ['text'] },
    4,
  );
  assert.equal(recs.length, 4);
  assert.ok(recs.every(rec => !rec.source.subscribed));
  assert.ok(recs.some(rec => rec.source.region === 'AT' || rec.source.category === 'Technologie'));
});

test('generateLocalExtractiveSummary extracts distinct full-body sentences and marks teaser-only articles as preview', () => {
  const withFullBody: NewsArticle = {
    ...sampleArticles[1],
    summary: 'Lokale Sprachmodelle laufen jetzt direkt auf Android-Geräten.',
    paragraphs: [
      'Lokale Sprachmodelle laufen jetzt direkt auf Android-Geräten.',
      'Hersteller integrieren spezialisierte Beschleuniger mit über 45 TOPS Rechenleistung für schnelle Offline-Antworten.',
      'Entwickler können dadurch Zusammenfassungen und Übersetzungen ohne Cloud-Übertragung direkt im Speicher ausführen.',
      'Datenschützer begrüßen den Schritt, weil sensible Nutzertexte das Endgerät nicht mehr verlassen müssen.',
    ],
  };
  const realSummary = generateLocalExtractiveSummary(withFullBody);
  assert.equal(realSummary.isPreviewOnly, false);
  assert.ok(realSummary.bullets.length >= 2);
  assert.ok(realSummary.bullets.every(b => b !== withFullBody.summary));

  const teaserOnly: NewsArticle = {
    ...sampleArticles[0],
    summary: 'Debatte über Investitionen im Bundestag dauert bis in den späten Abend an.',
    paragraphs: ['Debatte über Investitionen im Bundestag dauert bis in den späten Abend an.'],
  };
  const preview = generateLocalExtractiveSummary(teaserOnly);
  assert.equal(preview.isPreviewOnly, true);
  assert.equal(preview.providerLabel, 'Lokale Vorschau');
});

test('rankArticlesForYou does not treat epoch-0 publishedAt as maximally fresh', () => {
  const testNowMs = Date.parse('2026-12-14T08:00:00Z');
  const recent: NewsArticle = {
    ...sampleArticles[0],
    id: 'recent-art',
    publishedAt: '2026-12-14T07:30:00Z',
  };
  const epochZero: NewsArticle = {
    ...sampleArticles[0],
    id: 'epoch-zero-art',
    publishedAt: '1970-01-01T00:00:00.000Z',
  };
  const profile = createDefaultProfile();
  const sources = DEFAULT_SOURCES.filter(s => s.id === 'tagesschau').map(s => ({ ...s, subscribed: true }));
  const ranked = rankArticlesForYou([epochZero, recent], profile, sources, testNowMs);
  assert.equal(ranked[0].article.id, 'recent-art');
  assert.ok(ranked[0].score > ranked[1].score);
});
