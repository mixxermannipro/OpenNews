import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SourceIcon } from '../sources/SourceIcon';

const source = { id: 'bbc-news', shortCode: 'BBC', accentColor: '#B80000', isCustom: false };

describe('Issue #428 SourceIcon BASE_URL prefix', () => {
  it('resolves the icon under the configured BASE_URL without a double slash', () => {
    const { container } = render(<SourceIcon source={source} />);
    const img = container.querySelector('img');
    expect(img).not.toBeNull();
    // Vite guarantees BASE_URL ends with '/', so the joined path has no '//'.
    expect(img?.getAttribute('src')).toBe(`${import.meta.env.BASE_URL}source-icons/bbc.png`);
    expect(img?.getAttribute('src')).not.toContain('//source-icons');
  });

  it('hides the icon and keeps the short code when loading fails', () => {
    const { container } = render(<SourceIcon source={source} />);
    const img = container.querySelector('img');
    expect(img).not.toBeNull();
    fireEvent.error(img!);
    expect(container.querySelector('img')).not.toBeInTheDocument();
    expect(screen.getByText('BBC')).toBeInTheDocument();
  });

  it('does not render an icon for custom sources', () => {
    const { container } = render(<SourceIcon source={{ ...source, isCustom: true }} />);
    expect(container.querySelector('img')).not.toBeInTheDocument();
  });
});
