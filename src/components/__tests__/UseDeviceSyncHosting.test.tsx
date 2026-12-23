import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { I18nProvider } from '../../lib/i18n/i18n';
import { isStaleSelfHostingError, useDeviceSync, type DeviceSyncParams } from '../../hooks/useDeviceSync';
import { SYNC_SETTINGS_STORAGE_KEY } from '../../lib/storage/syncTypes';
import { fetchSyncDocument } from '../../lib/storage/deviceSync';

vi.mock('../../lib/storage/deviceSync', () => ({
  buildLocalSyncDocument: vi.fn(() => ({})),
  fetchSyncDocument: vi.fn(),
  mergeSyncDocuments: vi.fn(),
  pushSyncDocument: vi.fn(),
  materializeSyncDocument: vi.fn(() => ({})),
  ledgerFromDocument: vi.fn(() => ({})),
  createPairingPayload: vi.fn(() => 'pairing-payload'),
}));

vi.mock('../../lib/storage/appStateSnapshot', () => ({
  buildSyncStateInput: vi.fn(() => ({})),
  applySyncedState: vi.fn(),
}));

const HOSTING_URL = 'http://192.168.1.10:3000';
const selfPeer = { url: HOSTING_URL, token: 'pairing-token', addedAt: 1 };

describe('isStaleSelfHostingError', () => {
  it('matches only a 503 from our own hosting peer', () => {
    expect(isStaleSelfHostingError(new Error('sync-http-503'), selfPeer, HOSTING_URL, 'pairing-token')).toBe(true);
    expect(isStaleSelfHostingError(new Error('sync-http-401'), selfPeer, HOSTING_URL, 'pairing-token')).toBe(false);
    expect(isStaleSelfHostingError(new Error('sync-http-503'), { ...selfPeer, url: 'http://other:3000' }, HOSTING_URL, 'pairing-token')).toBe(false);
    expect(isStaleSelfHostingError(new Error('sync-http-503'), selfPeer, '', undefined)).toBe(false);
    expect(isStaleSelfHostingError('sync-http-503', selfPeer, HOSTING_URL, 'pairing-token')).toBe(false);
  });
});

describe('useDeviceSync hosting reset on 503', () => {
  it('resets hosting when the local host check returns 503', async () => {
    window.localStorage.setItem(SYNC_SETTINGS_STORAGE_KEY, JSON.stringify({
      enabled: true,
      hosting: true,
      hostingToken: 'pairing-token',
      hostingUrl: HOSTING_URL,
      deviceName: 'Testgerät',
      peers: [],
    }));
    vi.mocked(fetchSyncDocument).mockRejectedValue(new Error('sync-http-503'));

    const wrapper = ({ children }: { children: ReactNode }) => <I18nProvider lang="de">{children}</I18nProvider>;
    const controller = { state: {}, setters: {} } as unknown as DeviceSyncParams;
    const { result } = renderHook(() => useDeviceSync(controller), { wrapper });

    await waitFor(() => expect(result.current.settings.hosting).toBe(true));
    await act(async () => {
      await result.current.syncNow();
    });

    expect(result.current.settings.hosting).toBe(false);
    expect(result.current.settings.hostingToken).toBeUndefined();
    expect(result.current.settings.hostingUrl).toBeUndefined();
    expect(result.current.hostingUrl).toBe('');
    expect(result.current.status.kind).toBe('error');
    const persisted = JSON.parse(window.localStorage.getItem(SYNC_SETTINGS_STORAGE_KEY) ?? '{}') as { hosting?: boolean };
    expect(persisted.hosting).toBe(false);
  });
});
