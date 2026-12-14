import { X } from 'lucide-react';
import { useI18n } from '../../lib/i18n/i18n';

export function ShortcutsHelpModal({
  open,
  closing,
  reducedMotion,
  onClose,
}: {
  open: boolean;
  closing: boolean;
  reducedMotion: boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('shortcutsTitle')}
      onClick={onClose}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px] ${
        reducedMotion ? '' : closing ? 'reader-backdrop-exit' : 'reader-backdrop-enter'
      }`}
    >
      <div
        onClick={event => event.stopPropagation()}
        className={`settings-group w-full max-w-lg space-y-5 p-5 shadow-2xl ${
          reducedMotion ? '' : closing ? 'reader-sheet-exit' : 'reader-sheet-enter'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[var(--ink)]">{t('shortcutsTitle')}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="tactile-press grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">{t('shortcutsHomeGroup')}</h3>
            <ul className="space-y-1.5 text-xs">
              {[
                ['/', t('shortcutFocusSearch')],
                ['?', t('shortcutShowHelp')],
                ['j / k', t('shortcutNextPrevStory')],
                ['Enter', t('shortcutOpenStory')],
                ['r', t('shortcutRefresh')],
              ].map(([keys, desc]) => (
                <li key={keys} className="flex items-center justify-between gap-2">
                  <span className="text-[var(--ink)]">{desc}</span>
                  <kbd className="rounded bg-[var(--control)] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--ink)]">{keys}</kbd>
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">{t('shortcutsReaderGroup')}</h3>
            <ul className="space-y-1.5 text-xs">
              {[
                ['j / k', t('shortcutReaderNextPrev')],
                ['b', t('shortcutReaderBookmark')],
                ['q', t('shortcutReaderQueue')],
                ['n', t('shortcutReaderNewspaper')],
                ['Esc', t('close')],
              ].map(([keys, desc]) => (
                <li key={keys} className="flex items-center justify-between gap-2">
                  <span className="text-[var(--ink)]">{desc}</span>
                  <kbd className="rounded bg-[var(--control)] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--ink)]">{keys}</kbd>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
