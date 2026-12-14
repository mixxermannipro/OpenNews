import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLocalSyncDocument,
  createDeviceId,
  createPairingPayload,
  createPairingToken,
  createSyncLedger,
  ledgerFromDocument,
  materializeSyncDocument,
  mergeSyncDocuments,
  parsePairingPayload,
  parseSyncDocument,
  serializeSyncDocument,
  stripSyncSecrets,
  SYNC_TOMBSTONE_TTL_MS,
  type SyncDocument,
  type SyncStateInput,
} from './deviceSync.ts';
import { SyncHostStore } from '../api/syncHostStore.ts';
import { DEFAULT_PREFERENCES } from './preferences.ts';
import type { NewsSource } from '../../types/news.ts';

const source = (overrides: Partial<NewsSource> = {}): NewsSource => ({
  id: 'ts',
  name: 'Tagesschau',
  url: 'https://www.tagesschau.de/xml/rss2/',
  format: 'rss',
  category: 'Politik',
  description: '',
  language: 'de',
  region: 'DE',
  shortCode: 'TS',
  accentColor: '#003366',
  subscribed: true,
  ...overrides,
});

function baseState(): SyncStateInput {
  return {
    preferences: { ...DEFAULT_PREFERENCES },
    reader: { fontFamily: 'sans', newspaperMode: false },
    theme: 'system',
    notifications: { enabled: false, breakingOnly: false, topics: [] },
    briefing: { enabled: false, time: '07:30' },
    androidAuto: { mode: 'all_audio', autoplayQueue: true, showLiveRadio: true, directFeedRefresh: true, wifiPrebuffer: true },
    ai: { provider: 'google', model: 'gemini-flash-latest', autoSummarize: true },
    tts: {
      provider: 'system', model: 'system', voice: 'default',
      scenarios: { article: {}, briefing: {}, focus: {} },
    },
    flags: { autoTranslate: false, backgroundPlayback: false },
    bookmarkCollections: { folders: [], items: {} },
    sources: [source()],
    bookmarks: [],
    profile: {
      likedIds: [], dislikedIds: [], bookmarkedIds: [], readIds: [],
      topicWeights: {}, sourceWeights: {}, keywordWeights: {},
      readingSecondsByTopic: {}, readingSecondsBySource: {}, totalReadingSeconds: 0,
    },
    highlights: [],
    smartFeeds: [],
    mutedKeywords: [],
    trackedKeywords: [],
    readingQueueIds: [],
    radioFavorites: [],
    readingProgress: {},
    audioPositions: {},
    radioPlayCounts: {},
  };
}

function twoDeviceDocs() {
  const ledgerA = createSyncLedger('dev-a', 'Gerät A');
  const ledgerB = createSyncLedger('dev-b', 'Gerät B');
  const stateA = baseState();
  const stateB = baseState();
  const docA = buildLocalSyncDocument(stateA, ledgerA, 1000);
  const docB = buildLocalSyncDocument(stateB, ledgerB, 1000);
  return { ledgerA, ledgerB, stateA, stateB, docA, docB };
}

