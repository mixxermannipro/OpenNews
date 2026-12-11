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

test('simplified settings groups cover every active option without protocol or module switches', async ({ page }) => {
  await openSettingsMenu(page);

  // 1. Inhalte & Sprache (Unified App Language, Region, Content Languages, Topics/Starter Packs, Start view, Medien ausblenden)
  await page.getByRole('button', { name: /^Inhalte & Sprache/ }).click();
  await expect(page.getByRole('group', { name: 'Sprache', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Deutschland/ })).toBeVisible();
  await expect(page.getByLabel('Ansicht beim Start')).toBeVisible();
  await expect(page.getByLabel('Feed-Beiträge aufbewahren')).toBeVisible();
  await expect(page.getByTestId('settings-hide-media-toggle')).toBeVisible();
  await expect(page.getByLabel('Journalistische Voreinstellung')).toHaveCount(0);
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();

  // 2. Quellen
  await page.getByRole('button', { name: /^Quellen/ }).click();
  await expect(page.getByRole('button', { name: 'Eigene Quelle', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Feed-Formate/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();

  // 3. Audio & Sprache (Background playback, voice test + collapsed Cloud TTS without custom endpoint or Android Auto on Web)
  await page.getByRole('button', { name: 'Audio & Sprache', exact: true }).click();
  await expect(page.getByRole('switch', { name: /Hintergrundwiedergabe/ })).toBeVisible();
  await expect(page.locator('#tts-endpoint')).toHaveCount(0);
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

  // 5. Aussehen & Lesen (Unified Theme, Textgröße, Schriftart, single Kompaktmodus switch; no duplicate Language or Lesen page)
  await expect(page.getByRole('button', { name: 'Lesen', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Aussehen & Lesen', exact: true }).click();
  await expect(page.getByLabel('Sprache')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Dunkel', exact: true })).toBeVisible();
  await expect(page.getByTestId('settings-compact-mode-toggle')).toBeVisible();
  await expect(page.getByLabel('Schrift im Artikel')).toBeVisible();
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();

  // 6. KI (optional) — normal settings contain no custom endpoint or persistent web key toggle
  await page.getByRole('button', { name: 'KI (optional)', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Algorithmus zurücksetzen' })).toBeVisible();
  await page.getByRole('button', { name: /KI-Anbieter verbinden/i }).click();
  await expect(page.locator('#ai-endpoint')).toHaveCount(0);
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();

  // 7. Daten & Datenschutz
  await page.getByRole('button', { name: 'Daten & Datenschutz', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Sicherung exportieren' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Empfohlene Einstellungen übernehmen' })).toBeVisible();
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();

  // 8. Über
  await page.getByRole('button', { name: 'Über', exact: true }).click();
  await expect(page.getByTestId('about-app-version')).toBeVisible();
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();

  // 9. Hidden Developer Options drawer (collapsed by default, exposes custom endpoints, web key persistence, diagnostics)
  const devDrawer = page.getByTestId('settings-developer-drawer');
  await expect(devDrawer).toBeVisible();
  await expect(devDrawer).not.toHaveAttribute('open', '');
  await devDrawer.locator('summary').click();
  await expect(devDrawer).toHaveAttribute('open', '');
  await expect(page.locator('#ai-endpoint')).toBeVisible();
  await expect(page.locator('#tts-endpoint')).toBeVisible();
  await expect(page.getByRole('button', { name: /Feed-Formate/ })).toHaveCount(0);
});

test('settings search finds German and English terms and auto-expands developer drawer', async ({ page }) => {
  await openSettingsMenu(page);
  const searchInput = page.getByTestId('settings-search-input');

  // 1. German term -> navigates to Aussehen & Lesen
  await searchInput.fill('Dunkel');
  const results = page.getByTestId('settings-search-results');
  await expect(results).toBeVisible();
  await results.getByRole('button', { name: /Aussehen & Lesen/ }).first().click();
  await expect(page.getByRole('button', { name: 'Dunkel', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();

  // 2. English synonym on German UI -> finds Privacy / Backup
  await searchInput.fill('backup');
  await expect(results.getByRole('button', { name: /Daten & Datenschutz/ }).first()).toBeVisible();
  await results.getByRole('button', { name: /Daten & Datenschutz/ }).first().click();
  await expect(page.getByRole('button', { name: 'Sicherung exportieren' })).toBeVisible();
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();

  // 3. Developer term ("Endpunkt") -> opens hidden Developer Options drawer automatically
  await searchInput.fill('Endpunkt');
  await results.getByRole('button', { name: /Entwickler-Optionen/ }).first().click();
  await expect(page.getByTestId('settings-developer-drawer')).toHaveAttribute('open', '');
  await expect(page.locator('#ai-endpoint')).toBeVisible();

  // 4. Switch to English UI in Inhalte & Sprache and test English search
  await page.getByRole('button', { name: /^Inhalte & Sprache/ }).click();
  await page.getByRole('group', { name: 'Sprache', exact: true }).getByRole('button', { name: 'English' }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();

  await expect(page.getByRole('button', { name: 'Audio & Voice', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Data & Privacy', exact: true })).toBeVisible();
  await searchInput.fill('read aloud');
  await results.getByRole('button', { name: /Read aloud/i }).first().click();
  await expect(page.getByRole('heading', { name: 'Audio & Voice' })).toBeVisible();
});
