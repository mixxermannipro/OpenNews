import { useEffect, useLayoutEffect, useRef, useState, type ComponentType, type CSSProperties, type PointerEvent, type RefObject } from 'react';
import {
  DOCK_DRAG_THRESHOLD_PX,
  isPointOutsideCancelZone,
  resolveDockScrubPosition,
  triggerDockHaptic,
  type DockMetrics,
} from '../../lib/ui/dockScrub';

/** How a dock switch was triggered; drives the content transition length. */
export interface DockActionMeta {
  via?: 'swipe' | 'tap';
}

export interface MobileDockItem {
  readonly id: string;
  readonly label: string;
  readonly shortLabel: string;
  readonly icon: ComponentType<{ size?: number; strokeWidth?: number; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  readonly action: (meta?: DockActionMeta) => void;
}

interface GestureState {
  pointerId: number | null;
  startX: number;
  startY: number;
  initialIndex: number;
  isDragging: boolean;
  cancelled: boolean;
  lastHapticIndex: number;
  metrics: DockMetrics;
  suppressNextClick: boolean;
}

const EMPTY_METRICS: DockMetrics = {
  left: 0,
  top: 0,
  width: 0,
  height: 0,
  padding: 5,
  tabCount: 4,
};

export function MobileDock({
  navRef,
  ariaLabel,
  items,
  activeIndex,
  inert = false,
  motionPreference,
}: {
  navRef: RefObject<HTMLElement | null>;
  ariaLabel: string;
  items: readonly MobileDockItem[];
  activeIndex: number;
  inert?: boolean;
  motionPreference?: string;
}) {
  const safeActiveIndex = Math.min(Math.max(0, activeIndex), Math.max(0, items.length - 1));
  const dockRef = useRef<HTMLDivElement | null>(null);
  const suppressTimerRef = useRef<number | null>(null);
  const [pressed, setPressed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  const [scrubTarget, setScrubTarget] = useState<number | null>(null);

  const gestureRef = useRef<GestureState>({
    pointerId: null,
    startX: 0,
    startY: 0,
    initialIndex: safeActiveIndex,
    isDragging: false,
    cancelled: false,
    lastHapticIndex: safeActiveIndex,
    metrics: EMPTY_METRICS,
    suppressNextClick: false,
  });

  useEffect(() => {
    return () => {
      if (suppressTimerRef.current !== null) {
        window.clearTimeout(suppressTimerRef.current);
      }
    };
  }, []);

  useLayoutEffect(() => {
    const dockEl = dockRef.current;
    if (!dockEl || gestureRef.current.isDragging) return;
    dockEl.style.setProperty('--dock-x', String(safeActiveIndex));
  }, [safeActiveIndex]);

  /**
   * The scroll-hidden dock stays in the tab order and accessibility tree on
   * purpose (main navigation must remain reachable). Any focus landing on a
   * dock button — keyboard Tab or screen-reader swipe, which does not trigger
   * CSS `:focus-visible` — reveals it again immediately.
   */
  const revealOnFocus = () => {
    navRef.current?.setAttribute('data-scroll-hidden', 'false');
    navRef.current?.closest('[data-nav-hidden]')?.removeAttribute('data-nav-hidden');
  };

  const endGestureUI = () => {
    setPressed(false);
    setDragging(false);
    setScrubbing(false);
    setScrubTarget(null);
    navRef.current?.setAttribute('data-scrubbing', 'false');
  };

  const resetToInitialPill = () => {
    const { initialIndex } = gestureRef.current;
    gestureRef.current.pointerId = null;
    gestureRef.current.isDragging = false;
    gestureRef.current.cancelled = false;
    dockRef.current?.style.setProperty('--dock-x', String(initialIndex));
    endGestureUI();
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const dockEl = dockRef.current;
    if (!dockEl || items.length === 0) return;

    const rect = dockEl.getBoundingClientRect();
    const computedPadding = parseFloat(getComputedStyle(dockEl).paddingLeft);
    const padding = Number.isFinite(computedPadding) ? computedPadding : 5;
    const metrics: DockMetrics = {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      padding,
      tabCount: items.length,
    };

    try {
      dockEl.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic pointer events in tests may not map to an active hardware pointer
    }

    gestureRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      initialIndex: safeActiveIndex,
      isDragging: false,
      cancelled: false,
      lastHapticIndex: safeActiveIndex,
      metrics,
      suppressNextClick: false,
    };

    setPressed(true);
    setScrubbing(true);
    navRef.current?.setAttribute('data-scrubbing', 'true');
    revealOnFocus();
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current;
    if (gesture.pointerId !== event.pointerId) return;
    const dockEl = dockRef.current;
    if (!dockEl) return;

    const distance = Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY);
    if (!gesture.isDragging && distance >= DOCK_DRAG_THRESHOLD_PX) {
      gesture.isDragging = true;
      setDragging(true);
    }
    if (!gesture.isDragging) return;

    if (isPointOutsideCancelZone(gesture.metrics, { x: event.clientX, y: event.clientY })) {
      if (!gesture.cancelled) {
        gesture.cancelled = true;
        setDragging(false);
        setScrubTarget(gesture.initialIndex);
        dockEl.style.setProperty('--dock-x', String(gesture.initialIndex));
      }
      return;
    }

    if (gesture.cancelled) {
      gesture.cancelled = false;
      setDragging(true);
    }

    const { index, continuousIndex } = resolveDockScrubPosition(gesture.metrics, event.clientX);
    dockEl.style.setProperty('--dock-x', String(continuousIndex));
    if (index !== gesture.lastHapticIndex) {
      gesture.lastHapticIndex = index;
      setScrubTarget(index);
      triggerDockHaptic(motionPreference);
    }
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current;
    if (gesture.pointerId !== event.pointerId) return;
    const dockEl = dockRef.current;

    try {
      dockEl?.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore if capture was not held or already released
    }

    const { isDragging: wasDragging, cancelled: wasCancelled, initialIndex, metrics } = gesture;
    gesture.pointerId = null;
    gesture.isDragging = false;
    gesture.cancelled = false;
    gesture.suppressNextClick = true;
    if (suppressTimerRef.current !== null) {
      window.clearTimeout(suppressTimerRef.current);
    }
    suppressTimerRef.current = window.setTimeout(() => {
      suppressTimerRef.current = null;
      gestureRef.current.suppressNextClick = false;
    }, 0);

    endGestureUI();

    if (wasCancelled) {
      dockEl?.style.setProperty('--dock-x', String(initialIndex));
      return;
    }

    const { index } = resolveDockScrubPosition(metrics, event.clientX);
    dockEl?.style.setProperty('--dock-x', String(index));

    if (wasDragging) {
      if (index !== initialIndex) {
        items[index]?.action({ via: 'swipe' });
      } else {
        dockEl?.style.setProperty('--dock-x', String(initialIndex));
      }
      return;
    }

    items[index]?.action({ via: 'tap' });
  };

