import { useEffect, type RefObject } from 'react';

export function useDismissible({
  open,
  onClose,
  containerRef,
}: {
  open: boolean;
  onClose: () => void;
  containerRef?: RefObject<HTMLElement | null>;
}) {
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      if (containerRef?.current && event.target instanceof Node && !containerRef.current.contains(event.target)) {
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    if (containerRef) {
      document.addEventListener('pointerdown', onPointerDown, true);
    }
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (containerRef) {
        document.removeEventListener('pointerdown', onPointerDown, true);
      }
    };
  }, [open, onClose, containerRef]);
}
