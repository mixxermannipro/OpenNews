import React, { useEffect, useRef, useState } from 'react';
import { ThumbsDown } from 'lucide-react';
import { useI18n } from '../../lib/i18n/i18n';
import { triggerHaptic } from '../../lib/platform/haptics';
import { evaluateSwipeMove, shouldCommitSwipe, type SwipeAxis } from '../../lib/ui/swipePhysics';
import type { NewsArticle } from '../../types/news';

/**
 * Zero-rerender horizontal swipe-to-dismiss wrapper: drives GPU transform and backdrop cues
 * directly through DOM refs during touchmove for butter-smooth 60/120fps drag physics.
 */
export function SwipeableArticleCard({
  article,
  enabled,
  onDismiss,
  children,
}: {
  article: NewsArticle;
  enabled: boolean;
  onDismiss?: (article: NewsArticle) => void;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const shellRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const leftLabelRef = useRef<HTMLSpanElement>(null);
  const rightLabelRef = useRef<HTMLSpanElement>(null);
  const dismissTimerRef = useRef<number | undefined>(undefined);
  const offsetRef = useRef(0);
  const touchRef = useRef<{ x: number; y: number; dx: number; time: number; axis: SwipeAxis; buzzed: boolean } | null>(null);
  const [backdropVisible, setBackdropVisible] = useState(false);
  const [dismissingDir, setDismissingDir] = useState<-1 | 0 | 1>(0);

  useEffect(() => () => window.clearTimeout(dismissTimerRef.current), []);

  if (!enabled || !onDismiss) {
    return <>{children}</>;
  }

  const applyTransform = (x: number, draggingNow: boolean, readyNow: boolean) => {
    offsetRef.current = x;
    const surface = surfaceRef.current;
    if (surface) {
      if (draggingNow) surface.dataset.dragging = 'true';
      else delete surface.dataset.dragging;
      surface.style.transform = x !== 0 ? `translate3d(${x}px, 0, 0)` : '';
    }
    const backdrop = backdropRef.current;
    if (backdrop) {
      backdrop.dataset.ready = readyNow ? 'true' : 'false';
    }
    if (leftLabelRef.current) {
      leftLabelRef.current.style.opacity = x > 12 ? '1' : '0';
    }
    if (rightLabelRef.current) {
      rightLabelRef.current.style.opacity = x < -12 ? '1' : '0';
    }
  };

  const reset = () => {
    touchRef.current = null;
    applyTransform(0, false, false);
    setBackdropVisible(false);
  };

  return (
    <div
      ref={shellRef}
      className="swipe-card-shell group"
      onTouchStart={event => {
        if (dismissingDir !== 0 || event.touches.length !== 1) return;
        const { clientX, clientY } = event.touches[0];
        touchRef.current = { x: clientX, y: clientY, dx: 0, time: performance.now(), axis: 'none', buzzed: false };
      }}
      onTouchMove={event => {
        const state = touchRef.current;
        if (!state || dismissingDir !== 0 || event.touches.length !== 1) return;
        const { clientX, clientY } = event.touches[0];
        const dx = clientX - state.x;
        const dy = clientY - state.y;
        const width = shellRef.current?.clientWidth || 360;
        const move = evaluateSwipeMove(dx, dy, width, state.axis);
        state.axis = move.axis;
        state.dx = dx;

        if (move.axis === 'vertical') {
          if (offsetRef.current !== 0) reset();
          return;
        }
        if (move.axis === 'horizontal') {
          if (!backdropVisible) setBackdropVisible(true);
          applyTransform(move.offsetX, true, move.pastThreshold);
          if (move.pastThreshold && !state.buzzed) {
            state.buzzed = true;
            triggerHaptic('warning');
          } else if (!move.pastThreshold) {
            state.buzzed = false;
          }
        }
      }}
      onTouchEnd={() => {
        const state = touchRef.current;
        if (!state || state.axis !== 'horizontal') {
          if (offsetRef.current !== 0 || backdropVisible) reset();
          else touchRef.current = null;
          return;
        }
        const width = shellRef.current?.clientWidth || 360;
        const elapsed = performance.now() - state.time;
        if (shouldCommitSwipe(state.dx, elapsed, width)) {
          const dir = state.dx < 0 ? -1 : 1;
          touchRef.current = null;
          setDismissingDir(dir);
          applyTransform(dir * (width + 40), false, true);
          window.clearTimeout(dismissTimerRef.current);
          dismissTimerRef.current = window.setTimeout(() => {
            onDismiss(article);
          }, 210);
        } else {
          reset();
        }
      }}
      onTouchCancel={reset}
    >
      {(backdropVisible || dismissingDir !== 0) && (
        <div ref={backdropRef} className="swipe-card-backdrop" data-ready={dismissingDir !== 0 ? 'true' : 'false'} aria-hidden="true">
          <span ref={leftLabelRef} className="inline-flex items-center gap-2 text-xs font-bold transition-opacity duration-150" style={{ opacity: 0 }}>
            <ThumbsDown size={15} />
            {t('swipeLessLikeThis')}
          </span>
          <span ref={rightLabelRef} className="inline-flex items-center gap-2 text-xs font-bold transition-opacity duration-150" style={{ opacity: 0 }}>
            {t('swipeLessLikeThis')}
            <ThumbsDown size={15} />
          </span>
        </div>
      )}
      <div
        ref={surfaceRef}
        className="swipe-card-surface"
        data-dismissing={dismissingDir !== 0 || undefined}
        onClickCapture={event => {
          if (Math.abs(offsetRef.current) > 10 || dismissingDir !== 0) {
            event.preventDefault();
            event.stopPropagation();
          }
        }}
      >
        {children}
      </div>
    </div>
  );
}
