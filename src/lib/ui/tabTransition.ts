export type TabTransitionVia = 'swipe' | 'tap';

export interface TabTransitionInput {
  /** Dock index the user started from. */
  fromIndex: number;
  /** Dock index of the newly active tab. */
  toIndex: number;
  /** How the switch was triggered. */
  via: TabTransitionVia;
  /** Reduced motion (system setting or in-app preference) always wins. */
  reducedMotion?: boolean;
}

export interface TabTransitionMotion {
  /** -1 = backwards, 0 = no directional move, 1 = forwards. */
  direction: -1 | 0 | 1;
  /** True when the content should animate at all. */
  animate: boolean;
  /** Hard upper bound for the commit animation, in milliseconds. */
  durationMs: number;
  /** Horizontal entry offset of the incoming view, in pixels (sign = direction). */
  enterXPx: number;
}

/** A tap feels like the same move, only shorter. */
export const TAB_TAP_DURATION_MS = 200;
/** A swipe commit may take a little longer so the release can settle softly. */
export const TAB_SWIPE_DURATION_MS = 280;
export const TAB_TAP_ENTER_PX = 20;
export const TAB_SWIPE_ENTER_PX = 36;

/**
 * Resolves the directional content transition for a dock tab switch.
 *
 * The direction comes from start -> target, so a fast swipe across several
 * tabs lands directly on the target (intermediate tabs are never mounted or
 * flashed). Distance is capped per gesture kind, never grows with the number
 * of skipped tabs, and reduced motion turns the move into an instant change.
 */
export function resolveTabTransition(input: TabTransitionInput): TabTransitionMotion {
  const rawDirection = Math.sign(input.toIndex - input.fromIndex);
  const direction = (rawDirection === -1 || rawDirection === 1 ? rawDirection : 0) as -1 | 0 | 1;

  if (input.reducedMotion || direction === 0) {
    return { direction, animate: false, durationMs: 0, enterXPx: 0 };
  }

  const isSwipe = input.via === 'swipe';
  const enterXPx = (isSwipe ? TAB_SWIPE_ENTER_PX : TAB_TAP_ENTER_PX) * direction;
  return {
    direction,
    animate: true,
    durationMs: isSwipe ? TAB_SWIPE_DURATION_MS : TAB_TAP_DURATION_MS,
    enterXPx,
  };
}

/** Narrows an unknown dock-action argument (desktop header clicks pass a mouse event). */
export function resolveTabTransitionVia(meta?: unknown): TabTransitionVia {
  if (meta && typeof meta === 'object' && 'via' in meta) {
    return (meta as { via?: unknown }).via === 'swipe' ? 'swipe' : 'tap';
  }
  return 'tap';
}
