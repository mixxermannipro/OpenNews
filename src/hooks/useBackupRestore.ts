import { useCallback, useRef, useState } from 'react';
import { mergeImportedSources } from '../lib/feeds/catalog';
import { useI18n } from '../lib/i18n/i18n';
import {
  applyImportedBackup,
  buildBackupExtras,
  type AppStateController,
} from '../lib/storage/appStateSnapshot';
import { safeStorageGetRaw } from '../lib/storage/storage';

export function useBackupRestore(controller: AppStateController) {
  const { t } = useI18n();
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
      setBackupStatus(error instanceof Error ? error.message : t('backupImportError'));
    }
  }, [backupPassphrase, t]);

  const importBackup = useCallback(async (file: File) => {
    try {
      const { parseDeviceBackup, applyImportedSourceStates } = await import('../lib/storage/deviceBackup');
      const { isEncryptedBackupText, decryptBackupText } = await import('../lib/storage/backupCrypto');
      const rawText = await file.text();
      let backupText = rawText;
      if (isEncryptedBackupText(rawText)) {
        backupText = await decryptBackupText(rawText, backupPassphrase);
      } else if (file.size > 5_000_000) {
        throw new Error('Die Profil-Datei ist größer als 5 MB. Bitte eine kleinere OpenNews-Sicherung wählen.');
      }
      const backup = parseDeviceBackup(backupText);
      applyImportedBackup(controllerRef.current, backup, applyImportedSourceStates, mergeImportedSources);
      setBackupStatus(t('backupImported'));
    } catch (error) {
      const message = error instanceof Error && /Passphrase|MB|Format|JSON|Profil|Ungültig|verschlüsselt|größer/i.test(error.message)
        ? error.message
        : t('backupImportError');
      setBackupStatus(message);
    }
  }, [backupPassphrase, t]);

  return {
    backupStatus,
    backupPassphrase,
    setBackupPassphrase,
    exportBackup,
    importBackup,
  };
}
