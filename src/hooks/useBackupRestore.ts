import { useCallback, useRef, useState } from 'react';
import { mergeImportedSources } from '../lib/feeds/catalog';
import { useI18n } from '../lib/i18n/i18n';
import {
  applyImportedBackup,
  buildBackupExtras,
  type AppStateController,
} from '../lib/storage/appStateSnapshot';
import { safeStorageGetRaw } from '../lib/storage/storage';

async function formatBackupError(error: unknown, lang: ReturnType<typeof useI18n>['lang'], fallback: string): Promise<string> {
  if (error instanceof Error && error.name === 'BackupCryptoError' && 'code' in error) {
    const { formatBackupCryptoError } = await import('../lib/storage/backupCrypto');
    return formatBackupCryptoError((error as { code: Parameters<typeof formatBackupCryptoError>[0] }).code, lang);
  }
  return fallback;
}

export function useBackupRestore(controller: AppStateController) {
  const { lang, t } = useI18n();
  const controllerRef = useRef(controller);
  controllerRef.current = controller;

  const [backupStatus, setBackupStatus] = useState('');
  const [backupPassphrase, setBackupPassphrase] = useState('');

  const exportBackup = useCallback(async () => {
    try {
      const { createDeviceBackup } = await import('../lib/storage/deviceBackup');
      const { state } = controllerRef.current;
      const savedSpeed = Number(safeStorageGetRaw('opennews_audio_speed'));
      const plainBackup = createDeviceBackup(
        state.sources,
        state.profile,
        state.savedArticles,
        buildBackupExtras(state, Number.isFinite(savedSpeed) ? savedSpeed : undefined),
      );
      let backup = plainBackup;
      let filename = 'opennews-sicherung.json';
      if (backupPassphrase) {
        const { encryptBackupText } = await import('../lib/storage/backupCrypto');
        backup = await encryptBackupText(plainBackup, backupPassphrase);
        filename = 'opennews-sicherung-verschluesselt.json';
      }
      const url = URL.createObjectURL(new Blob([backup], { type: 'application/json' }));
      const download = document.createElement('a');
      download.href = url;
      download.download = filename;
      download.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setBackupStatus(await formatBackupError(error, lang, t('backupImportError')));
    }
  }, [backupPassphrase, lang, t]);

  const importBackup = useCallback(async (file: File) => {
    try {
      const { parseDeviceBackup, applyImportedSourceStates } = await import('../lib/storage/deviceBackup');
      const { isEncryptedBackupText, decryptBackupText } = await import('../lib/storage/backupCrypto');
      const rawText = await file.text();
      let backupText = rawText;
      if (isEncryptedBackupText(rawText)) {
        backupText = await decryptBackupText(rawText, backupPassphrase);
      } else if (file.size > 5_000_000) {
        setBackupStatus(t('backupFileTooLarge'));
        return;
      }
      const backup = parseDeviceBackup(backupText);
      applyImportedBackup(controllerRef.current, backup, applyImportedSourceStates, mergeImportedSources);
      setBackupStatus(t('backupImported'));
    } catch (error) {
      setBackupStatus(await formatBackupError(error, lang, t('backupImportError')));
    }
  }, [backupPassphrase, lang, t]);

  return {
    backupStatus,
    backupPassphrase,
    setBackupPassphrase,
    exportBackup,
    importBackup,
  };
}
