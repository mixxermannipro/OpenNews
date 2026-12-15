/**
 * Single source of truth for the web performance budgets.
 * Used by scripts/check-web-budget.mjs (CI gate) and scripts/perf-audit.mjs
 * (--enforce) so the two can never drift apart.
 *
 * Values justified on 2026-12-15 from three median runs under the mobile
 * profile in perf-audit (390x844, 4x CPU, Slow 4G, 48-article fixture):
 * entry JS 206.7 KiB gzip (limit 210, raised 2026-12-11 for features
 * #282-#284 — reserve is thin, treat new entry-bundle growth as a review
 * item), CSS ~21 KiB gzip (limit 25), Home LCP median 1940 ms (limit
 * 2800 allows slower CI runners; strict Web-Vitals "good" is 2500),
 * Reader open median ~883 ms (limit 1500), Settings open median
 * ~996 ms (limit 1600). INP/CLS/TBT limits are unchanged strict values.
 */
export const PERF_BUDGETS = {
  initialJsGzipKiB: 210,
  cssGzipKiB: 25,
  lcpMs: 2800,
  inpMs: 250,
  cls: 0.1,
  tbtMs: 600,
  readerOpenMs: 1500,
  settingsOpenMs: 1600,
};

export function medianNumber(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Median of every numeric metric across repeated audit runs, so a single
 * noisy measurement cannot flip CI. Millisecond fields round to integers,
 * CLS keeps 4 decimals.
 */
export function medianVitalsRuns(runs) {
  if (!Array.isArray(runs) || runs.length === 0) return {};
  if (runs.length === 1) return runs[0];
  const sections = Object.keys(runs[0]);
  const median = {};
  for (const section of sections) {
    median[section] = {};
    for (const key of Object.keys(runs[0][section] ?? {})) {
      const values = runs.map((r) => r?.[section]?.[key]).filter((v) => typeof v === 'number');
      if (!values.length) continue;
      const value = medianNumber(values);
      median[section][key] = key === 'cls' ? Number(value.toFixed(4)) : Math.round(value);
    }
  }
  return median;
}
