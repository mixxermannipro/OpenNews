import { safeStorageGet, safeStorageRemove, safeStorageSet } from '../storage/storage';

export const RADIO_PLAY_COUNTS_STORAGE_KEY = 'opennews_radio_play_counts';

export type RadioPlayCounts = Record<string, number>;

function isValidCountsMap(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function normalizeRadioPlayCounts(raw: unknown): RadioPlayCounts {
  if (!isValidCountsMap(raw)) return {};
  const result: RadioPlayCounts = {};
  for (const [id, count] of Object.entries(raw)) {
    if (typeof id === 'string' && id.trim() && typeof count === 'number' && Number.isFinite(count) && count > 0) {
      result[id] = Math.min(100_000, Math.floor(count));
    }
  }
  return result;
}

export function readRadioPlayCounts(): RadioPlayCounts {
  const parsed = safeStorageGet<unknown>(RADIO_PLAY_COUNTS_STORAGE_KEY, null);
  return parsed ? normalizeRadioPlayCounts(parsed) : {};
}

export function writeRadioPlayCounts(counts: RadioPlayCounts): void {
  safeStorageSet(RADIO_PLAY_COUNTS_STORAGE_KEY, normalizeRadioPlayCounts(counts));
}

export function recordRadioPlay(counts: RadioPlayCounts, stationId: string): RadioPlayCounts {
  if (!stationId) return counts;
  const next: RadioPlayCounts = {
    ...counts,
    [stationId]: (counts[stationId] ?? 0) + 1,
  };
  writeRadioPlayCounts(next);
  return next;
}

export function resetRadioPlayCounts(): RadioPlayCounts {
  safeStorageRemove(RADIO_PLAY_COUNTS_STORAGE_KEY);
  return {};
}
