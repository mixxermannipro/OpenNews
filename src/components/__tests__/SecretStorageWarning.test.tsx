import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../lib/i18n/i18n';
import { DEFAULT_AI_CONFIG } from '../../lib/ai/aiClient';
import { SettingsAISection } from '../settings/SettingsAISection';

function renderSection(secretStorageError?: boolean) {
  return render(
    <I18nProvider lang="de">
      <SettingsAISection
        aiConfig={DEFAULT_AI_CONFIG}
        onUpdateAIConfig={vi.fn()}
        onResetAlgorithm={vi.fn()}
        secretStorageError={secretStorageError}
      />
    </I18nProvider>,
  );
}

describe('Issue #391 secretStorageError warning', () => {
  it('shows an accessible warning when the secure key store failed', () => {
    renderSection(true);
    const warning = screen.getByTestId('secret-storage-warning');
    expect(warning).toHaveAttribute('role', 'alert');
    expect(warning.textContent).toMatch(/sichere Schlüssel-Speicher/);
  });

  it('shows no warning when secret storage is healthy', () => {
    renderSection(false);
    expect(screen.queryByTestId('secret-storage-warning')).not.toBeInTheDocument();
  });
});
