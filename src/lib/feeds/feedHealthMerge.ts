import type { FeedHealth, FeedResult } from '../../types/feed';

/**
 * Merges one round of per-feed results into the persisted health record.
 * Pure so every fetch path (server batch, single-source retry, native
 * direct) records failures the same way: a failed feed keeps its last
 * successful timestamp, gains its failure kind/status and — when the
 * server served stale cached articles — the payload's fetch time.
 */
export function applyFeedResultsToHealth(
  previous: Record<string, FeedHealth>,
  results: FeedResult[],
  urlsBySourceId: Record<string, string>,
  checkedAt: number,
): Record<string, FeedHealth> {
  const next = { ...previous };
  for (const result of results) {
    const url = urlsBySourceId[result.sourceId];
    if (!url) continue;
    const last = previous[result.sourceId]?.url === url ? previous[result.sourceId] : undefined;
    const lastSuccess = result.ok
      ? checkedAt
      : Math.max(last?.lastSuccess ?? 0, result.lastSuccessAt ?? 0) || undefined;
    next[result.sourceId] = {
      url,
      checkedAt,
      ok: result.ok,
      count: result.count,
      lastSuccess,
      consecutiveFailures: result.ok ? 0 : (last?.consecutiveFailures ?? 0) + 1,
      lastErrorKind: result.ok ? undefined : result.errorKind,
      lastStatus: result.ok ? undefined : result.status,
      retryAfterSeconds: result.ok ? undefined : result.retryAfterSeconds,
      stale: result.ok ? undefined : result.stale,
    };
  }
  return next;
}
