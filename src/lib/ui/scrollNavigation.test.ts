import assert from 'node:assert/strict';
import test from 'node:test';
import { trackNavigationScroll } from './scrollNavigation';

test('hides after sustained downward scrolling and shows on a small upward scroll', () => {
  const track = trackNavigationScroll(0);
  assert.equal(track(12, 500), false);
  assert.equal(track(30, 500), false);
  assert.equal(track(40, 500), true);
  assert.equal(track(37, 500), true);
  assert.equal(track(25, 500), false);
});

test('ignores jitter and resets at the top', () => {
  const track = trackNavigationScroll(0);
  // ±2px counter-movement is finger jitter: it neither resets nor adds to the
  // accumulated distance, so the downward run still hides near 36px net.
  assert.equal(track(20, 500), false);
  assert.equal(track(18, 500), false);
  assert.equal(track(35, 500), true);
  assert.equal(track(33, 500), true);
  assert.equal(track(49, 500), true);
  assert.equal(track(71, 500), true);
  assert.equal(track(0, 500), false);
});

test('shows again after a short upward scroll even with small settle jitter', () => {
  const track = trackNavigationScroll(0);
  assert.equal(track(120, 500), true);
  // Up 5px, tiny +2px settle bounce (finger lifting), then up 7px more:
  // total upward movement is 12px, so the dock must come back without
  // requiring a scroll all the way to the top.
  assert.equal(track(115, 500), true);
  assert.equal(track(117, 500), true);
  assert.equal(track(110, 500), false);
});

test('a larger reversal still resets the accumulated distance', () => {
  const track = trackNavigationScroll(0);
  assert.equal(track(30, 500), false);
  assert.equal(track(20, 500), false); // -10 reversal resets the down-run
  assert.equal(track(45, 500), false); // only +25 since the reversal
  assert.equal(track(60, 500), true); // +40 since the reversal
});

test('ignores overscroll at both ends and starts visible on an already scrolled page', () => {
  const track = trackNavigationScroll(250);
  assert.equal(track(250, 500), false);
  assert.equal(track(500, 500), true);
  assert.equal(track(530, 500), true);
  assert.equal(track(500, 500), true);
  assert.equal(track(484, 500), false);
  assert.equal(track(-40, 500), false);
  assert.equal(track(0, 500), false);
});
