import { expect, test } from '@playwright/test';
import type { NewsArticle, NewsSource } from '../src/types/news';

const RETRY_TITLE = 'Nach vorübergehendem 503-Fehler erfolgreich geladene Meldung';
const CACHED_TITLE = 'Offline zwischengespeicherter Artikel für den Kaltstart';

const SUBSCRIBED_TEST_SOURCE: NewsSource = {
  id: 'tagesschau',
  name: 'tagesschau.de',
  url: 'https://www.tagesschau.de/xml/rss2/',
  format: 'rss',
  category: 'Politik',
  description: 'ARD',
  language: 'de',
  region: 'DE',
  shortCode: 'TS',
  accentColor: '#0f4c81',
  subscribed: true,
};

function makeMockArticle(source: NewsSource, title: string, idPrefix: string): NewsArticle {
  return {
    id: `${idPrefix}-${source.id}`,
    sourceId: source.id,
    sourceName: source.name,
    sourceShortCode: source.shortCode,
    sourceColor: source.accentColor,
    title,
    summary: `Zusammenfassung für ${title}.`,
    paragraphs: [`Absatz 1 für ${title}.`, 'Ein zweiter Absatz für den Offline-Test.'],
    link: `https://example.org/${idPrefix}/${source.id}`,
    category: source.category,
    publishedAt: new Date(Date.now() - 120_000).toISOString(),
    readingTimeMin: 3,
    keywords: ['stabilität'],
  };
}

test('recovers cleanly from corrupted localStorage entries without uncaught errors', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', err => pageErrors.push(err.message));

  await page.route('https://**/*', route => route.abort());
  await page.route('**/api/feeds/fetch', route =>
    route.fulfill({ json: { articles: [], feedStatuses: [] } }),
  );

  await page.addInitScript(() => {
    localStorage.setItem('opennews_onboarded', 'true');
    localStorage.setItem('opennews_preferences', '{broken-json');
    localStorage.setItem('opennews_sources', 'not-valid-json');
    localStorage.setItem('opennews_profile', '{invalid');
    localStorage.setItem('opennews_radio_play_counts', '42');
    localStorage.setItem('opennews_audio_speed', 'NaN-speed');
  });

  await page.goto('/');
  await expect(page.locator('main')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Startseite' })).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test('retries transient HTTP 503 feed responses automatically with backoff', async ({ page }) => {
  let feedAttempts = 0;

  await page.route('https://**/*', route => route.abort());
  await page.route('**/api/feeds/fetch', async route => {
    feedAttempts += 1;
    if (feedAttempts === 1) {
      await route.fulfill({ status: 503, contentType: 'text/plain', body: 'Temporary upstream failure' });
      return;
    }
    const { feeds } = route.request().postDataJSON() as { feeds: NewsSource[] };
    const articles = feeds.slice(0, 1).map(source => makeMockArticle(source, RETRY_TITLE, 'retry'));
    await route.fulfill({ json: { articles, feedStatuses: [] } });
  });

  await page.addInitScript((source: NewsSource) => {
    localStorage.setItem('opennews_onboarded', 'true');
    localStorage.setItem('opennews_sources', JSON.stringify([source]));
  }, SUBSCRIBED_TEST_SOURCE);

  await page.goto('/');
  const recoveredHeading = page.getByText(RETRY_TITLE, { exact: true }).filter({ visible: true }).first();
  await expect(recoveredHeading).toBeVisible({ timeout: 10_000 });
  expect(feedAttempts).toBeGreaterThanOrEqual(2);
});

test('renders cached articles gracefully during offline cold start without crashing', async ({ page, context }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', err => pageErrors.push(err.message));

  await page.route('https://**/*', route => route.abort());
  await page.route('**/api/feeds/fetch', async route => {
    const { feeds } = route.request().postDataJSON() as { feeds: NewsSource[] };
    const articles = feeds.slice(0, 1).map(source => makeMockArticle(source, CACHED_TITLE, 'cached'));
    await route.fulfill({ json: { articles, feedStatuses: [] } });
  });

  // Prime cache online with a subscribed source
  await page.addInitScript((source: NewsSource) => {
    localStorage.setItem('opennews_onboarded', 'true');
    localStorage.setItem('opennews_sources', JSON.stringify([source]));
  }, SUBSCRIBED_TEST_SOURCE);
  await page.goto('/');
  await expect(page.getByText(CACHED_TITLE, { exact: true }).filter({ visible: true }).first()).toBeVisible();

  // Wait briefly for IndexedDB persistence to flush
  await page.waitForTimeout(450);

  // Switch network offline for feed API & browser online state and verify cached content stays readable
  await page.unroute('**/api/feeds/fetch');
  await page.route('**/api/feeds/fetch', route => route.abort('internetdisconnected'));
  await context.setOffline(true);

  await page.evaluate(() => window.dispatchEvent(new Event('offline')));
  await expect(page.getByText(CACHED_TITLE, { exact: true }).filter({ visible: true }).first()).toBeVisible();
  expect(pageErrors).toEqual([]);

  await context.setOffline(false);
});
