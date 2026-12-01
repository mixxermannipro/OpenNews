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
});
