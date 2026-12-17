import { expect, test } from '@playwright/test';
import { productData } from '../src/content/productData.ts';

for (const path of ['/', '/en/']) {
  for (const width of [320, 390, 768, 1440]) {
    test(`${path} passt bei ${width} Pixeln ohne horizontales Scrollen`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    });
  }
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

test('Produkt-Tour Tabs, CSS-Feed-Modi, PWA-Anleitung und geladene Bilder funktionieren', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');

  // Verify every visible image across the page actually loads (including lazy-loaded below-fold images)
  const imgCount = await page.locator('img').count();
  for (let i = 0; i < imgCount; i++) {
    const img = page.locator('img').nth(i);
    if (await img.isVisible()) {
      await img.scrollIntoViewIfNeeded();
      await expect
        .poll(async () => img.evaluate((el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0))
        .toBe(true);
    }
  }

  // Sticky product tour tab switching
  const discoverTab = page.locator('[data-tour-tab="2"]');
  await discoverTab.click();
  await expect(discoverTab).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#tour-step-counter')).toHaveText('03 / 04');
  await expect(page.locator('[data-tour-panel="2"]')).toHaveClass(/is-active/);

  // Zero-JS CSS radio feed mode switcher
  await page.locator('label[for="feed-mode-de-neueste"]').click();
  await expect(page.locator('.feed-shot-neueste').first()).toBeVisible();
  await expect(page.locator('.feed-shot-heute').first()).toBeHidden();

  // Zero-JS CSS PWA guide switcher
  await page.locator('label[for="pwa-guide-de-android"]').click();
  await expect(page.locator('.pwa-panel-android')).toBeVisible();

  // Copy GitHub repo toast
  await page.locator('#copy-repo-btn').click();
  await expect(page.locator('#toast')).toContainText(/GitHub-Link kopiert|github\.com/);
});

test('Native <details>-FAQ öffnet und schließt per Klick und Tastatur', async ({ page }) => {
  await page.goto('/');
  const first = page.locator('details.faq-item').first();
  await expect(first).toHaveAttribute('open', '');
  const second = page.locator('details.faq-item').nth(1);
  await expect(second).not.toHaveAttribute('open', '');
  await second.locator('summary.faq-trigger').click();
  await expect(second).toHaveAttribute('open', '');
  await second.locator('summary.faq-trigger').press('Enter');
  await expect(second).not.toHaveAttribute('open', '');
});

test('Reduzierte Bewegung blendet alle Bereiche direkt ein und deaktiviert Parallax', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.scroll-reveal').first()).toHaveCSS('opacity', '1');
  expect(
    await page.locator('#hero-phone-parallax').evaluate((el) => (el as HTMLElement).style.transform),
  ).toBe('');
});

test('Alle Inhalte, Screenshots, Feed-Umschalter und FAQ funktionieren auch ohne JavaScript', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('http://127.0.0.1:4321/');

  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('.tour-inline-shot img').first()).toBeVisible();
  await expect(page.locator('.scroll-reveal').first()).toHaveCSS('opacity', '1');

  // CSS-only feed-mode radio still works without JS
  await page.locator('label[for="feed-mode-de-fuer-dich"]').click();
  await expect(page.locator('.feed-shot-fuer-dich').first()).toBeVisible();

  // Native <details> FAQ opens without JS
  const secondFaq = page.locator('details.faq-item').nth(1);
  await secondFaq.locator('summary').click();
  await expect(secondFaq).toHaveAttribute('open', '');

  await page.close();
});

test('Unterseiten, englische Produktseite und Atom-Feed liefern aktuelle Daten', async ({ page }) => {
  await page.goto('/features/');
  await expect(page.getByRole('heading', { level: 1, name: 'Funktionen' })).toBeVisible();

  await page.goto('/privatsphaere/');
  await expect(page.getByRole('heading', { level: 1, name: 'Privatsphäre' })).toBeVisible();

  await page.goto('/faq/');
  await expect(page.getByRole('heading', { level: 1, name: 'Häufige Fragen' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 3, name: 'Kostet OpenNews etwas oder brauche ich ein Konto?' })).toBeVisible();

  await page.goto('/changelog/');
  await expect(page.getByText(new RegExp(`Version ${productData.version.replaceAll('.', '\\.')}`))).toBeVisible();

  const feedText = await page.evaluate(async () => (await fetch('/changelog.xml')).text());
  expect(feedText).toContain('<feed');
  expect(feedText).toContain(`Version ${productData.version}`);

  await page.goto('/en/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Your news.');
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('en');

  await page.goto('/en/features/');
  await expect(page.getByRole('heading', { level: 1, name: 'OpenNews features' })).toBeVisible();
});

test('Rechtliche Seiten bleiben eigene Seiten mit Skip-Link und Theme-Auswahl', async ({ page }) => {
  await page.goto('/');
  const footer = page.getByRole('navigation', { name: 'Footer-Links' });
  for (const [label, path] of [
    ['Kontakt', 'kontakt'],
    ['Datenschutz', 'datenschutz'],
    ['Impressum', 'impressum'],
  ]) {
    await footer.getByRole('link', { name: label, exact: true }).click();
    expect(new URL(page.url()).pathname).toBe(`/${path}/`);
    await expect(page.getByRole('heading', { level: 1, name: label })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Zum Inhalt springen' })).toBeAttached();
    await expect(page.locator('main#inhalt')).toBeAttached();
    await page.goBack();
  }
});