import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('prerendered pages and social assets exist', () => {
  const home = readFileSync('dist/index.html', 'utf8');
  assert.match(home, /<h1[^>]*>[\s\S]*?Deine Nachrichten\./);
  assert.match(home, /property="og:title"/);
  assert.doesNotMatch(home, /<!--site-(head|body)-->/);
  for (const file of ['404.html', 'datenschutz/index.html', 'impressum/index.html', 'kontakt/index.html', 'features/index.html', 'privatsphaere/index.html', 'faq/index.html', 'changelog/index.html', 'en/index.html', 'en/features/index.html']) {
    const html = readFileSync(`dist/${file}`, 'utf8');
    assert.match(html, /<main id="inhalt"/);
    assert.match(html, /<h1>/);
  }
  assert.ok(readFileSync('dist/og/opennews.jpg').length > 0);
  assert.match(readFileSync('dist/_redirects', 'utf8'), /^\/privacy \/datenschutz\/ 301/m);
  assert.match(readFileSync('dist/datenschutz/index.html', 'utf8'), /English – Privacy Policy/);
  assert.match(readFileSync('dist/datenschutz/index.html', 'utf8'), /io\.opennews\.app/);
  // #281: changelog page + Atom feed + IndexNow key file are part of the build
  assert.match(readFileSync('dist/changelog/index.html', 'utf8'), /Version 0\.3\.2/);
  const atomFeed = readFileSync('dist/changelog.xml', 'utf8');
  assert.match(atomFeed, /<feed xmlns="http:\/\/www\.w3\.org\/2005\/Atom">/);
  assert.match(atomFeed, /Version 0\.3\.2/);
  assert.doesNotMatch(atomFeed, /aggregateRating/);
  const indexNowKey = readFileSync('dist/060b1e7c93ef2fca3204fdaeacbf2ef5.txt', 'utf8').trim();
  assert.equal(indexNowKey, '060b1e7c93ef2fca3204fdaeacbf2ef5');
  assert.match(readFileSync('dist/en/index.html', 'utf8'), /<html lang="en"/);
  assert.match(readFileSync('dist/faq/index.html', 'utf8'), /Häufige Fragen/);
  const robots = readFileSync('dist/robots.txt', 'utf8');
  const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
  if (home.includes('content="noindex, nofollow"')) {
    assert.match(readFileSync('dist/_headers', 'utf8'), /X-Robots-Tag: noindex/);
    assert.doesNotMatch(robots, /Sitemap:/);
    assert.doesNotMatch(sitemap, /<loc>/);
  } else {
    assert.match(robots, /Sitemap: https:\/\//);
    assert.match(sitemap, /<loc>https:\/\//);
    assert.match(home, /application\/ld\+json/);
  }
});
