#!/usr/bin/env node
/**
 * Measures production bundle breakdown per route + mobile-throttled Web Vitals
 * (FCP, LCP, CLS, TBT, INP) for Home, Article Reader, and Settings against a
 * locally started production Express server.
 *
 * Usage:
 *   node scripts/perf-audit.mjs [--enforce] [--json] [--runs=N]
 * With --runs=N (>1) the browser metrics run N times and the per-metric
 * median is reported/enforced, so one noisy run cannot flip CI.
 */
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';
import { PERF_BUDGETS, medianVitalsRuns } from './lib/perfBudgets.mjs';

export { PERF_BUDGETS };

const ENFORCE = process.argv.includes('--enforce');
const JSON_OUT = process.argv.includes('--json');
const runsArg = process.argv.find((arg) => arg.startsWith('--runs='));
const RUNS = (() => {
  if (!runsArg) return 1;
  const parsed = Number.parseInt(runsArg.slice('--runs='.length), 10);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 5 ? parsed : 1;
})();

async function collectBundleBreakdown() {
  const manifest = JSON.parse(await readFile('dist/.vite/manifest.json', 'utf8'));
  const entryFiles = new Set();
  const visited = new Set();

  function walk(key) {
    if (visited.has(key) || !manifest[key]) return;
    visited.add(key);
    const chunk = manifest[key];
    if (chunk.file.endsWith('.js')) entryFiles.add(chunk.file);
    for (const dep of chunk.imports ?? []) walk(dep);
  }
  for (const [key, chunk] of Object.entries(manifest)) {
    if (chunk.isEntry) walk(key);
  }

  async function measureFile(file) {
    const buf = await readFile(`dist/${file}`);
    return {
      file,
      rawKiB: Number((buf.byteLength / 1024).toFixed(1)),
      gzipKiB: Number((gzipSync(buf).byteLength / 1024).toFixed(1)),
    };
  }

  let initialJsRaw = 0;
  let initialJsGzip = 0;
  const initialChunks = [];
  for (const file of entryFiles) {
    const m = await measureFile(file);
    initialChunks.push(m);
    initialJsRaw += m.rawKiB;
    initialJsGzip += m.gzipKiB;
  }

  const routeTargets = [
    ['Home / Shell (Entry)', null],
    ['DiscoverView', 'src/components/discover/DiscoverView.tsx'],
    ['MediaView', 'src/components/media/MediaView.tsx'],
    ['SavedView', 'src/components/saved/SavedView.tsx'],
    ['Preferences / Settings', 'src/components/settings/Preferences.tsx'],
    ['SettingsView', 'src/components/settings/SettingsView.tsx'],
    ['ArticleReaderModal', 'src/components/reader/ArticleReaderModal.tsx'],
    ['MiniAudioPlayer', 'src/components/media/MiniAudioPlayer.tsx'],
    ['AudioBriefing', 'src/components/media/AudioBriefing.tsx'],
    ['Locale DE', 'src/lib/i18n/locales/de.ts'],
    ['Locale EN', 'src/lib/i18n/locales/en.ts'],
  ];

  const routes = [];
  for (const [label, key] of routeTargets) {
    if (!key) {
      routes.push({
        route: label,
        rawKiB: Number(initialJsRaw.toFixed(1)),
        gzipKiB: Number(initialJsGzip.toFixed(1)),
      });
      continue;
    }
    const chunk = manifest[key];
    if (!chunk?.file) {
      routes.push({ route: label, rawKiB: 0, gzipKiB: 0, note: 'inlined in entry' });
      continue;
    }
    const m = await measureFile(chunk.file);
    routes.push({ route: label, rawKiB: m.rawKiB, gzipKiB: m.gzipKiB, file: m.file });
  }

  const cssFiles = Object.values(manifest)
    .flatMap(c => c.css ?? [])
    .filter((v, i, arr) => arr.indexOf(v) === i);
  let cssGzipKiB = 0;
  let cssRawKiB = 0;
  for (const f of cssFiles) {
    const m = await measureFile(f);
    cssRawKiB += m.rawKiB;
    cssGzipKiB += m.gzipKiB;
  }

  return {
    initialJsRawKiB: Number(initialJsRaw.toFixed(1)),
    initialJsGzipKiB: Number(initialJsGzip.toFixed(1)),
    cssRawKiB: Number(cssRawKiB.toFixed(1)),
    cssGzipKiB: Number(cssGzipKiB.toFixed(1)),
    routes,
  };
}

