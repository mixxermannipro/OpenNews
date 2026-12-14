import { lazy, Suspense } from 'react';
import type { DeviceSyncApi } from '../../hooks/useDeviceSync';
import { useI18n } from '../../lib/i18n/i18n';

const SyncSettingsSection = lazy(() =>
  import('../settings/SyncSettingsSection').then(m => ({ default: m.SyncSettingsSection })),
);

export function BackupAndSyncControls({
  backupStatus,
  backupPassphrase,
  onBackupPassphraseChange,
  onExportBackup,
  onImportBackup,
  onResetRadioUsage,
  deviceSync,
}: {
  backupStatus: string;
  backupPassphrase: string;
  onBackupPassphraseChange: (value: string) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onResetRadioUsage: () => void;
  deviceSync: DeviceSyncApi;
}) {
  const { t } = useI18n();
  return (
    <div className="space-y-2">
      <p>{t('settingsBackupDesc')}</p>
      <div className="flex flex-wrap gap-2">
        <button className="choice-pill min-h-[44px]" type="button" onClick={onExportBackup}>
          {t('settingsBackupExport')}
        </button>
        <label className="choice-pill min-h-[44px] cursor-pointer">
          {t('settingsBackupImport')}
          <input
            type="file"
            accept=".json,application/json"
            className="sr-only"
            onChange={event => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (file) onImportBackup(file);
            }}
          />
        </label>
      </div>
      <label className="block text-xs text-[var(--muted)]" htmlFor="backup-passphrase">
        {t('backupPassphraseLabel')}
      </label>
      <input
        id="backup-passphrase"
        type="password"
        autoComplete="new-password"
        className="choice-pill min-h-[44px] w-full"
        value={backupPassphrase}
        onChange={event => onBackupPassphraseChange(event.target.value)}
        placeholder={t('backupPassphrasePlaceholder')}
      />
      <p className="text-xs text-[var(--muted)]">{t('backupPassphraseHelp')}</p>
      <p role="status">{backupStatus}</p>
      <button
        className="choice-pill min-h-[44px]"
        type="button"
        data-testid="reset-radio-usage"
        onClick={onResetRadioUsage}
      >
        {t('settingsRadioUsageReset')}
      </button>
      <Suspense fallback={null}>
        <SyncSettingsSection sync={deviceSync} />
      </Suspense>
    </div>
  );
}
