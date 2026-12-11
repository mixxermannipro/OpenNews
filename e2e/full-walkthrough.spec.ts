import { expect, test, type Page } from '@playwright/test';
import type { NewsArticle, NewsSource } from '../src/types/news';

function createFixtureArticles(_feeds: NewsSource[]): NewsArticle[] {
  // Fixe, freie Quelle: Die Onboarding-Empfehlung abonniert mehrere Quellen, die
  // über mehrere Fetch-Batches geholt werden (FIRST_BATCH_SIZE=4). Würde die
  // Fixture feeds[0] verwenden, entstünden pro Batch Duplikate mit wechselnden
  // Quellen – und träfe womöglich eine Nicht-Frei-Quelle (z. B. ZEIT ONLINE), bei
  // der der Volltext nicht automatisch geladen wird. Tagesschau ist immer frei,
  // dadurch lädt der Reader den Volltext deterministisch automatisch (#282).
  const source = {
    id: 'tagesschau',
    name: 'Tagesschau',
    shortCode: 'TS',
    accentColor: '#0f4c81',
    category: 'Politik' as const,
  };
  const now = Date.now();
  return [
    {
      id: 'walkthrough-1',
      sourceId: source.id,
      sourceName: source.name,
      sourceShortCode: source.shortCode,
      sourceColor: source.accentColor,
      title: 'Klimagipfel beschließt neue Energieziele für Europa',
      summary: 'Die Mitgliedstaaten einigen sich auf beschleunigten Ausbau erneuerbarer Energien und moderne Stromnetze.',
      paragraphs: [
        'Die Mitgliedstaaten einigen sich auf beschleunigten Ausbau erneuerbarer Energien und moderne Stromnetze.',
        'Bis 2035 sollen grenzüberschreitende Leitungen die Versorgungssicherheit deutlich erhöhen.',
      ],
      link: 'https://example.org/news/walkthrough-1',
      category: 'Politik',
      publishedAt: new Date(now - 10 * 60_000).toISOString(),
      readingTimeMin: 3,
      keywords: ['klima', 'europa', 'energie'],
    },
    {
      id: 'walkthrough-2',
      sourceId: source.id,
      sourceName: source.name,
      sourceShortCode: source.shortCode,
      sourceColor: source.accentColor,
      title: 'Forschungsteam präsentiert effizienten Quantenprozessor',
      summary: 'Ein neuer Chip halbiert die Fehlerrate bei Raumtemperatur-Tests im Labor.',
      paragraphs: ['Ein neuer Chip halbiert die Fehlerrate bei Raumtemperatur-Tests im Labor.'],
      link: 'https://example.org/news/walkthrough-2',
      category: 'Technologie',
      publishedAt: new Date(now - 25 * 60_000).toISOString(),
      readingTimeMin: 2,
      keywords: ['quanten', 'chip', 'forschung'],
    },
    {
      id: 'walkthrough-clip-1',
      sourceId: source.id,
      sourceName: source.name,
      sourceShortCode: source.shortCode,
      sourceColor: source.accentColor,
      title: 'Kompaktclip zur Verkehrswende',
      summary: 'Kurzer Überblick über neue Bahnverbindungen in Europa.',
      paragraphs: ['Kurzer Überblick über neue Bahnverbindungen in Europa.'],
      link: 'https://example.org/clips/walkthrough-clip-1',
      category: 'Europa',
      publishedAt: new Date(now - 40 * 60_000).toISOString(),
      readingTimeMin: 1,
      keywords: ['verkehr', 'bahn'],
      media: [{ type: 'video', url: 'https://example.org/clips/walkthrough-1.webm', portrait: true }],
    },
    {
      id: 'walkthrough-audio-1',
      sourceId: source.id,
      sourceName: source.name,
      sourceShortCode: source.shortCode,
      sourceColor: source.accentColor,
      title: 'Wirtschafts-Podcast: Zinsen und Konjunktur',
      summary: 'Aktuelle Einschätzungen zur europäischen Zinsentwicklung.',
      paragraphs: ['Aktuelle Einschätzungen zur europäischen Zinsentwicklung.'],
      link: 'https://example.org/audio/walkthrough-audio-1',
      category: 'Wirtschaft',
      publishedAt: new Date(now - 55 * 60_000).toISOString(),
      readingTimeMin: 5,
      keywords: ['zinsen', 'wirtschaft'],
      audioUrl: 'https://example.org/audio/episode.mp3',
      media: [{ type: 'audio', url: 'https://example.org/audio/episode.mp3' }],
    },
  ];
}

async function setupRoutes(page: Page) {
  await page.route('https://**/*', route => {
    const url = route.request().url();
    if (url.endsWith('.webm')) {
      return route.fulfill({ path: 'e2e/fixtures/portrait.webm', contentType: 'video/webm' });
    }
    return route.abort();
  });
  await page.route('**/api/feeds/fetch', async route => {
    const { feeds } = route.request().postDataJSON() as { feeds: NewsSource[] };
    await route.fulfill({ json: { articles: createFixtureArticles(feeds), feedStatuses: [] } });
  });
  await page.route('**/api/article/extract?**', route =>
    route.fulfill({
      json: {
        paragraphs: [
          'Dies ist der vollständige erste Absatz des extrahierten Artikels für den Funktionstest.',
          'Ein zweiter Absatz bestätigt die saubere Darstellung im Reader- und Zeitungsmodus.',
          'Ein dritter Absatz prüft Scrollen, Vorlesen und Typografie ohne Layoutsprünge.',
        ],
      },
    }),
  );
}

