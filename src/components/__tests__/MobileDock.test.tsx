import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { Home, Compass } from 'lucide-react';
import { MobileDock } from '../shell/MobileDock';

describe('MobileDock focus reveal', () => {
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
});
