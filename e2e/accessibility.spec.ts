import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * Automated accessibility checks (axe) for the main mobile surfaces.
 * These complement — never replace — the manual screen-reader checklist in
 * docs/design/accessibility-checklist.md.
 */

async function enterMobileApp(page: Page) {
  await page.route('https://**/*', route => route.abort());
  await page.route('**/api/feeds/fetch', route =>
    route.fulfill({
      json: {
        articles: Array.from({ length: 8 }, (_, idx) => ({
          id: `a11y-art-${idx}`,
          sourceId: 'tagesschau',
          sourceName: 'Tagesschau',
          sourceShortCode: 'TS',
          sourceColor: '#0f4c81',
          title: `Meldung ${idx + 1}: Barrierefreiheit auf schmalem Bildschirm prüfen`,
          summary: 'Kurze Zusammenfassung für den Accessibility-Test.',
          paragraphs: ['Erster Absatz des Testartikels mit ausreichend Text für den Reader.'],
          link: `https://example.org/a11y/${idx}`,
          category: 'Politik',
          publishedAt: new Date(Date.now() - idx * 60_000).toISOString(),
          readingTimeMin: 2,
          keywords: ['test'],
        })),
        feedStatuses: [],
      },
    }),
  );

  await page.goto('/');
  await page.getByRole('button', { name: 'Einrichtung überspringen' }).click();
  await expect(page.getByRole('navigation', { name: 'Mobile Navigation' })).toBeVisible();
}

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  const summary = results.violations.flatMap(v => v.nodes.map(n => `${v.id}: ${n.target.join(' ')} — ${n.failureSummary?.split('\n')[0] ?? v.help}`));
  expect(summary, summary.join('\n')).toEqual([]);
}

test.describe('mobile accessibility (390px)', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('Heute (home) has no axe violations', async ({ page }) => {
    await enterMobileApp(page);
    await expectNoAxeViolations(page);
  });

  test('reader, media and settings have no axe violations', async ({ page }) => {
    await enterMobileApp(page);

    // Reader
    await page.getByText(/Meldung 1:/).first().click();
    const reader = page.getByRole('dialog', { name: /Artikel lesen/ });
    await expect(reader).toBeVisible();
    await expectNoAxeViolations(page);
    await reader.getByRole('button', { name: 'Zurück', exact: true }).first().click();
    await expect(reader).toBeHidden();

    // Medien (dock button's full accessible name is "Video & Audio")
    await page.getByRole('button', { name: 'Video & Audio' }).click();
    await expect(page.getByRole('heading', { name: 'Video & Audio' })).toBeVisible();
    // Let entry animations settle so axe does not measure a mid-transition
    // (reduced-opacity) element and report a false color-contrast violation.
    await page.waitForTimeout(600);
    await expectNoAxeViolations(page);

    // Einstellungen (via Profil)
    await page.getByRole('button', { name: 'Profil' }).click();
    await page.getByRole('button', { name: 'Einstellungen', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Einstellungen' }).first()).toBeVisible();
    await expectNoAxeViolations(page);
  });
});

test.describe('narrow + dark + large text', () => {
  test.use({ viewport: { width: 320, height: 700 }, hasTouch: true, colorScheme: 'dark' });

  test('home at 320px in dark mode with large text has no axe violations and no horizontal overflow', async ({ page }) => {
    await enterMobileApp(page);

    // Turn on the app's large-text scale and reload so the root size applies.
    await page.evaluate(() => {
      try {
        const raw = window.localStorage.getItem('opennews_preferences');
        const prefs = raw ? JSON.parse(raw) : {};
        window.localStorage.setItem('opennews_preferences', JSON.stringify({ ...prefs, textScale: 'large' }));
      } catch {
        document.documentElement.setAttribute('data-scale', 'large');
      }
    });
    await page.reload();
    await expect(page.getByRole('navigation', { name: 'Mobile Navigation' })).toBeVisible();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `horizontal overflow ${overflow}px at 320px with large text`).toBeLessThanOrEqual(1);

    await expectNoAxeViolations(page);
  });
});