test('full end-to-end walkthrough across all views, dialogs, filters, settings, and animations', async ({ page }) => {
  test.setTimeout(30_000);
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });

  await setupRoutes(page);
  await page.goto('/');

  // 1. Onboarding: skip (auto-subscribes recommended sources, no starter-pack step)
  await page.getByRole('button', { name: 'Einrichtung überspringen' }).click();
  await expect(page.getByText('Klimagipfel beschließt neue Energieziele für Europa').filter({ visible: true }).first()).toBeVisible();

  // 2. Home tabs, reactions, manual refresh
  const homeTabs = page.getByRole('group', { name: 'Ansicht der Startseite' });
  await homeTabs.getByRole('button', { name: 'Für dich', exact: true }).click();
  await homeTabs.getByRole('button', { name: 'Neueste', exact: true }).click();
  await homeTabs.getByRole('button', { name: 'Heute', exact: true }).click();
  // "Feeds aktualisieren" liegt seit der Home-Überarbeitung als Menüpunkt im
  // "Mehr"-Menü; erst das Menü öffnen, dann den Menüpunkt klicken.
  await page.getByTestId('home-more-menu-btn').click();
  await page.getByRole('menuitem', { name: 'Feeds aktualisieren', exact: true }).click();

  // Like & Bookmark from Home card
  await page.getByRole('button', { name: /Gefällt mir: Klimagipfel/ }).first().click();
  await expect(page.getByRole('button', { name: /Gefällt mir entfernen: Klimagipfel/ }).first()).toBeVisible();
  await page.getByRole('button', { name: /Artikel speichern: Klimagipfel/ }).first().click();
  await expect(page.getByRole('button', { name: /Lesezeichen entfernen: Klimagipfel/ }).first()).toBeVisible();

  // 3. Daily Briefing -> click article inside Briefing -> Reader opens and stays open (regression test!)
  await page.getByRole('button', { name: 'Tagesüberblick' }).click();
  const briefingDialog = page.locator('dialog.briefing-dialog[open]');
  await expect(briefingDialog).toBeVisible();
  await briefingDialog.getByRole('button', { name: /Klimagipfel beschließt/ }).first().click();
  const reader = page.getByRole('dialog', { name: /Artikel lesen/ });
  await expect(reader).toBeVisible();
  // Freie Quellen laden den Volltext seit #282 standardmäßig; kein Opt-in-Klick mehr nötig.
  await expect(reader.getByText(/vollständige erste Absatz/).first()).toBeVisible();
  // Ensure it stays open after any async popstate tick via deterministic assertion
  await expect(reader).toBeVisible();

  // 4. Reader controls: Queue, Typography (Theme & Newspaper mode), Summary dialog
  await reader.getByRole('button', { name: 'Als Nächstes lesen' }).click();
  await reader.getByRole('button', { name: /Textbild|Typografie|Schrift/ }).click();
  // Das Theme-Picker-Panel bietet seit der Reader-Überarbeitung System/Hell/Dunkel
  // (statt Sepia/Nacht/Papier). Wir durchklicken alle drei Optionen.
  await reader.getByRole('button', { name: 'Hell' }).click();
  await reader.getByRole('button', { name: 'Dunkel' }).click();
  await reader.getByRole('button', { name: 'System' }).click();
  await reader.getByRole('button', { name: /Zeitungsmodus/ }).click();
  await reader.getByRole('button', { name: /Zeitungsmodus/ }).click();
  await reader.getByRole('button', { name: 'Zusammenfassung' }).click();
  const summaryDialog = page.locator('dialog.reader-summary[open]');
  await expect(summaryDialog).toBeVisible();
  await summaryDialog.getByRole('button', { name: 'Schließen' }).click();
  await expect(summaryDialog).toBeHidden();
  await page.goBack();
  await expect(reader).toBeHidden();
  await expect(briefingDialog).toBeVisible();
  await briefingDialog.getByRole('button', { name: 'Schließen' }).click();
  await expect(briefingDialog).toBeHidden();

  // 5. Discover: Search, Keyword Radar & Mute Filter panel stays open while typing (regression test!)
  const desktopNav = page.getByRole('navigation', { name: 'Hauptnavigation' });
  await desktopNav.getByRole('button', { name: 'Entdecken', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Entdecken' })).toBeVisible();
  await page.getByRole('button', { name: 'Radar & Filter' }).click();
  const radarInput = page.getByPlaceholder(/Stichwort|Thema/i).first();
  await expect(radarInput).toBeVisible();
  await radarInput.fill('Quanten');
  await expect(radarInput).toHaveValue('Quanten');
  await radarInput.press('Enter');
  await expect(page.getByText('Quanten', { exact: true }).first()).toBeVisible();

  // Mute keyword test
  const muteInput = page.getByPlaceholder(/Stummschalten|Begriff/i).first();
  await muteInput.fill('Quantenprozessor');
  await muteInput.press('Enter');
  await expect(page.getByText('Forschungsteam präsentiert effizienten Quantenprozessor')).toHaveCount(0);
  await page.getByRole('button', { name: /Quantenprozessor/ }).click();

  // 6. Media & Clips: open clip -> open article from clip -> Reader opens & stays open (regression test!)
  await desktopNav.getByRole('button', { name: 'Video & Audio', exact: true }).click();
  const clipsRail = page.getByRole('region', { name: 'Kurze Clips' });
  const compactClip = clipsRail.getByRole('button', { name: 'Kompaktclip zur Verkehrswende' });
  await expect(compactClip).toBeVisible();
  await compactClip.click();
  const clipsDialog = page.getByRole('dialog', { name: 'Clips' });
  await expect(clipsDialog).toBeVisible();
  await clipsDialog.getByRole('button', { name: 'Artikel', exact: true }).first().click();
  await expect(clipsDialog).toBeHidden();
  await expect(reader).toBeVisible();
  await expect(reader.getByRole('heading')).toBeVisible();
  await page.goBack();
  await expect(reader).toBeHidden();

  // 7. Profile & Saved (all 6 sub-tabs)
  await desktopNav.getByRole('button', { name: 'Profil', exact: true }).click();
  await page.getByRole('button', { name: /^Gespeichert/ }).click();
  for (const tabLabel of ['Gemerkt', /^Warteschlange/, /^Zitate/, 'Likes', 'Gelesen', 'Profil']) {
    await page.getByRole('group', { name: 'Gespeichert' }).getByRole('button', { name: tabLabel }).click();
  }
  await page.getByRole('button', { name: 'Zurück' }).click();

  // 8. Profile -> Settings -> Unified Appearance & Reading, Privacy
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click();
  await page.getByRole('button', { name: 'Aussehen & Lesen', exact: true }).click();
  await page.getByRole('button', { name: 'Dunkel', exact: true }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.getByRole('button', { name: 'Hell', exact: true }).click();
  await expect(page.locator('html')).not.toHaveClass(/dark/);
  await page.getByRole('button', { name: 'Zurück' }).click();
  await page.getByRole('button', { name: 'Daten & Datenschutz', exact: true }).click();
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();

  // 9. Mobile viewport overflow audit across main tabs
  await page.setViewportSize({ width: 390, height: 844 });
  for (const navName of ['Heute', 'Entdecken', 'Video & Audio', 'Profil']) {
    const mobileNavBtn = page.getByRole('navigation', { name: 'Mobile Navigation' }).getByRole('button', { name: navName });
    await mobileNavBtn.click();
    await expect(mobileNavBtn).toHaveAttribute('aria-current', 'page');
    await expect.poll(async () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  }

  expect(errors).toEqual([]);
});

test('switches UI language from German to English and preserves BYOK keys in sessionStorage by default', async ({ page }) => {
  await setupRoutes(page);
  await page.goto('/');

  await page.getByRole('button', { name: 'Einrichtung überspringen' }).click();
  await expect(page.getByText('Klimagipfel beschließt neue Energieziele für Europa').filter({ visible: true }).first()).toBeVisible();

  // Switch language to English in Settings -> Inhalte & Sprache
  await page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name: 'Profil', exact: true }).click();
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click();
  await page.getByRole('button', { name: /^Inhalte & Sprache/ }).click();
  await page.getByRole('group', { name: 'Sprache', exact: true }).getByRole('button', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('navigation', { name: /Main navigation/i })).toBeVisible();

  // Verify BYOK API key stays in sessionStorage (not localStorage) when opt-in is off
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: /AI \(optional\)/i }).click();
  await page.getByRole('button', { name: /Connect AI provider/i }).click();
  const keyInput = page.locator('#ai-apikey');
  await expect(keyInput).toBeVisible();
  await keyInput.fill('AIzaSyTestSessionOnlyKey123');
  const storageCheck = await page.evaluate(() => ({
    inLocal: JSON.stringify(localStorage).includes('AIzaSyTestSessionOnlyKey123'),
    inSession: JSON.stringify(sessionStorage).includes('AIzaSyTestSessionOnlyKey123'),
  }));
  expect(storageCheck.inLocal).toBe(false);
  expect(storageCheck.inSession).toBe(true);
});

test('handles feed fetch failures gracefully without uncaught errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message));

  await page.route('https://**/*', route => route.abort());
  await page.route('**/api/feeds/fetch', route => route.fulfill({ status: 502, json: { error: 'Upstream unavailable' } }));

  await page.goto('/');
  await page.getByRole('button', { name: 'Einrichtung überspringen' }).click();

  await expect(page.getByRole('navigation', { name: 'Hauptnavigation' })).toBeVisible();
  expect(errors).toEqual([]);
});
