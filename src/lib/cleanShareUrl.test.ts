import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanShareUrl } from './cleanShareUrl.ts';

test('cleanShareUrl strips tracking parameters while keeping content query parameters', () => {
  assert.equal(
    cleanShareUrl('https://www.tagesschau.de/inland/artikel-100.html?utm_source=rss&utm_medium=feed&fbclid=12345'),
    'https://www.tagesschau.de/inland/artikel-100.html',
  );

  assert.equal(
    cleanShareUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&si=tracking123&utm_campaign=share'),
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  );

  assert.equal(
    cleanShareUrl('https://example.org/search?q=energie&page=2&mc_cid=abc&wt_mc=social&ref_src=tw'),
    'https://example.org/search?q=energie&page=2',
  );
});

test('cleanShareUrl leaves invalid or non-http URLs untouched', () => {
  assert.equal(cleanShareUrl('not a url'), 'not a url');
  assert.equal(cleanShareUrl('mailto:news@example.org'), 'mailto:news@example.org');
});
