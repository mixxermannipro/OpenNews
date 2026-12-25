import { expect, test, type Page } from '@playwright/test';
import type { NewsArticle, NewsSource } from '../src/types/news';
import { DEFAULT_PREFERENCES } from '../src/lib/storage/preferences';

const title = 'Testmeldung aus dem lokalen Testfeed';

test.beforeEach(async ({ page }) => {
  await page.route('https://**/*', route => route.abort());
  await page.route('**/api/feeds/fetch', async route => {
    const { feeds } = route.request().postDataJSON() as { feeds: NewsSource[] };
    const articles: NewsArticle[] = feeds.slice(0, 1).map(source => ({
      id: 'fixture-' + source.id,
      sourceId: source.id,
      sourceName: source.name,
      sourceShortCode: source.shortCode,
      sourceColor: source.accentColor,
      title,
      summary: 'Dieser Beitrag stammt aus einem simulierten Feed.',
      paragraphs: ['Dieser Beitrag stammt aus einem simulierten Feed.'],
      link: 'https://example.org/news/' + source.id,
      category: source.category,
      publishedAt: new Date(Date.now() - 60_000).toISOString(),
      readingTimeMin: 1,
      keywords: ['testfeed'],
    }));
    await route.fulfill({ json: { articles, feedStatuses: [] } });
  });
  await page.route('**/api/article/extract?**', route => route.fulfill({
    json: { paragraphs: ['Dieser Volltext stammt ausschließlich aus dem Browsertest.'] },
  }));
  await page.goto('/');
});

async function enterApp(page: Page) {
  // "Einrichtung überspringen" schließt das Onboarding ab und abonniert automatisch
  // die empfohlenen Quellen der erkannten Region (de-DE => DACH). Es gibt keinen
  // separaten Starter-Pack-Schritt mehr, daher wird hier kein Pack mehr angeklickt.
  await page.getByRole('button', { name: 'Einrichtung überspringen' }).click();
}
async function openSources(page: Page) {
  await page.getByRole('button', { name: 'Profil', exact: true }).click();
  await page.getByRole('button', { name: /^Quellen \d+$/ }).click();
  await page.getByRole('button', { name: 'Eigene Quelle', exact: true }).click();
}

test('skips onboarding and displays a feed article', async ({ page }) => {
  await enterApp(page);
  await expect(page.getByText(title, { exact: true }).filter({ visible: true }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByText(title, { exact: true }).filter({ visible: true }).first()).toBeVisible();
});

test('refreshes stale feeds on reconnect or resume while keeping pull-to-refresh working', async ({ page }) => {
  await page.route('**/api/feeds/fetch', route => route.fulfill({ status: 429 }));
  await page.clock.install();
  await page.reload();
  await enterApp(page);
  await expect(page.getByText(/Der Server erhält zu viele Anfragen/)).toBeVisible();

  const onlineRequest = page.waitForRequest('**/api/feeds/fetch');
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await onlineRequest;
  await expect(page.getByText(/Der Server erhält zu viele Anfragen/)).toBeVisible();

  const resumeRequest = page.waitForRequest('**/api/feeds/fetch');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await resumeRequest;
  await expect(page.getByText(/Der Server erhält zu viele Anfragen/)).toBeVisible();

  const requests: string[] = [];
  page.on('request', request => {
    if (request.url().endsWith('/api/feeds/fetch')) requests.push(request.url());
  });
  await page.clock.fastForward(5 * 60_000);
  await page.evaluate(() => new Promise<void>(resolve => window.setTimeout(resolve, 0)));
  expect(requests).toHaveLength(0);

  const tabs = page.getByRole('group', { name: 'Ansicht der Startseite' });
  const feed = page.getByRole('region', { name: 'Startseite Nachrichten' });
  for (const tab of ['Heute', 'Für dich', 'Neueste']) {
    await tabs.getByRole('button', { name: tab, exact: true }).click();
    await page.evaluate(() => window.scrollTo(0, 0));
    const request = page.waitForRequest('**/api/feeds/fetch');
    await feed.evaluate(element => {
      const touch = (clientY: number) => new Touch({ identifier: 1, target: element, clientX: 100, clientY });
      element.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [touch(100)] }));
      element.dispatchEvent(new TouchEvent('touchmove', { bubbles: true, touches: [touch(230)] }));
    });
    const indicator = feed.locator('.pull-indicator');
    await expect(indicator).toHaveAttribute('data-ready', '');
    await feed.dispatchEvent('touchend');
    await expect(indicator).not.toHaveAttribute('data-pulling');
    await request;
    await expect(page.getByText(/Der Server erhält zu viele Anfragen/)).toBeVisible();
  }
});

