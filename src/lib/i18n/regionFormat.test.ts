import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_SOURCES } from '../feeds/catalog';
import { RADIO_STATIONS } from '../audio/radioCatalog';
import {
  buildOnboardingRecommendations,
  detectUserRegionAndLanguages,
  formatRegionBadge,
  getFormatLabel,
  isVideoSource,
  partitionByRegionAndLanguage,
} from './regionFormat';

test('detectUserRegionAndLanguages infers region and language from locale and timezone', () => {
  assert.deepEqual(detectUserRegionAndLanguages(['de-AT'], 'Europe/Vienna'), {
    region: 'AT',
    primaryLanguage: 'de',
    contentLanguages: ['de'],
  });

  assert.deepEqual(detectUserRegionAndLanguages(['de'], 'Europe/Zurich'), {
    region: 'CH',
    primaryLanguage: 'de',
    contentLanguages: ['de'],
  });

  assert.deepEqual(detectUserRegionAndLanguages(['en-GB', 'fr-FR'], 'Europe/London'), {
    region: 'UK',
    primaryLanguage: 'en',
    contentLanguages: ['en', 'fr'],
  });

  assert.deepEqual(detectUserRegionAndLanguages(['pt-BR'], 'America/Sao_Paulo'), {
    region: 'BR',
    primaryLanguage: 'pt',
    contentLanguages: ['pt'],
  });

  assert.deepEqual(detectUserRegionAndLanguages(['fr-FR'], 'Europe/Paris'), {
    region: 'FR',
    primaryLanguage: 'fr',
    contentLanguages: ['fr'],
  });
});

test('formatRegionBadge and getFormatLabel return consistent labels across all 6 languages', () => {
  assert.equal(formatRegionBadge('DE'), '🇩🇪 DE');
  assert.equal(formatRegionBadge('AT'), '🇦🇹 AT');
  assert.equal(formatRegionBadge('UK'), '🇬🇧 UK');
  assert.equal(formatRegionBadge('GB'), '🇬🇧 UK');
  assert.equal(formatRegionBadge('US'), '🇺🇸 US');
  assert.equal(formatRegionBadge('INT'), '🌍 INT');
  assert.equal(formatRegionBadge(undefined), '');

  const languages = ['de', 'en', 'fr', 'es', 'it', 'pt'] as const;
  const formats = ['text', 'audio', 'podcast', 'video', 'radio', 'clips'] as const;
  for (const lang of languages) {
    for (const fmt of formats) {
      assert.ok(getFormatLabel(fmt, lang).trim().length > 0, `Missing format label ${fmt} for ${lang}`);
    }
  }
});

test('buildOnboardingRecommendations tailors starter sources and radio favorites to country, language, and formats', () => {
  const austriaTextOnly = buildOnboardingRecommendations({
    region: 'AT',
    contentLanguages: ['de'],
    preferredFormats: ['text'],
    sources: DEFAULT_SOURCES,
    radioStations: RADIO_STATIONS,
  });
  const atSources = DEFAULT_SOURCES.filter(source => austriaTextOnly.sourceIds.includes(source.id));
  assert.ok(atSources.some(source => source.region === 'AT'), 'Expected Austrian sources for AT');
  assert.ok(atSources.every(source => !isVideoSource(source)), 'Text-only selection must not add video channels');
  assert.ok(atSources.every(source => source.format !== 'podcast'), 'Text-only selection must not add podcast feeds');
  assert.deepEqual(austriaTextOnly.radioFavoriteIds, []);
  assert.equal(austriaTextOnly.enablePodcastsFormat, false);

  const franceFull = buildOnboardingRecommendations({
    region: 'FR',
    contentLanguages: ['fr'],
    preferredFormats: ['text', 'audio', 'radio'],
    sources: DEFAULT_SOURCES,
    radioStations: RADIO_STATIONS,
  });
  const frSources = DEFAULT_SOURCES.filter(source => franceFull.sourceIds.includes(source.id));
  assert.ok(frSources.some(source => source.language === 'fr'));
  assert.ok(frSources.every(source => !isVideoSource(source)));
  assert.ok(franceFull.radioFavoriteIds.length > 0);
  assert.equal(franceFull.enablePodcastsFormat, true);
});

test('partitionByRegionAndLanguage separates matching items from other countries', () => {
  const items = [
    { id: 'de-news', region: 'DE', language: 'de' as const },
    { id: 'at-news', region: 'AT', language: 'de' as const },
    { id: 'fr-news', region: 'FR', language: 'fr' as const },
    { id: 'uk-news', region: 'UK', language: 'en' as const },
  ];
  const { primary, otherCountries } = partitionByRegionAndLanguage(
    items,
    item => ({ region: item.region, language: item.language }),
    { region: 'DE', contentLanguages: ['de'] },
  );
  assert.deepEqual(primary.map(i => i.id), ['de-news', 'at-news']);
  assert.deepEqual(otherCountries.map(i => i.id), ['fr-news', 'uk-news']);
});