describe('device sync without cloud', () => {
  it('merges so the newer change wins and reports the conflict', () => {
    const { ledgerA, ledgerB, stateA, stateB } = twoDeviceDocs();
    const docA = buildLocalSyncDocument(
      { ...stateA, preferences: { ...stateA.preferences, textScale: 'large' } },
      ledgerA,
      2000,
    );
    const docB = buildLocalSyncDocument(
      { ...stateB, preferences: { ...stateB.preferences, textScale: 'small' } },
      ledgerB,
      3000,
    );
    const { document, conflicts } = mergeSyncDocuments(docA, docB, 4000);
    assert.equal(document.sections.preferences?.value.textScale, 'small');
    assert.ok(conflicts.some(c => c.kind === 'Einstellungen' && c.winnerDeviceId === 'dev-b'));
    // Reihenfolge egal: beide Geräte rechnen dasselbe Ergebnis
    const reversed = mergeSyncDocuments(docB, docA, 4000);
    assert.equal(reversed.document.sections.preferences?.value.textScale, 'small');
  });

  it('keeps deleted bookmarks deleted via tombstones, and prunes them after 90 days', () => {
    const { ledgerA, stateA } = twoDeviceDocs();
    const article = {
      id: 'b1', sourceId: 'ts', sourceName: 'Tagesschau', sourceShortCode: 'TS', sourceColor: '#003366',
      title: 'Artikel', summary: '', paragraphs: [], link: 'https://www.tagesschau.de/a1',
      category: 'Politik' as const, publishedAt: '2026-11-26T10:00:00Z', readingTimeMin: 2, keywords: [],
    };
    const withBookmark = buildLocalSyncDocument(
      { ...stateA, bookmarks: [article], profile: { ...stateA.profile, bookmarkedIds: ['b1'] } },
      ledgerA,
      1000,
    );
    const ledgerA2 = ledgerFromDocument(withBookmark, ledgerA);
    // Gerät A löscht das Lesezeichen; Gerät B hat es noch (älterer Stand)
    const afterDelete = buildLocalSyncDocument(
      { ...stateA, bookmarks: [], profile: { ...stateA.profile, bookmarkedIds: [] } },
      ledgerA2,
      5000,
    );
    assert.equal(afterDelete.bookmarks.b1.value, null);
    assert.equal(afterDelete.bookmarks.b1.deletedAt, 5000);

    const { document } = mergeSyncDocuments(afterDelete, withBookmark, 6000);
    const materialized = materializeSyncDocument(document);
    assert.deepEqual(materialized.bookmarks, []);
    assert.deepEqual(materialized.bookmarkedIds, []);

    // Nach Ablauf der Aufbewahrung darf der Marker verschwinden
    const farFuture = mergeSyncDocuments(afterDelete, withBookmark, 5000 + SYNC_TOMBSTONE_TTL_MS + 1);
    assert.equal(farFuture.document.bookmarks.b1, undefined);
  });

  it('lets a newer like beat an older dislike (and vice versa)', () => {
    const { ledgerA, ledgerB, stateA, stateB } = twoDeviceDocs();
    const docA = buildLocalSyncDocument(
      { ...stateA, profile: { ...stateA.profile, likedIds: ['x1'] } },
      ledgerA,
      2000,
    );
    const docB = buildLocalSyncDocument(
      { ...stateB, profile: { ...stateB.profile, dislikedIds: ['x1'] } },
      ledgerB,
      1000,
    );
    const { document } = mergeSyncDocuments(docA, docB, 3000);
    const materialized = materializeSyncDocument(document);
    assert.deepEqual(materialized.likedIds, ['x1']);
    assert.deepEqual(materialized.dislikedIds, []);
  });

  it('merges weights by max and read status as union, and never contains API keys', () => {
    const { ledgerA, ledgerB, stateA, stateB } = twoDeviceDocs();
    const docA = buildLocalSyncDocument(
      {
        ...stateA,
        profile: {
          ...stateA.profile,
          readIds: ['r1'],
          topicWeights: { Politik: 3 },
          totalReadingSeconds: 120,
          keywordWeights: { klima: 2 },
        },
        radioPlayCounts: { dlf: 5 },
      },
      ledgerA,
      2000,
    );
    const docB = buildLocalSyncDocument(
      {
        ...stateB,
        profile: {
          ...stateB.profile,
          readIds: ['r2'],
          topicWeights: { Politik: 1, Sport: 4 },
          totalReadingSeconds: 60,
        },
        radioPlayCounts: { dlf: 9 },
      },
      ledgerB,
      2000,
    );
    const { document } = mergeSyncDocuments(docA, docB, 3000);
    const materialized = materializeSyncDocument(document);
    assert.deepEqual([...materialized.readIds].sort(), ['r1', 'r2']);
    assert.equal(materialized.weights.topicWeights.Politik, 3);
    assert.equal(materialized.weights.topicWeights.Sport, 4);
    assert.equal(materialized.weights.keywordWeights.klima, 2);
    assert.equal(materialized.weights.totalReadingSeconds, 120);
    assert.equal(document.radioPlayCounts.dlf, 9);
    assert.equal(/apiKey|AIzaSy|sk-/i.test(serializeSyncDocument(document)), false);
  });

  it('rejects tampered documents and strips secrets before sending', () => {
    const { docA } = twoDeviceDocs();
    const raw = JSON.parse(serializeSyncDocument(docA)) as Record<string, unknown>;
    (raw.sections as Record<string, unknown>).ai = {
      value: { provider: 'openai', model: 'gpt-6-luna', apiKey: 'sk-secret' },
      updatedAt: 9999,
      deviceId: 'dev-x',
    };
    const parsed = parseSyncDocument(JSON.stringify(raw));
    assert.ok(parsed);
    assert.equal('apiKey' in (parsed?.sections.ai?.value ?? {}), false);
    assert.equal(JSON.stringify(parsed?.sections.ai?.value).includes('sk-secret'), false);

    assert.equal(parseSyncDocument('{"kind":"anderes-system","version":1}'), null);
    assert.equal(parseSyncDocument('kein json'), null);

    const withSecret = structuredClone(docA) as SyncDocument;
    withSecret.sections.ai = {
      value: { provider: 'openai', model: 'm' } as never,
      updatedAt: 1,
      deviceId: 'dev-a',
    };
    (withSecret.sections.ai.value as Record<string, unknown>).apiKey = 'sk-secret';
    const stripped = stripSyncSecrets(withSecret);
    assert.equal(JSON.stringify(stripped).includes('sk-secret'), false);
    assert.equal(JSON.stringify(stripped).includes('apiKey'), false);
  });

  it('round-trips a pairing payload for the QR code and rejects junk', () => {
    const token = createPairingToken(n => Uint8Array.from({ length: n }, (_, i) => i + 1));
    const payload = createPairingPayload({
      url: 'http://192.168.1.20:3000/',
      token,
      deviceName: 'Wohnzimmer-PC',
      addedAt: 123,
    });
    assert.ok(payload.startsWith('OPENNEWS-SYNC1:'));
    assert.ok(payload.length < 400);
    const parsed = parsePairingPayload(payload);
    assert.equal(parsed?.url, 'http://192.168.1.20:3000');
    assert.equal(parsed?.token, token);
    assert.equal(parsed?.deviceName, 'Wohnzimmer-PC');
    assert.equal(parsePairingPayload('OPENNEWS-SYNC1:unfug'), null);
    assert.equal(parsePairingPayload('https://fremd.example.org'), null);

    const jsUrlPayload = createPairingPayload({
      url: 'javascript:alert(1)',
      token,
      addedAt: 123,
    });
    assert.equal(parsePairingPayload(jsUrlPayload), null);
    const fileUrlPayload = createPairingPayload({
      url: 'file:///etc/passwd',
      token,
      addedAt: 123,
    });
    assert.equal(parsePairingPayload(fileUrlPayload), null);
  });

  it('host store only serves the document with the right token and wipes document on token rotation', () => {
    const store = new SyncHostStore();
    const { docA } = twoDeviceDocs();
    assert.equal(store.isEnabled(), false);
    assert.equal(store.putDocument(serializeSyncDocument(docA)), false);
    assert.equal(store.enable('zu-kurz'), false);
    assert.equal(store.enable('0123456789abcdef0123456789abcdef'), true);
    assert.equal(store.authorized(undefined), false);
    assert.equal(store.authorized('Bearer falsch-token-123456'), false);
    assert.equal(store.authorized('Bearer 0123456789abcdef0123456789abcdef'), true);
    assert.equal(store.putDocument('{"kind":"falsch"}'), false);
    assert.equal(store.putDocument(serializeSyncDocument(docA)), true);
    assert.equal(store.getDocument()?.deviceId, 'dev-a');
    assert.equal(store.enable('fedcba9876543210fedcba9876543210'), true);
    assert.equal(store.getDocument(), null);
    assert.equal(store.disable('falscher-token-123456'), false);
    assert.equal(store.disable('fedcba9876543210fedcba9876543210'), true);
    assert.equal(store.getDocument(), null);
  });

  it('reports actual syncWinner on equal-timestamp like/dislike tie', () => {
    const { ledgerA, ledgerB, stateA, stateB } = twoDeviceDocs();
    const docA = buildLocalSyncDocument(
      { ...stateA, profile: { ...stateA.profile, likedIds: ['tie-1'] } },
      ledgerA,
      2000,
    );
    const docB = buildLocalSyncDocument(
      { ...stateB, profile: { ...stateB.profile, dislikedIds: ['tie-1'] } },
      ledgerB,
      2000,
    );
    const { document, conflicts } = mergeSyncDocuments(docA, docB, 3000);
    assert.equal(document.disliked['tie-1']?.deletedAt, undefined);
    assert.ok(conflicts.some(c => c.kind === 'Like/Dislike' && c.id === 'tie-1' && c.winnerDeviceId === 'dev-b'));
  });

  it('creates stable-looking device ids and keeps unchanged stamps across rebuilds', () => {
    assert.match(createDeviceId(() => 0.5), /^dev-[0-9a-f]{12}$/);
    const { ledgerA, stateA } = twoDeviceDocs();
    const first = buildLocalSyncDocument(stateA, ledgerA, 1000);
    const ledger2 = ledgerFromDocument(first, ledgerA);
    const second = buildLocalSyncDocument(stateA, ledger2, 9000);
    // Unveränderte Einstellungen behalten ihren ursprünglichen Zeitstempel
    assert.equal(second.sections.preferences?.updatedAt, 1000);
    assert.equal(second.sources['https://www.tagesschau.de/xml/rss2/']?.updatedAt, 1000);
  });
});
