import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, beforeEach } from 'vitest';
import { I18nProvider } from '../../lib/i18n/i18n';
import { TransparencyLogSection } from '../settings/TransparencyLogSection';
import { recordTransfer, getTransferLog } from '../../lib/storage/transparencyLog';

describe('TransparencyLogSection (Issue #274)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('shows recipient and path without any content, and clears on demand', () => {
    recordTransfer({ category: 'ai', recipient: 'Google Gemini', path: 'server', at: Date.parse('2026-12-12T10:00:00Z') });
    recordTransfer({ category: 'feed-direct', recipient: 'Direkter Abruf bei den Quellen', path: 'direct', at: Date.parse('2026-12-12T11:00:00Z') });

    render(
      <I18nProvider lang="de">
        <TransparencyLogSection />
      </I18nProvider>,
    );

    expect(screen.getByText('Transparenz-Log: Was ging wohin?')).toBeTruthy();
    expect(screen.getByText(/Google Gemini/)).toBeTruthy();
    expect(screen.getByText(/über OpenNews-Server/)).toBeTruthy();
    expect(screen.getByText(/Feed-Abruf direkt/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Transparenz-Log löschen/ }));
    expect(getTransferLog()).toEqual([]);
    expect(screen.getByText(/Noch keine Einträge/)).toBeTruthy();
  });

  it('renders the empty state before anything was sent', () => {
    render(
      <I18nProvider lang="de">
        <TransparencyLogSection />
      </I18nProvider>,
    );
    expect(screen.getByText(/Noch keine Einträge/)).toBeTruthy();
  });
});
