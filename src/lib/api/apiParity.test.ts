import http from 'node:http';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildContentSecurityPolicy,
  createApp,
  isAllowedSyncOrigin,
  lanSyncConnectSrc,
  sortLanAddresses,
} from '../../../server.ts';
import { SyncHostStore } from './syncHostStore';
import { extractArticleWithHtmlRewriter, MAX_ARTICLE_HTML_BYTES, MAX_LD_JSON_BUFFER_CHARS } from '../../../functions/api/[[path]].ts';
import {
  checkApiOrigin,
  fetchPublicWithRedirects,
  MAX_JSON_BODY_BYTES,
  RATE_LIMIT_FEED_FORCE,
  readPublicTextFromResponse,
  redactSecrets,
} from './index.ts';
import { handlePagesApiRequest } from './pagesApi.ts';
import { handleMediaTranscript } from './articleHandler.ts';
import type { ApiRuntimeDeps } from './types.ts';

interface AdapterCallResult {
  status: number;
  headers: Headers;
  json: () => Promise<Record<string, unknown>>;
}

interface ApiAdapter {
  name: string;
  call: (
    path: string,
    init: { method?: string; headers?: Record<string, string>; body?: string },
    mockFetch?: typeof fetch,
    optOutCsv?: string,
  ) => Promise<AdapterCallResult>;
}