function buildFixtureArticles() {
  const now = Date.now();
  const categories = ['Politik', 'Wirtschaft', 'Technologie', 'Wissenschaft', 'Europa', 'Kultur'];
  return Array.from({ length: 48 }, (_, i) => ({
    id: `perf-${i + 1}`,
    sourceId: 'tagesschau',
    sourceName: i % 2 === 0 ? 'Tagesschau' : 'Deutschlandfunk',
    sourceShortCode: i % 2 === 0 ? 'TS' : 'DLF',
    sourceColor: i % 2 === 0 ? '#0f4c81' : '#1b4965',
    title: `Energie- und Digitalpolitik im Fokus: Bericht ${i + 1} zur europäischen Reformagenda`,
    summary: 'Aktuelle Analyse zu Infrastruktur, Forschung und wirtschaftlichen Auswirkungen auf Kommunen und Betriebe.',
    paragraphs: [
      'Aktuelle Analyse zu Infrastruktur, Forschung und wirtschaftlichen Auswirkungen auf Kommunen und Betriebe.',
      'Die beteiligten Fachministerien legen ein gemeinsames Rahmenprogramm mit klaren Zeitplänen und Prüfmechanismen vor.',
      'Experten betonen die Bedeutung offener Standards sowie transparenter Finanzierung für eine verlässliche Umsetzung.',
    ],
    link: `https://example.org/perf/${i + 1}`,
    category: categories[i % categories.length],
    publishedAt: new Date(now - (i + 1) * 8 * 60_000).toISOString(),
    readingTimeMin: 3,
    keywords: ['europa', 'reform', 'energie'],
  }));
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error(`Server at ${url} did not become ready within ${timeoutMs}ms`);
}

