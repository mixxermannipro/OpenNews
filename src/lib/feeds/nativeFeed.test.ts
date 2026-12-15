import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SOURCES } from './catalog';
import { fetchNativeFeeds, publicHttpUrl } from './nativeFeed';

test('loads sources past 20 while one slow request is still pending', async () => {
  let finishSlow!: () => void;
  const slow = new Promise<void>(resolve => { finishSlow = resolve; });
  const feed = '<rss><channel><item><title>Nachricht</title><link>https://example.org/news</link></item></channel></rss>';
  const sources = DEFAULT_SOURCES.slice(0, 22);
  const received = new Set<string>();
  let foundLast!: () => void;
  const lastReceived = new Promise<void>(resolve => { foundLast = resolve; });
  const loadText = async (url: string) => {
    if (url === sources[0].url) await slow;
    if (url === sources[1].url) throw new Error('offline');
    return feed;
  };
  const loading = fetchNativeFeeds(sources, articles => {
    received.add(articles[0].sourceId);
    if (articles[0].sourceId === sources[21].id) foundLast();
  }, new AbortController().signal, loadText);

  const timeout = setTimeout(finishSlow, 500);
  try {
    await Promise.race([lastReceived, loading]);
    assert.ok(received.has(sources[21].id));
    assert.ok(!received.has(sources[0].id));
  } finally {
    clearTimeout(timeout);
    finishSlow();
    await loading;
  }
  assert.equal(received.size, 21);
});

test('classifies HTTP 429 and timeout failures instead of a generic failure', async () => {
  const [limited, slow] = DEFAULT_SOURCES;
  const results = new Map<string, unknown>();
  await fetchNativeFeeds(
    [limited, slow],
    () => {},
    new AbortController().signal,
    async (url) => {
      if (url === limited.url) throw new Error('HTTP 429');
      throw new Error('Connection timeout after 6500ms');
    },
    result => results.set(result.sourceId, result),
  );
  assert.deepEqual(results.get(limited.id), { sourceId: limited.id, ok: false, count: 0, errorKind: 'rate-limited', status: 429 });
  assert.deepEqual(results.get(slow.id), { sourceId: slow.id, ok: false, count: 0, errorKind: 'timeout' });
});

test('reports invalid (non-feed) bodies as invalid data, not as reachable-empty', async () => {
  const source = DEFAULT_SOURCES[0];
  const results: Array<{ sourceId: string; ok: boolean; errorKind?: string }> = [];
  await fetchNativeFeeds(
    [source],
    () => {},
    new AbortController().signal,
    async () => '<html><body>Please wait</body></html>',
    result => results.push(result),
  );
  assert.equal(results[0].ok, false);
  assert.equal(results[0].errorKind, 'invalid');
});

test('checks public URLs before native fetch and removes fragments', () => {
  assert.equal(publicHttpUrl('https://example.org/rss#fragment'), 'https://example.org/rss');
  assert.equal(publicHttpUrl('https://1.1.1.1/rss'), 'https://1.1.1.1/rss');
  for (const host of ['localhost', '172.16.0.1', '100.64.0.1', '[fc00::1]', '[fe80::1]', '[::ffff:127.0.0.1]']) {
    assert.equal(publicHttpUrl(`https://${host}/rss`), null, host);
  }
});

test('fetchNativeFeeds repairs oversized truncated RSS feeds instead of dropping them', async () => {
  const source = DEFAULT_SOURCES[0];
  const validItem = '<item><title>Wichtige Meldung</title><link>https://example.org/item-1</link><description>Beschreibung</description></item>';
  const padding = `<item><title>Padding</title><description>${'x'.repeat(2000)}</description></item>`.repeat(950);
  const hugeFeed = `<rss version="2.0"><channel>${validItem}${padding}</channel></rss>`;
  assert.ok(hugeFeed.length > 1_800_000);

  const received: string[] = [];
  await fetchNativeFeeds(
    [source],
    articles => received.push(...articles.map(a => a.title)),
    new AbortController().signal,
    async () => hugeFeed,
  );
  assert.ok(received.includes('Wichtige Meldung'));
});

