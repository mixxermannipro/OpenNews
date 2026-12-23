import { render, waitFor } from '@testing-library/react';
import { useEffect, useRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useClipsModalLifecycle } from '../media/useClipsModalLifecycle';

vi.mock('@capacitor/core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@capacitor/core')>();
  return {
    ...actual,
    Capacitor: { ...actual.Capacitor, isNativePlatform: () => false },
    SystemBars: { hide: vi.fn(), show: vi.fn() },
  };
});

function Harness({ onClose, expose }: { onClose: () => void; expose: (close: (after?: () => void) => void) => void }) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const paneRef = useRef<HTMLUListElement | null>(null);
  const { requestClose } = useClipsModalLifecycle({ dialogRef, paneRef, onClose });
  useEffect(() => {
    expose(requestClose);
  }, [expose, requestClose]);
  return (
    <dialog ref={dialogRef} aria-label="Clips">
      <ul ref={paneRef} />
    </dialog>
  );
}

describe('Issue #364 clips history reconciliation', () => {
  it('pops the pushed history entry when closing to open an article', async () => {
    const initialState = window.history.state;
    let requestClose: ((after?: () => void) => void) | undefined;
    const onClose = vi.fn();
    render(<Harness onClose={onClose} expose={fn => { requestClose = fn; }} />);

    await waitFor(() => expect((window.history.state as { opennewsClips?: boolean } | null)?.opennewsClips).toBe(true));

    const after = vi.fn();
    requestClose?.(after);
    // Closing with `after` defers onClose/after until popstate pops the
    // pushed entry, so the article opens after history has settled.
    await waitFor(() => expect(after).toHaveBeenCalledTimes(1));
    expect(onClose).toHaveBeenCalledTimes(1);

    // back() returns to the pre-open entry; replaceState would have left the
    // clips entry in place with only the flag removed.
    await waitFor(() => expect(window.history.state).toEqual(initialState));
  });
});
