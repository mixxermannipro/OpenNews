import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createDeviceBackup, parseDeviceBackup } from './deviceBackup.ts';
import { DEFAULT_SOURCES } from '../feeds/catalog.ts';
import { mergeCatalogSources } from '../feeds/sourceCatalogMerge.ts';
import {
  recoverStorageSpace,
  safeStorageGet,
  safeStorageGetRaw,
  safeStorageRemove,
  safeStorageSet,
  safeStorageSetRaw,
  STORAGE_SCHEMA_KEY,
  STORAGE_SCHEMA_VERSION,
} from './storage.ts';
import { runStorageMigrations } from './storageMigrations.ts';
import {
  sanitizeAudioPositions,
  sanitizeNumberMap,
  sanitizeReadingProgress,
} from './stateSanitizers.ts';
import {
  articleManifestKey,
  articleShardKey,
  CACHED_ARTICLES_KEY,
  CACHED_ARTICLES_LIMIT,
  readShardedArticles,
  writeShardedArticles,
  type ShardKV,
} from '../../hooks/useArticleStorage.ts';

function createQuotaStorage(failFirstN = 0): {
  storage: Storage;
  data: Map<string, string>;
} {
  const data = new Map<string, string>();
  let remainingFails = failFirstN;
  const storage: Storage = {
    get length() {
      return data.size;
    },
    clear() {
      data.clear();
    },
    getItem(key: string) {
      return data.get(key) ?? null;
    },
    key(index: number) {
      return [...data.keys()][index] ?? null;
    },
    removeItem(key: string) {
      data.delete(key);
    },
    setItem(key: string, value: string) {
      if (remainingFails > 0) {
        remainingFails -= 1;
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      }
      data.set(key, String(value));
    },
  };
  return { storage, data };
}