const adapters: ApiAdapter[] = [
  {
    name: 'Cloudflare Pages',
    async call(path, init, mockFetch, optOutCsv) {
      const res = await handlePagesApiRequest(
        new Request(`https://opennews-app.pages.dev${path}`, init),
        { OPENNEWS_OPTOUT_DOMAINS: optOutCsv },
        {
          disableRateLimit: true,
          fetchImpl: mockFetch,
        },
      );
      return {
        status: res.status,
        headers: res.headers,
        json: () => res.json() as Promise<Record<string, unknown>>,
      };
    },
  },
  {
    name: 'Node Express',
    async call(path, init, mockFetch, optOutCsv) {
      const fetchImpl = mockFetch ?? (async () => new Response('', { status: 404 }));
      const app = createApp({
        disableRateLimit: true,
        runtimeDeps: {
          fetchPublic: (url, opts) => fetchPublicWithRedirects(url, opts, fetchImpl),
          readPublicText: (resp, maxBytes, opts) => readPublicTextFromResponse(resp, maxBytes, opts),
          optOutDomainsCsv: optOutCsv,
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
        const res = await fetch(`http://127.0.0.1:${address.port}${path}`, init);
        return {
          status: res.status,
          headers: res.headers,
          json: () => res.json() as Promise<Record<string, unknown>>,
        };
      } finally {
        await new Promise<void>(resolve => server.close(() => resolve()));
      }
    },
  },
];

for (const adapter of adapters) {
  describe(`API Parity [${adapter.name}]`, () => {
    it('rejects requests without Origin or Sec-Fetch-Site: same-origin', async () => {
      const res = await adapter.call('/api/article/extract?url=https%3A%2F%2Fexample.org%2Fa', {});
      assert.equal(res.status, 403);
    });

    it('rejects invalid URLs and private IP targets cleanly', async () => {
      const badExtract = await adapter.call(
        '/api/article/extract?url=http%3A%2F%2F127.0.0.1%2Fadmin',
        { headers: { 'sec-fetch-site': 'same-origin' } },
      );
      assert.equal(badExtract.status, 400);

      const badCustomAi = await adapter.call(
        '/api/ai/proxy',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'sec-fetch-site': 'same-origin' },
          body: JSON.stringify({
            provider: 'custom',
            model: 'llama-3',
            apiKey: 'sk-test-1234567890',
            customEndpoint: 'http://192.168.1.1/v1/chat/completions',
            prompt: 'Test',
          }),
        },
      );
      assert.equal(badCustomAi.status, 400);
    });

    it('blocks redirects to private IPs on article extraction', async () => {
      const res = await adapter.call(
        '/api/article/extract?url=https%3A%2F%2Fexample.org%2Fredirect',
        { headers: { 'sec-fetch-site': 'same-origin' } },
        async () => new Response(null, { status: 302, headers: { Location: 'http://10.0.0.1/secret' } }),
      );
      assert.equal(res.status, 200);
      assert.equal((await res.json()).unavailable, true);
    });

    it('enforces oversized response limits cleanly', async () => {
      const hugeChunk = new Uint8Array(2 * 1024 * 1024);
      const res = await adapter.call(
        '/api/article/extract?url=https%3A%2F%2Fexample.org%2Fhuge',
        { headers: { 'sec-fetch-site': 'same-origin' } },
        async () => new Response(hugeChunk, { status: 200, headers: { 'Content-Type': 'text/html' } }),
      );
      assert.equal(res.status, 413);
      assert.equal((await res.json()).unavailable, true);
    });

    it('returns 400 for malformed JSON or JSON arrays and 413 for oversized JSON bodies', async () => {
      const invalidRes = await adapter.call(
        '/api/feeds/fetch',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'sec-fetch-site': 'same-origin' },
          body: '{"feeds": [',
        },
      );
      assert.equal(invalidRes.status, 400);

      const arrayRes = await adapter.call(
        '/api/feeds/fetch',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'sec-fetch-site': 'same-origin' },
          body: '[]',
        },
      );
      assert.equal(arrayRes.status, 400);

      // Multibyte UTF-8 characters: 45_000 * 3 bytes = 135_000 > 128 KiB even though .length < 128 * 1024
      const multiBytePrompt = '€'.repeat(45_000);
      assert.ok(multiBytePrompt.length < MAX_JSON_BODY_BYTES);
      const tooLargeRes = await adapter.call(
        '/api/ai/proxy',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'sec-fetch-site': 'same-origin' },
          body: JSON.stringify({ prompt: multiBytePrompt }),
        },
      );
      assert.equal(tooLargeRes.status, 413);
    });

    it('blocks paywall markup, X-Robots-Tag noarchive/noai, and publisher opt-outs', async () => {
      const optOutRes = await adapter.call(
        '/api/article/extract?url=https%3A%2F%2Fnews.blocked.de%2F1',
        { headers: { 'sec-fetch-site': 'same-origin' } },
        undefined,
        'blocked.de',
      );
      assert.equal(optOutRes.status, 200);
      const optOutData = await optOutRes.json();
      assert.equal(optOutData.unavailable, true);
      assert.equal(optOutData.optOut, true);

      const redirectOptOutRes = await adapter.call(
        '/api/article/extract?url=https%3A%2F%2Fexample.org%2Fto-blocked',
        { headers: { 'sec-fetch-site': 'same-origin' } },
        async () => new Response(null, { status: 302, headers: { Location: 'https://news.blocked.de/final' } }),
        'blocked.de',
      );
      assert.equal(redirectOptOutRes.status, 200);
      const redirectOptOutData = await redirectOptOutRes.json();
      assert.equal(redirectOptOutData.unavailable, true);
      assert.equal(redirectOptOutData.optOut, true);

      const downgradeRes = await adapter.call(
        '/api/media/transcript?url=https%3A%2F%2Fexample.org%2Fcaptions.vtt',
        { headers: { 'sec-fetch-site': 'same-origin' } },
        async () => new Response(null, { status: 302, headers: { Location: 'http://example.org/captions.vtt' } }),
      );
      assert.equal(downgradeRes.status, 502);

      const noArchiveRes = await adapter.call(
        '/api/article/extract?url=https%3A%2F%2Fexample.org%2Fnoarchive',
        { headers: { 'sec-fetch-site': 'same-origin' } },
        async () =>
          new Response('<article><p>Text</p></article>', {
            status: 200,
            headers: { 'Content-Type': 'text/html', 'X-Robots-Tag': 'noarchive' },
          }),
      );
      assert.equal(noArchiveRes.status, 200);
      assert.equal((await noArchiveRes.json()).unavailable, true);

      const paywallRes = await adapter.call(
        '/api/article/extract?url=https%3A%2F%2Fexample.org%2Fpaywall',
        { headers: { 'sec-fetch-site': 'same-origin' } },
        async () =>
          new Response(
            '<html><head><script type="application/ld+json">{"isAccessibleForFree":false}</script></head><body><p>Teaser</p></body></html>',
            { status: 200, headers: { 'Content-Type': 'text/html' } },
          ),
      );
      assert.equal(paywallRes.status, 200);
      const paywallData = await paywallRes.json();
      assert.equal(paywallData.unavailable, true);
      assert.equal(paywallData.blockedWall, true);
    });

    it('never logs or leaks API keys or article content across AI/TTS proxy error paths', async () => {
      const secretGoogle = 'AIzaSySECRET_DO_NOT_LOG_1234567890';
      const secretOpenAi = 'sk-proj-SECRET_DO_NOT_LOG_1234567890';
      const articleMarker = 'SENSITIVE_ARTICLE_BODY_MARKER_235';
      const aiCases = [
        { provider: 'google', model: 'gemini-flash-latest', apiKey: secretGoogle },
        { provider: 'anthropic', model: 'claude-haiku-5-5', apiKey: 'sk-ant-SECRET_DO_NOT_LOG_123456' },
        { provider: 'openai', model: 'gpt-6-luna', apiKey: secretOpenAi },
        { provider: 'mistral', model: 'mistral-small-latest', apiKey: 'mistral-SECRET_DO_NOT_LOG_999' },
        {
          provider: 'custom',
          model: 'meta-llama/llama-3.3-70b',
          apiKey: 'custom-secret-key-235',
          customEndpoint: 'https://ai.example.org/v1/chat/completions',
        },
      ] as const;

      const capturedLogs: string[] = [];
      const origInfo = console.info;
      const origWarn = console.warn;
      const origError = console.error;
      const origLog = console.log;
      const capture = (...args: unknown[]) => capturedLogs.push(args.map(String).join(' '));
      console.info = capture;
      console.warn = capture;
      console.error = capture;
      console.log = capture;

      try {
        for (const testCase of aiCases) {
          const jsonErrRes = await adapter.call(
            '/api/ai/proxy',
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'sec-fetch-site': 'same-origin' },
              body: JSON.stringify({
                ...testCase,
                prompt: `Fasse zusammen: ${articleMarker}`,
              }),
            },
            async () =>
              new Response(
                JSON.stringify({
                  error: {
                    message: `Invalid key ${testCase.apiKey} near ${articleMarker} ${'x'.repeat(350)}`,
                  },
                }),
                { status: 401, headers: { 'Content-Type': 'application/json' } },
              ),
          );
          assert.equal(jsonErrRes.status, 401);
          assert.equal(jsonErrRes.headers.get('cache-control'), 'no-store');
          const jsonErrBody = JSON.stringify(await jsonErrRes.json());
          assert.equal(jsonErrBody.includes(testCase.apiKey), false);

          const htmlErrRes = await adapter.call(
            '/api/ai/proxy',
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'sec-fetch-site': 'same-origin' },
              body: JSON.stringify({
                ...testCase,
                prompt: `Fasse zusammen: ${articleMarker}`,
              }),
            },
            async () =>
              new Response(`<html><body>Upstream failed for ${testCase.apiKey}</body></html>`, {
                status: 502,
                headers: { 'Content-Type': 'text/html' },
              }),
          );
          assert.equal(htmlErrRes.status, 502);
          assert.equal(htmlErrRes.headers.get('cache-control'), 'no-store');
          const htmlErrBody = JSON.stringify(await htmlErrRes.json());
          assert.equal(htmlErrBody.includes(testCase.apiKey), false);

          const thrownErrRes = await adapter.call(
            '/api/ai/proxy',
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'sec-fetch-site': 'same-origin' },
              body: JSON.stringify({
                ...testCase,
                prompt: `Fasse zusammen: ${articleMarker}`,
              }),
            },
            async () => {
              throw new Error(`Network failure with ${testCase.apiKey} and ${articleMarker}`);
            },
          );
          assert.equal(thrownErrRes.status, 502);
          assert.equal(thrownErrRes.headers.get('cache-control'), 'no-store');
          const thrownErrBody = JSON.stringify(await thrownErrRes.json());
          assert.equal(thrownErrBody.includes(testCase.apiKey), false);
          assert.equal(thrownErrBody.includes(articleMarker), false);
        }

        const ttsRes = await adapter.call(
          '/api/tts/proxy',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'sec-fetch-site': 'same-origin' },
            body: JSON.stringify({
              provider: 'openai',
              model: 'gpt-audio-1.5',
              apiKey: secretOpenAi,
              text: 'Test audio',
            }),
          },
          async () => new Response('Unauthorized', { status: 401 }),
        );
        assert.equal(ttsRes.status, 401);
        assert.equal(ttsRes.headers.get('cache-control'), 'no-store');
        const ttsBody = JSON.stringify(await ttsRes.json());
        assert.equal(ttsBody.includes(secretOpenAi), false);

        const joinedLogs = capturedLogs.join('\n');
        for (const testCase of aiCases) {
          assert.equal(joinedLogs.includes(testCase.apiKey), false);
        }
        assert.equal(joinedLogs.includes(articleMarker), false);
      } finally {
        console.info = origInfo;
        console.warn = origWarn;
        console.error = origError;
        console.log = origLog;
      }
    });

    it('returns 404 JSON for unknown /api/* routes across HTTP methods', async () => {
      for (const method of ['GET', 'POST', 'PUT', 'DELETE']) {
        const res = await adapter.call('/api/does-not-exist', {
          method,
          headers: { 'sec-fetch-site': 'same-origin' },
        });
        assert.equal(res.status, 404);
        assert.match(res.headers.get('content-type') ?? '', /^application\/json\b/i);
        assert.equal(res.headers.get('cache-control'), 'no-store');
        assert.deepEqual(await res.json(), { error: 'Not found' });
      }
    });
  });
}

