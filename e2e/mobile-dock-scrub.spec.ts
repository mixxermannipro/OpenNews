import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

async function enterMobileApp(page: Page) {
  await page.route('https://**/*', route => route.abort());
  await page.route('**/api/feeds/fetch', route =>
    route.fulfill({
      json: {
        articles: Array.from({ length: 16 }, (_, idx) => ({
          id: `dock-art-${idx}`,
          sourceId: 'tagesschau',
          sourceName: 'Tagesschau',
          sourceShortCode: 'TS',
          sourceColor: '#0f4c81',
          title: `Meldung ${idx + 1}: Mobiles Dock testen`,
          summary: 'Kurze Zusammenfassung für den Scroll- und Navigations-Test auf schmalem Bildschirm.',
          paragraphs: ['Kurze Zusammenfassung für den Scroll- und Navigations-Test.'],
          link: `https://example.org/dock/${idx}`,
          category: 'Politik',
          publishedAt: new Date(Date.now() - idx * 60_000).toISOString(),
          readingTimeMin: 2,
          keywords: ['dock', 'test'],
        })),
        feedStatuses: [],
      },
    }),
  );

  await page.goto('/');
  await page.getByRole('button', { name: 'Einrichtung überspringen' }).click();
  await page.getByRole('button', { name: /^DACH Kompakt/ }).click();
  await expect(page.getByRole('navigation', { name: 'Mobile Navigation' })).toBeVisible();
}

async function getDockRect(page: Page) {
  const dock = page.locator('.mobile-navigation .liquid-glass-dock');
  const box = await dock.boundingBox();
  if (!box) throw new Error('Mobile dock bounding box unavailable');
  return { dock, box };
}

async function dispatchDockPointer(
  page: Page,
  type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel',
  clientX: number,
  clientY: number,
  pointerId = 1,
) {
  await page.locator('.mobile-navigation .liquid-glass-dock').evaluate(
    (el, payload) => {
      el.dispatchEvent(
        new PointerEvent(payload.type, {
          bubbles: true,
          cancelable: true,
          pointerId: payload.pointerId,
          pointerType: 'touch',
          isPrimary: true,
          button: 0,
          buttons: payload.type === 'pointerup' || payload.type === 'pointercancel' ? 0 : 1,
          clientX: payload.clientX,
          clientY: payload.clientY,
        }),
      );
    },
    { type, clientX, clientY, pointerId },
  );
}

test('mobile dock supports tap, continuous scrub from tab 1 to tab 3, cancel restore, keyboard nav, reduced motion and scroll lock', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });

  await enterMobileApp(page);

  const nav = page.getByRole('navigation', { name: 'Mobile Navigation' });
  const tabHeute = nav.getByRole('button', { name: 'Heute' });
  const tabEntdecken = nav.getByRole('button', { name: 'Entdecken' });
  const tabMedien = nav.getByRole('button', { name: 'Video & Audio' });
  const { dock, box } = await getDockRect(page);
  const slotCenterX = (idx: number) => box.x + 5 + ((box.width - 10) / 4) * (idx + 0.5);
  const centerY = box.y + box.height / 2;

  // 1. Tap switches tab cleanly and updates --dock-x
  await tabEntdecken.click();
  await expect(tabEntdecken).toHaveAttribute('aria-current', 'page');
  await expect.poll(() => dock.evaluate(el => (el as HTMLElement).style.getPropertyValue('--dock-x'))).toBe('1');

  // Return to Tab 1 (Heute)
  await tabHeute.click();
  await expect(tabHeute).toHaveAttribute('aria-current', 'page');

  // 2. Scrubbing from Tab 1 (Heute) across Tab 2 to Tab 3 (Video & Audio) activates Tab 3
  await dispatchDockPointer(page, 'pointerdown', slotCenterX(0), centerY);
  await expect(nav).toHaveAttribute('data-scrubbing', 'true');
  await expect(dock).toHaveAttribute('data-pressed', 'true');

  // Mid-drag across Tab 2 updates continuous pill position and keeps dock visible even if scrolled
  await dispatchDockPointer(page, 'pointermove', slotCenterX(1), centerY);
  await expect(dock).toHaveAttribute('data-dragging', 'true');
  const midDockX = await dock.evaluate(el => Number((el as HTMLElement).style.getPropertyValue('--dock-x')));
  expect(midDockX).toBeGreaterThan(0.5);
  expect(midDockX).toBeLessThan(1.5);

  // Scrolling while scrubbing must NOT hide the dock
  await page.evaluate(() => window.scrollTo(0, 400));
  await expect(nav).toHaveAttribute('data-scroll-hidden', 'false');

  await dispatchDockPointer(page, 'pointermove', slotCenterX(2), centerY);
  await dispatchDockPointer(page, 'pointerup', slotCenterX(2), centerY);
  await expect(nav).toHaveAttribute('data-scrubbing', 'false');
  await expect(tabMedien).toHaveAttribute('aria-current', 'page');

  // Return to Tab 1 for cancellation tests
  await tabHeute.click();
  await expect(tabHeute).toHaveAttribute('aria-current', 'page');

  // 3a. Dragging far above the dock cancels the gesture and restores Tab 1
  await dispatchDockPointer(page, 'pointerdown', slotCenterX(0), centerY, 2);
  await dispatchDockPointer(page, 'pointermove', slotCenterX(2), centerY, 2);
  await dispatchDockPointer(page, 'pointermove', slotCenterX(2), box.y - 140, 2);
  await dispatchDockPointer(page, 'pointerup', slotCenterX(2), box.y - 140, 2);
  await expect(tabHeute).toHaveAttribute('aria-current', 'page');
  await expect.poll(() => dock.evaluate(el => (el as HTMLElement).style.getPropertyValue('--dock-x'))).toBe('0');

  // 3b. Firing pointercancel restores Tab 1
  await dispatchDockPointer(page, 'pointerdown', slotCenterX(0), centerY, 3);
  await dispatchDockPointer(page, 'pointermove', slotCenterX(1), centerY, 3);
  await dispatchDockPointer(page, 'pointercancel', slotCenterX(1), centerY, 3);
  await expect(tabHeute).toHaveAttribute('aria-current', 'page');
  await expect(nav).toHaveAttribute('data-scrubbing', 'false');

  // 4. Keyboard navigation continues working seamlessly
  await tabHeute.focus();
  await page.keyboard.press('Tab');
  await expect(tabEntdecken).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(tabEntdecken).toHaveAttribute('aria-current', 'page');

  // 5. Reduced motion disables scaling and spring transition
  await page.evaluate(() => document.documentElement.setAttribute('data-motion', 'reduced'));
  const reducedStyle = await dock.evaluate(el => {
    const selection = el.querySelector('.dock-selection') as HTMLElement;
    const dockStyle = getComputedStyle(el);
    const selStyle = getComputedStyle(selection);
    return {
      pressScale: dockStyle.getPropertyValue('--dock-press-scale').trim(),
      transitionProperty: selStyle.transitionProperty,
    };
  });
  expect(reducedStyle.pressScale).toBe('1');
  expect(reducedStyle.transitionProperty).toBe('none');

  expect(errors).toEqual([]);
});
