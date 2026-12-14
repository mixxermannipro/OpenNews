import { DEFAULT_SOURCES } from '../src/lib/feeds/catalog.ts';
import { RADIO_STATIONS } from '../src/lib/audio/radioCatalog.ts';

const CONCURRENCY = 10;
const TIMEOUT_MS = 8000;
const USER_AGENT = 'OpenNews/1.0 (+https://opennews-app.pages.dev; Feed Health Check)';
const BROWSER_USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const SAFARI_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';

async function checkUrl(entry) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const method = entry.kind === 'radio' ? 'HEAD' : 'GET';
    let res = await fetch(entry.url, {
      method,
      signal: controller.signal,
      redirect: 'follow',
      headers: { 'User-Agent': USER_AGENT },
    });
    // Issue #260: Manche Stream-Server antworten auf HEAD mit 5xx (z. B. Antenne.at: 502),
    // obwohl der Stream per GET einwandfrei läuft – dann ist GET-Range der ehrliche Test.
    if (entry.kind === 'radio' && (res.status === 400 || res.status === 403 || res.status === 405 || res.status >= 500)) {
      await res.body?.cancel();
      res = await fetch(entry.url, {
        method: 'GET',
        signal: controller.signal,
        redirect: 'follow',
        headers: { 'User-Agent': BROWSER_USER_AGENT, Range: 'bytes=0-1024' },
      });
    } else if (entry.kind === 'feed' && res.status === 403) {
      // Issue #260: Verlags-WAFs (z. B. Les Échos) blockieren teils nur bestimmte
      // Kennungen – nacheinander Browser-Kennungen probieren, bevor es als Ausfall gilt.
      await res.body?.cancel();
      for (const ua of [BROWSER_USER_AGENT, SAFARI_USER_AGENT]) {
        res = await fetch(entry.url, {
          method: 'GET',
          signal: controller.signal,
          redirect: 'follow',
          headers: {
            'User-Agent': ua,
            Accept: 'application/rss+xml, application/atom+xml, application/feed+json, application/xml, text/xml, */*',
          },
        });
        if (res.status !== 403) break;
        await res.body?.cancel();
      }
    }
    await res.body?.cancel();
    return { ...entry, ok: res.ok, status: res.status };
  } catch (err) {
    return {
      ...entry,
      ok: false,
      status: err instanceof Error ? err.name : 'error',
    };
  } finally {
    clearTimeout(timer);
  }
}

async function runPool(items) {
  const results = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await checkUrl(items[idx]);
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  return results;
}

const feedsOnly = process.argv.includes('--feeds-only');
const feedUrls = [...new Set(DEFAULT_SOURCES.map((source) => source.url).filter((url) => url.startsWith('http')))];
const radioUrls = feedsOnly
  ? []
  : [...new Set(RADIO_STATIONS.map((station) => station.streamUrl).filter((url) => url.startsWith('http')))];

const targets = [
  ...feedUrls.map((url) => ({ kind: 'feed', url })),
  ...radioUrls.map((url) => ({ kind: 'radio', url })),
];

const results = await runPool(targets);
const broken = results.filter((r) => !r.ok);

console.log(`Checked ${results.length} URLs (${feedUrls.length} feeds, ${radioUrls.length} radio streams).`);
console.log(`Healthy: ${results.length - broken.length}, Failing: ${broken.length}`);

if (broken.length > 0) {
  console.log('\nFailing URLs:');
  for (const item of broken) {
    console.log(`- [${item.kind}] ${item.url} (${item.status})`);
  }
}

if (process.env.GITHUB_STEP_SUMMARY) {
  const { appendFile } = await import('node:fs/promises');
  const lines = [
    `## Feed & Radio Health Check`,
    `- Checked: **${results.length}** (${feedUrls.length} feeds, ${radioUrls.length} radio streams)`,
    `- Healthy: **${results.length - broken.length}** · Failing: **${broken.length}**`,
    '',
    ...broken.map((b) => `- [${b.kind}] ${b.url} → \`${b.status}\``),
  ];
  await appendFile(process.env.GITHUB_STEP_SUMMARY, `${lines.join('\n')}\n`);
}
