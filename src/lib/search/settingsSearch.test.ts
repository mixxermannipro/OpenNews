import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DE } from '../i18n/locales/de.ts';
import { EN } from '../i18n/locales/en.ts';
import { FR } from '../i18n/locales/fr.ts';
import { ES } from '../i18n/locales/es.ts';
import { IT } from '../i18n/locales/it.ts';
import { PT } from '../i18n/locales/pt.ts';
import type { TranslationKey } from '../i18n/i18n.tsx';
import { normalizeSettingsQuery, searchSettings, SETTINGS_REGISTRY } from './settingsSearch.ts';

const makeT = (dict: Record<string, string>) => (key: TranslationKey) => dict[key] ?? DE[key] ?? key;
const deT = makeT(DE);
const enT = makeT(EN);
const frT = makeT(FR);
const esT = makeT(ES);
const itT = makeT(IT);
const ptT = makeT(PT);

describe('settingsSearch', () => {
  it('normalizes German umlauts, eszett, diacritics, and punctuation', () => {
    assert.equal(normalizeSettingsQuery('Schriftgröße'), 'schriftgroesse');
    assert.equal(normalizeSettingsQuery('Über OpenNews!'), 'ueber opennews');
    assert.equal(normalizeSettingsQuery('Confidentialité / API-Key'), 'confidentialite api key');
  });

  it('returns empty results for blank or unmatched queries', () => {
    assert.deepEqual(searchSettings('', deT), []);
    assert.deepEqual(searchSettings('   ', deT), []);
    assert.deepEqual(searchSettings('xyzzy-nonexistent-setting', deT), []);
  });

  it('finds typical German settings terms and routes them to the right targets', () => {
    const cases: Array<{ query: string; expectedId: string }> = [
      { query: 'Dunkel', expectedId: 'appearance-theme' },
      { query: 'Schriftgröße', expectedId: 'appearance-text-scale' },
      { query: 'Kompaktmodus', expectedId: 'appearance-compact-mode' },
      { query: 'Medien ausblenden', expectedId: 'content-hide-media' },
      { query: 'Backup', expectedId: 'privacy-backup' },
      { query: 'API-Key', expectedId: 'ai-byok' },
      { query: 'Stimme', expectedId: 'audio-tts' },
      { query: 'Diagnose', expectedId: 'developer-diagnostics' },
      { query: 'Sprache', expectedId: 'content-language-region' },
      { query: 'Land', expectedId: 'content-language-region' },
      { query: 'Algorithmus', expectedId: 'ai-local-reset' },
      { query: 'Benachrichtigungen', expectedId: 'notifications-main' },
      { query: 'Zeitungsmodus', expectedId: 'appearance-theme' },
      { query: 'Version', expectedId: 'about-info' },
      { query: 'Endpunkt', expectedId: 'developer-endpoints' },
      { query: 'Aufbewahrung', expectedId: 'content-start-view' },
    ];

    for (const { query, expectedId } of cases) {
      const hits = searchSettings(query, deT);
      assert.ok(hits.length > 0, `Expected hits for German query "${query}"`);
      assert.ok(
        hits.some(hit => hit.item.id === expectedId),
        `Expected "${expectedId}" in hits for "${query}", got: ${hits.map(h => h.item.id).join(', ')}`,
      );
    }

    // Protocol switches & module feature flags no longer exist in user settings
    assert.equal(SETTINGS_REGISTRY.some(item => item.id === 'advanced-formats'), false);
    assert.equal(SETTINGS_REGISTRY.some(item => item.id === 'advanced-feature-flags'), false);
  });

  it('finds typical English settings terms and supports multi-token queries', () => {
    const cases: Array<{ query: string; expectedId: string }> = [
      { query: 'dark mode', expectedId: 'appearance-theme' },
      { query: 'font size', expectedId: 'appearance-text-scale' },
      { query: 'compact mode', expectedId: 'appearance-compact-mode' },
      { query: 'hide media', expectedId: 'content-hide-media' },
      { query: 'notifications', expectedId: 'notifications-main' },
      { query: 'privacy', expectedId: 'privacy-backup' },
      { query: 'read aloud', expectedId: 'audio-tts' },
      { query: 'diagnostics', expectedId: 'developer-diagnostics' },
      { query: 'custom endpoint', expectedId: 'developer-endpoints' },
      { query: 'newspaper', expectedId: 'appearance-theme' },
      { query: 'opml', expectedId: 'sources-manage' },
    ];

    for (const { query, expectedId } of cases) {
      const hits = searchSettings(query, enT);
      assert.ok(hits.length > 0, `Expected hits for English query "${query}"`);
      assert.ok(
        hits.some(hit => hit.item.id === expectedId),
        `Expected "${expectedId}" in hits for "${query}", got: ${hits.map(h => h.item.id).join(', ')}`,
      );
    }
  });

  it('matches localized UI labels across FR, ES, IT, and PT', () => {
    assert.ok(searchSettings('Apparence', frT).some(hit => hit.item.id === 'appearance-theme'));
    assert.ok(searchSettings('Confidentialité', frT).some(hit => hit.item.id === 'privacy-backup'));
    assert.ok(searchSettings('Notificaciones', esT).some(hit => hit.item.id === 'notifications-main'));
    assert.ok(searchSettings('Aspetto', itT).some(hit => hit.item.id === 'appearance-theme'));
    assert.ok(searchSettings('Privacidade', ptT).some(hit => hit.item.id === 'privacy-backup'));
  });

  it('exposes Android Auto entry only on Android when Android Auto has been used', () => {
    const webHits = searchSettings('Android Auto', deT, { isAndroid: false, androidAutoUsed: false });
    assert.equal(webHits.some(hit => hit.item.id === 'audio-android-auto'), false);

    const androidUnusedHits = searchSettings('Android Auto', deT, { isAndroid: true, androidAutoUsed: false });
    assert.equal(androidUnusedHits.some(hit => hit.item.id === 'audio-android-auto'), false);

    const androidUsedHits = searchSettings('Android Auto', deT, { isAndroid: true, androidAutoUsed: true });
    assert.equal(androidUsedHits.some(hit => hit.item.id === 'audio-android-auto'), true);
  });

  it('ensures every SETTINGS_REGISTRY item resolves a non-empty localized title and group label in all 6 languages', () => {
    const locales = [
      ['de', deT],
      ['en', enT],
      ['fr', frT],
      ['es', esT],
      ['it', itT],
      ['pt', ptT],
    ] as const;

    for (const [lang, t] of locales) {
      for (const item of SETTINGS_REGISTRY) {
        assert.ok(t(item.titleKey).trim().length > 0, `Missing ${lang} title for ${item.id}`);
        assert.ok(t(item.groupLabelKey).trim().length > 0, `Missing ${lang} group label for ${item.id}`);
      }
    }
  });
});
