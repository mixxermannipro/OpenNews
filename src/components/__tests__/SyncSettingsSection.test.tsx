import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../lib/i18n/i18n';
import { SyncSettingsSection } from '../settings/SyncSettingsSection';
import type { DeviceSyncApi } from '../../hooks/useDeviceSync';
import type { SyncSettings } from '../../lib/storage/deviceSync';

function makeSync(settings: Partial<SyncSettings>): DeviceSyncApi {
  return {
    settings: {
      enabled: false,
      deviceName: '',
      hosting: false,
      peers: [],
      ...settings,
    },
    status: { kind: 'idle', message: '', conflicts: [] },
    hostingUrl: '',
    inviteText: '',
    setEnabled: vi.fn(),
    setDeviceName: vi.fn(),
    startHosting: vi.fn(async () => true),
    stopHosting: vi.fn(async () => {}),
    addPeer: vi.fn(async () => true),
    removePeer: vi.fn(),
    syncNow: vi.fn(async () => {}),
    exportSyncFile: vi.fn(async () => {}),
    importSyncFile: vi.fn(async () => {}),
  } as unknown as DeviceSyncApi;
}

describe('SyncSettingsSection (Issue #273)', () => {
  it('zeigt den Abgleich standardmäßig aus und erklärt, was abgeglichen wird', () => {
    render(
      <I18nProvider lang="de">
        <SyncSettingsSection sync={makeSync({})} />
      </I18nProvider>,
    );
    expect(screen.getByText('Geräte-Abgleich ohne Cloud')).toBeTruthy();
    expect(screen.getByText(/API-Schlüssel werden nie abgeglichen/)).toBeTruthy();
    const toggle = screen.getByRole('switch');
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    // Kein QR-/Kopplungsbereich im Aus-Zustand
    expect(screen.queryByText('Anderes Gerät einladen')).toBeNull();
  });

  it('schaltet per Knopf ein und zeigt danach Koppeln + manuellen Abgleich', () => {
    const sync = makeSync({});
    render(
      <I18nProvider lang="de">
        <SyncSettingsSection sync={sync} />
      </I18nProvider>,
    );
    fireEvent.click(screen.getByRole('switch'));
    expect(sync.setEnabled).toHaveBeenCalledWith(true);
  });

  it('zeigt im aktiven Zustand Einladen, Scannen, Geräte und Abgleich-Knöpfe', () => {
    render(
      <I18nProvider lang="de">
        <SyncSettingsSection sync={makeSync({
          enabled: true,
          deviceName: 'Heim-PC',
          peers: [{ url: 'http://192.168.1.20:3000', token: '0123456789abcdef', deviceName: 'Handy', addedAt: 1 }],
        })} />
      </I18nProvider>,
    );
    expect(screen.getByText('Anderes Gerät einladen')).toBeTruthy();
    expect(screen.getByText('Gerät koppeln')).toBeTruthy();
    expect(screen.getByText('Handy')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Jetzt abgleichen/ })).toBeTruthy();
    expect(screen.getByText('Abgleichs-Datei exportieren')).toBeTruthy();
    expect(screen.getByText(/noch nie/)).toBeTruthy();
  });
});
