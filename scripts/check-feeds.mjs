import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { DEFAULT_SOURCES } from '../src/lib/feeds/catalog.ts';
import { RADIO_STATIONS } from '../src/lib/audio/radioCatalog.ts';
import { parseRetryAfterSeconds } from '../src/lib/api/retryAfter.ts';
import {
  assessFeedBody,
  buildHealthTargets,
  formatFailureLine,
  updateFailureCounts,
} from './lib/feedHealthCheck.mjs';

const CONCURRENCY = 10;
const TIMEOUT_MS = 8000;
const MAX_BODY_BYTES = 256 * 1024;
const FAILURE_THRESHOLD = 2;
const USER_AGENT = 'OpenNews/1.0 (+https://opennews-app.pages.dev; Feed Health Check)';
const BROWSER_USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const SAFARI_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';

async function readLimitedText(res) {
  if (!res.body) return '';
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      text += decoder.decode(value, { stream: true });
      if (bytes >= MAX_BODY_BYTES) {
        await reader.cancel();
        break;
      }
    }
  } catch {
    // Keep whatever arrived; assessFeedBody decides if it is feed-shaped.
  } finally {
    reader.releaseLock();
  }
  return text;
}

async function checkOnce(entry) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    if (entry.kind === 'radio') {
      let res = await fetch(entry.url, {
        method: 'HEAD',
        signal: controller.signal,
        redirect: 'follow',
        headers: { 'User-Agent': USER_AGENT },
      });
      // Issue #260: Manche Stream-Server antworten auf HEAD mit 5xx (z. B. Antenne.at: 502),
      // obwohl der Stream per GET einwandfrei läuft – dann ist GET-Range der ehrliche Test.
      if (res.status === 400 || res.status === 403 || res.status === 405 || res.status >= 500) {
        await res.body?.cancel();
        res = await fetch(entry.url, {
          method: 'GET',
          signal: controller.signal,
          redirect: 'follow',
          headers: { 'User-Agent': BROWSER_USER_AGENT, Range: 'bytes=0-1024' },
        });
      }
      await res.body?.cancel();
      return { ok: res.ok, status: res.status };
    }

    let res = await fetch(entry.url, {
      method: 'GET',
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/rss+xml, application/atom+xml, application/feed+json, application/xml, text/xml, */*',
      },
    });
    // Issue #260: Verlags-WAFs (z. B. Les Échos) blockieren teils nur bestimmte
    // Kennungen – nacheinander Browser-Kennungen probieren, bevor es als Ausfall gilt.
    // Gilt auch für Video-Feeds (z. B. YouTube bei 403).
    if (res.status === 403) {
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
    if (!res.ok) {
      const retryAfterSeconds = parseRetryAfterSeconds(res.headers.get('retry-after'));
      await res.body?.cancel();
      return { ok: false, status: res.status, retryAfterSeconds };
    }
    const body = await readLimitedText(res);
    const assessment = assessFeedBody(entry.kind, body, res.headers.get('content-type') || '');
    return { ok: assessment.ok, status: res.status, detail: assessment.detail };
  } catch (err) {
    return {
      ok: false,
      status: err instanceof Error ? err.name : 'error',
    };
  } finally {
    clearTimeout(timer);
  }
}

function isTransient(result) {
  return typeof result.status === 'string' || result.status === 429 || result.status >= 500;
}

async function checkUrl(entry) {
  let result = await checkOnce(entry);
  // One retry for transient failures (weekly job, not a fast poll loop).
  // A provider asking for a longer pause via Retry-After is not retried now;
  // the failure still counts toward the consecutive-failure threshold.
  const respectPause = typeof result.retryAfterSeconds === 'number' && result.retryAfterSeconds > 2;
  if (!result.ok && isTransient(result) && !respectPause) {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    result = await checkOnce(entry);
  }
  return { ...entry, ...result };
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

function parseStateFileArg(argv) {
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--state-file') return argv[i + 1] ?? null;
    if (argv[i].startsWith('--state-file=')) return argv[i].slice('--state-file='.length) || null;
  }
  return process.env.FEED_HEALTH_STATE_FILE || null;
}

const feedsOnly = process.argv.includes('--feeds-only');
const stateFile = parseStateFileArg(process.argv);

const feedTargets = buildHealthTargets(DEFAULT_SOURCES);
const videoTargets = feedTargets.filter((t) => t.kind === 'video');
const radioUrls = feedsOnly
  ? []
  : [...new Set(RADIO_STATIONS.map((station) => station.streamUrl).filter((url) => url.startsWith('http')))].map((url) => ({
    kind: 'radio',
    url,
    names: [],
  }));

const targets = [...feedTargets, ...radioUrls];
const results = await runPool(targets);

// Fehlerschwelle: ein einzelner Ausfall im Wochenlauf meldet noch kein
// Issue. Erst ab der 2. Ausfallwoche in Folge wird die Zeile reportable
// (Workflow greift `^- \[…\]`). Der Zähler wird per --state-file über
// Läufe hinweg erhalten (GitHub-Cache im Workflow).
let previousCounts = {};
if (stateFile) {
  try {
    const parsed = JSON.parse(await readFile(stateFile, 'utf8'));
    if (parsed && typeof parsed.counts === 'object' && parsed.counts) previousCounts = parsed.counts;
  } catch {
    previousCounts = {};
  }
}
const { counts, reportable, belowThreshold } = updateFailureCounts(previousCounts, results, FAILURE_THRESHOLD);

if (stateFile) {
  await mkdir(path.dirname(path.resolve(stateFile)), { recursive: true });
  await writeFile(stateFile, `${JSON.stringify({ counts, updatedAt: new Date().toISOString() }, null, 2)}\n`, 'utf8');
}

const failing = results.filter((r) => !r.ok);
console.log(`Checked ${results.length} URLs (${feedTargets.length} feeds incl. ${videoTargets.length} video, ${radioUrls.length} radio streams).`);
console.log(`Healthy: ${results.length - failing.length}, Failing: ${failing.length} (reportable after ${FAILURE_THRESHOLD} consecutive failures: ${reportable.length})`);

if (reportable.length > 0) {
  console.log('\nFailing URLs:');
  for (const item of reportable) {
    console.log(formatFailureLine(item));
  }
}
if (belowThreshold.length > 0) {
  console.log('\nBelow failure threshold (no issue yet):');
  for (const item of belowThreshold) {
    console.log(`note: - [${item.kind}] ${item.url} (${item.status}, ${item.consecutiveFailures}/${FAILURE_THRESHOLD})`);
  }
}

if (process.env.GITHUB_STEP_SUMMARY) {
  const { appendFile } = await import('node:fs/promises');
  const lines = [
    `## Feed & Radio Health Check`,
    `- Checked: **${results.length}** (${feedTargets.length} feeds incl. ${videoTargets.length} video, ${radioUrls.length} radio streams)`,
    `- Healthy: **${results.length - failing.length}** · Failing: **${failing.length}** · Reportable (≥${FAILURE_THRESHOLD} consecutive): **${reportable.length}**`,
    '',
    ...reportable.map((b) => formatFailureLine(b)),
    ...belowThreshold.map((b) => `note: - [${b.kind}] ${b.url} (${b.status}, ${b.consecutiveFailures}/${FAILURE_THRESHOLD})`),
  ];
  await appendFile(process.env.GITHUB_STEP_SUMMARY, `${lines.join('\n')}\n`);
}