describe('storage, migrations, and backups', () => {
  it('recovers cleanly from QuotaExceededError without crashing', () => {
    const { storage, data } = createQuotaStorage(1);
    data.set('opennews_feed_health', JSON.stringify({ huge: 'x'.repeat(200) }));
    data.set('opennews_recent_searches', JSON.stringify(['a', 'b']));

    const result = safeStorageSet('opennews_preferences', { theme: 'dark' }, storage);
    assert.equal(result.ok, true);
    assert.equal(result.recovered, true);
    assert.equal(result.quotaExceeded, true);
    assert.equal(data.has('opennews_feed_health'), false);
    assert.deepEqual(safeStorageGet('opennews_preferences', {}, storage), { theme: 'dark' });
  });

  it('handles permanent quota exhaustion gracefully without throwing', () => {
    const { storage } = createQuotaStorage(10);
    const result = safeStorageSet('opennews_preferences', { theme: 'dark' }, storage);
    assert.equal(result.ok, false);
    assert.equal(result.quotaExceeded, true);
  });

  it('runs v1 -> v2 storage migrations for AI aliases and plaintext web secrets', () => {
    const { storage: local } = createQuotaStorage(0);
    const { storage: session } = createQuotaStorage(0);
    local.setItem('opennews_ai_config', JSON.stringify({
      provider: 'google',
      model: 'gemini-2.5-flash',
      apiKey: 'AIzaSyOldPlainKey',
    }));

    const version = runStorageMigrations(local, session, { isNative: false });
    assert.equal(version, STORAGE_SCHEMA_VERSION);
    assert.equal(local.getItem(STORAGE_SCHEMA_KEY), String(STORAGE_SCHEMA_VERSION));
    assert.equal(session.getItem('opennews_web_secret_ai_api_key'), 'AIzaSyOldPlainKey');
    const migrated = JSON.parse(local.getItem('opennews_ai_config') || '{}') as { model: string; apiKey: string };
    assert.equal(migrated.model, 'gemini-flash-latest');
    assert.equal(migrated.apiKey, '');
  });

  it('preserves v1 backup compatibility and enforces 5 MB import limit', () => {
    const backup = createDeviceBackup(
      [{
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
        tags: [],
      }],
      {
        likedIds: ['a1'],
        dislikedIds: [],
        bookmarkedIds: ['b1'],
        readIds: [],
        topicWeights: {},
        sourceWeights: {},
        keywordWeights: {},
        readingSecondsByTopic: {},
        readingSecondsBySource: {},
        totalReadingSeconds: 0,
      },
      {
        b1: {
          id: 'b1',
          sourceId: 'ts',
          sourceName: 'Tagesschau',
          sourceShortCode: 'TS',
          sourceColor: '#003366',
          title: 'Titel',
          summary: '',
          paragraphs: [],
          link: 'https://www.tagesschau.de/a1',
          category: 'Politik',
          publishedAt: '2026-11-26T10:00:00Z',
          readingTimeMin: 2,
          keywords: [],
        },
      },
    );

    const parsed = parseDeviceBackup(backup);
    assert.equal(parsed.sources.length, 1);
    assert.deepEqual(parsed.reactions.likedIds, ['a1']);
    assert.equal(parsed.bookmarks[0].id, 'b1');

    assert.throws(() => parseDeviceBackup('x'.repeat(5_000_001)), /5 MB/);
  });

  it('round-trips full v2 backup without data loss and strictly excludes API keys', () => {
    const customSource = {
      id: 'custom-science',
      name: 'Science Custom',
      url: 'https://science.example.org/feed.xml',
      format: 'atom' as const,
      category: 'Wissenschaft' as const,
      description: 'Custom science feed',
      language: 'en' as const,
      region: 'UK',
      shortCode: 'SCI',
      accentColor: '#10B981',
      subscribed: true,
      isCustom: true,
    };
    const profile = {
      likedIds: ['a1'],
      dislikedIds: ['d1'],
      bookmarkedIds: ['b1'],
      readIds: ['a1', 'b1'],
      topicWeights: { Wissenschaft: 2.5 },
      sourceWeights: { 'custom-science': 1.8 },
      keywordWeights: { quantum: 1.2 },
      readingSecondsByTopic: { Wissenschaft: 180 },
      readingSecondsBySource: { 'custom-science': 180 },
      totalReadingSeconds: 180,
      weightsUpdatedAt: 1700000000000,
    };
    const saved = {
      b1: {
        id: 'b1',
        sourceId: 'custom-science',
        sourceName: 'Science Custom',
        sourceShortCode: 'SCI',
        sourceColor: '#10B981',
        title: 'Quantum Breakthrough',
        summary: 'Detailed summary of the experiment.',
        paragraphs: ['Paragraph one with full content.', 'Paragraph two with methods.'],
        link: 'https://science.example.org/articles/1',
        author: 'Dr. Ada',
        category: 'Wissenschaft' as const,
        publishedAt: '2026-11-26T10:00:00Z',
        readingTimeMin: 4,
        imageUrl: 'https://science.example.org/img.jpg',
        keywords: ['quantum', 'physics'],
      },
    };
    const backup = createDeviceBackup([customSource], profile, saved, {
      highlights: [{
        id: 'hl-1',
        articleId: 'b1',
        articleTitle: 'Quantum Breakthrough',
        articleLink: 'https://science.example.org/articles/1',
        sourceName: 'Science Custom',
        quote: 'Important finding.',
        note: 'Follow up',
        createdAt: '2026-11-26T11:00:00Z',
      }],
      readingQueueIds: ['b1'],
      mutedKeywords: [{ id: 'm1', keyword: 'spoiler', createdAt: 1700000000000 }],
      trackedKeywords: ['quantum'],
      preferences: {
        language: 'en',
        compactMode: true,
        hideMedia: true,
        textScale: 'large',
        motion: 'reduced',
        home: 'Für dich',
        retention: '14',
        topics: ['Wissenschaft'],
        fullTextSourceIds: ['custom-science'],
      },
      radioFavorites: ['dlf'],
      readingProgress: { b1: { articleId: 'b1', ratio: 0.65, updatedAt: 1700000000000 } },
      audioPositions: { 'https://cdn.example.org/ep1.mp3': { url: 'https://cdn.example.org/ep1.mp3', seconds: 42, duration: 300, updatedAt: 1700000000000 } },
    });

    assert.equal(/apiKey|ai_api_key|tts_api_key|AIzaSy/i.test(backup), false);

    const parsed = parseDeviceBackup(backup);
    assert.equal(parsed.version, 3);
    assert.equal(parsed.sources[0].category, 'Wissenschaft');
    assert.equal(parsed.sources[0].language, 'en');
    assert.equal(parsed.sources[0].region, 'UK');
    assert.equal(parsed.sources[0].accentColor, '#10B981');
    assert.deepEqual(parsed.profile.topicWeights, { Wissenschaft: 2.5 });
    assert.deepEqual(parsed.profile.readIds, ['a1', 'b1']);
    assert.equal(parsed.bookmarks[0].summary, 'Detailed summary of the experiment.');
    assert.deepEqual(parsed.bookmarks[0].paragraphs, ['Paragraph one with full content.', 'Paragraph two with methods.']);
    assert.equal(parsed.bookmarks[0].imageUrl, 'https://science.example.org/img.jpg');
    assert.equal(parsed.bookmarks[0].author, 'Dr. Ada');
    assert.equal(parsed.highlights[0].note, 'Follow up');
    assert.deepEqual(parsed.readingQueueIds, ['b1']);
    assert.equal(parsed.mutedKeywords[0].keyword, 'spoiler');
    assert.deepEqual(parsed.trackedKeywords, ['quantum']);
    assert.equal(parsed.preferences?.compactMode, true);
    assert.equal(parsed.preferences?.hideMedia, true);
    assert.deepEqual(parsed.preferences?.fullTextSourceIds, ['custom-science']);
    assert.deepEqual(parsed.radioFavorites, ['dlf']);
    assert.equal(parsed.readingProgress.b1.ratio, 0.65);
    assert.equal(parsed.audioPositions['https://cdn.example.org/ep1.mp3'].seconds, 42);

    const v1Parsed = parseDeviceBackup(JSON.stringify({
      version: 1,
      sources: '<opml><body><outline text="Legacy" xmlUrl="https://legacy.example.org/rss"/></body></opml>',
      reactions: { likedIds: ['x1'], dislikedIds: [], bookmarkedIds: [] },
      bookmarks: [{ id: 'x1', title: 'Old', link: 'https://legacy.example.org/1', sourceName: 'Legacy', publishedAt: '2026-11-26T10:00:00Z' }],
    }));
    assert.equal(v1Parsed.version, 1);
    assert.deepEqual(v1Parsed.profile.likedIds, ['x1']);
    assert.deepEqual(v1Parsed.highlights, []);
  });

  it('round-trips every v3 section (Reader, Theme, Benachrichtigungen, KI/Vorlesen ohne Schlüssel) and rejects foreign files', () => {
    const backup = createDeviceBackup(
      [{
        id: 'custom-1',
        name: 'Mein Feed',
        url: 'https://feed.example.org/rss.xml',
        format: 'rss',
        category: 'Technologie',
        description: 'Eigener Feed',
        language: 'de',
        shortCode: 'MF',
        accentColor: '#336699',
        subscribed: false,
        isCustom: true,
      }],
      {
        likedIds: ['a1'], dislikedIds: [], bookmarkedIds: [], readIds: ['a1'],
        topicWeights: {}, sourceWeights: {}, keywordWeights: {},
        readingSecondsByTopic: {}, readingSecondsBySource: {}, totalReadingSeconds: 0,
      },
      {},
      {
        readerSettings: { fontFamily: 'serif', newspaperMode: true },
        theme: 'dark',
        onboarded: true,
        autoTranslate: true,
        backgroundPlayback: true,
        audioSpeed: 1.25,
        notifications: { enabled: true, breakingOnly: false, topics: ['Politik'], from: '07:00', until: '22:00', intervalMinutes: 30 },
        briefing: { enabled: true, time: '06:45' },
        androidAuto: { mode: 'subscribed_only', autoplayQueue: false, showLiveRadio: true, directFeedRefresh: false, wifiPrebuffer: false },
        radioPlayCounts: { dlf: 12 },
        aiSettings: { provider: 'openai', model: 'gpt-6-luna', autoSummarize: false, summaryStyle: 'plain' },
        ttsSettings: {
          provider: 'system', model: 'system', voice: 'Anna',
          scenarios: { article: { model: 'system', voice: 'Anna', speed: 1.1 }, briefing: { model: 'system', voice: 'default', speed: 1 }, focus: { model: 'system', voice: 'default', speed: 0.9 } },
        },
        readArticles: [{
          id: 'h1', sourceId: 'x', sourceName: 'X', sourceShortCode: 'X', sourceColor: '#111111',
          title: 'Verlauf', summary: '', paragraphs: [], link: 'https://x.example.org/1',
          category: 'Gesellschaft', publishedAt: '2026-11-26T10:00:00Z', readingTimeMin: 3, keywords: [],
        }],
      },
    );

    // Keine Schlüssel im Export – nicht einmal das Wort dafür
    assert.equal(/apiKey|AIzaSy|sk-/i.test(backup), false);
    const parsed = parseDeviceBackup(backup);
    assert.equal(parsed.version, 3);
    assert.deepEqual(parsed.readerSettings, { fontFamily: 'serif', newspaperMode: true });
    assert.equal(parsed.theme, 'dark');
    assert.equal(parsed.onboarded, true);
    assert.equal(parsed.autoTranslate, true);
    assert.equal(parsed.backgroundPlayback, true);
    assert.equal(parsed.audioSpeed, 1.25);
    assert.equal(parsed.notifications?.enabled, true);
    assert.equal(parsed.notifications?.intervalMinutes, 30);
    assert.deepEqual(parsed.briefing, { enabled: true, time: '06:45' });
    assert.equal(parsed.androidAuto?.mode, 'subscribed_only');
    assert.equal(parsed.radioPlayCounts.dlf, 12);
    assert.equal(parsed.aiSettings?.provider, 'openai');
    assert.equal(parsed.aiSettings?.model, 'gpt-6-luna');
    assert.equal('apiKey' in (parsed.aiSettings ?? {}), false);
    assert.equal(parsed.ttsSettings?.voice, 'Anna');
    assert.equal(parsed.readArticles[0]?.title, 'Verlauf');
    // Abbestellte eigene Quelle bleibt erhalten und abbestellt
    assert.equal(parsed.sources.length, 1);
    assert.equal(parsed.sources[0].subscribed, false);
    assert.deepEqual(parsed.sourceStates, [{ id: 'custom-1', url: 'https://feed.example.org/rss.xml', subscribed: false }]);

    // Fremde/kaputte Datei wird verständlich abgelehnt, ohne Teil-Import
    assert.throws(() => parseDeviceBackup('{"version":3,"sources":"<x/>","reactions":{},"bookmarks":[]}'), /kein OpenNews-Profil/);
    assert.throws(() => parseDeviceBackup('{"hello":"world"}'), /Unbekanntes Sicherungsformat/);
    assert.throws(() => parseDeviceBackup('kein json'), /lesbares JSON/);

    // Ein präparierter Export mit Schlüssel wird bereinigt, nicht übernommen
    const tampered = JSON.parse(backup) as Record<string, unknown>;
    tampered.ai = { provider: 'openai', model: 'gpt-6-luna', apiKey: 'sk-secret-123' };
    const tamperedParsed = parseDeviceBackup(JSON.stringify(tampered));
    assert.equal('apiKey' in (tamperedParsed.aiSettings ?? {}), false);
    assert.equal(JSON.stringify(tamperedParsed.aiSettings).includes('sk-secret'), false);
  });

  it('strips dead settings when importing legacy v2 backups and derives compactMode', () => {
    const legacyBackup = JSON.stringify({
      version: 2,
      sources: '<opml><body></body></opml>',
      reactions: { likedIds: [], dislikedIds: [], bookmarkedIds: [] },
      profile: { likedIds: [], dislikedIds: [], bookmarkedIds: [] },
      bookmarks: [],
      preferences: {
        language: 'de',
        accent: 'green',
        glass: 'clear',
        corners: 'round',
        cards: 'compact',
        edition: 'technology',
        sourcePresetApplied: true,
        hero: false,
        images: false,
        textScale: 'large',
        topics: ['Politik'],
      },
    });
    const parsed = parseDeviceBackup(legacyBackup);
    assert.equal(parsed.preferences?.compactMode, true);
    assert.equal(parsed.preferences?.textScale, 'large');
    assert.deepEqual(parsed.preferences?.topics, ['Politik']);
    const rawPrefs = parsed.preferences as unknown as Record<string, unknown>;
    for (const deadKey of ['accent', 'glass', 'corners', 'cards', 'edition', 'sourcePresetApplied', 'hero', 'images']) {
      assert.equal(deadKey in rawPrefs, false, `Dead key "${deadKey}" should be stripped from imported backup`);
    }
  });

  it('removes volatile caches during recoverStorageSpace while preserving opennews_read_articles', () => {
    const { storage, data } = createQuotaStorage(0);
    data.set('opennews_read_articles', JSON.stringify([{ id: '1' }]));
    data.set('opennews_cached_articles', JSON.stringify([{ id: '2' }]));
    data.set('opennews_preferences', JSON.stringify({ theme: 'dark' }));

    const freed = recoverStorageSpace(storage);
    assert.equal(freed, true);
    assert.equal(data.has('opennews_read_articles'), true);
    assert.equal(data.has('opennews_cached_articles'), false);
    assert.equal(data.has('opennews_preferences'), true);
  });

  it('safely reads, writes, and removes raw strings without throwing on restricted storage', () => {
    const { storage } = createQuotaStorage(0);
    assert.equal(safeStorageGetRaw('opennews_audio_speed', '1', storage), '1');
    assert.equal(safeStorageSetRaw('opennews_audio_speed', '1.25', storage).ok, true);
    assert.equal(safeStorageGetRaw('opennews_audio_speed', '1', storage), '1.25');
    safeStorageRemove('opennews_audio_speed', storage);
    assert.equal(safeStorageGetRaw('opennews_audio_speed', '1', storage), '1');

    const broken: Storage = {
      ...storage,
      getItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('SecurityError');
      },
      removeItem() {
        throw new Error('SecurityError');
      },
    };
    assert.equal(safeStorageGetRaw('k', 'fallback', broken), 'fallback');
    assert.equal(safeStorageSetRaw('k', 'v', broken).ok, false);
    assert.doesNotThrow(() => safeStorageRemove('k', broken));
  });

  it('merges newly added DEFAULT_SOURCES so they can be subscribed', () => {
    const partialStored = DEFAULT_SOURCES.slice(0, 2).map(s => ({ ...s, subscribed: true }));
    const missingSource = DEFAULT_SOURCES[2];
    const merged = mergeCatalogSources(partialStored);

    assert.equal(merged.length, DEFAULT_SOURCES.length);
    const foundMissing = merged.find(s => s.id === missingSource.id);
    assert.ok(foundMissing);
    assert.equal(foundMissing.subscribed, false);

    const toggled = merged.map(s => (s.id === missingSource.id ? { ...s, subscribed: true } : s));
    assert.equal(toggled.find(s => s.id === missingSource.id)?.subscribed, true);
  });

  it('covers storage edge branches (quota codes, null storage, malformed JSON, non-quota errors)', async () => {
    const { isQuotaExceededError } = await import('./storage.ts');
    assert.equal(isQuotaExceededError(null), false);
    assert.equal(isQuotaExceededError('err'), false);
    assert.equal(isQuotaExceededError({ name: 'NS_ERROR_DOM_QUOTA_REACHED' }), true);
    assert.equal(isQuotaExceededError({ code: 22 }), true);
    assert.equal(isQuotaExceededError({ code: 1014 }), true);
    assert.equal(isQuotaExceededError({ name: 'SecurityError', code: 18 }), false);

    assert.deepEqual(safeStorageGet('missing', { a: 1 }, null), { a: 1 });
    assert.deepEqual(safeStorageSet('k', { a: 1 }, null), { ok: false, recovered: false, quotaExceeded: false });

    const { storage, data } = createQuotaStorage(0);
    data.set('bad_json', '{not-json');
    assert.deepEqual(safeStorageGet('bad_json', { fallback: true }, storage), { fallback: true });

    const throwingStorage: Storage = {
      ...storage,
      setItem() {
        throw new Error('SecurityError');
      },
    };
    assert.deepEqual(safeStorageSet('k', { a: 1 }, throwingStorage), { ok: false, recovered: false, quotaExceeded: false });
  });

  it('covers storageMigrations branches (null storage, already-migrated, persistOptIn, isNative, malformed JSON)', () => {
    assert.equal(runStorageMigrations(null, null), STORAGE_SCHEMA_VERSION);

    const { storage: localAlready } = createQuotaStorage(0);
    localAlready.setItem(STORAGE_SCHEMA_KEY, String(STORAGE_SCHEMA_VERSION));
    assert.equal(runStorageMigrations(localAlready, null), STORAGE_SCHEMA_VERSION);

    // persistOptIn = true keeps secret in localStorage web secret key
    const { storage: localPersist } = createQuotaStorage(0);
    const { storage: sessionPersist } = createQuotaStorage(0);
    localPersist.setItem('opennews_persist_web_keys', 'true');
    localPersist.setItem('opennews_ai_config', JSON.stringify({ provider: 'openai', model: 'gpt-6-luna', apiKey: 'sk-persist' }));
    localPersist.setItem('opennews_tts_config', '{broken-json');
    runStorageMigrations(localPersist, sessionPersist, { isNative: false });
    assert.equal(localPersist.getItem('opennews_web_secret_ai_api_key'), 'sk-persist');
    assert.equal(sessionPersist.getItem('opennews_web_secret_ai_api_key'), 'sk-persist');

    // isNative = true skips moving web secrets out of localStorage
    const { storage: localNative } = createQuotaStorage(0);
    localNative.setItem('opennews_ai_config', JSON.stringify({ provider: 'google', model: 'gemini-flash-latest', apiKey: 'AIza-native' }));
    runStorageMigrations(localNative, null, { isNative: true });
    assert.equal(localNative.getItem('opennews_web_secret_ai_api_key'), null);
    assert.equal(JSON.parse(localNative.getItem('opennews_ai_config') || '{}').apiKey, 'AIza-native');
  });

  it('migrates legacy v2 user preferences to v5, derives compactMode, unifies theme/textScale, upgrades retention to 14d, and strips dead settings', () => {
    const { storage: local } = createQuotaStorage(0);
    local.setItem(STORAGE_SCHEMA_KEY, '2');
    local.setItem('opennews_formats', JSON.stringify({
      rss: true,
      atom: true,
      json: true,
      podcasts: false,
      openData: true,
    }));
    local.setItem('opennews_feature_flags', JSON.stringify({ liveRadio: false }));
    local.setItem('opennews_font_size', JSON.stringify('xlarge'));
    local.setItem('opennews_reader_theme', JSON.stringify('night'));
    local.setItem('opennews_theme', JSON.stringify('system'));
    local.setItem('opennews_preferences', JSON.stringify({
      language: 'de',
      accent: 'green',
      glass: 'clear',
      corners: 'round',
      cards: 'standard',
      edition: 'general',
      sourcePresetApplied: true,
      home: 'Alle',
      retention: '999',
      region: 'AT',
      topics: ['Politik', 'Technologie'],
      fullTextSourceIds: ['derstandard'],
      hero: false,
      images: true,
    }));

    const version = runStorageMigrations(local, null, { isNative: false });
    assert.equal(version, 5);
    assert.equal(local.getItem(STORAGE_SCHEMA_KEY), '5');

    const migrated = JSON.parse(local.getItem('opennews_preferences') || '{}') as Record<string, unknown>;
    assert.equal(migrated.home, 'Neueste');
    assert.equal(migrated.retention, '14');
    assert.equal(migrated.region, 'AT');
    assert.equal(migrated.compactMode, true);
    assert.equal(migrated.textScale, 'large');
    assert.deepEqual(migrated.topics, ['Politik', 'Technologie']);
    assert.deepEqual(migrated.fullTextSourceIds, ['derstandard']);
    assert.deepEqual(migrated.preferredFormats, ['text', 'video', 'radio']);

    for (const deadKey of ['accent', 'glass', 'corners', 'cards', 'edition', 'sourcePresetApplied', 'hero', 'images']) {
      assert.equal(deadKey in migrated, false, `Dead key "${deadKey}" should be removed by v4 migration`);
    }

    // Legacy reader theme 'night' migrated into unified opennews_theme
    assert.equal(JSON.parse(local.getItem('opennews_theme') || '""'), 'dark');
    // Obsolete keys removed
    assert.equal(local.getItem('opennews_formats'), null);
    assert.equal(local.getItem('opennews_feature_flags'), null);
    assert.equal(local.getItem('opennews_reader_theme'), null);
    assert.equal(local.getItem('opennews_font_size'), null);
  });

  it('blocks prototype pollution keys (__proto__, constructor, prototype) in map sanitizers', () => {
    const numberMapInput = JSON.parse(
      '{"__proto__":1,"constructor":2,"prototype":3,"Politik":4.5}',
    ) as unknown;
    const numberMap = sanitizeNumberMap(numberMapInput);
    assert.equal(({} as { polluted?: unknown }).polluted, undefined);
    assert.equal(Object.hasOwn(numberMap, '__proto__'), false);
    assert.equal(Object.hasOwn(numberMap, 'constructor'), false);
    assert.equal(Object.hasOwn(numberMap, 'prototype'), false);
    assert.deepEqual(numberMap, { Politik: 4.5 });

    const progressInput = JSON.parse(
      '{"__proto__":{"articleId":"p1","ratio":0.5,"updatedAt":10,"polluted":true},"constructor":{"articleId":"p2","ratio":0.5,"updatedAt":10},"prototype":{"articleId":"p3","ratio":0.5,"updatedAt":10},"a1":{"articleId":"a1","ratio":0.75,"updatedAt":100}}',
    ) as unknown;
    const progress = sanitizeReadingProgress(progressInput);
    assert.equal(({} as { polluted?: unknown }).polluted, undefined);
    assert.equal(Object.hasOwn(progress, '__proto__'), false);
    assert.equal(Object.hasOwn(progress, 'constructor'), false);
    assert.equal(Object.hasOwn(progress, 'prototype'), false);
    assert.deepEqual(progress, { a1: { articleId: 'a1', ratio: 0.75, updatedAt: 100 } });

    const audioInput = JSON.parse(
      '{"__proto__":{"url":"https://example.org/p1.mp3","seconds":5,"duration":10,"updatedAt":10,"polluted":true},"constructor":{"url":"https://example.org/p2.mp3","seconds":5,"duration":10,"updatedAt":10},"prototype":{"url":"https://example.org/p3.mp3","seconds":5,"duration":10,"updatedAt":10},"https://example.org/ep1.mp3":{"url":"https://example.org/ep1.mp3","seconds":12,"duration":60,"updatedAt":200}}',
    ) as unknown;
    const audio = sanitizeAudioPositions(audioInput);
    assert.equal(({} as { polluted?: unknown }).polluted, undefined);
    assert.equal(Object.hasOwn(audio, '__proto__'), false);
    assert.equal(Object.hasOwn(audio, 'constructor'), false);
    assert.equal(Object.hasOwn(audio, 'prototype'), false);
    assert.deepEqual(audio, {
      'https://example.org/ep1.mp3': {
        url: 'https://example.org/ep1.mp3',
        seconds: 12,
        duration: 60,
        updatedAt: 200,
      },
    });
  });
});