async function runBrowserMetrics(baseUrl) {
  const executablePath = process.env.OPENNEWS_TEST_BROWSER || undefined;
  const browser = await chromium.launch({ executablePath, headless: true });

  const fixtureArticles = buildFixtureArticles();

  async function createThrottledPage() {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      locale: 'de-DE',
    });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    // Lighthouse mobile profile approximation: 4x CPU slowdown + Slow 4G network
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 150,
      downloadThroughput: (1.6 * 1024 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
    });

    await page.route('https://**/*', route => route.abort());
    await page.route('**/api/feeds/fetch', route =>
      route.fulfill({ json: { articles: fixtureArticles, feedStatuses: [] } }),
    );
    await page.addInitScript(() => {
      localStorage.setItem('opennews_onboarded', 'true');
      localStorage.setItem(
        'opennews_preferences',
        JSON.stringify({
          language: 'de',
          region: 'DE',
          contentLanguages: ['de'],
          preferredFormats: ['text', 'audio', 'video', 'radio'],
          home: 'Heute',
        }),
      );
      localStorage.setItem(
        'opennews_sources',
        JSON.stringify([
          {
            id: 'tagesschau',
            name: 'Tagesschau',
            url: 'https://www.tagesschau.de/xml/rss2/',
            format: 'rss',
            category: 'Politik',
            description: 'ARD',
            language: 'de',
            region: 'DE',
            shortCode: 'TS',
            accentColor: '#0f4c81',
            subscribed: true,
          },
        ]),
      );

      const perf = { fcp: 0, lcp: 0, cls: 0, tbt: 0, maxInp: 0 };
      window.__OPENNEWS_PERF__ = perf;

      try {
        new PerformanceObserver(list => {
          for (const entry of list.getEntries()) {
            if (entry.name === 'first-contentful-paint') perf.fcp = Math.max(perf.fcp, entry.startTime);
          }
        }).observe({ type: 'paint', buffered: true });

        new PerformanceObserver(list => {
          const entries = list.getEntries();
          const last = entries[entries.length - 1];
          if (last) perf.lcp = Math.max(perf.lcp, last.startTime);
        }).observe({ type: 'largest-contentful-paint', buffered: true });

        new PerformanceObserver(list => {
          for (const entry of list.getEntries()) {
            if (!entry.hadRecentInput) perf.cls += entry.value;
          }
        }).observe({ type: 'layout-shift', buffered: true });

        new PerformanceObserver(list => {
          for (const entry of list.getEntries()) {
            if (entry.duration > 50) perf.tbt += entry.duration - 50;
          }
        }).observe({ type: 'longtask', buffered: true });

        new PerformanceObserver(list => {
          for (const entry of list.getEntries()) {
            if (entry.interactionId && entry.duration > perf.maxInp) {
              perf.maxInp = entry.duration;
            }
          }
        }).observe({ type: 'event', durationThreshold: 16, buffered: true });
      } catch {
        // Unsupported observer
      }
    });
    return { context, page };
  }

  async function measureInteraction(page, action) {
    const start = await page.evaluate(() => performance.now());
    await action();
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    const end = await page.evaluate(() => performance.now());
    return Math.round(end - start);
  }

  const results = {};

  // 1. Home view (cold mobile load + tab interaction)
  {
    const { context, page } = await createThrottledPage();
    try {
      await page.goto(baseUrl, { waitUntil: 'load' });
      await page.getByText(/Energie- und Digitalpolitik im Fokus: Bericht 1/).first().waitFor({ state: 'visible', timeout: 15000 });
      await page.waitForTimeout(300);
      const interactionMs = await measureInteraction(page, async () => {
        await page.getByRole('group', { name: 'Ansicht der Startseite' }).getByRole('button', { name: 'Neueste', exact: true }).click();
      });
      await page.waitForTimeout(200);
      const perf = await page.evaluate(() => window.__OPENNEWS_PERF__);
      results.home = {
        fcpMs: Math.round(perf.fcp),
        lcpMs: Math.round(perf.lcp),
        cls: Number(perf.cls.toFixed(4)),
        tbtMs: Math.round(perf.tbt),
        inpMs: Math.round(Math.max(perf.maxInp, interactionMs)),
      };
    } finally {
      await context.close();
    }
  }

  // 2. Article Reader view (open article + open summary/typography)
  {
    const { context, page } = await createThrottledPage();
    try {
      await page.goto(baseUrl, { waitUntil: 'load' });
      await page.getByText(/Energie- und Digitalpolitik im Fokus: Bericht 1/).first().waitFor({ state: 'visible', timeout: 15000 });
      await page.evaluate(() => {
        window.__OPENNEWS_PERF__.tbt = 0;
        window.__OPENNEWS_PERF__.maxInp = 0;
      });
      const openReaderMs = await measureInteraction(page, async () => {
        await page.getByText(/Energie- und Digitalpolitik im Fokus: Bericht 1/).first().click();
        await page.getByRole('dialog', { name: /Artikel lesen/ }).waitFor({ state: 'visible' });
      });
      const summaryMs = await measureInteraction(page, async () => {
        await page.getByRole('dialog', { name: /Artikel lesen/ }).getByRole('button', { name: 'Zusammenfassung' }).click();
        await page.locator('#reader-summary').waitFor({ state: 'visible' });
      });
      const perf = await page.evaluate(() => window.__OPENNEWS_PERF__);
      results.reader = {
        openReaderMs,
        summaryMs,
        cls: Number(perf.cls.toFixed(4)),
        tbtMs: Math.round(perf.tbt),
        inpMs: Math.round(Math.max(perf.maxInp, summaryMs)),
      };
    } finally {
      await context.close();
    }
  }

  // 3. Settings view (open Profil -> Einstellungen + search input)
  {
    const { context, page } = await createThrottledPage();
    try {
      await page.goto(baseUrl, { waitUntil: 'load' });
      await page.getByRole('navigation', { name: 'Mobile Navigation' }).getByRole('button', { name: 'Profil' }).waitFor({ state: 'visible', timeout: 15000 });
      await page.evaluate(() => {
        window.__OPENNEWS_PERF__.tbt = 0;
        window.__OPENNEWS_PERF__.maxInp = 0;
      });
      const openSettingsMs = await measureInteraction(page, async () => {
        await page.getByRole('navigation', { name: 'Mobile Navigation' }).getByRole('button', { name: 'Profil' }).click();
        await page.getByRole('button', { name: 'Einstellungen', exact: true }).click();
        await page.getByTestId('settings-search-input').waitFor({ state: 'visible' });
      });
      const searchMs = await measureInteraction(page, async () => {
        await page.getByTestId('settings-search-input').fill('Diagnose');
        await page.getByTestId('settings-search-results').waitFor({ state: 'visible' });
      });
      const perf = await page.evaluate(() => window.__OPENNEWS_PERF__);
      results.settings = {
        openSettingsMs,
        searchMs,
        cls: Number(perf.cls.toFixed(4)),
        tbtMs: Math.round(perf.tbt),
        inpMs: Math.round(Math.max(perf.maxInp, searchMs)),
      };
    } finally {
      await context.close();
    }
  }

  await browser.close();
  return results;
}