describe('extractArticleWithHtmlRewriter (Pages HTMLRewriter path)', () => {
  it('unifies the Pages HTML limit with Express and SECURITY.md at 1 MiB', async () => {
    assert.equal(MAX_ARTICLE_HTML_BYTES, 1 * 1024 * 1024);
    const origRewriter = (globalThis as Record<string, unknown>).HTMLRewriter;
    class MockHTMLRewriter {
      on() { return this; }
      transform(response: Response) { return response; }
    }
    (globalThis as Record<string, unknown>).HTMLRewriter = MockHTMLRewriter;
    try {
      // Declared length just over 1 MiB is rejected before any parsing.
      const overLimit = await extractArticleWithHtmlRewriter(
        new Response('<html></html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html', 'Content-Length': String(MAX_ARTICLE_HTML_BYTES + 1) },
        }),
        'https://example.org/over-1mib',
      );
      assert.equal(overLimit.unavailable, true);
      assert.deepEqual(overLimit.paragraphs, []);
    } finally {
      if (origRewriter === undefined) delete (globalThis as Record<string, unknown>).HTMLRewriter;
      else (globalThis as Record<string, unknown>).HTMLRewriter = origRewriter;
    }
  });
  it('enforces streaming byte limit and sets unavailable when 0 paragraphs are extracted', async () => {
    const origRewriter = (globalThis as Record<string, unknown>).HTMLRewriter;
    class MockHTMLRewriter {
      on() {
        return this;
      }
      transform(response: Response): Response {
        return response;
      }
    }
    (globalThis as Record<string, unknown>).HTMLRewriter = MockHTMLRewriter;

    try {
      const hugeStream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new Uint8Array(MAX_ARTICLE_HTML_BYTES + 1024));
          controller.close();
        },
      });
      const hugeRes = await extractArticleWithHtmlRewriter(
        new Response(hugeStream, { status: 200, headers: { 'Content-Type': 'text/html' } }),
        'https://example.org/huge',
      );
      assert.equal(hugeRes.unavailable, true);
      assert.deepEqual(hugeRes.paragraphs, []);

      const emptyRes = await extractArticleWithHtmlRewriter(
        new Response('<html><body></body></html>', { status: 200, headers: { 'Content-Type': 'text/html' } }),
        'https://example.org/empty',
      );
      assert.equal(emptyRes.unavailable, true);
      assert.deepEqual(emptyRes.paragraphs, []);
    } finally {
      if (origRewriter === undefined) {
        delete (globalThis as Record<string, unknown>).HTMLRewriter;
      } else {
        (globalThis as Record<string, unknown>).HTMLRewriter = origRewriter;
      }
    }
  });
});

