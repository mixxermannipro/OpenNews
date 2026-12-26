import assert from 'node:assert/strict';
import test from 'node:test';
import { exportOpml, importOpml } from './opml';

import { mergeImportedSources, DEFAULT_SOURCES, legacyCatalogUrls } from './catalog';

test('round trips nested OPML, escaped text and custom formats', () => {
  const sources = importOpml('<opml><body><outline text="Gruppe"><outline text="KI &amp; Technik" type="atom" xmlUrl="https://example.org/feed?a=1&amp;b=2"/><outline xmlUrl="https://example.org/feed?a=1&amp;b=2"/></outline></body></opml>');
  assert.equal(sources.length, 1);
  const [source] = importOpml(exportOpml([{ ...sources[0], name: 'KI & Technik', format: 'atom' }]));
  assert.equal(source.name, 'KI & Technik');
  assert.equal(source.format, 'atom');
  assert.equal(source.url, 'https://example.org/feed?a=1&b=2');
});

test('preserves category, language and region in OPML roundtrip and falls back safely for external OPML', () => {
  const xml = exportOpml([
    {
      id: 'custom-fr',
      name: 'Mon Journal',
      url: 'https://journal.example.fr/rss',
      format: 'rss',
      category: 'Wirtschaft',
      description: 'Test',
      language: 'fr',
      region: 'FR',
      subscribed: true,
      isCustom: true,
      accentColor: '#123456',
      shortCode: 'MJ',
    },
  ]);
  const [imported] = importOpml(xml);
  assert.equal(imported.category, 'Wirtschaft');
  assert.equal(imported.language, 'fr');
  assert.equal(imported.region, 'FR');

  const [external] = importOpml('<opml><body><outline text="External" xmlUrl="https://ext.example.org/rss" category="UnknownCat" language="xx"/></body></opml>');
  assert.equal(external.category, 'Gesellschaft');
  assert.equal(external.language, 'en');
});

test('infers OPML feed language from BCP-47 tag, region, and country TLD instead of defaulting to de', () => {
  const xml = `<opml><body>
    <outline text="Le Monde" xmlUrl="https://www.lemonde.fr/rss/une.xml" />
    <outline text="El País" xmlUrl="https://feeds.elpais.com/mrss-s/pages/ep/site/elpais.com/portada" language="es-ES" />
    <outline text="ANSA" xmlUrl="https://www.ansa.it/sito/ansait_rss.xml" />
    <outline text="Público" xmlUrl="https://feeds.feedburner.example/publico" region="PT" />
    <outline text="Global" xmlUrl="https://news.example.org/feed.xml" />
  </body></opml>`;
  const imported = importOpml(xml);
  const byName = new Map(imported.map(s => [s.name, s.language]));
  assert.equal(byName.get('Le Monde'), 'fr');
  assert.equal(byName.get('El País'), 'es');
  assert.equal(byName.get('ANSA'), 'it');
  assert.equal(byName.get('Público'), 'pt');
  assert.equal(byName.get('Global'), 'en');
});

test('maps legacyCatalogUrls onto current DEFAULT_SOURCES without creating opml duplicates', () => {
  const legacyUrl = legacyCatalogUrls.tagesschau!;
  const imported = importOpml(`<opml><body><outline text="Tagesschau Old" xmlUrl="${legacyUrl}"/></body></opml>`);
  const merged = mergeImportedSources(DEFAULT_SOURCES, imported);
  assert.equal(merged.length, DEFAULT_SOURCES.length);
  assert.equal(merged.find(s => s.id === 'tagesschau')?.subscribed, true);
  assert.equal(merged.some(s => s.id.startsWith('opml:')), false);
});

test('rejects non-OPML and ignores credentials in feed URLs', () => {
  assert.throws(() => importOpml('<html/>'));
  assert.deepEqual(importOpml('<opml><body><outline xmlUrl="https://user:pass@example.org/feed"/></body></opml>'), []);
});
