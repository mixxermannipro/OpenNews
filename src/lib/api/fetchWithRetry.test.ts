import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fetchWithRetry } from './fetchWithRetry.ts';

describe('fetchWithRetry', () => {
  it('retries transient 503 responses and succeeds on subsequent attempt', async () => {
    let calls = 0;
    const mockFetch: typeof fetch = async () => {
      calls += 1;
      if (calls < 3) {
        return new Response('Service Unavailable', { status: 503 });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    const res = await fetchWithRetry(
      'https://example.org/api/feeds/fetch',
      { method: 'POST' },
      { maxRetries: 2, baseDelayMs: 5, timeoutMs: 2000, fetchImpl: mockFetch },
    );

    assert.equal(res.status, 200);
    assert.equal(calls, 3);
  });

  it('retries transient network errors and recovers cleanly', async () => {
    let calls = 0;
    const mockFetch: typeof fetch = async () => {
      calls += 1;
      if (calls === 1) {
        throw new TypeError('Failed to fetch');
      }
      return new Response('ok', { status: 200 });
    };

    const res = await fetchWithRetry(
      'https://example.org/api/feeds/fetch',
      {},
      { maxRetries: 2, baseDelayMs: 5, timeoutMs: 2000, fetchImpl: mockFetch },
    );

    assert.equal(res.status, 200);
    assert.equal(calls, 2);
  });

  it('does NOT retry 429 rate-limit or 400 client error responses', async () => {
    let rateCalls = 0;
    const rateRes = await fetchWithRetry(
      'https://example.org/api/feeds/fetch',
      {},
      {
        maxRetries: 2,
        baseDelayMs: 5,
        fetchImpl: async () => {
          rateCalls += 1;
          return new Response('Too Many Requests', { status: 429 });
        },
      },
    );
    assert.equal(rateRes.status, 429);
    assert.equal(rateCalls, 1);

    let badCalls = 0;
    const badRes = await fetchWithRetry(
      'https://example.org/api/feeds/fetch',
      {},
      {
        maxRetries: 2,
        baseDelayMs: 5,
        fetchImpl: async () => {
          badCalls += 1;
          return new Response('Bad Request', { status: 400 });
        },
      },
    );
    assert.equal(badRes.status, 400);
    assert.equal(badCalls, 1);
  });

  it('aborts hung requests when per-attempt timeout expires', async () => {
    let calls = 0;
    const slowFetch: typeof fetch = (_url, init) =>
      new Promise((_resolve, reject) => {
        calls += 1;
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });

    await assert.rejects(
      () =>
        fetchWithRetry(
          'https://example.org/slow',
          {},
          { maxRetries: 1, baseDelayMs: 5, timeoutMs: 25, fetchImpl: slowFetch },
        ),
      /timed out/i,
    );
    assert.equal(calls, 2);
  });

  it('honors external AbortSignal immediately without retrying', async () => {
    const controller = new AbortController();
    controller.abort();
    let calls = 0;
    await assert.rejects(
      () =>
        fetchWithRetry(
          'https://example.org/cancel',
          {},
          {
            maxRetries: 2,
            baseDelayMs: 5,
            signal: controller.signal,
            fetchImpl: async () => {
              calls += 1;
              return new Response('ok', { status: 200 });
            },
          },
        ),
      /Abort/i,
    );
    assert.equal(calls, 0);
  });

  it('waits at least the Retry-After hint before retrying a 503', async () => {
    let calls = 0;
    const started = Date.now();
    const res = await fetchWithRetry(
      'https://example.org/api/feeds/fetch',
      {},
      {
        maxRetries: 1,
        baseDelayMs: 5,
        timeoutMs: 5000,
        fetchImpl: async () => {
          calls += 1;
          if (calls === 1) {
            return new Response('busy', { status: 503, headers: { 'Retry-After': '1' } });
          }
          return new Response('ok', { status: 200 });
        },
      },
    );
    assert.equal(res.status, 200);
    assert.equal(calls, 2);
    assert.ok(Date.now() - started >= 900, `elapsed ${Date.now() - started}ms should respect Retry-After: 1`);
  });

  it('does not retry when Retry-After exceeds the wait cap, but returns the response', async () => {
    let calls = 0;
    const started = Date.now();
    const res = await fetchWithRetry(
      'https://example.org/api/feeds/fetch',
      {},
      {
        maxRetries: 2,
        baseDelayMs: 5,
        timeoutMs: 5000,
        fetchImpl: async () => {
          calls += 1;
          return new Response('busy', { status: 503, headers: { 'Retry-After': '3600' } });
        },
      },
    );
    assert.equal(res.status, 503);
    assert.equal(calls, 1);
    assert.ok(Date.now() - started < 900, 'must not park the caller for an hour');
  });
});
