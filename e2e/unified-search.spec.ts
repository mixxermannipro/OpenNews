import { expect, test } from '@playwright/test';

test('typing "arabella" surfaces Radio Arabella München first, starts live playback, and shows custom CTA on miss', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });

  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = () => Promise.resolve();
  });

  await page.route('https://**/*', route => {
    const url = route.request().url();
    if (url.includes('radioarabella')) {
      return route.fulfill({ status: 200, contentType: 'audio/mpeg', body: Buffer.alloc(0) });
    }
    return route.abort();
  });
  await page.route('**/api/feeds/fetch', route =>
    route.fulfill({ json: { articles: [], feedStatuses: [] } }),
  );

  await page.goto('/');
  await page.getByRole('button', { name: 'Einrichtung überspringen' }).click();
  await page.getByRole('button', { name: /^DACH Kompakt/ }).click();

  await page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name: 'Entdecken', exact: true }).click();
  const searchInput = page.locator('#discover-search-input');
  await searchInput.focus();
  await expect(page.getByTestId('unified-empty-suggestions')).toBeVisible();

  await searchInput.fill('arabella');

  const resultsBox = page.getByTestId('unified-search-results');
  await expect(resultsBox).toBeVisible();
  const firstResult = resultsBox.locator('> div').first();
  await expect(firstResult).toContainText('Radio Arabella München');
  await expect(firstResult).toContainText('Radio');

  await page.getByTestId('unified-radio-play-radio-arabella-muenchen').click();
  const player = page.getByRole('region', { name: 'Läuft gerade' }).or(page.locator('[aria-label="Läuft gerade"]'));
  await expect(player.first()).toBeVisible();
  await expect(player.first()).toContainText('Radio Arabella München');

  const storedCounts = await page.evaluate(() => localStorage.getItem('opennews_radio_play_counts'));
  expect(JSON.parse(storedCounts ?? '{}')).toEqual({ 'radio-arabella-muenchen': 1 });

  await searchInput.fill('xyzqwertz999');
  await expect(page.getByTestId('search-add-custom-source')).toBeVisible();

  expect(errors).toEqual([]);
});
