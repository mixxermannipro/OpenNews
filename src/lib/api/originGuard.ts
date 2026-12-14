import type { RateLimitDecision, RateLimiter } from './types.ts';

export function createSlidingWindowLimiter(options: {
  windowMs: number;
  limit: number;
  maxKeys?: number;
}): RateLimiter {
  const { windowMs, limit, maxKeys = 5000 } = options;
  const buckets = new Map<string, number[]>();

  return {
    check(rawKey: string, now = Date.now()): RateLimitDecision {
      const key = rawKey || 'anonymous';
      const cutoff = now - windowMs;
      const existing = buckets.get(key) ?? [];
      const active = existing.filter((ts) => ts > cutoff);

      if (active.length >= limit) {
        const oldest = active[0] ?? now;
        const resetMs = Math.max(1000, oldest + windowMs - now);
        buckets.delete(key);
        buckets.set(key, active);
        return {
          allowed: false,
          limit,
          remaining: 0,
          resetSeconds: Math.ceil(resetMs / 1000),
        };
      }

      active.push(now);
      buckets.delete(key);
      buckets.set(key, active);
      while (buckets.size > maxKeys) {
        const oldestKey = buckets.keys().next().value;
        if (oldestKey === undefined) break;
        buckets.delete(oldestKey);
      }

      return {
        allowed: true,
        limit,
        remaining: Math.max(0, limit - active.length),
        resetSeconds: Math.ceil(windowMs / 1000),
      };
    },
  };
}

export function redactSecrets(input: string, apiKey?: string): string {
  if (!input) return '';
  let redacted = input
    .replace(/\bAIza[A-Za-z0-9_-]{10,}\b/g, '[REDACTED]')
    .replace(/\bsk-(?:proj-|ant-|or-|live-|test-)?[A-Za-z0-9_-]{10,}\b/g, '[REDACTED]')
    .replace(/\bsk_[A-Za-z0-9_-]{10,}\b/g, '[REDACTED]')
    .replace(/\bgsk_[A-Za-z0-9_-]{10,}\b/g, '[REDACTED]')
    .replace(/\bmistral-[A-Za-z0-9_-]{8,}\b/g, '[REDACTED]')
    .replace(/\bBearer\s+[A-Za-z0-9._:/+=-]{8,}/gi, 'Bearer [REDACTED]');
  const trimmedKey = apiKey?.trim();
  if (trimmedKey && trimmedKey.length >= 6) {
    redacted = redacted.split(trimmedKey).join('[REDACTED]');
  }
  return redacted;
}

export function safeUpstreamErrorMessage(raw: unknown, fallback: string, apiKey: string): string {
  const text = typeof raw === 'string' && raw.trim() ? raw.trim().slice(0, 300) : fallback;
  return redactSecrets(text, apiKey);
}

function readHeaderValue(
  headers: Headers | Record<string, string | string[] | undefined>,
  name: string,
): string {
  if (typeof (headers as Headers).get === 'function') {
    return (headers as Headers).get(name) ?? '';
  }
  const lower = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lower) {
      return Array.isArray(v) ? (v[0] ?? '') : (v ?? '');
    }
  }
  return '';
}

/**
 * Enforces Same-Origin protection on `/api/*`.
 * - `/api/health` is public unless an explicit foreign `Origin` is sent.
 * - All other endpoints require a matching `Origin` OR `Sec-Fetch-Site: same-origin`.
 */
export function checkApiOrigin(
  headers: Headers | Record<string, string | string[] | undefined>,
  requestUrl: string,
  configuredOrigin?: string,
  pathnameOverride?: string,
): { status: 403; error: string } | null {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(requestUrl);
  } catch {
    return { status: 403, error: 'Diese Herkunft ist nicht erlaubt.' };
  }
  const pathname = pathnameOverride ?? parsedUrl.pathname;
  const origin = readHeaderValue(headers, 'origin').trim();
  const site = readHeaderValue(headers, 'sec-fetch-site').trim().toLowerCase();
  let expected = parsedUrl.origin;
  if (configuredOrigin?.trim()) {
    const trimmed = configuredOrigin.trim();
    try {
      expected = new URL(trimmed).origin;
    } catch {
      expected = trimmed.replace(/\/+$/, '');
    }
  }

  if (pathname === '/api/health') {
    if (origin && origin !== expected && (configuredOrigin || site !== 'same-origin')) {
      return { status: 403, error: 'Diese Herkunft ist nicht erlaubt.' };
    }
    return null;
  }

  if (origin) {
    if (origin === expected) return null;
    if (!configuredOrigin && site === 'same-origin') return null;
    return { status: 403, error: 'Diese Herkunft ist nicht erlaubt.' };
  }

  if (site === 'same-origin') {
    return null;
  }

  return { status: 403, error: 'Diese Herkunft ist nicht erlaubt.' };
}

export function rateLimitHeaders(decision: RateLimitDecision): Record<string, string> {
  return {
    'RateLimit-Limit': String(decision.limit),
    'RateLimit-Remaining': String(decision.remaining),
    'RateLimit-Reset': String(decision.resetSeconds),
    ...(decision.allowed ? {} : { 'Retry-After': String(decision.resetSeconds) }),
  };
}
