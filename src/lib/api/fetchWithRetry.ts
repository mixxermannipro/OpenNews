export interface FetchWithRetryOptions {
  /** Per-attempt timeout in milliseconds (default: 12000ms). */
  timeoutMs?: number;
  /** Maximum retry attempts after the first failure (default: 2). */
  maxRetries?: number;
  /** Initial exponential backoff delay in milliseconds (default: 400ms). */
  baseDelayMs?: number;
  /** Optional external AbortSignal to cancel in-flight request or backoff wait. */
  signal?: AbortSignal;
  /** Optional injectable fetch implementation for unit tests. */
  fetchImpl?: typeof fetch;
}

import { parseRetryAfterSeconds } from './retryAfter.ts';

/** Longest Retry-After hint we will actually wait out before retrying. */
const MAX_RETRY_WAIT_MS = 30_000;

const RETRYABLE_HTTP_STATUSES = new Set([408, 500, 502, 503, 504]);

function isAbortError(error: unknown): boolean {
  return error instanceof Error && (error.name === 'AbortError' || /abort/i.test(error.message));
}

function waitWithSignal(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new DOMException('Aborted', 'AbortError'));
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Performs a fetch with a per-attempt AbortController timeout and exponential
 * backoff retry for transient network / 5xx gateway errors (never retries 429
 * rate limits or 4xx client errors, and always cleans up timers & listeners).
 */
export async function fetchWithRetry(
  input: RequestInfo | URL,
  init: RequestInit = {},
  options: FetchWithRetryOptions = {},
): Promise<Response> {
  const {
    timeoutMs = 12_000,
    maxRetries = 2,
    baseDelayMs = 400,
    signal: externalSignal = init.signal ?? undefined,
    fetchImpl = fetch,
  } = options;

  let lastError: unknown;
  let lastResponse: Response | null = null;
  let pendingRetryAfterMs = 0;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (externalSignal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    const controller = new AbortController();
    let timedOut = false;
    const onExternalAbort = () => controller.abort(externalSignal?.reason);
    externalSignal?.addEventListener('abort', onExternalAbort, { once: true });
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort(new DOMException('Request timeout', 'TimeoutError'));
    }, timeoutMs);

    try {
      const response = await fetchImpl(input, { ...init, signal: controller.signal });
      clearTimeout(timer);
      externalSignal?.removeEventListener('abort', onExternalAbort);

      if (!RETRYABLE_HTTP_STATUSES.has(response.status) || attempt === maxRetries) {
        return response;
      }
      // Respect Retry-After: wait at least the hinted pause before retrying.
      // Hints beyond the cap mean "come back much later" — return the
      // response instead of parking the caller, and let the caller surface
      // the pause (the header remains readable on the returned response).
      pendingRetryAfterMs = 0;
      const retryAfterSeconds = parseRetryAfterSeconds(response.headers.get('retry-after'));
      if (retryAfterSeconds !== undefined) {
        if (retryAfterSeconds * 1000 > MAX_RETRY_WAIT_MS) {
          return response;
        }
        pendingRetryAfterMs = retryAfterSeconds * 1000;
      }
      lastResponse = response;
    } catch (error) {
      clearTimeout(timer);
      externalSignal?.removeEventListener('abort', onExternalAbort);
      if (externalSignal?.aborted) {
        throw error;
      }
      lastError = timedOut ? new Error('Request timed out') : error;
      if (attempt === maxRetries || (isAbortError(error) && !timedOut)) {
        throw lastError;
      }
    }

    const jitter = Math.round(Math.random() * 120);
    const delayMs = Math.max(baseDelayMs * 2 ** attempt + jitter, pendingRetryAfterMs);
    pendingRetryAfterMs = 0;
    await waitWithSignal(delayMs, externalSignal);
  }

  if (lastResponse) return lastResponse;
  throw lastError instanceof Error ? lastError : new Error('Network request failed');
}
