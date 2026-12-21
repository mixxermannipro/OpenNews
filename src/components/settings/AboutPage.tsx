import { useI18n } from '../../lib/i18n/i18n';
import { formatBuildInfo } from '../../lib/platform/appVersion';

export function AboutPage({
  sourceUrl,
  privacyUrl,
  imprintUrl,
}: {
  sourceUrl: string;
  privacyUrl: string;
  imprintUrl: string;
}) {
  const { t } = useI18n();
  return (
    <div className="settings-group p-5 space-y-3 leading-relaxed">
      <p className="font-semibold">OpenNews</p>
      <p className="text-xs font-mono text-[var(--muted)]" data-testid="about-app-version">
        {formatBuildInfo()}
      </p>
      <p className="text-sm text-[var(--muted)]">Copyright (c) 2026 Manuel Blasaditsch</p>
      <p className="text-sm">{t('settingsAboutLicense')}</p>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <a className="underline" href={sourceUrl} target="_blank" rel="noopener noreferrer">{t('settingsSourceCode')}</a>
        <a className="underline" href={`${sourceUrl}/blob/main/THIRD_PARTY_NOTICES.md`} target="_blank" rel="noopener noreferrer">{t('settingsAboutThirdPartyNotices')}</a>
        <a className="underline" href={privacyUrl} target="_blank" rel="noopener noreferrer">{t('settingsPrivacyPolicy')}</a>
        <a className="underline" href={imprintUrl} target="_blank" rel="noopener noreferrer">{t('settingsImprint')}</a>
      </p>
    </div>
  );
}
