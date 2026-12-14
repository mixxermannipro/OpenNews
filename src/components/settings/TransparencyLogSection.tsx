import { useState } from 'react';
import { Eye } from 'lucide-react';
import { useI18n } from '../../lib/i18n/i18n';
import { clearTransferLog, getTransferLog, type TransferLogEntry } from '../../lib/storage/transparencyLog';

/**
 * Transparenz-Log (Issue #274): zeigt lokal, wann zuletzt was wohin ging –
 * Zeitpunkt und Empfänger, ohne Inhalte. Die Liste bleibt auf dem Gerät.
 */
export function TransparencyLogSection() {
  const { t, lang } = useI18n();
  const [entries, setEntries] = useState<TransferLogEntry[]>(() => getTransferLog());

  const clear = () => {
    clearTransferLog();
    setEntries([]);
  };

  const pathLabel = (entry: TransferLogEntry): string =>
    entry.path === 'server' ? t('privacyPathServer')
      : entry.path === 'direct' ? t('privacyPathDirect')
        : t('privacyPathDevice');

  const categoryText = (entry: TransferLogEntry): string => {
    switch (entry.category) {
      case 'feed': return t('privacyCategoryFeed');
      case 'feed-direct': return t('privacyCategoryFeedDirect');
      case 'extract': return t('privacyCategoryExtract');
      case 'ai': return t('privacyCategoryAi');
      case 'tts': return t('privacyCategoryTts');
      default: return entry.category;
    }
  };

  return (
    <div className="settings-group p-5 space-y-3">
      <div className="flex items-center gap-3">
        <Eye className="h-5 w-5 text-emerald-500" aria-hidden="true" />
        <h3 className="text-sm font-semibold text-[var(--ink)]">{t('privacyTransparencyTitle')}</h3>
      </div>
      <p className="text-xs leading-relaxed text-[var(--muted)]">{t('privacyTransparencyHelp')}</p>
      {entries.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">{t('privacyTransparencyEmpty')}</p>
      ) : (
        <>
          <ul className="space-y-1.5 text-sm">
            {entries.slice(0, 30).map((entry, index) => (
              <li key={`${entry.at}:${index}`} className="flex flex-wrap items-baseline gap-x-2">
                <time className="text-xs text-[var(--muted)]" dateTime={new Date(entry.at).toISOString()}>
                  {new Date(entry.at).toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB')}
                </time>
                <span className="font-medium text-[var(--ink)]">{categoryText(entry)}</span>
                <span className="text-[var(--muted)]">→ {entry.recipient} ({pathLabel(entry)})</span>
              </li>
            ))}
          </ul>
          <button type="button" className="choice-pill min-h-[44px]" onClick={clear}>
            {t('privacyTransparencyClear')}
          </button>
        </>
      )}
    </div>
  );
}
