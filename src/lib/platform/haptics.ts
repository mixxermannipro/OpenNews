import { Capacitor, registerPlugin } from '@capacitor/core';

export type HapticStyle = 'selection' | 'toggle' | 'impact' | 'success' | 'warning';

export function isReducedMotionActive(motionPreference?: string): boolean {
  if (motionPreference === 'reduced') return true;
  if (typeof document !== 'undefined' && document.documentElement?.getAttribute('data-motion') === 'reduced') {
    return true;
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  return false;
}

export interface OpenNewsHapticsPlugin {
  trigger(options: { style: HapticStyle }): Promise<void>;
}

const OpenNewsHaptics = registerPlugin<OpenNewsHapticsPlugin>('OpenNewsHaptics');

/**
 * Tactile vibration patterns (ms) used as a subtle web fallback when the native
 * Android Capacitor Haptics plugin is not present.
 */
export const HAPTIC_VIBRATION_MS: Record<HapticStyle, number | number[]> = {
  selection: 5,
  toggle: 8,
  impact: 10,
  success: [8, 28, 12],
  warning: [14, 30, 14],
};

let hapticsEnabledState = true;

export function setHapticsEnabled(enabled: boolean): void {
  hapticsEnabledState = enabled !== false;
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.dataset.haptics = hapticsEnabledState ? 'on' : 'off';
  }
}

export function isHapticsEnabled(): boolean {
  if (typeof document !== 'undefined' && document.documentElement?.getAttribute('data-haptics') === 'off') {
    return false;
  }
  return hapticsEnabledState;
}

export interface TriggerHapticOptions {
  enabled?: boolean;
  motionPreference?: string;
  nativePlugin?: Pick<OpenNewsHapticsPlugin, 'trigger'> | null;
}

/**
 * Determines whether a haptic cue should fire given the user's haptics toggle and
 * reduced-motion preference.
 */
export function shouldTriggerHaptic(options?: Pick<TriggerHapticOptions, 'enabled' | 'motionPreference'>): boolean {
  const enabled = options?.enabled !== undefined ? options.enabled : isHapticsEnabled();
  if (!enabled) return false;
  if (isReducedMotionActive(options?.motionPreference)) return false;
  return true;
}

function getActiveNativePlugin(
  override?: Pick<OpenNewsHapticsPlugin, 'trigger'> | null,
): Pick<OpenNewsHapticsPlugin, 'trigger'> | null {
  if (override !== undefined) return override;
  try {
    if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('OpenNewsHaptics')) {
      return OpenNewsHaptics;
    }
  } catch {
    // Non-Capacitor / unit test environment
  }
  return null;
}

/**
 * Triggers subtle HIG-aligned tactile feedback:
 * - Android (Capacitor): native View.performHapticFeedback via OpenNewsHaptics plugin
 * - Web: subtle navigator.vibrate fallback where supported
 * Automatically suppressed when haptics are disabled or reduced motion is active.
 */
export function triggerHaptic(style: HapticStyle = 'selection', options?: TriggerHapticOptions): boolean {
  if (!shouldTriggerHaptic(options)) return false;

  const nativePlugin = getActiveNativePlugin(options?.nativePlugin);
  if (nativePlugin) {
    try {
      void Promise.resolve(nativePlugin.trigger({ style })).catch(() => undefined);
      return true;
    } catch {
      return false;
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(HAPTIC_VIBRATION_MS[style]);
      return true;
    } catch {
      return false;
    }
  }

  return false;
}