test('opens a reader and saves the article', async ({ page }) => {
  await enterApp(page);
  await page.getByText(title, { exact: true }).filter({ visible: true }).first().click();
  const reader = page.getByRole('dialog', { name: /Artikel lesen/ });
  await expect(reader).toBeVisible();
  await reader.getByRole('button', { name: 'Artikel speichern' }).click();
  await expect(reader.getByRole('button', { name: 'Lesezeichen entfernen' })).toBeVisible();
  const scrollPosition = await page.evaluate(() => window.scrollY);
  await page.evaluate(() => {
    const now = Date.now;
    const twoDaysLater = now() + 2 * 24 * 60 * 60_000;
    Date.now = () => twoDaysLater;
    document.dispatchEvent(new Event('visibilitychange'));
    Date.now = now;
  });
  await page.goBack();
  await expect(reader).toBeHidden();
  await expect(page.getByText(title, { exact: true }).filter({ visible: true }).first()).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollPosition);
});

test('subscribes to a custom feed', async ({ page }) => {
  await enterApp(page);
  await openSources(page);
  await page.getByLabel(/^Name \(z\. B\./).fill('Eigene Testquelle');
  await page.getByLabel('Feed URL').fill('https://example.org/rss.xml');
  await page.getByRole('button', { name: 'Hinzufügen' }).click();
  await expect(page.getByRole('button', { name: 'Eigene Testquelle: Aktiv' })).toBeVisible();
});

test('imports a feed from OPML', async ({ page }) => {
  await enterApp(page);
  await openSources(page);
  await page.locator('input[type=file]').setInputFiles({
    name: 'quellen.opml',
    mimeType: 'application/xml',
    buffer: Buffer.from('<opml version="2.0"><body><outline text="OPML Testquelle" type="rss" xmlUrl="https://example.org/import.xml"/></body></opml>'),
  });
  await expect(page.getByRole('button', { name: 'OPML Testquelle: Aktiv' })).toBeVisible();
});

test('opens portrait clips full-screen, keeps the sound choice and closes the player', async ({ page }) => {
  await page.route('https://example.org/clips/*.webm', route =>
    route.fulfill({ path: 'e2e/fixtures/portrait.webm', contentType: 'video/webm' }));
  await page.route('**/api/feeds/fetch', route => {
    const { feeds } = route.request().postDataJSON() as { feeds: NewsSource[] };
    const source = feeds[0];
    const articles: NewsArticle[] = [1, 2, 3].map(index => ({
      id: 'clip-' + index,
      sourceId: source.id,
      sourceName: source.name,
      sourceShortCode: source.shortCode,
      sourceColor: source.accentColor,
      title: 'Testclip ' + index,
      summary: '',
      paragraphs: [],
      link: 'https://example.org/clips/' + index,
      category: source.category,
      publishedAt: new Date(Date.now() - 60_000 * index).toISOString(),
      readingTimeMin: 1,
      keywords: [],
      media: [index === 3
        ? { type: 'youtube', url: 'https://www.youtube-nocookie.com/embed/abcdefghijk', portrait: true }
        : { type: 'video', url: 'https://example.org/clips/' + index + '.webm', portrait: true }],
    }));
    return route.fulfill({ json: { articles, feedStatuses: [] } });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await enterApp(page);
  await page.getByRole('button', { name: 'Video & Audio' }).click();
  const clipsRail = page.getByRole('region', { name: 'Kurze Clips' });
  await clipsRail.getByRole('button', { name: 'Testclip 1', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Clips' });
  await expect(dialog).toBeVisible();
  expect(await dialog.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 });

  const player = dialog.locator('video');
  const playingClip = dialog.getByRole('listitem').filter({ has: page.locator('video') });
  await expect(player).toHaveAttribute('src', /1\.webm$/);
  await expect(player).toHaveJSProperty('muted', false);
  await playingClip.getByRole('button', { name: 'Ton aus' }).and(page.locator('[aria-pressed]')).click();
  await expect(player).toHaveJSProperty('muted', true);
  const clips = dialog.getByRole('list', { name: 'Clips' });
  await clips.evaluate(element => element.scrollTo(0, element.clientHeight));
  await expect(player).toHaveAttribute('src', /2\.webm$/);
  await expect(player).toHaveJSProperty('muted', true);
  await playingClip.getByRole('button', { name: 'Ton an' }).and(page.locator('[aria-pressed]')).click();
  await clips.evaluate(element => element.scrollTo(0, 2 * element.clientHeight));
  const youtube = dialog.locator('iframe');
  await expect(youtube).toHaveAttribute('src', /autoplay=1/);
  await expect(youtube).toHaveAttribute('src', /mute=1/);
  await expect(youtube).toHaveAttribute('src', /enablejsapi=1/);
  expect((await youtube.boundingBox())!.height).toBeGreaterThan(844 * 0.68);
  await page.setViewportSize({ width: 844, height: 400 });
  await clips.evaluate(element => element.scrollTo(0, 2 * element.clientHeight));
  await expect.poll(async () => {
    const bounds = await youtube.boundingBox();
    return bounds ? Math.min(bounds.width, bounds.height) : 0;
  }).toBeGreaterThanOrEqual(200);
  await dialog.getByRole('button', { name: 'Schließen' }).click();
  await expect(dialog).toBeHidden();
  await expect(dialog.locator('video, iframe')).toHaveCount(0);
});

test('reads a saved article offline', async ({ page, context }) => {
  await enterApp(page);
  await page.getByText(title, { exact: true }).filter({ visible: true }).first().click();
  const reader = page.getByRole('dialog', { name: /Artikel lesen/ });
  // Freie Quellen laden den Volltext seit #282 standardmäßig; die Zusammenfassung
  // wird dadurch direkt durch den Volltext ersetzt. Der Artikel wird über die
  // Überschrift verifiziert, der Inhalt über den automatisch geladenen Volltext.
  await expect(reader.getByRole('heading', { level: 1, name: title })).toBeVisible();
  await expect(reader.getByText(/Volltext stammt/).first()).toBeVisible();
  await reader.getByRole('button', { name: 'Offline speichern' }).click();
  await expect(reader.getByText('Text offline verfügbar.')).toBeVisible();
  await page.goBack();
  await expect(reader).toBeHidden();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.reload();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Profil', exact: true }).click();
  await page.getByRole('button', { name: /^Gespeichert \d+$/ }).click();
  await page.getByText(title, { exact: true }).filter({ visible: true }).first().click();
  await expect(reader.getByText(/Volltext stammt/).first()).toBeVisible();
});

test('generates an audio briefing on demand and starts speech', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('opennews_ai_config', JSON.stringify({
      provider: 'google', model: 'gemini-flash-latest', apiKey: 'local-test-fixture', autoSummarize: false,
    }));
    let paused = false;
    Object.defineProperties(window.speechSynthesis, {
      speak: {
        value: (utterance: SpeechSynthesisUtterance) => {
          if (!paused) document.documentElement.dataset.spokenBriefing = utterance.text;
        },
      },
      paused: { get: () => paused },
      cancel: { value: () => { delete document.documentElement.dataset.spokenBriefing; } },
      pause: { value: () => { paused = true; } },
      resume: { value: () => { paused = false; } },
    });
  });
  let briefingText = '';
  await page.route('**/api/ai/proxy', route => {
    const { prompt } = route.request().postDataJSON() as { prompt: string };
    const data = JSON.parse(prompt.split('\n').find(line => line.startsWith('{'))!) as { articles: Array<{ source: string }> };
    briefingText = `Guten Morgen. Laut ${data.articles[0].source} erscheint heute eine Testmeldung.`;
    return route.fulfill({ json: { text: JSON.stringify({ text: briefingText }) } });
  });
  await page.reload();
  await enterApp(page);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.evaluate(() => { document.documentElement.style.fontSize = '125%'; });
  const tabs = page.getByRole('group', { name: 'Ansicht der Startseite' });
  const trigger = page.getByRole('button', { name: 'Tagesüberblick', exact: true });
  for (const tab of ['Heute', 'Für dich', 'Neueste']) {
    await tabs.getByRole('button', { name: tab, exact: true }).click();
    await expect(trigger).toBeVisible();
  }
  const tabBar = page.locator('[aria-label="Ansicht der Startseite"]');
  const position = await tabBar.boundingBox();
  await trigger.click();
  const briefing = page.getByRole('dialog').filter({ has: page.locator('#briefing-title') });
  await expect(briefing).toBeVisible();
  expect(await tabBar.boundingBox()).toEqual(position);
  await briefing.getByRole('button', { name: 'Mit KI vertiefen' }).click();
  await expect.poll(() => briefingText).not.toBe('');
  await expect(briefing.getByText(briefingText, { exact: true })).toBeVisible();
  await briefing.getByRole('button', { name: 'Tagesüberblick anhören' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-spoken-briefing', briefingText);
  await briefing.getByRole('button', { name: 'Wiedergabe pausieren' }).click();
  await expect(briefing.getByRole('status')).toHaveText('Wiedergabe pausieren');
  await briefing.getByRole('button', { name: 'Wiedergabe fortsetzen' }).click();
  await expect(briefing.getByRole('status')).toHaveText('Tagesüberblick');
  await briefing.getByRole('button', { name: 'Wiedergabe pausieren' }).click();
  await briefing.getByRole('button', { name: 'Wiedergabe stoppen' }).click();
  await briefing.getByRole('button', { name: 'Tagesüberblick anhören' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-spoken-briefing', briefingText);
  await page.keyboard.press('Escape');
  await expect(briefing).toBeHidden();
  await expect(trigger).toBeFocused();
  const miniBriefing = page.getByRole('complementary', { name: 'Tagesüberblick' });
  await expect(miniBriefing).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-spoken-briefing', briefingText);
  await miniBriefing.getByRole('button', { name: 'Wiedergabe stoppen' }).click();
  await expect(page.locator('html')).not.toHaveAttribute('data-spoken-briefing');
  await expect(miniBriefing).toBeHidden();
});

test('migrates old reading history and preserves it across restarts', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL });
  try {
    const page = await context.newPage();
    await page.goto('/api/health');
    const legacy = [{ id: 'legacy-article', title: 'Migrationstest' }];
    await page.evaluate(value => localStorage.setItem('opennews_read_articles', JSON.stringify(value)), legacy);
    await page.goto('/');
    await expect.poll(() => page.evaluate(() => localStorage.getItem('opennews_read_articles'))).toBeNull();
    await page.reload();
    const history = await page.evaluate(() => new Promise<unknown>((resolve, reject) => {
      const open = indexedDB.open('opennews', 1);
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const request = open.result.transaction('articles').objectStore('articles').get('opennews_read_articles');
        request.onsuccess = () => { resolve(request.result); open.result.close(); };
        request.onerror = () => reject(request.error);
      };
    }));
    expect(history).toEqual(legacy);
  } finally {
    await context.close();
  }
});

test('keeps home tabs usable with large text on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 820 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.evaluate(preferences => localStorage.setItem('opennews_preferences', JSON.stringify(preferences)), { ...DEFAULT_PREFERENCES, textScale: 'large' });
  await page.reload();
  await enterApp(page);
  const tabs = page.getByRole('group', { name: 'Ansicht der Startseite' });
  const initialHeight = (await tabs.boundingBox())?.height;
  for (const name of ['Heute', 'Für dich', 'Neueste']) {
    const button = tabs.getByRole('button', { name, exact: true });
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    expect((await tabs.boundingBox())?.height).toBe(initialHeight);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  }
});

