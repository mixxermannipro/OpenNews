import { expect, test } from '@playwright/test';
import type { NewsArticle, NewsSource } from '../src/types/news';

test.beforeEach(async ({ page }) => {
  await page.route('https://**/*', route => route.abort());
  await page.route('**/api/feeds/fetch', async route => {
    const { feeds } = route.request().postDataJSON() as { feeds: NewsSource[] };
    const articles: NewsArticle[] = feeds.slice(0, 3).map((source, index) => ({
      id: `fixture-${source.id}-${index}`,
      sourceId: source.id,
      sourceName: source.name,
      sourceShortCode: source.shortCode,
      sourceColor: source.accentColor,
      title: `Aktuelle Meldung von ${source.name}`,
      summary: `Lokaler Testbeitrag aus ${source.region ?? source.language.toUpperCase()}.`,
      paragraphs: [`Lokaler Testbeitrag aus ${source.region ?? source.language.toUpperCase()}.`],
      link: `https://example.org/news/${source.id}`,
      category: source.category,
      publishedAt: new Date(Date.now() - (index + 1) * 60_000).toISOString(),
      readingTimeMin: 2,
      keywords: [source.id],
    }));
    await route.fulfill({ json: { articles, feedStatuses: [] } });
  });
});

test('onboarding tailors starter sources and formats to chosen country and language and stays editable', async ({ page }) => {
  await page.goto('/');

  // Step 0: Select Austria (AT) and keep German
  await page.locator('[data-region-code="AT"]').click();
  await page.getByRole('button', { name: 'Weiter', exact: true }).click();

  // Step 1: Turn off Video format so video channels are not auto-subscribed
  const videoBtn = page.locator('[data-format-option="video"]');
  await expect(videoBtn).toHaveAttribute('aria-pressed', 'true');
  await videoBtn.click();
  await expect(videoBtn).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Weiter', exact: true }).click();

  // Step 2: Finish onboarding
  await page.getByRole('button', { name: 'Nachrichten öffnen', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Startseite Nachrichten' })).toBeVisible();

  // Verify persisted region, formats, and Austrian starter sources without video feeds
  const state = await page.evaluate(() => ({
    prefs: JSON.parse(localStorage.getItem('opennews_preferences') || '{}'),
    sources: JSON.parse(localStorage.getItem('opennews_sources') || '[]') as NewsSource[],
  }));
  expect(state.prefs.region).toBe('AT');
  expect(state.prefs.contentLanguages).toContain('de');
  expect(state.prefs.preferredFormats).not.toContain('video');

  const subscribed = state.sources.filter(s => s.subscribed);
  expect(subscribed.length).toBeGreaterThanOrEqual(4);
  expect(subscribed.some(s => s.region === 'AT')).toBe(true);
  expect(subscribed.every(s => !(s.tags ?? []).includes('video') && !(s.tags ?? []).includes('youtube'))).toBe(true);

  // Verify user can change region/formats later in Profile -> Sprache
  await page.getByRole('button', { name: 'Profil', exact: true }).click();
  await page.getByRole('button', { name: /Sprache/ }).click();
  const swissBtn = page.getByRole('button', { name: /Schweiz/ });
  await expect(swissBtn).toBeVisible();
  await swissBtn.click();
  await expect(swissBtn).toHaveAttribute('aria-pressed', 'true');
});

test('shows matching country stations first and collapses other countries into "Mehr aus anderen Ländern"', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('opennews_onboarded', 'true');
    localStorage.setItem('opennews_preferences', JSON.stringify({
      region: 'DE',
      contentLanguages: ['de'],
      preferredFormats: ['text', 'audio', 'video', 'radio'],
      language: 'de',
    }));
  });

  await page.goto('/');
  await page.getByRole('button', { name: 'Video & Audio' }).click();
  await page.getByRole('button', { name: /^Radio/ }).click();

  // German primary station is directly visible
  await expect(page.locator('[data-radio-id="dlf"]')).toBeVisible();

  // Other countries are collapsed inside "Mehr aus anderen Ländern"
  const otherCountries = page.getByTestId('more-other-countries');
  await expect(otherCountries).toBeVisible();
  await expect(otherCountries).not.toHaveAttribute('open', '');

  // Expanding reveals non-German international stations
  await otherCountries.locator('summary').click();
  await expect(otherCountries).toHaveAttribute('open', '');
  await expect(otherCountries.locator('[data-radio-id="bbc-world-service"], [data-radio-id="france-inter"]').first()).toBeVisible();
});

test('suggests long-unopened sources for unsubscribing without auto-removing them and supports keep or unsubscribe', async ({ page }) => {
  const thirtyFiveDaysAgo = Date.now() - 35 * 24 * 60 * 60 * 1000;
  await page.addInitScript((oldTs: number) => {
    localStorage.setItem('opennews_onboarded', 'true');
    localStorage.setItem('opennews_preferences', JSON.stringify({
      region: 'DE',
      contentLanguages: ['de'],
      preferredFormats: ['text', 'audio', 'radio'],
      language: 'de',
    }));
    localStorage.setItem('opennews_profile', JSON.stringify({
      topicWeights: {},
      sourceWeights: {},
      keywordWeights: {},
      formatWeights: {},
      regionWeights: {},
      sourceLastOpenedAt: {
        tagesschau: oldTs,
        zdfheute: oldTs,
      },
      sourceFirstSeenAt: {
        tagesschau: oldTs,
        zdfheute: oldTs,
      },
      dismissedUnsubscribeIds: [],
      likedIds: [],
      dislikedIds: [],
      bookmarkedIds: [],
      readIds: [],
      readingSecondsByTopic: {},
      readingSecondsBySource: {},
      totalReadingSeconds: 0,
      weightsUpdatedAt: Date.now(),
    }));
  }, thirtyFiveDaysAgo);

  await page.goto('/');
  // Ensure tagesschau & zdfheute are subscribed via starter pack
  await page.getByRole('button', { name: /^DACH Kompakt/ }).click();

  await page.getByRole('button', { name: 'Profil', exact: true }).click();
  await page.getByRole('button', { name: /^Quellen \d+$/ }).click();

  const staleCard = page.getByTestId('stale-sources-card');
  await expect(staleCard).toBeVisible();

  // Both sources must still be subscribed (never auto-unsubscribed)
  const tagesschauRow = staleCard.locator('[data-stale-source-id="tagesschau"]');
  const zdfRow = staleCard.locator('[data-stale-source-id="zdfheute"]');
  await expect(tagesschauRow).toBeVisible();
  await expect(zdfRow).toBeVisible();

  // Click "Behalten" on Tagesschau: hides suggestion, keeps source subscribed
  await tagesschauRow.getByRole('button', { name: 'Behalten', exact: true }).click();
  await expect(tagesschauRow).toBeHidden();
  await expect(page.getByRole('button', { name: 'Tagesschau: Aktiv' })).toBeVisible();

  // Click "Abbestellen" on ZDFheute: unsubscribes source and removes suggestion
  await zdfRow.getByRole('button', { name: 'Abbestellen', exact: true }).click();
  await expect(zdfRow).toBeHidden();
  await expect(page.getByRole('button', { name: 'ZDFheute: Auswählen' }).first()).toBeVisible();
});