test('extractNativeArticle enforces opt-out domains, X-Robots-Tag noarchive/noai, and paywall markup', async () => {
  const { extractNativeArticle } = await import('./nativeFeed');

  const optedOut = await extractNativeArticle(
    'https://blocked.example.org/story',
    'Titel',
    'blocked.example.org',
    async () => ({ status: 200, text: '<article><p>Text</p></article>', headers: {} }),
  );
  assert.deepEqual(optedOut.paragraphs, []);
  assert.equal(optedOut.unavailable, true);

  const noAi = await extractNativeArticle(
    'https://news.example.org/noai',
    'Titel',
    undefined,
    async () => ({ status: 200, text: '<article><p>Text</p></article>', headers: { 'x-robots-tag': 'noai' } }),
  );
  assert.deepEqual(noAi.paragraphs, []);
  assert.equal(noAi.unavailable, true);

  const paywall = await extractNativeArticle(
    'https://news.example.org/paid',
    'Titel',
    undefined,
    async () => ({
      status: 200,
      text: '<script type="application/ld+json">{"@type":"NewsArticle","isAccessibleForFree":false}</script><article><p>Text</p></article>',
      headers: {},
    }),
  );
  assert.deepEqual(paywall.paragraphs, []);
  assert.equal(paywall.blockedWall, true);

  // Invalid URL & empty body guards
  const invalid = await extractNativeArticle('http://localhost/private');
  assert.equal(invalid.unavailable, true);
  const empty = await extractNativeArticle('https://news.example.org/empty', 'Titel', undefined, async () => ({ status: 200, text: '', headers: {} }));
  assert.equal(empty.unavailable, true);

  // Happy path HTML extraction with jsdom DOMParser
  const { JSDOM } = await import('jsdom');
  const prevDOMParser = globalThis.DOMParser;
  globalThis.DOMParser = new JSDOM('').window.DOMParser;
  try {
    const ok = await extractNativeArticle(
      'https://news.example.org/story',
      'Klima Gipfel',
      undefined,
      async () => ({
        status: 200,
        text: '<html><body><article><h1>Klima Gipfel</h1><p>Dies ist ein ausreichend langer erster Absatz über europäische Klimapolitik und erneuerbare Energien im Jahr 2026.</p><p>Ein zweiter ausführlicher Absatz liefert zusätzliche Hintergründe zu Stromnetzen, Investitionen und den Beschlüssen der Minister.</p></article></body></html>',
        headers: {},
      }),
    );
    assert.ok(ok.paragraphs.length >= 2);
    assert.equal(ok.unavailable, undefined);
  } finally {
    globalThis.DOMParser = prevDOMParser;
  }
});

test('discoverNativeFeeds detects direct RSS/Atom/JSON feeds, HTML alternates, and rejects invalid queries', async () => {
  const { discoverNativeFeeds } = await import('./nativeFeed');
  const { JSDOM } = await import('jsdom');

  assert.deepEqual(await discoverNativeFeeds('not a url'), []);
  assert.deepEqual(await discoverNativeFeeds('http://localhost/feed'), []);

  const originalFetch = globalThis.fetch;
  const prevDOMParser = globalThis.DOMParser;
  globalThis.DOMParser = new JSDOM('').window.DOMParser;

  let cachedHits = 0;
  globalThis.fetch = (async (input, init) => {
    const url = String(input);
    if (url.includes('direct-atom')) {
      return new Response('<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"></feed>', {
        status: 200,
        headers: { ETag: '"v1"', 'Content-Type': 'application/atom+xml' },
      });
    }
    if (url.includes('cached-304')) {
      cachedHits++;
      if (cachedHits === 1) {
        return new Response('<rss version="2.0"><channel></channel></rss>', {
          status: 200,
          headers: { ETag: '"etag-304"', 'Content-Type': 'application/rss+xml' },
        });
      }
      const headers = new Headers(init?.headers);
      assert.equal(headers.get('if-none-match'), '"etag-304"');
      return new Response(null, { status: 304 });
    }
    return new Response(
      '<html><head><link rel="alternate" type="application/rss+xml" title="Hauptfeed" href="/rss.xml"><link rel="alternate" type="application/feed+json" href="https://news.example.org/feed.json"></head></html>',
      { status: 200, headers: { 'Content-Type': 'text/html' } },
    );
  }) as typeof fetch;

  try {
    const atom = await discoverNativeFeeds('https://direct-atom.example.org/atom.xml');
    assert.equal(atom[0]?.format, 'atom');

    const first304 = await discoverNativeFeeds('https://cached-304.example.org/rss.xml');
    const second304 = await discoverNativeFeeds('https://cached-304.example.org/rss.xml');
    assert.equal(first304[0]?.format, 'rss');
    assert.equal(second304[0]?.format, 'rss');
    assert.equal(cachedHits, 2);

    const htmlLinks = await discoverNativeFeeds('news.example.org');
    assert.equal(htmlLinks.length, 2);
    assert.equal(htmlLinks[0]?.name, 'Hauptfeed');
    assert.equal(htmlLinks[1]?.format, 'json');
  } finally {
    globalThis.fetch = originalFetch;
    globalThis.DOMParser = prevDOMParser;
  }
});