test('shows a rate limit banner and marks the affected feeds as temporarily unreachable', async ({ page }) => {
  await page.route('**/api/feeds/fetch', route => route.fulfill({ status: 429 }));
  await page.reload();
  await enterApp(page);
  await expect(page.getByText('Der Server erhält zu viele Anfragen.', { exact: false })).toBeVisible();
  // The batch that hit the limit is recorded as rate-limited (so the sources
  // list can say "temporarily unreachable" instead of silently pretending
  // the feeds are healthy); remaining batches are not attempted.
  const health = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('opennews_feed_health') ?? '{}')) as Array<{ ok: boolean; lastErrorKind?: string }>);
  expect(health.length).toBeGreaterThan(0);
  expect(health.every(entry => entry.ok === false && entry.lastErrorKind === 'rate-limited')).toBe(true);
});

test('moves between home sections while respecting both reduced-motion settings', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await enterApp(page);
  const home = page.getByRole('region', { name: 'Startseite Nachrichten' });
  const duration = () => home.evaluate(element => Number.parseFloat(getComputedStyle(element).animationDuration));
  await expect.poll(duration).toBeGreaterThan(0.1);
  const tabs = page.getByRole('group', { name: 'Ansicht der Startseite' });
  const selection = tabs.locator('.tab-selection');
  const initialPosition = (await selection.boundingBox())!.x;
  await tabs.getByRole('button', { name: 'Für dich', exact: true }).click();
  await expect.poll(async () => (await selection.boundingBox())!.x).toBeGreaterThan(initialPosition + 90);
  await tabs.getByRole('button', { name: 'Heute', exact: true }).click();
  await expect.poll(async () => (await selection.boundingBox())!.x).toBeCloseTo(initialPosition, 0);
  const briefingEntry = page.getByRole('button', { name: 'Tagesüberblick', exact: true });
  await briefingEntry.click();
  const briefing = page.getByRole('dialog').filter({ has: page.locator('#briefing-title') });
  await expect(briefing).toBeVisible();
  await briefing.getByRole('button', { name: 'Schließen' }).click();
  await expect(briefing).toBeHidden();
  await expect(briefingEntry).toBeFocused();

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(duration).toBeLessThan(0.001);

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.getByRole('button', { name: 'Profil', exact: true }).click();
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click();
  await page.getByRole('button', { name: 'Aussehen & Lesen', exact: true }).click();
  await page.getByLabel('Animationen').selectOption('reduced');
  const dock = page.getByRole('navigation', { name: 'Mobile Navigation' });
  await dock.getByRole('button', { name: 'Heute', exact: true }).click();
  await expect.poll(duration).toBeLessThan(0.001);
  await expect.poll(() => selection.evaluate(element => Number.parseFloat(getComputedStyle(element).transitionDuration)))
    .toBeLessThan(0.001);
  await tabs.getByRole('button', { name: 'Neueste', exact: true }).click();
  await expect(tabs.getByRole('button', { name: 'Neueste', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Tagesüberblick', exact: true }).click();
  const reducedBriefing = page.getByRole('dialog').filter({ has: page.locator('#briefing-title') });
  await expect(reducedBriefing).toBeVisible();
  const dialogDuration = await reducedBriefing.evaluate(dialog =>
    Number.parseFloat(getComputedStyle(dialog).animationDuration),
  );
  expect(dialogDuration).toBeLessThan(0.001);
  await reducedBriefing.getByRole('button', { name: 'Schließen' }).click();
  await expect(reducedBriefing).toBeHidden();
  await dock.getByRole('button', { name: 'Video & Audio' }).click();
  await page.getByRole('button', { name: 'Clips', exact: true }).click();
  await expect(page.getByText('Noch keine Kurz-Clips verfügbar')).toBeVisible();
});

test('keeps notification and personalization settings in their own groups on the web', async ({ page }) => {
  await enterApp(page);
  await page.getByRole('button', { name: 'Profil', exact: true }).click();
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click();
  await page.getByRole('button', { name: 'Benachrichtigungen', exact: true }).click();
  await expect(page.getByText('Im Browser erscheinen Hinweise nur beim Aktualisieren in der geöffneten App.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Algorithmus zurücksetzen' })).toHaveCount(0);
  const notifications = page.getByRole('switch', { name: 'Benachrichtigungen umschalten' });
  await notifications.click();
  await expect(notifications).toBeChecked();
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();
  await page.getByRole('button', { name: 'KI (optional)', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Algorithmus zurücksetzen' })).toBeVisible();
});

test('offers a project contact link for voluntary beta feedback and privacy requests', async ({ page }) => {
  await enterApp(page);
  await page.getByRole('button', { name: 'Profil', exact: true }).click();

  const expectedIssueLink = 'https://github.com/mixxermannipro/OpenNews/issues';
  await expect(page.getByRole('link', { name: 'Kontakt und Feedback' })).toHaveAttribute(
    'href',
    /^(mailto:|https:\/\/github\.com\/mixxermannipro\/OpenNews\/issues)/,
  );

  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click();
  await page.getByRole('button', { name: 'Daten & Datenschutz', exact: true }).click();
  await expect(
    page.locator(`a[href^="mailto:"], a[href="${expectedIssueLink}"]`).first(),
  ).toBeVisible();
});

test('opens Live Radio, toggles favorites, and plays in MiniAudioPlayer without seek scrubber', async ({ page }) => {
  await enterApp(page);
  await page.getByRole('button', { name: 'Video & Audio' }).click();
  await page.getByRole('button', { name: /^Radio/ }).click();
  const dlfCard = page.locator('[data-radio-id="dlf"]');
  await expect(dlfCard).toBeVisible();

  // Die Onboarding-Empfehlung markiert für die erkannte Region (de-DE) bereits
  // bis zu drei Sender als Favoriten, DLF ist also schon favorisiert. Wir prüfen
  // beide Richtungen: erst entfernen, dann wieder hinzufügen.
  await dlfCard.getByRole('button', { name: 'Sender aus Favoriten entfernen' }).click();
  await expect(dlfCard.getByRole('button', { name: 'Sender als Favorit merken' })).toBeVisible();
  await dlfCard.getByRole('button', { name: 'Sender als Favorit merken' }).click();
  await expect(dlfCard.getByRole('button', { name: 'Sender aus Favoriten entfernen' })).toBeVisible();

  await dlfCard.getByRole('button', { name: /^LIVE/ }).click();
  const miniPlayer = page.getByRole('complementary', { name: 'Läuft gerade' });
  await expect(miniPlayer).toBeVisible();
  await expect(miniPlayer.getByText('Deutschlandfunk', { exact: true })).toBeVisible();
  await expect(miniPlayer.getByText('LIVE', { exact: true })).toBeVisible();
  await expect(miniPlayer.locator('input[type="range"]')).toHaveCount(0);

  await miniPlayer.getByRole('button', { name: 'Player schließen' }).click();
  await expect(miniPlayer).toBeHidden();
});
