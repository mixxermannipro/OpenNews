import { expect, test, type Page } from '@playwright/test';

async function openSettingsMenu(page: Page) {
  await page.route('https://**/*', route => route.abort());
  await page.route('**/api/feeds/fetch', route => route.fulfill({ json: { articles: [], feedStatuses: [] } }));
  await page.goto('/');
  await page.getByRole('button', { name: 'Einrichtung überspringen' }).click();
  await page.getByRole('button', { name: 'Profil', exact: true }).click();
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click();
  await expect(page.getByTestId('settings-search-input')).toBeVisible();
}

test('every setting group and advanced option in docs/product/settings-map.md is reachable without loss', async ({ page }) => {
  await openSettingsMenu(page);

  // 1. Inhalte (Region, Languages, Formats, Topics, Start view, Hero/Images + collapsed advanced)
  await page.getByRole('button', { name: /^Inhalte/ }).click();
  await expect(page.getByRole('button', { name: /Deutschland/ })).toBeVisible();
  await expect(page.getByLabel('Ansicht beim Start')).toBeVisible();
  const contentAdvanced = page.getByTestId('content-advanced-drawer');
  await expect(contentAdvanced).toBeVisible();
  await expect(contentAdvanced).not.toHaveAttribute('open', '');
  await contentAdvanced.locator('summary').click();
  await expect(page.getByLabel('Feed-Beiträge aufbewahren')).toBeVisible();
  await expect(page.getByLabel('Journalistische Voreinstellung')).toBeVisible();
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();

  // 2. Quellen
  await page.getByRole('button', { name: /^Quellen/ }).click();
  await expect(page.getByRole('button', { name: 'Eigene Quelle', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();

  // 3. Audio & Sprache (Background playback, voice test + collapsed Cloud TTS)
  await page.getByRole('button', { name: 'Audio & Sprache', exact: true }).click();
  await expect(page.getByRole('switch', { name: /Hintergrundwiedergabe/ })).toBeVisible();
  const audioAdvanced = page.getByTestId('audio-advanced-drawer');
  await expect(audioAdvanced).toBeVisible();
  await expect(audioAdvanced).not.toHaveAttribute('open', '');
  await audioAdvanced.locator('summary').click();
  await expect(audioAdvanced).toHaveAttribute('open', '');
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();

  // 4. Benachrichtigungen
  await page.getByRole('button', { name: 'Benachrichtigungen', exact: true }).click();
  await expect(page.getByRole('switch', { name: 'Benachrichtigungen umschalten' })).toBeVisible();
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();

  // 5. Darstellung
  await page.getByRole('button', { name: 'Darstellung', exact: true }).click();
  await expect(page.getByLabel('Sprache')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Dunkel', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();

  // 6. Lesen
  await page.getByRole('button', { name: 'Lesen', exact: true }).click();
  await expect(page.getByLabel('Schrift im Artikel')).toBeVisible();
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();

  // 7. KI (optional) + collapsed custom endpoint & web key persistence
  await page.getByRole('button', { name: 'KI (optional)', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Algorithmus zurücksetzen' })).toBeVisible();
  await page.getByRole('button', { name: /KI-Anbieter verbinden/i }).click();
  const aiAdvanced = page.getByTestId('ai-advanced-drawer');
  await expect(aiAdvanced).toBeVisible();
  await expect(aiAdvanced).not.toHaveAttribute('open', '');
  await aiAdvanced.locator('summary').click();
  await expect(page.locator('#ai-endpoint')).toBeVisible();
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();

  // 8. Daten & Datenschutz
  await page.getByRole('button', { name: 'Daten & Datenschutz', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Sicherung exportieren' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Algorithmus zurücksetzen' })).toBeVisible();
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();

  // 9. Über
  await page.getByRole('button', { name: 'Über', exact: true }).click();
  await expect(page.getByTestId('about-app-version')).toBeVisible();
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();

  // 10. Top-level Erweitert drawer (collapsed by default, exposes Formats, Feature Flags, Diagnostics, Recommended defaults)
  const mainAdvanced = page.getByTestId('settings-advanced-drawer');
  await expect(mainAdvanced).toBeVisible();
  await expect(mainAdvanced).not.toHaveAttribute('open', '');
  await mainAdvanced.locator('summary').click();
  await expect(mainAdvanced).toHaveAttribute('open', '');
  await expect(page.getByRole('button', { name: 'Empfohlene Einstellungen übernehmen' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Feed-Formate/ })).toBeVisible();
  await page.getByRole('button', { name: /Feed-Formate/ }).click();
  await expect(page.getByText(/RSS/)).toBeVisible();
});

test('settings search finds German and English terms and auto-expands advanced drawers', async ({ page }) => {
  await openSettingsMenu(page);
  const searchInput = page.getByTestId('settings-search-input');

  // 1. German term -> navigates to Appearance
  await searchInput.fill('Dunkel');
  const results = page.getByTestId('settings-search-results');
  await expect(results).toBeVisible();
  await results.getByRole('button', { name: /Darstellung/ }).first().click();
  await expect(page.getByRole('button', { name: 'Dunkel', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();

  // 2. English synonym on German UI -> finds Privacy / Backup
  await searchInput.fill('backup');
  await expect(results.getByRole('button', { name: /Daten & Datenschutz/ }).first()).toBeVisible();
  await results.getByRole('button', { name: /Daten & Datenschutz/ }).first().click();
  await expect(page.getByRole('button', { name: 'Sicherung exportieren' })).toBeVisible();
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();

  // 3. Advanced term ("Diagnose") -> opens top-level Erweitert drawer automatically
  await searchInput.fill('Diagnose');
  await results.getByRole('button', { name: /Diagnose/ }).first().click();
  await expect(page.getByTestId('settings-advanced-drawer')).toHaveAttribute('open', '');

  // 4. Advanced sub-page term ("Endpunkt") -> opens AI section with ai-advanced-drawer expanded
  await searchInput.fill('Endpunkt');
  await results.getByRole('button', { name: /Erweiterte KI-Optionen/ }).first().click();
  await expect(page.getByTestId('ai-advanced-drawer')).toHaveAttribute('open', '');
  await expect(page.locator('#ai-endpoint')).toBeVisible();
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();

  // 5. Switch to English UI and test English Settings labels + search
  await page.getByRole('button', { name: 'Darstellung', exact: true }).click();
  await page.getByLabel('Sprache').selectOption('en');
  await page.getByRole('button', { name: 'Back', exact: true }).click();

  await expect(page.getByRole('button', { name: 'Audio & Voice', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Data & Privacy', exact: true })).toBeVisible();
  await searchInput.fill('read aloud');
  await results.getByRole('button', { name: /Read aloud/i }).first().click();
  await expect(page.getByRole('heading', { name: 'Audio & Voice' })).toBeVisible();
});
