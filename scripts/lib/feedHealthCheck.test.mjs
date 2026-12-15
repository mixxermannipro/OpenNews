import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assessFeedBody,
  buildHealthTargets,
  classifyFeedKind,
  formatFailureLine,
  updateFailureCounts,
} from './feedHealthCheck.mjs';

const yt = (id) => ({ id, name: id, url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UC123', format: 'podcast', tags: ['video', 'clips', 'shorts', 'youtube'] });
const rss = (id, url, extra = {}) => ({ id, name: id, url, format: 'rss', ...extra });

test('classifies YouTube and tagged video sources as video, plain RSS as feed', () => {
  assert.equal(classifyFeedKind(yt('esa-clips')), 'video');
  assert.equal(classifyFeedKind(rss('tagesschau-20-video', 'https://www.tagesschau.de/video/feed.xml', { tags: ['video'] })), 'video');
  assert.equal(classifyFeedKind(rss('tagesschau', 'https://www.tagesschau.de/infoservices/alle-meldungen-100~rss2.xml')), 'feed');
  assert.equal(classifyFeedKind({ id: 'daily-podcast', name: 'x', url: 'https://example.org/podcast.xml', format: 'podcast', tags: ['audio'] }), 'feed');
});

test('buildHealthTargets dedupes by URL, prefers video kind and keeps source names', () => {
  const targets = buildHealthTargets([
    yt('esa-clips'),
    { ...yt('esa-clips-2'), name: 'ESA (mirror)' },
    rss('tagesschau', 'https://www.tagesschau.de/infoservices/alle-meldungen-100~rss2.xml'),
    rss('dupe', 'https://www.tagesschau.de/infoservices/alle-meldungen-100~rss2.xml'),
  ]);
  assert.equal(targets.length, 2);
  const video = targets.find(t => t.kind === 'video');
  assert.ok(video.names.includes('esa-clips') && video.names.includes('ESA (mirror)'), JSON.stringify(video));
  assert.equal(targets.find(t => t.url.includes('tagesschau.de')).names.length, 2);
});

test('assessFeedBody: video needs entries, feed needs a feed-shaped body', () => {
  const atomWithEntry = '<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Clip</title></entry></feed>';
  const rssEmpty = '<rss version="2.0"><channel><title>Empty</title></channel></rss>';
  const html = '<html><body>Please wait…</body></html>';

  assert.equal(assessFeedBody('video', atomWithEntry, 'application/atom+xml').ok, true);
  assert.equal(assessFeedBody('video', rssEmpty, 'application/rss+xml').ok, false);
  assert.equal(assessFeedBody('feed', rssEmpty, 'application/rss+xml').ok, true);
  assert.equal(assessFeedBody('feed', html, 'text/html').ok, false);
  assert.equal(assessFeedBody('video', html, 'text/html').ok, false);
  assert.equal(assessFeedBody('feed', '', '').ok, false);
});

test('failure threshold: only the 2nd consecutive failure is reportable; success resets', () => {
  const fail = { kind: 'video', url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UC123', names: ['esa-clips'], ok: false, status: 429 };
  const ok = { ...fail, ok: true, status: 200 };

  const first = updateFailureCounts({}, [fail]);
  assert.deepEqual(first.reportable, []);
  assert.equal(first.counts[fail.url], 1);
  assert.equal(first.belowThreshold.length, 1);

  const second = updateFailureCounts(first.counts, [fail]);
  assert.equal(second.reportable.length, 1);
  assert.equal(second.reportable[0].consecutiveFailures, 2);

  const recovered = updateFailureCounts(second.counts, [ok]);
  assert.equal(recovered.counts[fail.url], undefined);
  assert.deepEqual(recovered.reportable, []);
});

test('formatFailureLine carries kind, names, status and consecutive count for the workflow grep', () => {
  const line = formatFailureLine({
    kind: 'video',
    url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UC123',
    names: ['esa-clips'],
    status: 503,
    detail: undefined,
    consecutiveFailures: 3,
  });
  assert.ok(line.startsWith('- [video] https://www.youtube.com/feeds/videos.xml'), line);
  assert.ok(line.includes('esa-clips'), line);
  assert.ok(line.includes('503'), line);
  assert.ok(line.includes('3×'), line);
});
