import { isReducedMotionActive } from '../platform/haptics';

export interface ViewTransitionDocument {
  startViewTransition?: (updateCallback: () => void) => { finished?: Promise<unknown> };
}

export interface RunViewTransitionOptions {
  motionPreference?: string;
  doc?: ViewTransitionDocument | null;
}

/**
 * Runs a DOM/React state transition wrapped in the native View Transitions API
 * when supported by the browser and motion is not reduced. Falls back cleanly
 * to invoking `update()` synchronously otherwise.
 */
export function runViewTransition(update: () => void, options?: RunViewTransitionOptions): boolean {
  if (isReducedMotionActive(options?.motionPreference)) {
    update();
    return false;
  }

  const targetDoc: ViewTransitionDocument | null =
    options?.doc !== undefined
      ? options.doc
      : (typeof document !== 'undefined' ? (document as unknown as ViewTransitionDocument) : null);

  if (targetDoc && typeof targetDoc.startViewTransition === 'function') {
    try {
      targetDoc.startViewTransition(update);
      return true;
    } catch {
      update();
      return false;
    }
  }

  update();
  return false;
}
