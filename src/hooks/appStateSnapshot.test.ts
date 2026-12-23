import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audioSessionReducer, INITIAL_AUDIO_SESSION } from './useAudioSession.ts';
import { applyLessLikeThisUndoPatch, createLessLikeThisUndoPatch } from './usePersonalizationState.ts';
import { createDefaultBookmarkCollections } from '../lib/storage/bookmarkCollections.ts';
import { DEFAULT_PREFERENCES } from '../lib/storage/preferences.ts';
import { createDefaultProfile, dismissArticleLessLikeThis, toggleArticleBookmark, toggleArticleLike } from '../lib/search/personalization.ts';
import { applyMergedProfile, buildBackupExtras, buildSyncStateInput, mergeImportedPreferences, type AppStateSnapshotValues } from '../lib/storage/appStateSnapshot.ts';
import type { NewsArticle } from '../types/news.ts';

function makeArticle(id: string, overrides: Partial<NewsArticle> = {}): NewsArticle {
  return {
    id,
    sourceId: 'src-1',
    sourceName: 'Quelle 1',
    sourceShortCode: 'Q1',
    sourceColor: '#111111',
    title: `Artikel ${id}`,
    summary: 'Kurzbeschreibung',
    paragraphs: ['Absatz 1'],
    link: `https://example.com/${id}`,
    category: 'Politik',
    publishedAt: '2026-12-01T10:00:00Z',
    readingTimeMin: 3,
    keywords: ['wahl', 'haushalt'],
    ...overrides,
  };
}

function makeSnapshotState(): AppStateSnapshotValues {
  const bookmarkedArticle = makeArticle('a-bookmarked');
  const transientArticle = makeArticle('a-liked-only');
  return {
    preferences: DEFAULT_PREFERENCES,
    fontFamily: 'sans',
    newspaperMode: false,
    theme: 'system',
    notifications: { enabled: true, breakingOnly: false, topics: ['Politik'] },
    briefingSettings: { enabled: false, time: '07:30' },
    androidAutoSettings: {
      mode: 'all_audio',
      autoplayQueue: true,
      showLiveRadio: true,
      directFeedRefresh: true,
      wifiPrebuffer: true,
    },
    aiConfig: { provider: 'openai', model: 'gpt-4o-mini', autoSummarize: false, apiKey: 'secret-ai-key' },
    ttsConfig: {
      provider: 'openai',
      model: 'tts-1',
      voice: 'alloy',
      apiKey: 'secret-tts-key',
      scenarios: { article: {}, briefing: {}, focus: {} },
    },
    onboarded: true,
    autoTranslate: false,
    backgroundPlayback: true,
    bookmarkCollections: createDefaultBookmarkCollections(),
    sources: [],
    savedArticles: {
      [bookmarkedArticle.id]: bookmarkedArticle,
      [transientArticle.id]: transientArticle,
    },
    profile: {
      ...createDefaultProfile(),
      bookmarkedIds: ['a-bookmarked'],
      likedIds: ['a-liked-only'],
    },
    highlights: [],
    smartFeeds: [],
    mutedKeywords: [],
    trackedKeywords: ['klima'],
    readingQueueIds: [],
    radioFavorites: ['dlf'],
    readingProgress: {},
    audioPositions: {},
    radioPlayCounts: { dlf: 3 },
    readArticles: [transientArticle],
  };
}