interface SpyKV extends ShardKV {
  data: Map<string, unknown>;
  puts: string[];
  deletes: string[];
  resetSpies: () => void;
}

function createSpyKV(options?: { failPutKey?: string; failGetKey?: string }): SpyKV {
  const data = new Map<string, unknown>();
  const puts: string[] = [];
  const deletes: string[] = [];
  return {
    data,
    puts,
    deletes,
    resetSpies() {
      puts.length = 0;
      deletes.length = 0;
    },
    async get<T>(key: string): Promise<T | undefined> {
      if (options?.failGetKey === key) throw new Error(`Read failed for ${key}`);
      return data.get(key) as T | undefined;
    },
    async put<T>(key: string, value: T): Promise<void> {
      if (options?.failPutKey === key) throw new Error(`Write failed for ${key}`);
      puts.push(key);
      data.set(key, value);
    },
    async delete(key: string): Promise<void> {
      deletes.push(key);
      data.delete(key);
    },
  };
}

function makeShardArticle(id: string, sourceId: string, publishedAt: string, title = `Title ${id}`) {
  return {
    id,
    sourceId,
    sourceName: `Source ${sourceId}`,
    sourceShortCode: sourceId.slice(0, 2).toUpperCase(),
    sourceColor: '#123456',
    title,
    summary: `Summary for ${id}`,
    paragraphs: [`Paragraph 1 for ${id}`],
    link: `https://example.org/${sourceId}/${id}`,
    category: 'Politik' as const,
    publishedAt,
    readingTimeMin: 3,
    keywords: ['news', sourceId],
  };
}

