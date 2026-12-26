import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { useBackupRestore } from '../../hooks/useBackupRestore';
import { I18nProvider } from '../../lib/i18n/i18n';
import { createDefaultProfile } from '../../lib/search/personalization';
import type { AppStateController } from '../../lib/storage/appStateSnapshot';
import { encryptBackupText } from '../../lib/storage/backupCrypto';

function makeController(): AppStateController {
  return {
    state: {
      sources: [],
      profile: createDefaultProfile(),
      savedArticles: {},
      readArticles: [],
      readingQueueIds: [],
      readingProgress: {},
      highlights: [],
      bookmarkCollections: { folders: [], items: {} },
      smartFeeds: [],
      mutedRules: [],
      favoriteRadioIds: [],
      customSources: [],
      fullTextEnabledSourceIds: [],
      fullTextDisabledSourceIds: [],
      prefs: {},
    } as unknown as AppStateController['state'],
    setters: {} as unknown as AppStateController['setters'],
  };
}

describe('useBackupRestore error localization', () => {
  it('maps BackupCryptoError codes to the active locale without German regexes', async () => {
    const encrypted = await encryptBackupText('{"version":2}', 'correct-passphrase');
    const wrapper = ({ children }: { children: ReactNode }) => (
      <I18nProvider lang="en">{children}</I18nProvider>
    );
    const { result } = renderHook(() => useBackupRestore(makeController()), { wrapper });

    const file = new File([encrypted], 'backup.json', { type: 'application/json' });
    await act(async () => {
      await result.current.importBackup(file);
    });
    expect(result.current.backupStatus).toBe('A passphrase is required for this encrypted backup. Enter it and import again.');

    act(() => {
      result.current.setBackupPassphrase('wrong-passphrase');
    });
    await act(async () => {
      await result.current.importBackup(file);
    });
    expect(result.current.backupStatus).toBe('Wrong passphrase or the file has been altered. Nothing was imported.');
  });

  it('localizes the >5 MB file size error in EN', async () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <I18nProvider lang="en">{children}</I18nProvider>
    );
    const { result } = renderHook(() => useBackupRestore(makeController()), { wrapper });
    const oversized = {
      size: 5_000_001,
      text: async () => '{"version":2}',
    } as unknown as File;

    await act(async () => {
      await result.current.importBackup(oversized);
    });
    expect(result.current.backupStatus).toBe('The profile file is larger than 5 MB. Please choose a smaller OpenNews backup.');
  });
});
