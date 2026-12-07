export const DOCK_DRAG_THRESHOLD_PX = 6;
export const DOCK_CANCEL_MARGIN_Y_PX = 72;
export const DOCK_CANCEL_MARGIN_X_PX = 48;

export interface DockMetrics {
  left: number;
  top: number;
  width: number;
  height: number;
  padding: number;
  tabCount: number;
}

export interface DockScrubPoint {
  x: number;
  y: number;
}

/**
 * Returns true when the pointer has moved far enough outside the dock pill that
 * releasing should cancel the scrub and restore the original tab.
 */
export function isPointOutsideCancelZone(metrics: DockMetrics, point: DockScrubPoint): boolean {
  return (
    point.y < metrics.top - DOCK_CANCEL_MARGIN_Y_PX ||
    point.y > metrics.top + metrics.height + DOCK_CANCEL_MARGIN_Y_PX ||
    point.x < metrics.left - DOCK_CANCEL_MARGIN_X_PX ||
    point.x > metrics.left + metrics.width + DOCK_CANCEL_MARGIN_X_PX
  );
}

/**
 * Maps a horizontal pointer coordinate onto both the snapped tab index (0..N-1)
 * and the continuous pill translation offset (`--dock-x`) centered under the finger.
 */
export function resolveDockScrubPosition(
  metrics: DockMetrics,
  clientX: number,
): { index: number; continuousIndex: number } {
  const count = Math.max(1, metrics.tabCount);
  const trackLeft = metrics.left + metrics.padding;
  const trackWidth = Math.max(1, metrics.width - metrics.padding * 2);
  const slotWidth = trackWidth / count;
  const relative = (clientX - trackLeft) / slotWidth;
  const index = Math.min(count - 1, Math.max(0, Math.floor(relative)));
  const continuousIndex = Math.min(count - 1, Math.max(0, relative - 0.5));
  return { index, continuousIndex };
}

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

/** Triggers a subtle tick haptic feedback on tab change unless reduced motion is active. */
export function triggerDockHaptic(motionPreference?: string): boolean {
  if (isReducedMotionActive(motionPreference)) return false;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(5);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}
