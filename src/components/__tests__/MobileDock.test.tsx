import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Home, Compass } from 'lucide-react';
import { useAppNavigation } from '../../hooks/useAppNavigation';
import { MobileDock } from '../shell/MobileDock';

function mockDockRect(dock: HTMLElement) {
  vi.spyOn(dock, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    top: 0,
    right: 200,
    bottom: 50,
    width: 200,
    height: 50,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });
}

function NavigationHarness() {
  const nav = useAppNavigation({
    onboarded: true,
    homeCategory: 'Heute',
    hideMedia: false,
    motionPreference: 'system',
    reducedMotion: false,
  });

  return (
    <div ref={nav.canvasRef} data-testid="canvas">
      <MobileDock
        navRef={nav.mobileNavRef}
        ariaLabel="Mobile Navigation"
        activeIndex={nav.activeNavIndex}
        items={[
          { id: 'home', label: 'Heute', shortLabel: 'Heute', icon: Home, action: () => {} },
          { id: 'discover', label: 'Entdecken', shortLabel: 'Entdecken', icon: Compass, action: () => {} },
        ]}
      />
    </div>
  );
}

describe('MobileDock focus reveal', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('reveals a scroll-hidden dock as soon as a dock button receives focus', () => {
    const navRef = createRef<HTMLElement>();
    render(
      <div data-nav-hidden="true" data-testid="canvas">
        <MobileDock
          navRef={navRef}
          ariaLabel="Mobile Navigation"
          activeIndex={0}
          items={[
            { id: 'home', label: 'Heute', shortLabel: 'Heute', icon: Home, action: () => {} },
            { id: 'discover', label: 'Entdecken', shortLabel: 'Entdecken', icon: Compass, action: () => {} },
          ]}
        />
      </div>,
    );

    const nav = screen.getByRole('navigation', { name: 'Mobile Navigation' });
    nav.setAttribute('data-scroll-hidden', 'true');
    expect(nav.getAttribute('data-scroll-hidden')).toBe('true');

    // Keyboard / screen-reader focus must bring the dock back, otherwise the
    // main navigation would be reachable only while invisible.
    fireEvent.focusIn(screen.getByRole('button', { name: 'Entdecken' }));

    expect(nav.getAttribute('data-scroll-hidden')).toBe('false');
    expect(screen.getByTestId('canvas').hasAttribute('data-nav-hidden')).toBe(false);
  });

  it('renders native buttons with full labels and aria-current', () => {
    const navRef = createRef<HTMLElement>();
    render(
      <MobileDock
        navRef={navRef}
        ariaLabel="Mobile Navigation"
        activeIndex={1}
        items={[
          { id: 'home', label: 'Heute', shortLabel: 'Heute', icon: Home, action: () => {} },
          { id: 'discover', label: 'Entdecken', shortLabel: 'Entdecken', icon: Compass, action: () => {} },
        ]}
      />,
    );
    expect(screen.getByRole('button', { name: 'Heute' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Entdecken' })).toHaveAttribute('aria-current', 'page');
  });

  it('suppresses late synthetic clicks within 450ms after pointerup even after timer ticks', () => {
    vi.useFakeTimers();
    const onHome = vi.fn();
    const onDiscover = vi.fn();
    const navRef = createRef<HTMLElement>();

    const { container } = render(
      <MobileDock
        navRef={navRef}
        ariaLabel="Mobile Navigation"
        activeIndex={0}
        items={[
          { id: 'home', label: 'Heute', shortLabel: 'Heute', icon: Home, action: onHome },
          { id: 'discover', label: 'Entdecken', shortLabel: 'Entdecken', icon: Compass, action: onDiscover },
        ]}
      />,
    );

    const dock = container.querySelector('.liquid-glass-dock') as HTMLElement;
    mockDockRect(dock);
    const discoverButton = screen.getByRole('button', { name: 'Entdecken' });

    fireEvent.pointerDown(dock, { pointerId: 1, pointerType: 'touch', clientX: 150, clientY: 25 });
    fireEvent.pointerUp(dock, { pointerId: 1, pointerType: 'touch', clientX: 150, clientY: 25 });
    expect(onDiscover).toHaveBeenCalledTimes(1);

    // Simulate slow CPU where macrotasks run before synthetic click events arrive.
    vi.advanceTimersByTime(100);
    fireEvent.click(discoverButton);
    vi.advanceTimersByTime(200);
    fireEvent.click(discoverButton);
    expect(onDiscover).toHaveBeenCalledTimes(1);
    expect(onHome).not.toHaveBeenCalled();

    // Once >= 450ms have elapsed since pointerup, a click triggers action normally.
    vi.advanceTimersByTime(150);
    fireEvent.click(discoverButton);
    expect(onDiscover).toHaveBeenCalledTimes(2);
  });

  it('allows keyboard activation even within 450ms of a previous pointerup', () => {
    vi.useFakeTimers();
    const onDiscover = vi.fn();
    const navRef = createRef<HTMLElement>();

    const { container } = render(
      <MobileDock
        navRef={navRef}
        ariaLabel="Mobile Navigation"
        activeIndex={0}
        items={[
          { id: 'home', label: 'Heute', shortLabel: 'Heute', icon: Home, action: () => {} },
          { id: 'discover', label: 'Entdecken', shortLabel: 'Entdecken', icon: Compass, action: onDiscover },
        ]}
      />,
    );

    const dock = container.querySelector('.liquid-glass-dock') as HTMLElement;
    mockDockRect(dock);
    const discoverButton = screen.getByRole('button', { name: 'Entdecken' });

    fireEvent.pointerDown(dock, { pointerId: 1, pointerType: 'touch', clientX: 150, clientY: 25 });
    fireEvent.pointerUp(dock, { pointerId: 1, pointerType: 'touch', clientX: 150, clientY: 25 });
    expect(onDiscover).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(50);
    fireEvent.keyDown(discoverButton, { key: 'Enter' });
    fireEvent.click(discoverButton);
    expect(onDiscover).toHaveBeenCalledTimes(2);
  });

  it('keeps useAppNavigation scroll-hidden state synced with DOM after focus reveal', () => {
    const origMatchMedia = window.matchMedia;
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      })),
    });

    const scroller = document.scrollingElement ?? document.documentElement;
    let scrollTop = 0;
    const origScrollTop = Object.getOwnPropertyDescriptor(scroller, 'scrollTop');
    const origScrollHeight = Object.getOwnPropertyDescriptor(scroller, 'scrollHeight');
    const origClientHeight = Object.getOwnPropertyDescriptor(scroller, 'clientHeight');

    Object.defineProperty(scroller, 'scrollTop', {
      configurable: true,
      get: () => scrollTop,
      set: (value: number) => {
        scrollTop = value;
      },
    });
    Object.defineProperty(scroller, 'scrollHeight', { configurable: true, get: () => 2000 });
    Object.defineProperty(scroller, 'clientHeight', { configurable: true, get: () => 800 });

    const scrollTo = (top: number) => {
      scrollTop = top;
      fireEvent.scroll(window);
    };

    try {
      render(<NavigationHarness />);
      const nav = screen.getByRole('navigation', { name: 'Mobile Navigation' });
      const canvas = screen.getByTestId('canvas');

      scrollTo(80);
      expect(nav.getAttribute('data-scroll-hidden')).toBe('true');
      expect(canvas.getAttribute('data-nav-hidden')).toBe('true');

      // Focus reveals the dock directly in the DOM.
      fireEvent.focusIn(screen.getByRole('button', { name: 'Entdecken' }));
      expect(nav.getAttribute('data-scroll-hidden')).toBe('false');
      expect(canvas.hasAttribute('data-nav-hidden')).toBe(false);

      // A tiny scroll down after focus reveal must not immediately re-hide the dock.
      scrollTo(90);
      expect(nav.getAttribute('data-scroll-hidden')).toBe('false');
      expect(canvas.hasAttribute('data-nav-hidden')).toBe(false);

      // Scrolling down past the hide threshold hides the dock again cleanly.
      scrollTo(130);
      expect(nav.getAttribute('data-scroll-hidden')).toBe('true');
      expect(canvas.getAttribute('data-nav-hidden')).toBe('true');
    } finally {
      Object.defineProperty(window, 'matchMedia', { configurable: true, value: origMatchMedia });
      if (origScrollTop) Object.defineProperty(scroller, 'scrollTop', origScrollTop);
      else delete (scroller as { scrollTop?: number }).scrollTop;
      if (origScrollHeight) Object.defineProperty(scroller, 'scrollHeight', origScrollHeight);
      else delete (scroller as { scrollHeight?: number }).scrollHeight;
      if (origClientHeight) Object.defineProperty(scroller, 'clientHeight', origClientHeight);
      else delete (scroller as { clientHeight?: number }).clientHeight;
    }
  });
});
