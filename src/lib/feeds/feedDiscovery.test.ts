import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFallbackFeedCandidates,
  detectFeedFormat,
  extractAlternateFeeds,
  normalizeDiscoverUrl,
  resolveYouTubeChannelFeed,
} from './feedDiscovery';

const allowPublic = (url: string) => (url.startsWith('https://') ? url : null);

test('normalizeDiscoverUrl prepends https for bare domains and rejects non-URLs', () => {
  assert.equal(normalizeDiscoverUrl('lemonde.fr/politique'), 'https://lemonde.fr/politique');
  assert.equal(normalizeDiscoverUrl('https://heise.de'), 'https://heise.de');
  assert.equal(normalizeDiscoverUrl('not a domain'), null);
});

test('extractAlternateFeeds resolves relative paths against final response URL and handles multi-token rel', () => {
  const html = `
    <html>
      <head>
        <link rel="alternate home" type="application/rss+xml" title="Blog RSS" href="feed.xml" />
        <link rel="home alternate" type="application/atom+xml" title="Atom" href="/news/atom.xml" />
        <link rel="alternate" type="application/json+oembed" href="/oembed.json" />
        <link rel="alternate" type="application/feed+json" title="JSON" href="https://example.org/feed.json" />
      </head>
    </html>
  `;
  const feeds = extractAlternateFeeds(html, 'https://example.org/blog/index.html', allowPublic);
  assert.deepEqual(feeds, [
    { name: 'Blog RSS', url: 'https://example.org/blog/feed.xml', format: 'rss' },
    { name: 'Atom', url: 'https://example.org/news/atom.xml', format: 'atom' },
    { name: 'JSON', url: 'https://example.org/feed.json', format: 'json' },
  ]);
});

test('resolveYouTubeChannelFeed handles direct channel IDs and @handle HTML', () => {
  const direct = resolveYouTubeChannelFeed('https://www.youtube.com/channel/UC5NOEUbkLheQcaaRldYW5GA');
  assert.deepEqual(direct, {
    name: 'YouTube',
    url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UC5NOEUbkLheQcaaRldYW5GA',
    format: 'atom',
  });

  const handleHtml = `
    <html>
      <head><title>tagesschau - YouTube</title></head>
      <body><script>{"externalId":"UC5NOEUbkLheQcaaRldYW5GA"}</script></body>
    </html>
  `;
  const handle = resolveYouTubeChannelFeed('https://www.youtube.com/@tagesschau', handleHtml);
  assert.deepEqual(handle, {
    name: 'tagesschau',
    url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UC5NOEUbkLheQcaaRldYW5GA',
    format: 'atom',
  });
});

test('detectFeedFormat and buildFallbackFeedCandidates identify feeds safely', () => {
  assert.equal(detectFeedFormat('text/html', '<?xml version="1.0"?><rss version="2.0"></rss>'), 'rss');
  assert.equal(detectFeedFormat('application/atom+xml', '<feed xmlns="http://www.w3.org/2005/Atom"></feed>'), 'atom');
  assert.equal(detectFeedFormat('application/feed+json', '{"version":"https://jsonfeed.org/version/1.1"}'), 'json');
  assert.equal(detectFeedFormat('application/json', '{"hello":"world"}'), null);

  assert.deepEqual(buildFallbackFeedCandidates('https://example.org/blog/post', allowPublic), [
    'https://example.org/feed',
    'https://example.org/rss.xml',
    'https://example.org/atom.xml',
    'https://example.org/feed.json',
  ]);
});
