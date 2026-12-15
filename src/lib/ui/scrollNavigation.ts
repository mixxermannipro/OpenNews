const HIDE_DISTANCE = 36;
const SHOW_DISTANCE = 12;
/**
 * Counter-movements of at most this many pixels are finger jitter (touch
 * settling/bounce), not a direction change: they neither reset nor add to
 * the accumulated distance. Without this, a short upward flick that ends
 * with a 1–2px settle bounce would leave the dock hidden until the top.
 */
const JITTER_TOLERANCE_PX = 2;

export function trackNavigationScroll(initialTop: number) {
  let previousTop = initialTop;
  let distance = 0;
  let hidden = false;

  return (scrollTop: number, maxScrollTop: number) => {
    const top = Math.max(0, Math.min(scrollTop, maxScrollTop));
    const delta = top - previousTop;
    previousTop = top;

    if (top === 0) {
      distance = 0;
      hidden = false;
    } else if (delta !== 0) {
      const isCounterJitter = distance !== 0
        && Math.sign(delta) !== Math.sign(distance)
        && Math.abs(delta) <= JITTER_TOLERANCE_PX;
      if (!isCounterJitter) {
        distance = Math.sign(delta) === Math.sign(distance) ? distance + delta : delta;
        if (distance >= HIDE_DISTANCE) hidden = true;
        if (distance <= -SHOW_DISTANCE) hidden = false;
      }
    }

    return hidden;
  };
}