describe('sharded IndexedDB article storage', () => {
  it('migrates legacy v1 monolithic cached articles into shards preserving order, count, and fields', async () => {
    const kv = createSpyKV();
    const legacy = [
      makeShardArticle('a1', 'src-a', '2026-12-25T12:00:00Z'),
      makeShardArticle('b1', 'src-b', '2026-12-25T11:30:00Z'),
      makeShardArticle('a2', 'src-a', '2026-12-25T11:00:00Z'),
      makeShardArticle('c1', 'src-c', '2026-12-25T10:00:00Z'),
    ];
    kv.data.set(CACHED_ARTICLES_KEY, legacy);

    const migrated = await readShardedArticles(kv, CACHED_ARTICLES_KEY);
    assert.equal(migrated.found, true);
    assert.equal(migrated.migrated, true);
    assert.equal(migrated.migrationFailed, false);
    assert.deepEqual(migrated.articles, legacy);
    assert.equal(migrated.articles.length, 4);

    // Legacy v1 key retired only after all shards and manifest were written
    assert.equal(kv.data.has(CACHED_ARTICLES_KEY), false);
    assert.deepEqual(kv.deletes, [CACHED_ARTICLES_KEY]);
    assert.deepEqual(kv.data.get(articleManifestKey(CACHED_ARTICLES_KEY)), {
      v: 2,
      shards: ['src-a', 'src-b', 'src-c'],
    });
    assert.equal(kv.puts.length, 4); // 3 shards + 1 manifest

    // Subsequent read loads directly from shards with identical articles
    kv.resetSpies();
    const reloaded = await readShardedArticles(kv, CACHED_ARTICLES_KEY);
    assert.equal(reloaded.found, true);
    assert.equal(reloaded.migrated, false);
    assert.deepEqual(reloaded.articles, legacy);
    assert.equal(kv.puts.length, 0);
    assert.equal(kv.deletes.length, 0);
  });

  it('keeps legacy v1 key intact if a shard write fails during migration', async () => {
    const kv = createSpyKV({ failPutKey: articleShardKey(CACHED_ARTICLES_KEY, 'src-b') });
    const legacy = [
      makeShardArticle('a1', 'src-a', '2026-12-25T12:00:00Z'),
      makeShardArticle('b1', 'src-b', '2026-12-25T11:00:00Z'),
    ];
    kv.data.set(CACHED_ARTICLES_KEY, legacy);

    const result = await readShardedArticles(kv, CACHED_ARTICLES_KEY);
    assert.equal(result.found, true);
    assert.equal(result.migrated, false);
    assert.equal(result.migrationFailed, true);
    assert.deepEqual(result.articles, legacy);
    assert.equal(kv.data.has(CACHED_ARTICLES_KEY), true);
    assert.equal(kv.deletes.length, 0);
  });

  it('writes only dirty shard on incremental single-source update without rewriting untouched shards or manifest', async () => {
    const kv = createSpyKV();
    const a1 = makeShardArticle('a1', 'src-a', '2026-12-25T12:00:00Z');
    const b1 = makeShardArticle('b1', 'src-b', '2026-12-25T11:00:00Z');
    const c1 = makeShardArticle('c1', 'src-c', '2026-12-25T10:00:00Z');

    const initial = await writeShardedArticles(kv, CACHED_ARTICLES_KEY, [a1, b1, c1]);
    assert.deepEqual(initial.writtenShards.sort(), ['src-a', 'src-b', 'src-c']);
    assert.equal(initial.manifestWritten, true);
    assert.equal(kv.puts.length, 4);

    // Update only src-b; src-a and src-c stay untouched
    kv.resetSpies();
    const b2 = makeShardArticle('b2', 'src-b', '2026-12-25T12:30:00Z');
    const updated = await writeShardedArticles(
      kv,
      CACHED_ARTICLES_KEY,
      [b2, a1, b1, c1],
      initial.shards,
    );
    assert.deepEqual(updated.writtenShards, ['src-b']);
    assert.deepEqual(updated.deletedShards, []);
    assert.equal(updated.manifestWritten, false);
    assert.deepEqual(kv.puts, [articleShardKey(CACHED_ARTICLES_KEY, 'src-b')]);
    assert.deepEqual(kv.deletes, []);

    // Identical cloned articles trigger zero writes
    kv.resetSpies();
    const noop = await writeShardedArticles(
      kv,
      CACHED_ARTICLES_KEY,
      [structuredClone(b2), structuredClone(a1), structuredClone(b1), structuredClone(c1)],
      updated.shards,
    );
    assert.deepEqual(noop.writtenShards, []);
    assert.equal(noop.manifestWritten, false);
    assert.equal(kv.puts.length, 0);
    assert.equal(kv.deletes.length, 0);

    // Adding a new source writes only the new shard + manifest
    kv.resetSpies();
    const d1 = makeShardArticle('d1', 'src-d', '2026-12-25T13:00:00Z');
    const withNew = await writeShardedArticles(
      kv,
      CACHED_ARTICLES_KEY,
      [d1, b2, a1, b1, c1],
      noop.shards,
    );
    assert.deepEqual(withNew.writtenShards, ['src-d']);
    assert.equal(withNew.manifestWritten, true);
    assert.deepEqual(kv.puts, [
      articleShardKey(CACHED_ARTICLES_KEY, 'src-d'),
      articleManifestKey(CACHED_ARTICLES_KEY),
    ]);

    // Removing all articles of src-c deletes only src-c + updates manifest
    kv.resetSpies();
    const removed = await writeShardedArticles(
      kv,
      CACHED_ARTICLES_KEY,
      [d1, b2, a1, b1],
      withNew.shards,
    );
    assert.deepEqual(removed.writtenShards, []);
    assert.deepEqual(removed.deletedShards, ['src-c']);
    assert.equal(removed.manifestWritten, true);
    assert.deepEqual(kv.puts, [articleManifestKey(CACHED_ARTICLES_KEY)]);
    assert.deepEqual(kv.deletes, [articleShardKey(CACHED_ARTICLES_KEY, 'src-c')]);
  });

  it('deduplicates by id and enforces the 420-article cap newest-first', async () => {
    const kv = createSpyKV();
    const baseMs = Date.parse('2026-12-25T12:00:00Z');
    const items = Array.from({ length: CACHED_ARTICLES_LIMIT + 30 }, (_, index) =>
      makeShardArticle(`art-${String(index).padStart(3, '0')}`, `src-${index % 5}`, new Date(baseMs - index * 60_000).toISOString()),
    );
    // Add duplicate id with older timestamp
    items.push(makeShardArticle('art-000', 'src-0', new Date(baseMs - 999 * 60_000).toISOString(), 'Stale duplicate'));

    await writeShardedArticles(kv, CACHED_ARTICLES_KEY, items);
    const loaded = await readShardedArticles<ReturnType<typeof makeShardArticle>>(kv, CACHED_ARTICLES_KEY);
    assert.equal(loaded.articles.length, CACHED_ARTICLES_LIMIT);
    assert.equal(loaded.articles[0].id, 'art-000');
    assert.equal(loaded.articles[0].title, 'Title art-000');
    assert.equal(loaded.articles.at(-1)?.id, `art-${String(CACHED_ARTICLES_LIMIT - 1).padStart(3, '0')}`);
  });

  it('degrades cleanly on empty, missing, or corrupt manifests and shards', async () => {
    // Empty storage
    const emptyKv = createSpyKV();
    const empty = await readShardedArticles(emptyKv, CACHED_ARTICLES_KEY);
    assert.equal(empty.found, false);
    assert.deepEqual(empty.articles, []);

    // Corrupt manifest and corrupt legacy v1 blob
    const corruptKv = createSpyKV();
    corruptKv.data.set(articleManifestKey(CACHED_ARTICLES_KEY), { v: 99, shards: 'broken' });
    corruptKv.data.set(CACHED_ARTICLES_KEY, 'not-an-array');
    const corrupt = await readShardedArticles(corruptKv, CACHED_ARTICLES_KEY);
    assert.deepEqual(corrupt.articles, []);

    // Valid manifest with healthy shard + missing shard + corrupt shard + failing shard read
    const partialKv = createSpyKV({ failGetKey: articleShardKey(CACHED_ARTICLES_KEY, 'src-throw') });
    const healthy = makeShardArticle('ok-1', 'src-ok', '2026-12-25T12:00:00Z');
    partialKv.data.set(articleManifestKey(CACHED_ARTICLES_KEY), {
      v: 2,
      shards: ['src-ok', 'src-missing', 'src-corrupt', 'src-throw'],
    });
    partialKv.data.set(articleShardKey(CACHED_ARTICLES_KEY, 'src-ok'), [healthy, null, { bad: true }]);
    partialKv.data.set(articleShardKey(CACHED_ARTICLES_KEY, 'src-corrupt'), 'garbage');
    const partial = await readShardedArticles(partialKv, CACHED_ARTICLES_KEY);
    assert.equal(partial.found, true);
    assert.deepEqual(partial.articles, [healthy]);
  });
});
