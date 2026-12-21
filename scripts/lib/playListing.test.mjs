import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { listingMatches, parseStoreListing } from './playListing.mjs';

test('parses DE/EN store texts from the real listing doc', () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const markdown = fs.readFileSync(path.join(root, 'docs/store/play-store-listing.md'), 'utf8');
  const listing = parseStoreListing(markdown);
  assert.equal(listing['de-DE'].title, 'OpenNews');
  assert.equal(listing['en-US'].title, 'OpenNews');
  assert.match(listing['de-DE'].shortDescription, /Nachrichten aus deinen Quellen/);
  assert.match(listing['de-DE'].fullDescription, /Open Source \(AGPL-3\.0-or-later\)/);
  assert.match(listing['en-US'].fullDescription, /open source \(AGPL-3\.0-or-later\)/);
  assert.ok([...listing['de-DE'].fullDescription].length <= 4000);
});

test('listingMatches compares short and full description', () => {
  const desired = { shortDescription: 'a', fullDescription: 'b' };
  assert.equal(listingMatches({ ...desired }, desired), true);
  assert.equal(listingMatches({ shortDescription: 'x', fullDescription: 'b' }, desired), false);
  assert.equal(listingMatches(undefined, desired), false);
});
