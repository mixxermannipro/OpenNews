const MAX_RETRY_AFTER_SECONDS = 86_400;

/**
 * Parses a `Retry-After` header value (delta-seconds or HTTP-date) into
 * whole seconds from `nowMs`. Returns undefined for missing/invalid values
 * and clamps absurd values to one day so a hostile or broken upstream
 * cannot park clients indefinitely.
 */
export function parseRetryAfterSeconds(value: string | null | undefined, nowMs = Date.now()): number | undefined {
  if (value == null) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (/^\d+$/.test(trimmed)) {
    return Math.min(Number.parseInt(trimmed, 10), MAX_RETRY_AFTER_SECONDS);
  }
  // Signed/fractional numbers are neither delta-seconds nor HTTP-dates;
  // Date.parse would otherwise invent a date out of them.
  if (/^[+-]?\d/.test(trimmed)) return undefined;
  const dateMs = Date.parse(trimmed);
  if (Number.isNaN(dateMs)) return undefined;
  const seconds = Math.ceil((dateMs - nowMs) / 1000);
  return Math.min(Math.max(seconds, 0), MAX_RETRY_AFTER_SECONDS);
}
