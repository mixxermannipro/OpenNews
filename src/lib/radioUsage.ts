import type { AppLanguage } from '../types/news';
import type { RadioStation } from './radioCatalog';

export const RADIO_PLAY_COUNTS_STORAGE_KEY = 'opennews_radio_play_counts';

export type RadioPlayCounts = Record<string, number>;

const DACH_REGIONS = new Set(['DE', 'AT', 'CH']);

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
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(RADIO_PLAY_COUNTS_STORAGE_KEY);
    if (!raw) return {};
    return normalizeRadioPlayCounts(JSON.parse(raw));
  } catch {
    return {};
  }
}

export function writeRadioPlayCounts(counts: RadioPlayCounts): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(RADIO_PLAY_COUNTS_STORAGE_KEY, JSON.stringify(normalizeRadioPlayCounts(counts)));
  } catch {
    // Ignore storage write failure in private mode or constrained quota
  }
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
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(RADIO_PLAY_COUNTS_STORAGE_KEY);
    }
  } catch {
    // Ignore storage removal failure
  }
  return {};
}

export function rankRadioStations(
  stations: readonly RadioStation[],
  options: {
    favoriteIds?: readonly string[];
    playCounts?: RadioPlayCounts;
    language?: AppLanguage;
  } = {},
): RadioStation[] {
  const { favoriteIds = [], playCounts = {}, language = 'de' } = options;
  const favorites = new Set(favoriteIds);

  const score = (station: RadioStation): number => {
    let total = 0;
    if (favorites.has(station.id)) total += 10_000;
    const plays = playCounts[station.id] ?? 0;
    if (plays > 0) total += 1_000 + Math.min(5_000, plays * 50);
    if (station.language === language) total += 300;
    if (DACH_REGIONS.has(station.region)) total += 60;
    if (station.category === 'news') total += 20;
    total += Math.max(0, 120 - station.popularityRank);
    return total;
  };

  return [...stations].sort((a, b) => score(b) - score(a) || a.popularityRank - b.popularityRank);
}
