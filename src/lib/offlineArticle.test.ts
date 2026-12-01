import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_MANUAL_OFFLINE_ARTICLES,
  MAX_OFFLINE_IMAGE_BYTES,
  MAX_PRELOAD_OFFLINE_ARTICLES,
  readOfflineArticle,
  removeOfflineArticle,
  setOfflineStoreAdapterForTests,
  storeOfflineArticle,
  type OfflineArticleRecord,
  type OfflineStoreAdapter,
} from './offlineArticle.ts';

function createMemoryAdapter(): OfflineStoreAdapter & { map: Map<string, OfflineArticleRecord> } {
  const map = new Map<string, OfflineArticleRecord>();
  return {
    map,
    async get(link) {
      return map.get(link);
    },
    async put(record) {
      map.set(record.link, record);
    },
    async delete(link) {
      map.delete(link);
    },
    async getAll() {
      return [...map.values()];
    },
  };
}

test('storeOfflineArticle and readOfflineArticle round-trip text and CORS hero image blobs', async () => {
  const adapter = createMemoryAdapter();
  setOfflineStoreAdapterForTests(adapter);
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), {
      status: 200,
      headers: { 'content-type': 'image/jpeg' },
    })) as typeof fetch;

  try {
    const hasImage = await storeOfflineArticle(
      'https://publisher.example.org/story-1',
      ['Absatz eins.', 'Absatz zwei.'],
      [0],
      'https://cdn.example.org/hero.jpg',
      { manual: true, now: 1000 },
    );
    assert.equal(hasImage, true);

    const loaded = await readOfflineArticle('https://publisher.example.org/story-1');
    assert.ok(loaded);
    assert.deepEqual(loaded.paragraphs, ['Absatz eins.', 'Absatz zwei.']);
    assert.deepEqual(loaded.headingIndexes, [0]);
    assert.equal(loaded.manual, true);
    assert.equal(loaded.image?.size, 4);

    await removeOfflineArticle('https://publisher.example.org/story-1');
    assert.equal(await readOfflineArticle('https://publisher.example.org/story-1'), undefined);
  } finally {
    globalThis.fetch = originalFetch;
    setOfflineStoreAdapterForTests(null);
  }
});

test('background preloads never evict manually saved offline articles and respect preload budget', async () => {
  const adapter = createMemoryAdapter();
  setOfflineStoreAdapterForTests(adapter);

  try {
    // Save 3 manual articles first
    for (let i = 0; i < 3; i++) {
      await storeOfflineArticle(`https://example.org/manual-${i}`, [`Manual ${i}`], [], undefined, {
        manual: true,
        now: 100 + i,
      });
    }

    // Fill well past MAX_PRELOAD_OFFLINE_ARTICLES with background preloads
    for (let i = 0; i < MAX_PRELOAD_OFFLINE_ARTICLES + 10; i++) {
      await storeOfflineArticle(`https://example.org/preload-${i}`, [`Preload ${i}`], [], undefined, {
        manual: false,
        now: 1000 + i,
      });
    }

    // All 3 manual saves must still exist
    for (let i = 0; i < 3; i++) {
      const saved = await readOfflineArticle(`https://example.org/manual-${i}`);
      assert.ok(saved, `Manual article ${i} must not be evicted by preloads`);
      assert.equal(saved.manual, true);
    }

    // Preload count must be capped at MAX_PRELOAD_OFFLINE_ARTICLES, keeping the newest ones
    const preloads = [...adapter.map.values()].filter(r => !r.manual);
    assert.equal(preloads.length, MAX_PRELOAD_OFFLINE_ARTICLES);
    assert.equal(await readOfflineArticle('https://example.org/preload-0'), undefined);
    assert.ok(await readOfflineArticle(`https://example.org/preload-${MAX_PRELOAD_OFFLINE_ARTICLES + 9}`));
    assert.ok(MAX_MANUAL_OFFLINE_ARTICLES >= 50);
  } finally {
    setOfflineStoreAdapterForTests(null);
  }
});

test('degrades gracefully to text-only when image fetch fails or exceeds 2 MB limit', async () => {
  const adapter = createMemoryAdapter();
  setOfflineStoreAdapterForTests(adapter);
  const originalFetch = globalThis.fetch;

  try {
    globalThis.fetch = (async () => {
      throw new TypeError('CORS blocked');
    }) as typeof fetch;

    const failedImg = await storeOfflineArticle(
      'https://example.org/cors-fail',
      ['Text bleibt lesbar.'],
      [],
      'https://blocked-cdn.example.org/img.png',
      { manual: true },
    );
    assert.equal(failedImg, false);
    const loaded = await readOfflineArticle('https://example.org/cors-fail');
    assert.deepEqual(loaded?.paragraphs, ['Text bleibt lesbar.']);
    assert.equal(loaded?.image, undefined);

    // Oversized image is rejected without failing the text save
    globalThis.fetch = (async () =>
      new Response(new Uint8Array(MAX_OFFLINE_IMAGE_BYTES + 16), {
        status: 200,
        headers: { 'content-type': 'image/webp' },
      })) as typeof fetch;

    const hugeImg = await storeOfflineArticle(
      'https://example.org/huge-img',
      ['Text trotz großem Bild.'],
      [],
      'https://cdn.example.org/huge.webp',
      { manual: true },
    );
    assert.equal(hugeImg, false);
    assert.ok(await readOfflineArticle('https://example.org/huge-img'));
  } finally {
    globalThis.fetch = originalFetch;
    setOfflineStoreAdapterForTests(null);
  }
});
