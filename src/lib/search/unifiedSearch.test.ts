import assert from 'node:assert/strict';
import fs from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import { DEFAULT_SOURCES } from '../feeds/catalog.ts';
import { RADIO_STATIONS } from '../audio/radioCatalog.ts';
import { searchAndFilterSources } from './sourceSearch.ts';
import { damerauLevenshtein, foldToLatin, tokenizeForSearch } from './textTransliteration.ts';
import { buildUnifiedIndex, getEmptySearchSuggestions, searchUnified } from './unifiedSearch.ts';

interface SearchFixtureEntry {
  query: string;
  expect: string;
}

const FIXTURE: SearchFixtureEntry[] = JSON.parse(
  fs.readFileSync(new URL('./__fixtures__/search-queries.json', import.meta.url), 'utf8'),
);

test('textTransliteration handles Unicode umlauts, Turkish, Cyrillic, Arabic, Greek, and transpositions', () => {
  assert.equal(foldToLatin('İstanbul Türkçe Şeker Ğ'), 'istanbul turkce seker g');
  assert.equal(foldToLatin('Süddeutsche Straße'), 'suddeutsche strasse');
  assert.equal(foldToLatin('Аль-Джазира'), 'al-dzhazira');
  assert.equal(foldToLatin('αραμπέλα'), 'arabela');
  assert.deepEqual(tokenizeForSearch('Radio Arabella München! heise.de'), ['radio', 'arabella', 'munchen', 'heise.de']);
  assert.equal(damerauLevenshtein('spiegel', 'speigel'), 1);
  assert.equal(damerauLevenshtein('arabella', 'arabela'), 1);
});

test('unified search achieves >= 85% Top-1, >= 95% Top-3 and < 50 ms on the multilingual fixture', () => {
  assert.ok(FIXTURE.length >= 80, `Expected >= 80 fixture queries, got ${FIXTURE.length}`);
  const index = buildUnifiedIndex(DEFAULT_SOURCES, RADIO_STATIONS);

  // Warmup JIT paths before timing individual keystroke queries.
  for (const entry of FIXTURE.slice(0, 15)) {
    searchUnified(index, entry.query, { limit: 10 });
  }

  let top1 = 0;
  let top3 = 0;
  let maxMs = 0;

  for (const { query, expect } of FIXTURE) {
    const start = performance.now();
    const { results } = searchUnified(index, query, { limit: 10 });
    const elapsed = performance.now() - start;
    if (elapsed > maxMs) maxMs = elapsed;

    const rank = results.findIndex((item) => item.id === expect);
    if (rank === 0) top1 += 1;
    if (rank >= 0 && rank < 3) top3 += 1;
  }

  const top1Rate = top1 / FIXTURE.length;
  const top3Rate = top3 / FIXTURE.length;
  assert.ok(top1Rate >= 0.85, `Expected Top-1 >= 85%, got ${(top1Rate * 100).toFixed(1)}%`);
  assert.ok(top3Rate >= 0.95, `Expected Top-3 >= 95%, got ${(top3Rate * 100).toFixed(1)}%`);
  assert.ok(maxMs < 50, `Expected max query time < 50 ms, got ${maxMs.toFixed(2)} ms`);
});

test('arabella in Latin, Cyrillic, Arabic, and Greek always puts Radio Arabella München first', () => {
  const index = buildUnifiedIndex(DEFAULT_SOURCES, RADIO_STATIONS);
  for (const query of ['arabella', 'arabela', 'arabella radio', 'radio arabella', 'арабелла', 'Аrabella', 'أرابيلا', 'αραμπέλα']) {
    const { results } = searchUnified(index, query, { limit: 5 });
    assert.equal(results[0]?.id, 'radio-arabella-muenchen', `Expected Radio Arabella München #1 for "${query}", got ${results[0]?.id}`);
    assert.equal(results[0]?.type, 'radio');
  }
});

test('unified search supports language/country + type queries, local usage boost, empty suggestions, and did-you-mean', () => {
  const index = buildUnifiedIndex(DEFAULT_SOURCES, RADIO_STATIONS);

  const atRadio = searchUnified(index, 'radio österreich', { limit: 10 });
  assert.ok(atRadio.results.some((r) => r.type === 'radio' && r.station?.region === 'AT'));

  const frNews = searchUnified(index, 'french news', { limit: 10 });
  assert.ok(frNews.results.some((r) => r.type === 'news' && r.source?.language === 'fr'));

  const br24Radio = searchUnified(index, 'br24 radio', { limit: 5 });
  assert.equal(br24Radio.results[0]?.id, 'br24');

  // Local play counts boost the played station in empty suggestions and search tie-breaks.
  const emptyWithHistory = getEmptySearchSuggestions(index, {
    language: 'de',
    playCounts: { kexp: 12 },
    limit: 6,
  });
  assert.equal(emptyWithHistory[0]?.id, 'kexp');
  assert.equal(emptyWithHistory.length, 6);

  // Near-miss with distance 3 produces 0 direct matches and returns a closest-name suggestion.
  const typoMiss = searchUnified(index, 'xarabellaxq', { limit: 5 });
  assert.equal(typoMiss.results.length, 0);
  assert.match(typoMiss.suggestion ?? '', /Arabella/);
});

test('legacy sourceSearch helper supports typos, aliases, and non-Latin scripts', () => {
  const typo = searchAndFilterSources(DEFAULT_SOURCES, { query: 'tagesshau' });
  assert.equal(typo[0]?.id, 'tagesschau');

  const typo2 = searchAndFilterSources(DEFAULT_SOURCES, { query: 'handelsblat' });
  assert.equal(typo2[0]?.id, 'handelsblatt');

  const alias = searchAndFilterSources(DEFAULT_SOURCES, { query: 'nytimes' });
  assert.equal(alias[0]?.id, 'nytimes-world');

  const arabic = searchAndFilterSources(DEFAULT_SOURCES, { query: 'الجزيرة' });
  assert.equal(arabic[0]?.id, 'aljazeera');

  const cyrillic = searchAndFilterSources(DEFAULT_SOURCES, { query: 'Дойче Велле' });
  assert.equal(cyrillic[0]?.id, 'dw');
});
