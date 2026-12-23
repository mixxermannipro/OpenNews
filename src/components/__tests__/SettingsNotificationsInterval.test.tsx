import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../lib/i18n/i18n';
import { SettingsNotificationsSection } from '../settings/SettingsNotificationsSection';

let mockPlatform = 'web';
vi.mock('@capacitor/core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@capacitor/core')>();
  return {
    ...actual,
    Capacitor: { ...actual.Capacitor, getPlatform: () => mockPlatform },
  };
});

function renderSection() {
  return render(
    <I18nProvider lang="de">
      <SettingsNotificationsSection
        notifications={{ enabled: true, breakingOnly: false, topics: [], intervalMinutes: 30 }}
        pushStatus=""
        pushPermissionDenied={false}
        requestingPushPermission={false}
        onUpdateNotifications={vi.fn()}
        onSendTestNotification={vi.fn()}
      />
    </I18nProvider>,
  );
}

describe('Issue #437 notification interval options', () => {
  beforeEach(() => {
    mockPlatform = 'web';
  });

  it('offers 15/30/60 on web', () => {
    renderSection();
    expect(screen.getByRole('button', { name: 'Alle 15 Min.' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Alle 30 Min.' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Alle 60 Min.' })).toBeInTheDocument();
  });

  it('offers only 30/60 on Android (native clamps <45 to 30)', () => {
    mockPlatform = 'android';
    renderSection();
    expect(screen.queryByRole('button', { name: 'Alle 15 Min.' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Alle 30 Min.' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Alle 60 Min.' })).toBeInTheDocument();
  });
});
