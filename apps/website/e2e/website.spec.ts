import { expect, test } from '@playwright/test';

for (const width of [320, 768, 1440]) {
  test(`Landing Page passt bei ${width} Pixeln ohne horizontales Scrollen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}

test('Darstellung wird über den Umschalter gewechselt und gemerkt', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
  expect(await theme()).toBe('light');
  await page.getByRole('button', { name: 'Darstellung wechseln' }).click();
  expect(await theme()).toBe('dark');
  expect(await page.evaluate(() => localStorage.getItem('opennews-theme'))).toBe('dark');
  await page.reload();
  expect(await theme()).toBe('dark');
  await page.getByRole('button', { name: 'Darstellung wechseln' }).click();
  expect(await theme()).toBe('light');
});

test('Showcase-Tabs, Geräte-Umschalter und Feed-Modi reagieren', async ({ page }) => {
  await page.goto('/');
  // Feed-Modi zuerst: Die Buttons liegen im Panel „Heute" und sind nur
  // sichtbar, solange der Standard-Tab und die Desktop-Ansicht aktiv sind.
  await page.locator('.feed-mode-btn[data-feed-mode="neueste"]').click();
  await expect(page.locator('#lead-title')).toContainText('Live-Ticker Europa');

  await page.locator('.showcase-tab', { hasText: 'Entdecken' }).click();
  await expect(page.locator('.showcase-tab', { hasText: 'Entdecken' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#panel-entdecken')).toHaveClass(/active/);
  await expect(page.locator('#panel-heute')).not.toHaveClass(/active/);

  await page.locator('.device-btn[data-device="mobile"]').click();
  await expect(page.locator('#stage-window')).toBeHidden();
  await expect(page.locator('#stage-mobile')).toBeVisible();
  await expect(page.locator('.device-btn[data-device="mobile"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#mobile-view-heading')).toHaveText('Entdecken');
});

test('Quellen-Mix Playground zählt aktiv Quellen und füllt den Feed', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#mix-count-label')).toHaveText('3 Quellen aktiv');
  await expect(page.locator('#source-mix-feed .feed-item-anim')).toHaveCount(3);
  await page.locator('.mix-pill[data-source="br24"]').click();
  await expect(page.locator('.mix-pill[data-source="br24"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#mix-count-label')).toHaveText('4 Quellen aktiv');
  await expect(page.locator('#source-mix-feed .feed-item-anim')).toHaveCount(4);
  await page.locator('.mix-pill[data-source="br24"]').click();
  await expect(page.locator('#mix-count-label')).toHaveText('3 Quellen aktiv');
});

test('FAQ-Akkordeon öffnet und schließt per Klick', async ({ page }) => {
  await page.goto('/');
  const first = page.locator('.faq-item').first();
  await expect(first).toHaveAttribute('data-open', 'true');
  const second = page.locator('.faq-item').nth(1);
  await expect(second).toHaveAttribute('data-open', 'false');
  await second.locator('.faq-trigger').click();
  await expect(second).toHaveAttribute('data-open', 'true');
  await expect(second.locator('.faq-trigger')).toHaveAttribute('aria-expanded', 'true');
  await second.locator('.faq-trigger').click();
  await expect(second).toHaveAttribute('data-open', 'false');
});

test('PWA-Tabs und Kopieren-Toast reagieren', async ({ page }) => {
  await page.goto('/');
  await page.locator('.pwa-tab[data-pwa="android"]').click();
  await expect(page.locator('#pwa-guide-text')).toContainText('Android');
  await page.locator('#copy-repo-btn').click();
  await expect(page.locator('#toast')).toContainText(/GitHub-Link kopiert|github\.com/);
});

test('Reduzierte Bewegung stoppt Animationen und 3D-Bühne', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.reveal').first()).toHaveCSS('opacity', '1');
  expect(await page.locator('#stage-window').evaluate((el) => (el as HTMLElement).style.transform)).toBe('');
});

test('Inhalte rendern auch ohne JavaScript statisch', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto('http://127.0.0.1:4321/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText('Was unterscheidet OpenNews von anderen Nachrichten-Apps?')).toBeVisible();
  await page.close();
});

test('Neue Seiten (#281) sind eigene Seiten mit Inhalt, englische Seiten inklusive', async ({ page }) => {
  await page.goto('/features/');
  await expect(page.getByRole('heading', { level: 1, name: 'Funktionen' })).toBeVisible();
  await page.goto('/privatsphaere/');
  await expect(page.getByRole('heading', { level: 1, name: 'Privatsphäre' })).toBeVisible();
  await page.goto('/faq/');
  await expect(page.getByRole('heading', { level: 1, name: 'Häufige Fragen' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 3, name: 'Kostet OpenNews etwas oder brauche ich ein Konto?' })).toBeVisible();
  await page.goto('/changelog/');
  await expect(page.getByText(/Version 0\.3\.2/)).toBeVisible();
  const feedText = await page.evaluate(async () => (await fetch('/changelog.xml')).text());
  expect(feedText).toContain('<feed');
  expect(feedText).toContain('Version 0.3.2');
  await page.goto('/en/');
  await expect(page.getByRole('heading', { level: 1, name: 'Your news. Your sources. Your overview.' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('en');
  await page.goto('/en/features/');
  await expect(page.getByRole('heading', { level: 1, name: 'OpenNews features' })).toBeVisible();
});

test('Rechtliche Seiten bleiben eigene Seiten mit Skip-Link und Theme-Auswahl', async ({ page }) => {
  await page.goto('/');
  const footer = page.getByRole('navigation', { name: 'Footer-Links' });
  for (const [label, path] of [['Kontakt', 'kontakt'], ['Datenschutz', 'datenschutz'], ['Impressum', 'impressum']]) {
    await footer.getByRole('link', { name: label, exact: true }).click();
    expect(new URL(page.url()).pathname).toBe(`/${path}/`);
    await expect(page.getByRole('heading', { level: 1, name: label })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Zum Inhalt springen' })).toBeAttached();
    await expect(page.locator('main#inhalt')).toBeAttached();
    await page.goBack();
  }
});