import { RADIO_STATIONS } from '../src/lib/radioCatalog.ts';

const CONCURRENCY = 8;
const TIMEOUT_MS = 8000;
const strict = process.argv.includes('--strict');

async function probeStream(station) {
  const started = Date.now();
  try {
    const response = await fetch(station.streamUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        'Icy-MetaData': '0',
        'User-Agent': 'OpenNews-StreamCheck/1.0',
      },
    });
    const contentType = response.headers.get('content-type') || '';
    const icyHeader = response.headers.get('icy-name') || response.headers.get('icy-br') || '';
    const finalUrl = response.url || station.streamUrl;
    response.body?.cancel?.();

    const isGeoblockBarker = /georestriction|barkers/i.test(finalUrl);
    const looksAudio =
      /(?:audio\/|mpeg|aac|ogg|mp4|opus|octet-stream|application\/vnd\.apple\.mpegurl|x-mpegurl)/i.test(
        contentType,
      ) || Boolean(icyHeader);

    if (!response.ok || isGeoblockBarker || (!looksAudio && /text\/html/i.test(contentType))) {
      return {
        station,
        ok: false,
        status: response.status,
        contentType,
        ms: Date.now() - started,
        reason: isGeoblockBarker ? 'geo-blocked barker audio' : `HTTP ${response.status} (${contentType || 'unknown'})`,
      };
    }

    return {
      station,
      ok: true,
      status: response.status,
      contentType: contentType || 'icy-stream',
      ms: Date.now() - started,
    };
  } catch (error) {
    return {
      station,
      ok: false,
      status: 0,
      contentType: '',
      ms: Date.now() - started,
      reason: error instanceof Error ? error.message : String(error),
    };
  }
}

async function runPool(items, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  async function next() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, () => next()));
  return results;
}

const results = await runPool([...RADIO_STATIONS], probeStream);
const passed = results.filter(r => r.ok);
const failed = results.filter(r => !r.ok);

console.log(`Radio stream check: ${passed.length}/${results.length} OK, ${failed.length} failed.`);
for (const entry of failed) {
  console.log(
    `- [radio] ${entry.station.id} (${entry.station.name}, ${entry.station.region}): ${entry.reason} -> ${entry.station.streamUrl}`,
  );
}

if (process.env.GITHUB_STEP_SUMMARY) {
  const { appendFile } = await import('node:fs/promises');
  const lines = [
    `## Radio Stream Check`,
    ``,
    `- Reachable: **${passed.length}/${results.length}**`,
    ...failed.map(f => `- \`${f.station.id}\` (${f.station.name}): ${f.reason}`),
    '',
  ];
  await appendFile(process.env.GITHUB_STEP_SUMMARY, `${lines.join('\n')}\n`);
}

if (strict && failed.length > 0) {
  process.exit(1);
}
