import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_SOURCES } from '../feeds/catalog';
import { RADIO_STATIONS } from '../audio/radioCatalog';
import {
  REGION_AUDIO_SEEDS,
  REGION_TEXT_SEEDS,
  REGION_VIDEO_SEEDS,
  buildOnboardingRecommendations,
  detectUserRegionAndLanguages,
  formatRegionBadge,
  getFormatLabel,
  isAudioPodcastSource,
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

test('all regional text, audio, and video seed IDs exist in DEFAULT_SOURCES with matching media type', () => {
  const byId = new Map(DEFAULT_SOURCES.map(source => [source.id, source]));
  const regions = ['DE', 'AT', 'CH', 'UK', 'US', 'FR', 'ES', 'IT', 'PT', 'BR', 'INT'] as const;

  for (const region of regions) {
    for (const id of REGION_TEXT_SEEDS[region]) {
      const source = byId.get(id);
      assert.ok(source, `Missing text seed "${id}" for region ${region}`);
      assert.ok(!isVideoSource(source) && source.format !== 'podcast', `Text seed "${id}" for ${region} is not a text feed`);
    }
    for (const id of REGION_AUDIO_SEEDS[region]) {
      const source = byId.get(id);
      assert.ok(source, `Missing audio seed "${id}" for region ${region}`);
      assert.ok(isAudioPodcastSource(source), `Audio seed "${id}" for ${region} is not an audio podcast`);
    }
    for (const id of REGION_VIDEO_SEEDS[region]) {
      const source = byId.get(id);
      assert.ok(source, `Missing video seed "${id}" for region ${region}`);
      assert.ok(isVideoSource(source), `Video seed "${id}" for ${region} is not a video source`);
    }
  }
});

test('buildOnboardingRecommendations includes verified audio/video seeds and degrades cleanly without native feeds', () => {
  const deAll = buildOnboardingRecommendations({
    region: 'DE',
    contentLanguages: ['de'],
    preferredFormats: ['text', 'audio', 'video'],
    sources: DEFAULT_SOURCES,
    radioStations: RADIO_STATIONS,
  });
  assert.ok(deAll.sourceIds.includes('tagesschau-100s-audio'));
  assert.ok(deAll.sourceIds.includes('zdfheute-clips'));

  const usAll = buildOnboardingRecommendations({
    region: 'US',
    contentLanguages: ['en'],
    preferredFormats: ['video'],
    sources: DEFAULT_SOURCES,
    radioStations: RADIO_STATIONS,
  });
  assert.ok(usAll.sourceIds.includes('mkbhd-yt'));

  const frAll = buildOnboardingRecommendations({
    region: 'FR',
    contentLanguages: ['fr'],
    preferredFormats: ['video'],
    sources: DEFAULT_SOURCES,
    radioStations: RADIO_STATIONS,
  });
  assert.ok(frAll.sourceIds.includes('arte-fr'));

  // IT/BR video seeds match local language directly
  const itVideo = buildOnboardingRecommendations({
    region: 'IT',
    contentLanguages: ['it'],
    preferredFormats: ['video'],
    sources: DEFAULT_SOURCES,
    radioStations: RADIO_STATIONS,
  });
  assert.ok(itVideo.sourceIds.includes('fanpage-it'));

  const brVideo = buildOnboardingRecommendations({
    region: 'BR',
    contentLanguages: ['pt'],
    preferredFormats: ['video'],
    sources: DEFAULT_SOURCES,
    radioStations: RADIO_STATIONS,
  });
  assert.ok(brVideo.sourceIds.includes('bbc-br-yt'));

  // ES audio-only still returns a non-empty fallback without crashing even though catalog has no Spanish podcast
  const esAudioOnly = buildOnboardingRecommendations({
    region: 'ES',
    contentLanguages: ['es'],
    preferredFormats: ['audio'],
    sources: DEFAULT_SOURCES,
    radioStations: RADIO_STATIONS,
  });
  assert.ok(esAudioOnly.sourceIds.length > 0);
});