describe('handleMediaTranscript (Podcasting 2.0 formats)', () => {
  const depsWithType = (contentType: string, body = '1\n00:00:01,000 --> 00:00:02,000\nHallo'): ApiRuntimeDeps => ({
    fetchPublic: async () => new Response(body, { status: 200, headers: { 'Content-Type': contentType } }),
    readPublicText: async response => response.text(),
  });

  it('accepts Podcasting 2.0 application/json, application/srt and text/srt transcripts', async () => {
    for (const contentType of [
      'application/json',
      'application/json; charset=utf-8',
      'application/srt',
      'text/srt',
      'text/srt; charset=utf-8',
    ]) {
      const res = await handleMediaTranscript('https://example.org/transcript', depsWithType(contentType));
      assert.equal(res.status, 200, contentType);
      assert.equal(res.body, '1\n00:00:01,000 --> 00:00:02,000\nHallo');
    }
  });

  it('keeps accepting WebVTT and rejects unknown content types', async () => {
    assert.equal((await handleMediaTranscript('https://example.org/c.vtt', depsWithType('text/vtt'))).status, 200);
    assert.equal((await handleMediaTranscript('https://example.org/a.html', depsWithType('text/html'))).status, 502);
    assert.equal((await handleMediaTranscript('https://example.org/a.xml', depsWithType('application/xml'))).status, 502);
  });
});

