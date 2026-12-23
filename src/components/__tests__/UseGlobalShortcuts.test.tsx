import { act, fireEvent, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useGlobalShortcuts } from '../../hooks/useGlobalShortcuts';
import type { AppTab } from '../../types/news';

function setup(activeTab: AppTab = 'home') {
  const navigate = vi.fn();
  const fetchLatest = { current: vi.fn().mockResolvedValue(undefined) };
  const hook = renderHook(() => useGlobalShortcuts({
    onboarded: true,
    activeTab,
    activeArticle: null,
    briefingOpen: false,
    reducedMotion: true,
    navigate,
    fetchLatest,
  }));
  return { hook, navigate, fetchLatest };
}

describe('Issue #429 Cmd/Ctrl+K quick search', () => {
  it('opens Discover on Ctrl+K and Cmd+K', () => {
    const { navigate } = setup();
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    expect(navigate).toHaveBeenCalledWith({ tab: 'discover' });
    navigate.mockClear();
    fireEvent.keyDown(window, { key: 'K', metaKey: true });
    expect(navigate).toHaveBeenCalledWith({ tab: 'discover' });
  });

  it('ignores Alt+K and plain k', () => {
    const { navigate } = setup();
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true, altKey: true });
    fireEvent.keyDown(window, { key: 'k' });
    expect(navigate).not.toHaveBeenCalled();
  });

  it('keeps the unmodified / shortcut working', () => {
    const { navigate } = setup();
    fireEvent.keyDown(window, { key: '/' });
    expect(navigate).toHaveBeenCalledWith({ tab: 'discover' });
  });

  it('focuses the Discover search input once pending focus is set', async () => {
    const { hook, navigate } = setup('discover');
    const input = document.createElement('input');
    input.id = 'discover-search-input';
    document.body.appendChild(input);
    try {
      fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
      expect(navigate).toHaveBeenCalledWith({ tab: 'discover' });
      // pendingSearchFocus only triggers the focus effect on a tab change;
      // simulate the parent applying the navigation.
      act(() => { hook.rerender(); });
      await vi.waitFor(() => expect(document.activeElement).toBe(input));
    } finally {
      input.remove();
    }
  });
});
