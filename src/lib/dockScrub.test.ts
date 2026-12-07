import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DOCK_CANCEL_MARGIN_X_PX,
  DOCK_CANCEL_MARGIN_Y_PX,
  isPointOutsideCancelZone,
  isReducedMotionActive,
  resolveDockScrubPosition,
  triggerDockHaptic,
  type DockMetrics,
} from './dockScrub.ts';

const FOUR_TAB_DOCK: DockMetrics = {
  left: 15,
  top: 760,
  width: 360,
  height: 64,
  padding: 5,
  tabCount: 4,
};

test('resolveDockScrubPosition maps pointer X to snapped tab index and continuous centered pill offset', () => {
  // Inner track spans x = 20..370 (width 350, slotWidth = 87.5)
  const slotCenter = (slot: number) => 20 + (slot + 0.5) * 87.5;

  for (let i = 0; i < 4; i += 1) {
    const pos = resolveDockScrubPosition(FOUR_TAB_DOCK, slotCenter(i));
    assert.equal(pos.index, i);
    assert.ok(Math.abs(pos.continuousIndex - i) < 1e-6);
  }

  // Exact boundary between tab 1 and tab 2 (x = 20 + 2 * 87.5 = 195)
  const boundary = resolveDockScrubPosition(FOUR_TAB_DOCK, 20 + 2 * 87.5);
  assert.equal(boundary.index, 2);
  assert.ok(Math.abs(boundary.continuousIndex - 1.5) < 1e-6);

  // Clamping past left and right edges
  assert.deepEqual(resolveDockScrubPosition(FOUR_TAB_DOCK, -50), { index: 0, continuousIndex: 0 });
  assert.deepEqual(resolveDockScrubPosition(FOUR_TAB_DOCK, 999), { index: 3, continuousIndex: 3 });

  // Non-4 tab counts
  const threeTabs: DockMetrics = { left: 0, top: 0, width: 310, height: 60, padding: 5, tabCount: 3 };
  assert.equal(resolveDockScrubPosition(threeTabs, 255).index, 2);
});

test('isPointOutsideCancelZone detects points far above, below, or sideways from the dock', () => {
  assert.equal(isPointOutsideCancelZone(FOUR_TAB_DOCK, { x: 195, y: 792 }), false);
  assert.equal(isPointOutsideCancelZone(FOUR_TAB_DOCK, { x: 195, y: FOUR_TAB_DOCK.top - DOCK_CANCEL_MARGIN_Y_PX }), false);
  assert.equal(isPointOutsideCancelZone(FOUR_TAB_DOCK, { x: 195, y: FOUR_TAB_DOCK.top - DOCK_CANCEL_MARGIN_Y_PX - 1 }), true);
  assert.equal(
    isPointOutsideCancelZone(FOUR_TAB_DOCK, { x: 195, y: FOUR_TAB_DOCK.top + FOUR_TAB_DOCK.height + DOCK_CANCEL_MARGIN_Y_PX + 1 }),
    true,
  );
  assert.equal(isPointOutsideCancelZone(FOUR_TAB_DOCK, { x: FOUR_TAB_DOCK.left - DOCK_CANCEL_MARGIN_X_PX - 1, y: 792 }), true);
  assert.equal(
    isPointOutsideCancelZone(FOUR_TAB_DOCK, { x: FOUR_TAB_DOCK.left + FOUR_TAB_DOCK.width + DOCK_CANCEL_MARGIN_X_PX + 1, y: 792 }),
    true,
  );
});

test('isReducedMotionActive and triggerDockHaptic respect reduced motion and safely call vibrate', () => {
  assert.equal(isReducedMotionActive('reduced'), true);
  assert.equal(isReducedMotionActive('system'), false);

  const calls: Array<number | number[]> = [];
  const originalNavigator = globalThis.navigator;
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { vibrate: (pattern: number | number[]) => { calls.push(pattern); return true; } },
  });

  try {
    assert.equal(triggerDockHaptic('system'), true);
    assert.deepEqual(calls, [5]);

    assert.equal(triggerDockHaptic('reduced'), false);
    assert.deepEqual(calls, [5]);
  } finally {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: originalNavigator,
    });
  }
});
