import { fireEvent, render } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ArticleImage, clearStrictOriginHostCache } from '../home/ArticleImage';

// happy-dom reports images as complete with naturalWidth 0, which makes
// ArticleImage treat every image as failed before the test can act.
const originalComplete = Object.getOwnPropertyDescriptor(window.HTMLImageElement.prototype, 'complete');
beforeAll(() => {
  Object.defineProperty(window.HTMLImageElement.prototype, 'complete', { configurable: true, get: () => false });
});
afterAll(() => {
  if (originalComplete) Object.defineProperty(window.HTMLImageElement.prototype, 'complete', originalComplete);
});

const props = { alt: 'Artikelbild', sourceShortCode: 'TS', sourceColor: '#1D4ED8' };

afterEach(() => {
  clearStrictOriginHostCache();
});

function imgReferrerPolicy(container: HTMLElement): string | null {
  return container.querySelector('img')?.getAttribute('referrerpolicy') ?? null;
}

describe('Issue #385 ArticleImage strict-origin host cache', () => {
  it('retries once with strict-origin-when-cross-origin after a no-referrer failure', () => {
    const { container } = render(<ArticleImage {...props} src="https://cdn.example.test/first.jpg" />);
    expect(imgReferrerPolicy(container)).toBe('no-referrer');
    fireEvent.error(container.querySelector('img')!);
    expect(imgReferrerPolicy(container)).toBe('strict-origin-when-cross-origin');
  });

  it('starts directly with strict-origin-when-cross-origin for a remembered host', () => {
    const first = render(<ArticleImage {...props} src="https://cdn.example.test/first.jpg" />);
    fireEvent.error(first.container.querySelector('img')!);
    first.unmount();

    const second = render(<ArticleImage {...props} src="https://cdn.example.test/second.jpg" />);
    expect(imgReferrerPolicy(second.container)).toBe('strict-origin-when-cross-origin');
  });

  it('keeps no-referrer for hosts that have not failed before', () => {
    render(<ArticleImage {...props} src="https://other.example.test/pic.jpg" />);
    expect(document.querySelector('img')?.getAttribute('referrerpolicy')).toBe('no-referrer');
  });
});