  const handlePointerCancel = (event: PointerEvent<HTMLDivElement>) => {
    if (gestureRef.current.pointerId !== event.pointerId) return;
    try {
      dockRef.current?.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore if not captured
    }
    resetToInitialPill();
  };

  const handleLostPointerCapture = () => {
    if (gestureRef.current.pointerId === null) return;
    resetToInitialPill();
  };

  return (
    <nav
      ref={navRef}
      aria-label={ariaLabel}
      className="mobile-navigation"
      data-scroll-hidden="false"
      data-scrubbing={scrubbing ? 'true' : 'false'}
      inert={inert ? true : undefined}
      onFocusCapture={revealOnFocus}
    >
      <div
        ref={dockRef}
        className="liquid-glass-dock"
        data-pressed={pressed ? 'true' : undefined}
        data-dragging={dragging ? 'true' : undefined}
        style={{ '--dock-count': items.length } as CSSProperties}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onLostPointerCapture={handleLostPointerCapture}
      >
        <span className="dock-selection" aria-hidden="true" />
        {items.map(({ id, label, shortLabel, icon: Icon, action }, idx) => {
          const active = idx === safeActiveIndex;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                if (gestureRef.current.suppressNextClick) {
                  gestureRef.current.suppressNextClick = false;
                  return;
                }
                action({ via: 'tap' });
              }}
              aria-current={active ? 'page' : undefined}
              aria-label={label}
              data-scrub-target={scrubTarget === idx ? 'true' : undefined}
              className="dock-tab"
            >
              <Icon size={21} strokeWidth={active ? 2.25 : 1.9} aria-hidden="true" />
              <span className="dock-label" aria-hidden="true">{shortLabel}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
