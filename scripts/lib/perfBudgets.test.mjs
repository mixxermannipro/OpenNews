import assert from 'node:assert/strict';
import test from 'node:test';
import { PERF_BUDGETS, medianNumber, medianVitalsRuns } from './perfBudgets.mjs';

test('medianNumber picks the middle value and handles even counts', () => {
  assert.equal(medianNumber([3, 1, 2]), 2);
  assert.equal(medianNumber([10, 20]), 15);
  assert.equal(medianNumber([7]), 7);
  assert.equal(medianNumber([]), 0);
});

test('medianVitalsRuns medians each metric across runs', () => {
  const run = (lcpMs, cls, openReaderMs) => ({
    home: { fcpMs: 100, lcpMs, cls, tbtMs: 10, inpMs: 20 },
    reader: { openReaderMs, summaryMs: 30, cls: 0.01, tbtMs: 0, inpMs: 30 },
    settings: { openSettingsMs: 50, searchMs: 5, cls: 0.01, tbtMs: 0, inpMs: 5 },
  });
  const median = medianVitalsRuns([run(1900, 0.01, 880), run(2500, 0.03, 990), run(1940, 0.02, 890)]);
  assert.equal(median.home.lcpMs, 1940);
  assert.equal(median.home.cls, 0.02);
  assert.equal(median.reader.openReaderMs, 890);
});

test('budgets carry the justified limits for entry, CSS, reader and settings', () => {
  assert.equal(PERF_BUDGETS.initialJsGzipKiB, 210);
  assert.ok(PERF_BUDGETS.cssGzipKiB >= 21 && PERF_BUDGETS.cssGzipKiB <= 30, `css budget ${PERF_BUDGETS.cssGzipKiB}`);
  assert.ok(PERF_BUDGETS.readerOpenMs > 880 && PERF_BUDGETS.readerOpenMs <= 2000, `reader ${PERF_BUDGETS.readerOpenMs}`);
  assert.ok(PERF_BUDGETS.settingsOpenMs > 1000 && PERF_BUDGETS.settingsOpenMs <= 2200, `settings ${PERF_BUDGETS.settingsOpenMs}`);
  assert.equal(PERF_BUDGETS.lcpMs, 2800);
});
