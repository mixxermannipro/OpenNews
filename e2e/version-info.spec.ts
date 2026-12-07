import { expect, test } from '@playwright/test';

test.describe('Version endpoint & About version display', () => {
  test('serves /version.json without caching and displays matching version in About settings', async ({
    page,
    request,
  }) => {
    const versionResponse = await request.get('/version.json');
    expect(versionResponse.status()).toBe(200);
    expect(versionResponse.headers()['cache-control'] ?? '').toContain('no-store');
    const versionPayload = (await versionResponse.json()) as {
      version: string;
      versionCode: number;
      commit: string;
      builtAt: string;
    };
    expect(versionPayload.version).toMatch(/^\d+\.\d+\.\d+/);
    expect(versionPayload.versionCode).toBeGreaterThanOrEqual(10);
    expect(versionPayload.commit.length).toBeGreaterThanOrEqual(3);
    expect(versionPayload.builtAt).toBeTruthy();

    await page.route('https://**/*', route => route.abort());
    await page.route('**/api/feeds/fetch', route =>
      route.fulfill({ json: { articles: [], feedStatuses: [] } }),
    );

    await page.goto('/');
    await page.evaluate(() => {
      localStorage.clear();
    });
    await page.reload();

    await page.getByRole('button', { name: 'Weiter', exact: false }).click();
    await page.getByRole('button', { name: /^DACH Kompakt/ }).click();
    await page.getByRole('button', { name: 'Weiter', exact: false }).click();
    await page.getByRole('button', { name: 'Nachrichten öffnen', exact: false }).click();

    await page.getByRole('button', { name: 'Profil', exact: true }).click();
    await page.getByRole('button', { name: 'Einstellungen', exact: true }).click();
    await page.getByRole('button', { name: 'Über', exact: true }).click();

    const versionLine = page.getByTestId('about-app-version');
    await expect(versionLine).toBeVisible();
    await expect(versionLine).toContainText(`Version ${versionPayload.version}`);
    await expect(versionLine).toContainText(`Build ${versionPayload.commit}`);
  });
});
