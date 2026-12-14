import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../../../server.ts';
import {
  ArticleExtractHttpError,
  DEFAULT_ARTICLE_MAX_BYTES,
  fetchPublicWithRedirects,
  readPublicTextFromResponse,
} from '../api/index.ts';
import { createArticleExtractRunner, readArticleExtractLimits } from './articleExtractPool.ts';

function buildHeavyNestedHtml(depth = 4500, extraNodes = 25000): string {
  const open = '<div>'.repeat(depth);
  const close = '</div>'.repeat(depth);
  const items = '<span>x</span>'.repeat(extraNodes);
  return `<!doctype html><html><body><article><h1>Schwere Seite</h1>${open}<p>${'Langer Text für den Parser. '.repeat(8)}</p>${items}${close}</article></body></html>`;
}

test('readArticleExtractLimits reads defaults and clamps env overrides safely', () => {
  const defaults = readArticleExtractLimits({});
  assert.equal(defaults.maxHtmlBytes, DEFAULT_ARTICLE_MAX_BYTES);
  assert.equal(defaults.timeoutMs, 3_000);
  assert.equal(defaults.maxConcurrent, 2);
  assert.equal(defaults.maxQueue, 8);

  const clamped = readArticleExtractLimits({
    OPENNEWS_ARTICLE_MAX_BYTES: '10',
    OPENNEWS_ARTICLE_PARSE_TIMEOUT_MS: '999999',
    OPENNEWS_ARTICLE_PARSE_CONCURRENCY: '0',
    OPENNEWS_ARTICLE_PARSE_MAX_QUEUE: '500',
  });
  assert.equal(clamped.maxHtmlBytes, 65_536);
  assert.equal(clamped.timeoutMs, 15_000);
  assert.equal(clamped.maxConcurrent, 1);
  assert.equal(clamped.maxQueue, 64);
});

test('worker runner extracts normal article HTML and rejects oversized payloads with 413', async () => {
  const runner = createArticleExtractRunner({ maxHtmlBytes: 128 * 1024, timeoutMs: 5_000 });
  try {
    const html = `<!doctype html><html><head><meta property="og:image" content="https://cdn.example.org/hero.jpg"></head>
      <body><article><h1>Titel</h1><h2>Hintergrund</h2>
      <p>${'Die Redaktion berichtet ausführlich über die technischen Hintergründe und Folgen. '.repeat(4)}</p>
      </article></body></html>`;

    const extracted = await runner.extract(html, 'https://example.org/story', 'Titel');
    assert.equal(extracted.ogImage, 'https://cdn.example.org/hero.jpg');
    assert.ok(extracted.paragraphs.some(p => p.includes('technischen Hintergründe')));
    assert.ok(extracted.headingIndexes.some(idx => extracted.paragraphs[idx] === 'Hintergrund'));

    const hugeHtml = `<html><body><p>${'a'.repeat(150 * 1024)}</p></body></html>`;
    await assert.rejects(
      () => runner.extract(hugeHtml, 'https://example.org/huge'),
      (err: unknown) => err instanceof ArticleExtractHttpError && err.status === 413,
    );
  } finally {
    await runner.close();
  }
});

test('pathological HTML times out in worker without blocking Express /api/health, enforces 503 queue cap, and recovers afterwards', async () => {
  const heavyHtml = buildHeavyNestedHtml(8000, 50000);
  const normalHtml = `<!doctype html><html><body><article><h1>Erholung</h1>
    <p>${'Nach einem Timeout startet der Worker-Pool einen neuen Worker für gültige Artikel zuverlässig. '.repeat(3)}</p>
    </article></body></html>`;

  const app = createApp({
    disableRateLimit: true,
    extractLimits: {
      maxHtmlBytes: 1024 * 1024,
      timeoutMs: 800,
      maxConcurrent: 1,
      maxQueue: 1,
      retryAfterSeconds: 7,
    },
    runtimeDeps: {
      fetchPublic: (url, opts) =>
        fetchPublicWithRedirects(url, opts, async (target) => {
          const targetUrl = typeof target === 'string' ? target : target instanceof URL ? target.href : target.url;
          const isOk = targetUrl.includes('/ok');
          return new Response(isOk ? normalHtml : heavyHtml, {
            status: 200,
            headers: { 'Content-Type': 'text/html' },
          });
        }),
      readPublicText: (resp, maxBytes, opts) => readPublicTextFromResponse(resp, maxBytes, opts),
    },
  });

  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') {
    server.close();
    throw new Error('Failed to bind test server');
  }

  try {
    const base = `http://127.0.0.1:${address.port}`;
    const headers = { 'sec-fetch-site': 'same-origin' };

    // Warm worker first so startup overhead does not skew concurrent 503/504 timing
    const warmRes = await fetch(`${base}/api/article/extract?url=https%3A%2F%2Fexample.org%2Fok&title=Erholung`, { headers });
    assert.equal(warmRes.status, 200);
    const warmBody = await warmRes.json() as { paragraphs: string[]; unavailable?: boolean };
    assert.equal(warmBody.unavailable, undefined);
    assert.ok(warmBody.paragraphs.some(p => p.includes('Worker-Pool')));

    // Fire 3 concurrent pathological parses (1 active + 1 queued + 1 overflow -> immediate 503)
    const req1 = fetch(`${base}/api/article/extract?url=https%3A%2F%2Fexample.org%2Fp1`, { headers });
    const req2 = fetch(`${base}/api/article/extract?url=https%3A%2F%2Fexample.org%2Fp2`, { headers });
    const req3 = fetch(`${base}/api/article/extract?url=https%3A%2F%2Fexample.org%2Fp3`, { headers });

    // Parallel health probe MUST respond quickly without event-loop blockage (< 500 ms)
    const t0 = performance.now();
    const healthRes = await fetch(`${base}/api/health`);
    const healthElapsedMs = performance.now() - t0;
    assert.equal(healthRes.status, 200);
    assert.ok(healthElapsedMs < 500, `Expected /api/health < 500ms while worker parses, got ${healthElapsedMs.toFixed(1)}ms`);

    const responses = await Promise.all([req1, req2, req3]);
    const statuses = responses.map(r => r.status);
    assert.ok(statuses.includes(504), `Expected at least one 504 timeout, got ${statuses.join(', ')}`);
    assert.ok(statuses.includes(503), `Expected at least one 503 queue-full response, got ${statuses.join(', ')}`);

    const overloaded = responses.find(r => r.status === 503);
    assert.equal(overloaded?.headers.get('retry-after'), '7');

    // Pool recovers cleanly after terminating timed-out worker(s)
    const recoveryRes = await fetch(`${base}/api/article/extract?url=https%3A%2F%2Fexample.org%2Fok&title=Erholung`, { headers });
    assert.equal(recoveryRes.status, 200);
    const recoveryBody = await recoveryRes.json() as { paragraphs: string[]; unavailable?: boolean };
    assert.equal(recoveryBody.unavailable, undefined);
    assert.ok(recoveryBody.paragraphs.some(p => p.includes('Worker-Pool')));
  } finally {
    const closeRunner = app.locals.closeExtractRunner as (() => Promise<void>) | undefined;
    await closeRunner?.();
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