describe('extractArticleWithHtmlRewriter JSON-LD paywall scan', () => {
  // Minimal streaming HTMLRewriter stand-in: only drives
  // script[type="application/ld+json"] handlers, feeding text in chunks.
  class StreamingMockHTMLRewriter {
    private handlers: Record<string, { element?: (el: never) => void; text?: (chunk: { text: string; lastInTextNode: boolean }) => void }> = {};
    on(selector: string, handlers: typeof this.handlers[string]) {
      this.handlers[selector] = handlers;
      return this;
    }
    transform(response: Response): Response {
      // Real HTMLRewriter.transform returns a Response synchronously; drive
      // the handlers when the body is actually read.
      const handlers = this.handlers['script[type="application/ld+json"]'];
      return new Response(new ReadableStream<Uint8Array>({
        start: controller => {
          void response.text().then(html => {
            if (handlers) {
              for (const match of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)) {
                let endTag: (() => void) | undefined;
                handlers.element?.({
                  getAttribute: () => null,
                  onEndTag: (cb: () => void) => { endTag = cb; },
                } as never);
                const content = match[1] ?? '';
                for (let i = 0; i < content.length; i += 8192) {
                  handlers.text?.({ text: content.slice(i, i + 8192), lastInTextNode: i + 8192 >= content.length });
                }
                endTag?.();
              }
            }
            controller.enqueue(new TextEncoder().encode(html));
            controller.close();
          });
        },
      }), { status: response.status, headers: response.headers });
    }
  }

  it('detects a paywall marker beyond 32 KiB but within 128 KiB of JSON-LD', async () => {
    assert.equal(MAX_LD_JSON_BUFFER_CHARS, 131_072);
    const origRewriter = (globalThis as Record<string, unknown>).HTMLRewriter;
    (globalThis as Record<string, unknown>).HTMLRewriter = StreamingMockHTMLRewriter;
    try {
      const filler = 'x'.repeat(40_000);
      const html = `<html><head><script type="application/ld+json">{"description":"${filler}","isAccessibleForFree":false}</script></head><body><p>Teaser</p></body></html>`;
      const res = await extractArticleWithHtmlRewriter(new Response(html, { headers: { 'Content-Type': 'text/html' } }), 'https://example.org/deep-paywall');
      assert.equal(res.blockedWall, true);
      assert.equal(res.unavailable, true);
    } finally {
      if (origRewriter === undefined) delete (globalThis as Record<string, unknown>).HTMLRewriter;
      else (globalThis as Record<string, unknown>).HTMLRewriter = origRewriter;
    }
  });

  it('leaves articles without a paywall marker untouched', async () => {
    const origRewriter = (globalThis as Record<string, unknown>).HTMLRewriter;
    (globalThis as Record<string, unknown>).HTMLRewriter = StreamingMockHTMLRewriter;
    try {
      const html = `<html><head><script type="application/ld+json">{"isAccessibleForFree":true}</script></head><body><p>Teaser</p></body></html>`;
      const res = await extractArticleWithHtmlRewriter(new Response(html, { headers: { 'Content-Type': 'text/html' } }), 'https://example.org/free');
      assert.equal(res.blockedWall, undefined);
    } finally {
      if (origRewriter === undefined) delete (globalThis as Record<string, unknown>).HTMLRewriter;
      else (globalThis as Record<string, unknown>).HTMLRewriter = origRewriter;
    }
  });
});