describe('appStateSnapshot & hook state transitions', () => {
  it('strips API keys in both sync and backup snapshots and keeps only bookmarked articles for sync', () => {
    const state = makeSnapshotState();
    const syncInput = buildSyncStateInput(state);
    assert.equal('apiKey' in syncInput.ai, false);
    assert.equal('apiKey' in syncInput.tts, false);
    assert.deepEqual(syncInput.bookmarks.map(a => a.id), ['a-bookmarked']);

    const backupExtras = buildBackupExtras(state, 1.25);
    assert.equal('apiKey' in (backupExtras.aiSettings ?? {}), false);
    assert.equal('apiKey' in (backupExtras.ttsSettings ?? {}), false);
    assert.equal(backupExtras.audioSpeed, 1.25);
    assert.equal(backupExtras.onboarded, true);
    assert.equal(backupExtras.readArticles?.length, 1);
  });

  it('merges imported profile weights monotonically and prevents liked/disliked overlap', () => {
    const previous = {
      ...createDefaultProfile(),
      likedIds: ['a1', 'a2'],
      dislikedIds: [],
      bookmarkedIds: ['b1'],
      topicWeights: { Politik: 4, Wirtschaft: 1 },
      sourceFirstSeenAt: { 'src-1': 100 },
      totalReadingSeconds: 120,
    };
    const incoming = {
      ...createDefaultProfile(),
      likedIds: ['a3'],
      dislikedIds: ['a2'],
      bookmarkedIds: ['b1', 'b2'],
      topicWeights: { Politik: 2, Wirtschaft: 6, Tech: 3 },
      sourceFirstSeenAt: { 'src-1': 500, 'src-2': 200 },
      totalReadingSeconds: 90,
    };
    const merged = applyMergedProfile(previous, incoming);
    assert.deepEqual(merged.dislikedIds, ['a2']);
    assert.deepEqual(merged.likedIds, ['a1', 'a3']);
    assert.deepEqual(merged.bookmarkedIds, ['b1', 'b2']);
    assert.deepEqual(merged.topicWeights, { Politik: 4, Wirtschaft: 6, Tech: 3 });
    assert.deepEqual(merged.sourceFirstSeenAt, { 'src-1': 100, 'src-2': 200 });
    assert.equal(merged.totalReadingSeconds, 120);
  });

  it('undoes LessLikeThis without overwriting concurrent profile edits', () => {
    const dismissedArticle = makeArticle('dismiss-me', { category: 'Politik', sourceId: 'src-a', keywords: ['a', 'b'] });
    const otherArticle = makeArticle('concurrent-like', { category: 'Technologie', sourceId: 'src-b', keywords: ['z'] });

    const before = toggleArticleLike(createDefaultProfile(), dismissedArticle);
    const afterDismiss = dismissArticleLessLikeThis(before, dismissedArticle);
    const patch = createLessLikeThisUndoPatch(dismissedArticle.id, before, afterDismiss);

    // Während der 5,2s Toast-Phase interagiert der Nutzer mit einem anderen Artikel
    const concurrentState = toggleArticleBookmark(toggleArticleLike(afterDismiss, otherArticle), otherArticle);
    const undone = applyLessLikeThisUndoPatch(concurrentState, patch);

    assert.equal(undone.likedIds.includes(dismissedArticle.id), true);
    assert.equal(undone.dislikedIds.includes(dismissedArticle.id), false);
    assert.equal(undone.likedIds.includes(otherArticle.id), true);
    assert.equal(undone.bookmarkedIds.includes(otherArticle.id), true);
    assert.equal(undone.topicWeights.Technologie, concurrentState.topicWeights.Technologie);
    assert.equal(undone.topicWeights.Politik, before.topicWeights.Politik);
  });

  it('transitions unified audioSessionReducer queue state purely', () => {
    const a1 = makeArticle('1');
    const a2 = makeArticle('2');
    const a3 = makeArticle('3');
    const t1 = { article: a1, media: { type: 'audio' as const, url: 'https://example.com/1.mp3' } };
    const t2 = { article: a2, media: { type: 'audio' as const, url: 'https://example.com/2.mp3' } };
    const t3 = { article: a3, media: { type: 'audio' as const, url: 'https://example.com/3.mp3' } };

    const s1 = audioSessionReducer(INITIAL_AUDIO_SESSION, { type: 'PLAY', track: t1, queue: [t2, t3] });
    assert.equal(s1.activeAudio?.article.id, '1');
    assert.equal(s1.audioQueue.length, 2);

    const s2 = audioSessionReducer(s1, { type: 'NEXT' });
    assert.equal(s2.activeAudio?.article.id, '2');
    assert.equal(s2.audioQueue.length, 1);

    const s3 = audioSessionReducer(s1, { type: 'PLAY_QUEUED', index: 1 });
    assert.equal(s3.activeAudio?.article.id, '3');
    assert.equal(s3.audioQueue.length, 0);

    const s4 = audioSessionReducer(s1, { type: 'REMOVE_QUEUED', index: 0 });
    assert.equal(s4.audioQueue.map(q => q.article.id).join(','), '3');

    const s5 = audioSessionReducer(s1, { type: 'CLOSE' });
    assert.equal(s5.activeAudio, null);
    assert.equal(s5.audioQueue.length, 0);
  });

  it('preserves fullTextDisabledSourceIds on backup import and lets disabled win', () => {
    const previous = { ...DEFAULT_PREFERENCES, fullTextSourceIds: ['a', 'b'], fullTextDisabledSourceIds: ['b', 'c'] };
    const imported = { ...DEFAULT_PREFERENCES, fullTextSourceIds: ['c', 'd'], fullTextDisabledSourceIds: ['d'] };
    const merged = mergeImportedPreferences(previous, imported);
    assert.deepEqual(merged.fullTextDisabledSourceIds, ['b', 'c', 'd']);
    assert.deepEqual(merged.fullTextSourceIds, ['a']);
  });

  it('keeps previous disabled ids when the import has none', () => {
    const previous = { ...DEFAULT_PREFERENCES, fullTextSourceIds: ['a'], fullTextDisabledSourceIds: ['a'] };
    const imported = { ...DEFAULT_PREFERENCES, fullTextSourceIds: ['a', 'e'] };
    const merged = mergeImportedPreferences(previous, imported);
    assert.deepEqual(merged.fullTextDisabledSourceIds, ['a']);
    assert.deepEqual(merged.fullTextSourceIds, ['e']);
  });
});