const port = 4176;
const baseUrl = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], {
  env: { ...process.env, NODE_ENV: 'production', PORT: String(port) },
  stdio: ['ignore', 'pipe', 'pipe'],
});

try {
  await waitForServer(baseUrl);
  const bundle = await collectBundleBreakdown();
  const vitalsRuns = [];
  for (let run = 0; run < RUNS; run += 1) {
    vitalsRuns.push(await runBrowserMetrics(baseUrl));
  }
  const vitals = medianVitalsRuns(vitalsRuns);
  const report = {
    measuredAt: new Date().toISOString(),
    profile: 'Mobile 390x844 · 4x CPU throttle · Slow 4G (1.6 Mbps / 150ms RTT)',
    runs: RUNS,
    bundle,
    vitals,
    ...(RUNS > 1 ? { vitalsRuns } : {}),
    budgets: PERF_BUDGETS,
  };

  if (JSON_OUT) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`=== OpenNews Performance Audit (median of ${RUNS} run${RUNS === 1 ? '' : 's'}) ===`);
    console.log(`Initial JS: ${bundle.initialJsGzipKiB} KiB gzip (${bundle.initialJsRawKiB} KiB raw) | CSS: ${bundle.cssGzipKiB} KiB gzip`);
    console.log(`Home:     FCP ${vitals.home.fcpMs}ms | LCP ${vitals.home.lcpMs}ms | CLS ${vitals.home.cls} | TBT ${vitals.home.tbtMs}ms | INP ${vitals.home.inpMs}ms`);
    console.log(`Reader:   Open ${vitals.reader.openReaderMs}ms | Summary ${vitals.reader.summaryMs}ms | CLS ${vitals.reader.cls} | TBT ${vitals.reader.tbtMs}ms | INP ${vitals.reader.inpMs}ms`);
    console.log(`Settings: Open ${vitals.settings.openSettingsMs}ms | Search ${vitals.settings.searchMs}ms | CLS ${vitals.settings.cls} | TBT ${vitals.settings.tbtMs}ms | INP ${vitals.settings.inpMs}ms`);
    console.log('\nRoute Bundle Sizes:');
    for (const r of bundle.routes) {
      console.log(`  - ${r.route}: ${r.gzipKiB} KiB gzip (${r.rawKiB} KiB raw)${r.note ? ` [${r.note}]` : ''}`);
    }
  }

  if (ENFORCE) {
    const failures = [];
    if (bundle.initialJsGzipKiB > PERF_BUDGETS.initialJsGzipKiB) {
      failures.push(`Initial JS ${bundle.initialJsGzipKiB} KiB > ${PERF_BUDGETS.initialJsGzipKiB} KiB`);
    }
    if (bundle.cssGzipKiB > PERF_BUDGETS.cssGzipKiB) {
      failures.push(`CSS ${bundle.cssGzipKiB} KiB > ${PERF_BUDGETS.cssGzipKiB} KiB`);
    }
    if (vitals.reader.openReaderMs > PERF_BUDGETS.readerOpenMs) {
      failures.push(`Reader open ${vitals.reader.openReaderMs}ms > ${PERF_BUDGETS.readerOpenMs}ms`);
    }
    if (vitals.settings.openSettingsMs > PERF_BUDGETS.settingsOpenMs) {
      failures.push(`Settings open ${vitals.settings.openSettingsMs}ms > ${PERF_BUDGETS.settingsOpenMs}ms`);
    }
    if (vitals.home.lcpMs > PERF_BUDGETS.lcpMs) {
      failures.push(`Home LCP ${vitals.home.lcpMs}ms > ${PERF_BUDGETS.lcpMs}ms`);
    }
    if (vitals.home.inpMs > PERF_BUDGETS.inpMs) {
      failures.push(`Home INP ${vitals.home.inpMs}ms > ${PERF_BUDGETS.inpMs}ms`);
    }
    if (vitals.home.cls > PERF_BUDGETS.cls) {
      failures.push(`Home CLS ${vitals.home.cls} > ${PERF_BUDGETS.cls}`);
    }
    if (vitals.home.tbtMs > PERF_BUDGETS.tbtMs) {
      failures.push(`Home TBT ${vitals.home.tbtMs}ms > ${PERF_BUDGETS.tbtMs}ms`);
    }
    if (failures.length > 0) {
      console.error('\nPerformance budget violations:\n  - ' + failures.join('\n  - '));
      process.exitCode = 1;
    }
  }
} finally {
  server.kill('SIGTERM');
}