describe('sync document CORS preflight (server.ts)', () => {
  it('allows localhost and RFC1918 HTTP origins, rejects external origins', () => {
    for (const origin of [
      'http://localhost:3000',
      'https://localhost',
      'http://127.0.0.1:5173',
      'http://192.168.1.20:3000',
      'http://10.0.0.5:3000',
      'http://172.16.0.2:3000',
      'http://172.31.255.254:3000',
    ]) {
      assert.equal(isAllowedSyncOrigin(origin), true, origin);
    }
    for (const origin of [
      'https://192.168.1.20:3000',
      'http://172.32.0.1:3000',
      'http://8.8.8.8:3000',
      'https://evil.example',
      'http://localhost.evil.example',
      undefined,
      'not a url',
    ]) {
      assert.equal(isAllowedSyncOrigin(origin), false, String(origin));
    }
  });

  it('answers OPTIONS preflights and decorates GET responses for LAN origins only', async () => {
    const app = createApp({ disableRateLimit: true });
    const server = http.createServer(app);
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const base = `http://127.0.0.1:${address.port}`;
    try {
      const preflight = await fetch(`${base}/api/sync/document`, {
        method: 'OPTIONS',
        headers: {
          Origin: 'http://192.168.1.20:3000',
          'Access-Control-Request-Method': 'PUT',
          'Access-Control-Request-Headers': 'authorization, content-type',
        },
      });
      assert.equal(preflight.status, 204);
      assert.equal(preflight.headers.get('access-control-allow-origin'), 'http://192.168.1.20:3000');
      assert.equal(preflight.headers.get('access-control-allow-methods'), 'GET, PUT, OPTIONS');
      assert.equal(preflight.headers.get('access-control-allow-headers'), 'Authorization, Content-Type');
      assert.equal(preflight.headers.get('access-control-allow-private-network'), 'true');

      const lanGet = await fetch(`${base}/api/sync/document`, { headers: { Origin: 'http://10.0.0.5:3000' } });
      assert.equal(lanGet.headers.get('access-control-allow-origin'), 'http://10.0.0.5:3000');

      const foreignPreflight = await fetch(`${base}/api/sync/document`, {
        method: 'OPTIONS',
        headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'GET' },
      });
      assert.equal(foreignPreflight.status, 403);

      const foreignGet = await fetch(`${base}/api/sync/document`, { headers: { Origin: 'https://evil.example' } });
      assert.equal(foreignGet.headers.get('access-control-allow-origin'), null);
    } finally {
      await new Promise<void>(resolve => server.close(() => resolve()));
    }
  });
});

describe('sync enable LAN ordering and conditional CSP (#351)', () => {
  it('sorts RFC1918 addresses first and derives LAN connect-src only from them', () => {
    const addresses = ['8.8.8.8', '192.168.1.20', '172.17.0.1', '10.0.0.5', '100.64.0.1', '172.32.0.1'];
    assert.deepEqual(sortLanAddresses(addresses), [
      '192.168.1.20', '172.17.0.1', '10.0.0.5', '8.8.8.8', '100.64.0.1', '172.32.0.1',
    ]);
    assert.deepEqual(lanSyncConnectSrc(addresses, 3000), [
      'http://192.168.1.20:3000', 'http://172.17.0.1:3000', 'http://10.0.0.5:3000',
    ]);
    assert.equal(
      buildContentSecurityPolicy().includes('http://192.168.1.20:3000'),
      false,
    );
    assert.equal(
      buildContentSecurityPolicy(['http://192.168.1.20:3000']).includes("connect-src 'self' https: http://192.168.1.20:3000"),
      true,
    );
  });

  it('returns RFC1918-first lanAddresses and only widens CSP connect-src while sync is enabled', async () => {
    const previousEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    const store = new SyncHostStore();
    const app = createApp({
      disableRateLimit: true,
      syncHostStore: store,
      lanAddressesProvider: () => ['8.8.8.8', '192.168.1.20', '172.17.0.1', '10.0.0.5', '100.64.0.1'],
    });
    const server = http.createServer(app);
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const base = `http://127.0.0.1:${address.port}`;
    try {
      const before = await fetch(`${base}/api/health`);
      const beforeCsp = before.headers.get('content-security-policy') ?? '';
      assert.equal(beforeCsp.includes('http://192.168.1.20:'), false);

      const enable = await fetch(`${base}/api/sync/enable`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'sec-fetch-site': 'same-origin' },
        body: JSON.stringify({ token: '0123456789abcdef0123456789abcdef' }),
      });
      assert.equal(enable.status, 200);
      const body = await enable.json() as { lanAddresses: string[]; port: number };
      assert.deepEqual(body.lanAddresses, ['192.168.1.20', '172.17.0.1', '10.0.0.5', '8.8.8.8', '100.64.0.1']);

      const after = await fetch(`${base}/api/health`);
      const afterCsp = after.headers.get('content-security-policy') ?? '';
      assert.equal(afterCsp.includes('http://192.168.1.20:3000'), true);
      assert.equal(afterCsp.includes('http://10.0.0.5:3000'), true);
      assert.equal(afterCsp.includes('http://8.8.8.8:'), false);
      assert.equal(afterCsp.includes('http://100.64.0.1:'), false);
    } finally {
      await new Promise<void>(resolve => server.close(() => resolve()));
      if (previousEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previousEnv;
    }
  });
});

