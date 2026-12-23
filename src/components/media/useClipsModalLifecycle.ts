import { Capacitor, SystemBars } from '@capacitor/core';
import { useCallback, useEffect, useRef, type RefObject } from 'react';

export function useClipsModalLifecycle({
  dialogRef,
  paneRef,
  onClose,
}: {
  dialogRef: RefObject<HTMLDialogElement | null>;
  paneRef: RefObject<HTMLUListElement | null>;
  onClose: () => void;
}) {
  const exitActionRef = useRef<(() => void) | undefined>(undefined);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const closedRef = useRef(false);
  const pushedHistoryRef = useRef(false);

  const requestClose = useCallback((after?: () => void) => {
    if (closedRef.current) return;
    closedRef.current = true;
    exitActionRef.current = after;
    const dialog = dialogRef.current;
    if (dialog?.open) dialog.close();
    if (pushedHistoryRef.current) {
      pushedHistoryRef.current = false;
      // Pop the entry pushed on open, also when closing to open an article:
      // replaceState only cleared the flag and left a stale duplicate entry
      // in the history stack. The popstate handler is guarded by closedRef.
      window.history.back();
    }
    onCloseRef.current();
    const pending = exitActionRef.current;
    exitActionRef.current = undefined;
    pending?.();
  }, [dialogRef]);

  useEffect(() => {
    const dialog = dialogRef.current;
    closedRef.current = false;
    dialog?.showModal();
    paneRef.current?.focus({ preventScroll: true });
    if (Capacitor.isNativePlatform()) void SystemBars.hide().catch(() => {});
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.history.pushState({ ...(window.history.state ?? {}), opennewsClips: true }, '');
    pushedHistoryRef.current = true;

    const handlePop = () => {
      if (closedRef.current) return;
      closedRef.current = true;
      pushedHistoryRef.current = false;
      onCloseRef.current();
      const pending = exitActionRef.current;
      exitActionRef.current = undefined;
      pending?.();
    };
    const handleNativeCancel = (event: Event) => {
      event.preventDefault();
      requestClose();
    };
    const handleNativeClose = () => {
      requestClose();
    };
    window.addEventListener('popstate', handlePop);
    dialog?.addEventListener('cancel', handleNativeCancel);
    dialog?.addEventListener('close', handleNativeClose);
    return () => {
      window.removeEventListener('popstate', handlePop);
      dialog?.removeEventListener('cancel', handleNativeCancel);
      dialog?.removeEventListener('close', handleNativeClose);
      document.body.style.overflow = originalOverflow;
      if (dialog?.open) dialog.close();
      if (Capacitor.isNativePlatform()) void SystemBars.show().catch(() => {});
    };
  }, [dialogRef, paneRef, requestClose]);

  return { requestClose };
}
