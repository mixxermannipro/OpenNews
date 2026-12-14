import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HAPTIC_VIBRATION_MS,
  isHapticsEnabled,
  setHapticsEnabled,
  shouldTriggerHaptic,
  triggerHaptic,
  type HapticStyle,
} from './haptics.ts';

test('shouldTriggerHaptic respects haptics toggle and reduced motion', () => {
  setHapticsEnabled(true);
  assert.equal(isHapticsEnabled(), true);
  assert.equal(shouldTriggerHaptic({ motionPreference: 'system' }), true);
  assert.equal(shouldTriggerHaptic({ motionPreference: 'reduced' }), false);

  setHapticsEnabled(false);
  assert.equal(isHapticsEnabled(), false);
  assert.equal(shouldTriggerHaptic({ motionPreference: 'system' }), false);
  assert.equal(shouldTriggerHaptic({ enabled: true, motionPreference: 'system' }), true);

  setHapticsEnabled(true);
});

test('triggerHaptic delegates to native Capacitor plugin when provided', () => {
  setHapticsEnabled(true);
  const styles: HapticStyle[] = [];
  const fakePlugin = {
    trigger: async ({ style }: { style: HapticStyle }) => {
      styles.push(style);
    },
  };

  assert.equal(triggerHaptic('toggle', { motionPreference: 'system', nativePlugin: fakePlugin }), true);
  assert.equal(triggerHaptic('success', { motionPreference: 'system', nativePlugin: fakePlugin }), true);
  assert.equal(triggerHaptic('selection', { motionPreference: 'reduced', nativePlugin: fakePlugin }), false);
  assert.equal(triggerHaptic('impact', { enabled: false, motionPreference: 'system', nativePlugin: fakePlugin }), false);

  assert.deepEqual(styles, ['toggle', 'success']);
});

test('triggerHaptic falls back to navigator.vibrate with expected patterns on web', () => {
  setHapticsEnabled(true);
  const calls: Array<number | number[]> = [];
  const originalNavigator = globalThis.navigator;
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      vibrate: (pattern: number | number[]) => {
        calls.push(pattern);
        return true;
      },
    },
  });

  try {
    assert.equal(triggerHaptic('selection', { motionPreference: 'system', nativePlugin: null }), true);
    assert.equal(triggerHaptic('toggle', { motionPreference: 'system', nativePlugin: null }), true);
    assert.equal(triggerHaptic('success', { motionPreference: 'system', nativePlugin: null }), true);
    assert.equal(triggerHaptic('warning', { motionPreference: 'reduced', nativePlugin: null }), false);

    setHapticsEnabled(false);
    assert.equal(triggerHaptic('impact', { motionPreference: 'system', nativePlugin: null }), false);

    assert.deepEqual(calls, [
      HAPTIC_VIBRATION_MS.selection,
      HAPTIC_VIBRATION_MS.toggle,
      HAPTIC_VIBRATION_MS.success,
    ]);
  } finally {
    setHapticsEnabled(true);
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: originalNavigator,
    });
  }
});