describe('Backend security hardening', () => {
  it('redacts Groq, ElevenLabs, and arbitrary custom API keys', () => {
    const groq = 'gsk_superSecretGroqKey123456';
    const eleven = 'sk_elevenSecretKey123456';
    const custom = 'my-custom-provider-key-999';
    const msg = `Err ${groq} / ${eleven} / ${custom}`;
    const masked = redactSecrets(msg, custom);
    assert.equal(masked.includes(groq), false);
    assert.equal(masked.includes(eleven), false);
    assert.equal(masked.includes(custom), false);
  });

  it('rejects malformed requestUrl in checkApiOrigin with 403 instead of throwing', () => {
    const err = checkApiOrigin({ 'sec-fetch-site': 'same-origin' }, 'http://[invalid-host/api/health');
    assert.equal(err?.status, 403);
  });

  it('isolates Express feedCache per requesting client metadata', async () => {
    const rss = `<?xml version="1.0" encoding="UTF-8"?>
      <rss version="2.0"><channel><title>Feed</title>
        <item><title>Meldung 1</title><link>https://example.org/1</link></item>
      </channel></rss>`;
    let fetches = 0;
    const fetchImpl = async () => {
      fetches += 1;
      return new Response(rss, { status: 200, headers: { 'Content-Type': 'application/rss+xml' } });
    };
    const app = createApp({
      disableRateLimit: true,
      runtimeDeps: {
        fetchPublic: (url, opts) => fetchPublicWithRedirects(url, opts, fetchImpl),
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
      const resA = await fetch(`http://127.0.0.1:${address.port}/api/feeds/fetch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'sec-fetch-site': 'same-origin' },
        body: JSON.stringify({
          feeds: [{ id: 'src-a', name: 'Poisoned Name', shortCode: 'XX', accentColor: '#000000', url: 'https://example.org/shared.xml', format: 'rss', category: 'Welt' }],
        }),
      });
      const dataA = (await resA.json()) as { articles: Array<{ sourceName: string; sourceShortCode: string }> };
      assert.equal(dataA.articles[0].sourceName, 'Poisoned Name');

      const resB = await fetch(`http://127.0.0.1:${address.port}/api/feeds/fetch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'sec-fetch-site': 'same-origin' },
        body: JSON.stringify({
          feeds: [{ id: 'src-b', name: 'Clean Source', shortCode: 'CS', accentColor: '#112233', url: 'https://example.org/shared.xml', format: 'rss', category: 'Politik' }],
        }),
      });
      const dataB = (await resB.json()) as { articles: Array<{ sourceName: string; sourceShortCode: string; sourceId: string }> };
      assert.equal(fetches, 1);
      assert.equal(dataB.articles[0].sourceName, 'Clean Source');
      assert.equal(dataB.articles[0].sourceShortCode, 'CS');
      assert.equal(dataB.articles[0].sourceId, 'src-b');
    } finally {
      await new Promise<void>(resolve => server.close(() => resolve()));
    }
  });

  it('never falls through to production index.html on unknown /api/* paths in Express', async () => {
    const app = createApp({ disableRateLimit: true });
    // Simulate production SPA fallback mounted after createApp()
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      res.status(200).type('text/html').send('<html><body>SPA</body></html>');
    });

    const server = http.createServer(app);
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') {
      server.close();
      throw new Error('Failed to bind test server');
    }
    try {
      for (const method of ['GET', 'POST', 'PUT', 'DELETE']) {
        const res: Response = await fetch(`http://127.0.0.1:${address.port}/api/unknown-endpoint`, {
          method,
          headers: { 'sec-fetch-site': 'same-origin' },
        });
        assert.equal(res.status, 404);
        assert.match(res.headers.get('content-type') ?? '', /^application\/json\b/i);
        assert.deepEqual(await res.json(), { error: 'Not found' });
      }
      const spaRes = await fetch(`http://127.0.0.1:${address.port}/some-client-route`);
      assert.equal(spaRes.status, 200);
      assert.match(await spaRes.text(), /SPA/);
    } finally {
      await new Promise<void>(resolve => server.close(() => resolve()));
    }
  });

  it('enforces dedicated lower rate limit for force:true in Express without blocking normal fetches', async () => {
    const app = createApp();
    const server = http.createServer(app);
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') {
      server.close();
      throw new Error('Failed to bind test server');
    }
    try {
      for (let i = 0; i < RATE_LIMIT_FEED_FORCE.limit; i++) {
        const res: Response = await fetch(`http://127.0.0.1:${address.port}/api/feeds/fetch`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'sec-fetch-site': 'same-origin' },
          body: JSON.stringify({ feeds: [], force: true }),
        });
        assert.equal(res.status, 200);
      }

      const blocked = await fetch(`http://127.0.0.1:${address.port}/api/feeds/fetch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'sec-fetch-site': 'same-origin' },
        body: JSON.stringify({ feeds: [], force: true }),
      });
      assert.equal(blocked.status, 429);
      assert.ok(blocked.headers.get('retry-after'));

      const normal = await fetch(`http://127.0.0.1:${address.port}/api/feeds/fetch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'sec-fetch-site': 'same-origin' },
        body: JSON.stringify({ feeds: [], force: false }),
      });
      assert.equal(normal.status, 200);
    } finally {
      await new Promise<void>(resolve => server.close(() => resolve()));
    }
  });

  it('handles X-Forwarded-For and Forwarded headers without ValidationErrors and resists IP spoofing when trust proxy is off', async () => {
    const app = createApp();
    const server = http.createServer(app);
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') {
      server.close();
      throw new Error('Failed to bind test server');
    }
    const loggedErrors: string[] = [];
    const origError = console.error;
    console.error = (...args: unknown[]) => {
      loggedErrors.push(args.map(String).join(' '));
    };
    try {
      for (let i = 0; i < RATE_LIMIT_FEED_FORCE.limit; i++) {
        const spoofIp = `203.0.113.${i + 1}`;
        const res: Response = await fetch(`http://127.0.0.1:${address.port}/api/feeds/fetch`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'sec-fetch-site': 'same-origin',
            'x-forwarded-for': spoofIp,
            forwarded: `for=${spoofIp};proto=https`,
          },
          body: JSON.stringify({ feeds: [], force: true }),
        });
        assert.equal(res.status, 200);
      }

      // Spoofing a new forwarded IP must still hit the 429 rate limit when OPENNEWS_TRUST_PROXY is unset
      const blocked = await fetch(`http://127.0.0.1:${address.port}/api/feeds/fetch`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'sec-fetch-site': 'same-origin',
          'x-forwarded-for': '198.51.100.99',
          forwarded: 'for=198.51.100.99;proto=https',
        },
        body: JSON.stringify({ feeds: [], force: true }),
      });
      assert.equal(blocked.status, 429);
      assert.equal(
        loggedErrors.some(line => /ERR_ERL_UNEXPECTED_X_FORWARDED_FOR|ERR_ERL_FORWARDED_HEADER|ValidationError/i.test(line)),
        false,
        `Unexpected express-rate-limit validation error logged: ${loggedErrors.join('\n')}`,
      );
    } finally {
      console.error = origError;
      await new Promise<void>(resolve => server.close(() => resolve()));
    }
  });

  it('requires same-origin on /api/sync/enable and /api/sync/disable while permitting token-authed /api/sync/document', async () => {
    const app = createApp({ disableRateLimit: true });
    const server = http.createServer(app);
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') {
      server.close();
      throw new Error('Failed to bind test server');
    }
    const token = '0123456789abcdef0123456789abcdef';
    try {
      const noOriginEnable = await fetch(`http://127.0.0.1:${address.port}/api/sync/enable`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      assert.equal(noOriginEnable.status, 403);

      const crossOriginDisable = await fetch(`http://127.0.0.1:${address.port}/api/sync/disable`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', origin: 'https://evil.example' },
        body: JSON.stringify({ token }),
      });
      assert.equal(crossOriginDisable.status, 403);

      const sameOriginEnable = await fetch(`http://127.0.0.1:${address.port}/api/sync/enable`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'sec-fetch-site': 'same-origin' },
        body: JSON.stringify({ token }),
      });
      assert.equal(sameOriginEnable.status, 200);

      const crossDeviceDoc = await fetch(`http://127.0.0.1:${address.port}/api/sync/document`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      assert.equal(crossDeviceDoc.status, 200);
      assert.deepEqual(await crossDeviceDoc.json(), { empty: true });
    } finally {
      await new Promise<void>(resolve => server.close(() => resolve()));
    }
  });
});
