import assert from 'node:assert/strict';
import test from 'node:test';
import {
  TAB_SWIPE_DURATION_MS,
  TAB_SWIPE_ENTER_PX,
  TAB_TAP_DURATION_MS,
  TAB_TAP_ENTER_PX,
  resolveTabTransition,
  resolveTabTransitionVia,
} from './tabTransition.ts';

test('resolveTabTransition animates forwards on a swipe and caps distance/duration', () => {
  const motion = resolveTabTransition({ fromIndex: 0, toIndex: 3, via: 'swipe' });
  assert.equal(motion.direction, 1);
  assert.equal(motion.animate, true);
  assert.equal(motion.durationMs, TAB_SWIPE_DURATION_MS);
  assert.equal(motion.enterXPx, TAB_SWIPE_ENTER_PX);
  assert.ok(motion.durationMs <= 280);
});

test('resolveTabTransition animates backwards with a negative entry offset on a tap', () => {
  const motion = resolveTabTransition({ fromIndex: 2, toIndex: 0, via: 'tap' });
  assert.equal(motion.direction, -1);
  assert.equal(motion.animate, true);
  assert.equal(motion.durationMs, TAB_TAP_DURATION_MS);
  assert.equal(motion.enterXPx, -TAB_TAP_ENTER_PX);
});

test('resolveTabTransition stays put for same-tab targets (cancel / sub-pages)', () => {
  const motion = resolveTabTransition({ fromIndex: 3, toIndex: 3, via: 'swipe' });
  assert.deepEqual(motion, { direction: 0, animate: false, durationMs: 0, enterXPx: 0 });
});

test('resolveTabTransition is instant under reduced motion', () => {
  const motion = resolveTabTransition({ fromIndex: 0, toIndex: 1, via: 'swipe', reducedMotion: true });
  assert.equal(motion.animate, false);
  assert.equal(motion.durationMs, 0);
  assert.equal(motion.enterXPx, 0);
});

test('resolveTabTransitionVia treats mouse events and junk as taps', () => {
  assert.equal(resolveTabTransitionVia({ via: 'swipe' }), 'swipe');
  assert.equal(resolveTabTransitionVia({ via: 'tap' }), 'tap');
  assert.equal(resolveTabTransitionVia({}), 'tap');
  assert.equal(resolveTabTransitionVia(undefined), 'tap');
  assert.equal(resolveTabTransitionVia({ type: 'click' }), 'tap');
});
