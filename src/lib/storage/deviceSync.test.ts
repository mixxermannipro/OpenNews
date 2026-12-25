import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLocalSyncDocument,
  createDeviceId,
  createPairingPayload,
  createPairingToken,
  createSyncLedger,
  fetchSyncDocument,
  isLocalSyncTargetUrl,
  ledgerFromDocument,
  materializeSyncDocument,
  mergeSyncDocuments,
  parsePairingPayload,
  parseSyncDocument,
  pushSyncDocument,
  serializeSyncDocument,
  setSyncHttpTransportForTests,
  stripSyncSecrets,
  SYNC_MAX_LIKED_ARTICLES,
  SYNC_MAX_QUEUE_ARTICLES,
  SYNC_MAX_READ_ARTICLES,
  SYNC_TOMBSTONE_TTL_MS,
  type SyncDocument,
  type SyncStateInput,
} from './deviceSync.ts';
import { SyncHostStore } from '../api/syncHostStore.ts';
import { DEFAULT_PREFERENCES } from './preferences.ts';
import type { NewsArticle, NewsSource } from '../../types/news.ts';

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

  it('merges weights deterministically by timestamp/deviceId, keeps counters as max and read status as union, and never contains API keys', () => {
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
    const reversed = mergeSyncDocuments(docB, docA, 3000).document;
    const materialized = materializeSyncDocument(document);
    assert.deepEqual([...materialized.readIds].sort(), ['r1', 'r2']);
    // Bei gleichem Zeitstempel entscheidet syncWinner deterministisch über deviceId (dev-b > dev-a)
    assert.equal(materialized.weights.topicWeights.Politik, 1);
    assert.equal(reversed.weights.topicWeights.Politik, 1);
    assert.equal(materialized.weights.topicWeights.Sport, 4);
    assert.equal(materialized.weights.keywordWeights.klima, 2);
    assert.equal(materialized.weights.totalReadingSeconds, 120);
    assert.equal(document.radioPlayCounts.dlf, 9);
    assert.equal(/apiKey|AIzaSy|sk-/i.test(serializeSyncDocument(document)), false);
  });

  it('propagates lowered, negative, and removed weights deterministically instead of taking Math.max', () => {
    const { ledgerA, ledgerB, stateA, stateB } = twoDeviceDocs();
    const initialA = buildLocalSyncDocument(
      {
        ...stateA,
        profile: {
          ...stateA.profile,
          topicWeights: { Politik: 8, Kultur: 5 },
          sourceWeights: { ts: 6 },
        },
      },
      ledgerA,
      1000,
    );
    const docB = buildLocalSyncDocument(
      {
        ...stateB,
        profile: {
          ...stateB.profile,
          topicWeights: { Politik: 8, Kultur: 5 },
          sourceWeights: { ts: 6 },
        },
      },
      ledgerB,
      2000,
    );
    const ledgerA2 = ledgerFromDocument(initialA, ledgerA, 1500);
    const updatedA = buildLocalSyncDocument(
      {
        ...stateA,
        profile: {
          ...stateA.profile,
          topicWeights: { Politik: 1 }, // abgesenkt; Kultur entfernt
          sourceWeights: { ts: -2 }, // negativ angepasst
        },
      },
      ledgerA2,
      3000,
    );

    const forward = mergeSyncDocuments(updatedA, docB, 4000).document;
    const backward = mergeSyncDocuments(docB, updatedA, 4000).document;
    assert.equal(forward.weights.topicWeights.Politik, 1);
    assert.equal(backward.weights.topicWeights.Politik, 1);
    assert.equal('Kultur' in forward.weights.topicWeights, false);
    assert.equal('Kultur' in backward.weights.topicWeights, false);
    assert.equal(forward.weights.sourceWeights.ts, -2);
    assert.equal(backward.weights.sourceWeights.ts, -2);

    // Auch Gewicht 0 bleibt erhalten und verliert nicht gegen älteren höheren Wert
    const ledgerA3 = ledgerFromDocument(forward, ledgerA2, 4000);
    const zeroedA = buildLocalSyncDocument(
      {
        ...stateA,
        profile: { ...stateA.profile, topicWeights: { Politik: 0 }, sourceWeights: { ts: -2 } },
      },
      ledgerA3,
      5000,
    );
    const mergedZero = mergeSyncDocuments(zeroedA, docB, 6000).document;
    assert.equal(mergedZero.weights.topicWeights.Politik, 0);
  });

  it('propagates weightsResetAt to clear older weights while preserving newer post-reset adjustments', () => {
    const { ledgerA, ledgerB, stateA, stateB } = twoDeviceDocs();
    const initialA = buildLocalSyncDocument(
      {
        ...stateA,
        profile: {
          ...stateA.profile,
          topicWeights: { Politik: 9 },
          sourceLastOpenedAt: { ts: 1000 },
          sourceFirstSeenAt: { ts: 500 },
        },
      },
      ledgerA,
      1000,
    );
    const ledgerA2 = ledgerFromDocument(initialA, ledgerA, 1500);
    const resetA = buildLocalSyncDocument(
      {
        ...stateA,
        weightsResetAt: 3000,
        profile: {
          ...stateA.profile,
          topicWeights: {},
          sourceLastOpenedAt: {},
          sourceFirstSeenAt: {},
        },
      },
      ledgerA2,
      3000,
    );

    const oldB = buildLocalSyncDocument(
      {
        ...stateB,
        profile: {
          ...stateB.profile,
          topicWeights: { Politik: 12, Wirtschaft: 4 },
          sourceLastOpenedAt: { ts: 2000 },
          sourceFirstSeenAt: { ts: 1200 },
        },
      },
      ledgerB,
      2000,
    );
    const ledgerB2 = ledgerFromDocument(oldB, ledgerB, 2500);
    const postResetB = buildLocalSyncDocument(
      {
        ...stateB,
        profile: {
          ...stateB.profile,
          topicWeights: { Politik: 12, Wirtschaft: 4 },
          sourceWeights: { dlf: 3 },
          sourceLastOpenedAt: { ts: 2000, dlf: 4500 },
          sourceFirstSeenAt: { ts: 1200, dlf: 4200 },
        },
      },
      ledgerB2,
      4000,
    );

    const merged = mergeSyncDocuments(resetA, postResetB, 5000).document;
    const reversed = mergeSyncDocuments(postResetB, resetA, 5000).document;
    for (const doc of [merged, reversed]) {
      assert.equal(doc.weights.weightsResetAt, 3000);
      assert.equal('Politik' in doc.weights.topicWeights, false);
      assert.equal('Wirtschaft' in doc.weights.topicWeights, false);
      assert.equal(doc.weights.sourceWeights.dlf, 3);
      assert.deepEqual(doc.weights.sourceLastOpenedAt, { dlf: 4500 });
      assert.deepEqual(doc.weights.sourceFirstSeenAt, { dlf: 4200 });
    }

    // Ein drittes, länger offline gewesenes Gerät mit älteren Gewichten darf sie nach Persistenz nicht wiederbeleben
    const ledgerAfterReset = ledgerFromDocument(merged, ledgerA2, 5000);
    const docAfterSync = buildLocalSyncDocument(
      {
        ...stateA,
        profile: {
          ...stateA.profile,
          topicWeights: {},
          sourceWeights: { dlf: 3 },
          sourceLastOpenedAt: { dlf: 4500 },
          sourceFirstSeenAt: { dlf: 4200 },
        },
      },
      ledgerAfterReset,
      6000,
    );
    const lateOldC = buildLocalSyncDocument(
      { ...stateB, profile: { ...stateB.profile, topicWeights: { Sport: 7 } } },
      createSyncLedger('dev-c', 'Gerät C'),
      2500,
    );
    const afterLateSync = mergeSyncDocuments(docAfterSync, lateOldC, 7000).document;
    assert.equal('Sport' in afterLateSync.weights.topicWeights, false);
    assert.equal(afterLateSync.weights.sourceWeights.dlf, 3);
  });

  it('stays backward compatible when merging with a legacy document without weightEntries or article snapshots', () => {
    const { ledgerA, stateA } = twoDeviceDocs();
    const docA = buildLocalSyncDocument(
      {
        ...stateA,
        profile: { ...stateA.profile, topicWeights: { Politik: 2 } },
      },
      ledgerA,
      3000,
    );
    const legacyRaw = JSON.parse(serializeSyncDocument(docA)) as Record<string, unknown>;
    legacyRaw.deviceId = 'dev-legacy';
    legacyRaw.exportedAt = 2000;
    delete legacyRaw.likedArticles;
    delete legacyRaw.queueArticles;
    delete legacyRaw.readArticles;
    const legacyWeights = legacyRaw.weights as Record<string, unknown>;
    delete legacyWeights.weightEntries;
    delete legacyWeights.weightsResetAt;
    delete legacyWeights.weightsResetDeviceId;
    legacyWeights.topicWeights = { Politik: 10, Sport: 4 };

    const parsedLegacy = parseSyncDocument(JSON.stringify(legacyRaw));
    assert.ok(parsedLegacy);
    assert.equal(parsedLegacy.weights.weightEntries, undefined);

    const merged = mergeSyncDocuments(docA, parsedLegacy, 4000).document;
    assert.equal(merged.weights.topicWeights.Politik, 2);
    assert.equal(merged.weights.topicWeights.Sport, 4);

    // Ein Reset auf Gerät A verwirft auch Legacy-Gewichte mit älterem exportedAt
    const resetA = buildLocalSyncDocument(
      { ...stateA, weightsResetAt: 2500, profile: { ...stateA.profile, topicWeights: {} } },
      ledgerA,
      2500,
    );
    const mergedReset = mergeSyncDocuments(resetA, parsedLegacy, 4000).document;
    assert.deepEqual(mergedReset.weights.topicWeights, {});
  });

  it('preserves full metadata for likedArticles, queueArticles, and readArticles within bounds and strips contentHtml', () => {
    const makeArticle = (id: string, dayOffset: number): NewsArticle => ({
      id,
      sourceId: 'ts',
      sourceName: 'Tagesschau',
      sourceShortCode: 'TS',
      sourceColor: '#003366',
      title: `Titel ${id}`,
      summary: `Kurz ${id}`,
      paragraphs: [`Absatz ${id}`],
      contentHtml: '<p>raw html</p>',
      link: `https://www.tagesschau.de/${id}`,
      category: 'Politik',
      publishedAt: new Date(Date.UTC(2026, 10, 1) + dayOffset * 60_000).toISOString(),
      readingTimeMin: 4,
      keywords: ['politik'],
      author: `Autor ${id}`,
      imageUrl: `https://www.tagesschau.de/img/${id}.jpg`,
    });

    const { ledgerA, ledgerB, stateA, stateB } = twoDeviceDocs();
    const docA = buildLocalSyncDocument(
      {
        ...stateA,
        likedArticles: [makeArticle('l-1', 1)],
        queueArticles: [makeArticle('q-1', 2)],
        readArticles: [makeArticle('r-1', 3)],
        profile: { ...stateA.profile, likedIds: ['l-1'], readIds: ['r-1'] },
        readingQueueIds: ['q-1'],
      },
      ledgerA,
      2000,
    );
    const docB = buildLocalSyncDocument(
      {
        ...stateB,
        likedArticles: [makeArticle('l-2', 4)],
        queueArticles: [makeArticle('q-2', 5)],
        readArticles: [makeArticle('r-2', 6)],
        profile: { ...stateB.profile, likedIds: ['l-2'], readIds: ['r-2'] },
        readingQueueIds: ['q-2'],
      },
      ledgerB,
      2500,
    );

    const serialized = serializeSyncDocument(mergeSyncDocuments(docA, docB, 3000).document);
    const parsed = parseSyncDocument(serialized);
    assert.ok(parsed);
    const mat = materializeSyncDocument(parsed);
    assert.deepEqual(mat.likedArticles?.map(a => a.id).sort(), ['l-1', 'l-2']);
    assert.deepEqual(mat.queueArticles?.map(a => a.id).sort(), ['q-1', 'q-2']);
    assert.deepEqual(mat.readArticles?.map(a => a.id).sort(), ['r-1', 'r-2']);
    assert.equal(mat.likedArticles?.find(a => a.id === 'l-1')?.author, 'Autor l-1');
    assert.equal(mat.queueArticles?.find(a => a.id === 'q-1')?.imageUrl, 'https://www.tagesschau.de/img/q-1.jpg');
    assert.equal(mat.readArticles?.find(a => a.id === 'r-2')?.summary, 'Kurz r-2');
    assert.equal(mat.likedArticles?.find(a => a.id === 'l-1')?.contentHtml, undefined);

    // Begrenzung (bounded snapshots) prüfen
    const manyLiked = Array.from({ length: SYNC_MAX_LIKED_ARTICLES + 25 }, (_, i) => makeArticle(`l-${i}`, i));
    const manyQueue = Array.from({ length: SYNC_MAX_QUEUE_ARTICLES + 10 }, (_, i) => makeArticle(`q-${i}`, i));
    const manyRead = Array.from({ length: SYNC_MAX_READ_ARTICLES + 15 }, (_, i) => makeArticle(`r-${i}`, i));
    const bounded = buildLocalSyncDocument(
      { ...stateA, likedArticles: manyLiked, queueArticles: manyQueue, readArticles: manyRead },
      ledgerA,
      5000,
    );
    assert.equal(Object.keys(bounded.likedArticles ?? {}).length, SYNC_MAX_LIKED_ARTICLES);
    assert.equal(Object.keys(bounded.queueArticles ?? {}).length, SYNC_MAX_QUEUE_ARTICLES);
    assert.equal(Object.keys(bounded.readArticles ?? {}).length, SYNC_MAX_READ_ARTICLES);
    // Neueste Artikel bleiben erhalten
    assert.ok(bounded.likedArticles?.[`l-${SYNC_MAX_LIKED_ARTICLES + 24}`]);
    assert.equal(bounded.likedArticles?.['l-0'], undefined);
  });

  it('ignores prototype pollution keys when merging maps', () => {
    const { docA, docB } = twoDeviceDocs();
    const evilA = structuredClone(docA) as SyncDocument;
    Object.defineProperty(evilA.weights.topicWeights, '__proto__', { value: 99, enumerable: true });
    Object.defineProperty(evilA.weights.topicWeights, 'constructor', { value: 42, enumerable: true });
    Object.defineProperty(evilA.weights.topicWeights, 'prototype', { value: 17, enumerable: true });
    if (evilA.weights.weightEntries?.topicWeights) {
      Object.defineProperty(evilA.weights.weightEntries.topicWeights, '__proto__', {
        value: { value: 99, updatedAt: 9999, deviceId: 'evil' },
        enumerable: true,
      });
    }
    const { document } = mergeSyncDocuments(evilA, docB, 3000);
    assert.equal(({} as Record<string, unknown>).polluted, undefined);
    assert.equal(Object.hasOwn(document.weights.topicWeights, '__proto__'), false);
    assert.equal(Object.hasOwn(document.weights.topicWeights, 'constructor'), false);
    assert.equal(Object.hasOwn(document.weights.topicWeights, 'prototype'), false);
    assert.equal(Object.hasOwn(document.weights.weightEntries?.topicWeights ?? {}, '__proto__'), false);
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

  it('validates RFC1918 and localhost sync targets strictly', () => {
    for (const valid of [
      'http://localhost:3000/api/sync/document',
      'https://localhost/api/sync/document',
      'http://127.0.0.1:5173/api/sync/document',
      'http://[::1]:3000/api/sync/document',
      'http://10.0.0.5:3000/api/sync/document',
      'http://172.16.0.2:3000/api/sync/document',
      'http://172.31.255.254:3000/api/sync/document',
      'http://192.168.1.20:3000/api/sync/document',
    ]) {
      assert.equal(isLocalSyncTargetUrl(valid), true, valid);
    }
    for (const invalid of [
      'http://8.8.8.8:3000/api/sync/document',
      'http://172.15.255.255:3000/api/sync/document',
      'http://172.32.0.1:3000/api/sync/document',
      'http://100.64.0.1:3000/api/sync/document',
      'http://169.254.169.254:80/api/sync/document',
      'http://evil.example:3000/api/sync/document',
      'http://localhost.evil.example:3000/api/sync/document',
      'https://192.168.1.20:3000/api/sync/document',
      'https://evil.example/api/sync/document',
      'http://user:pass@192.168.1.20:3000/api/sync/document',
      'javascript:alert(1)',
      'file:///etc/passwd',
      'not a url',
    ]) {
      assert.equal(isLocalSyncTargetUrl(invalid), false, invalid);
    }
  });

  it('uses CapacitorHttp instead of fetch on native platform for validated RFC1918/localhost peers', async () => {
    const { docA } = twoDeviceDocs();
    const originalFetch = globalThis.fetch;
    let fetchCalls = 0;
    let nativeGetCalls = 0;
    let nativePutCalls = 0;
    let lastGetOptions: Record<string, unknown> | undefined;
    let lastPutOptions: Record<string, unknown> | undefined;

    globalThis.fetch = (async () => {
      fetchCalls++;
      return new Response(serializeSyncDocument(docA), { status: 200 });
    }) as typeof fetch;

    setSyncHttpTransportForTests({
      isNativePlatform: () => true,
      get: async options => {
        nativeGetCalls++;
        lastGetOptions = options as unknown as Record<string, unknown>;
        return {
          status: 200,
          // Simulate CapacitorHttp auto-parsing JSON when Content-Type is application/json
          data: JSON.parse(serializeSyncDocument(docA)),
          headers: { 'content-type': 'application/json' },
          url: options.url,
        };
      },
      put: async options => {
        nativePutCalls++;
        lastPutOptions = options as unknown as Record<string, unknown>;
        return { status: 204, data: '', headers: {}, url: options.url };
      },
    });

    try {
      const lanPeer = { url: 'http://192.168.1.20:3000/', token: '0123456789abcdef0123456789abcdef', addedAt: 1 };
      const fetched = await fetchSyncDocument(lanPeer);
      assert.equal(fetched?.deviceId, 'dev-a');
      assert.equal(nativeGetCalls, 1);
      assert.equal(fetchCalls, 0);
      assert.equal(lastGetOptions?.url, 'http://192.168.1.20:3000/api/sync/document');
      assert.equal(lastGetOptions?.disableRedirects, true);
      assert.deepEqual(lastGetOptions?.headers, { Authorization: `Bearer ${lanPeer.token}` });

      const localhostPeer = { url: 'http://localhost:3000', token: lanPeer.token, addedAt: 1 };
      const docWithSecret = structuredClone(docA) as SyncDocument;
      docWithSecret.sections.ai = {
        value: { provider: 'openai', model: 'm', apiKey: 'sk-secret' } as never,
        updatedAt: 1,
        deviceId: 'dev-a',
      };
      const pushed = await pushSyncDocument(localhostPeer, docWithSecret);
      assert.equal(pushed, true);
      assert.equal(nativePutCalls, 1);
      assert.equal(fetchCalls, 0);
      assert.equal(lastPutOptions?.url, 'http://localhost:3000/api/sync/document');
      assert.equal(lastPutOptions?.disableRedirects, true);
      assert.deepEqual(lastPutOptions?.headers, {
        Authorization: `Bearer ${lanPeer.token}`,
        'Content-Type': 'application/json',
      });
      assert.equal(String(lastPutOptions?.data).includes('sk-secret'), false);
    } finally {
      setSyncHttpTransportForTests(null);
      globalThis.fetch = originalFetch;
    }
  });

  it('rejects non-RFC1918 and invalid targets on native platform without calling CapacitorHttp or fetch', async () => {
    const { docA } = twoDeviceDocs();
    const originalFetch = globalThis.fetch;
    let fetchCalls = 0;
    let nativeCalls = 0;

    globalThis.fetch = (async () => {
      fetchCalls++;
      return new Response('', { status: 200 });
    }) as typeof fetch;

    setSyncHttpTransportForTests({
      isNativePlatform: () => true,
      get: async options => {
        nativeCalls++;
        return { status: 200, data: '', headers: {}, url: options.url };
      },
      put: async options => {
        nativeCalls++;
        return { status: 200, data: '', headers: {}, url: options.url };
      },
    });

    try {
      for (const url of [
        'http://8.8.8.8:3000',
        'http://172.32.0.1:3000',
        'http://evil.example:3000',
        'https://evil.example',
        'http://user:pass@192.168.1.20:3000',
        'javascript:alert(1)',
      ]) {
        const peer = { url, token: '0123456789abcdef0123456789abcdef', addedAt: 1 };
        await assert.rejects(() => fetchSyncDocument(peer), /sync-invalid-url/);
        await assert.rejects(() => pushSyncDocument(peer, docA), /sync-invalid-url/);
      }
      assert.equal(nativeCalls, 0);
      assert.equal(fetchCalls, 0);
    } finally {
      setSyncHttpTransportForTests(null);
      globalThis.fetch = originalFetch;
    }
  });

  it('keeps native HTTP error status semantics, text parsing, and AbortSignal handling', async () => {
    const { docA } = twoDeviceDocs();
    setSyncHttpTransportForTests({
      isNativePlatform: () => true,
      get: async options => {
        if (options.url.startsWith('http://10.0.0.5')) {
          return { status: 503, data: '', headers: {}, url: options.url };
        }
        return { status: 200, data: serializeSyncDocument(docA), headers: {}, url: options.url };
      },
      put: async options => ({ status: 401, data: '', headers: {}, url: options.url }),
    });

    try {
      const peer503 = { url: 'http://10.0.0.5:3000', token: '0123456789abcdef0123456789abcdef', addedAt: 1 };
      await assert.rejects(() => fetchSyncDocument(peer503), /^Error: sync-http-503$/);
      assert.equal(await pushSyncDocument(peer503, docA), false);

      const peerOk = { url: 'http://192.168.1.20:3000', token: peer503.token, addedAt: 1 };
      assert.equal((await fetchSyncDocument(peerOk))?.deviceId, 'dev-a');

      const controller = new AbortController();
      controller.abort();
      await assert.rejects(() => fetchSyncDocument(peerOk, controller.signal), { name: 'AbortError' });
    } finally {
      setSyncHttpTransportForTests(null);
    }
  });

  it('keeps using fetch on web platform', async () => {
    const { docA } = twoDeviceDocs();
    const originalFetch = globalThis.fetch;
    let fetchGetCalls = 0;
    let fetchPutCalls = 0;
    let nativeCalls = 0;

    globalThis.fetch = (async (_input, init) => {
      if (init?.method === 'PUT') {
        fetchPutCalls++;
        return new Response('', { status: 200 });
      }
      fetchGetCalls++;
      return new Response(serializeSyncDocument(docA), { status: 200 });
    }) as typeof fetch;

    setSyncHttpTransportForTests({
      isNativePlatform: () => false,
      get: async options => {
        nativeCalls++;
        return { status: 200, data: '', headers: {}, url: options.url };
      },
      put: async options => {
        nativeCalls++;
        return { status: 200, data: '', headers: {}, url: options.url };
      },
    });

    try {
      const peer = { url: 'http://192.168.1.20:3000', token: '0123456789abcdef0123456789abcdef', addedAt: 1 };
      const fetched = await fetchSyncDocument(peer);
      assert.equal(fetched?.deviceId, 'dev-a');
      const pushed = await pushSyncDocument(peer, docA);
      assert.equal(pushed, true);
      assert.equal(fetchGetCalls, 1);
      assert.equal(fetchPutCalls, 1);
      assert.equal(nativeCalls, 0);
    } finally {
      setSyncHttpTransportForTests(null);
      globalThis.fetch = originalFetch;
    }
  });
});
