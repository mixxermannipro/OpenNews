import React from 'react';
import { ChevronLeft, Columns2, Newspaper, Type } from 'lucide-react';
import { useI18n } from '../../lib/i18n/i18n';
import { triggerHaptic } from '../../lib/platform/haptics';
import type { TextScale } from '../../lib/storage/preferences';
import type { ReaderCopy } from '../../lib/i18n/readerCopy';
import type { ReaderFontFamily, ThemeMode } from '../../types/news';

export function ReaderToolbar({
  backButtonRef,
  typographyRef,
  progressBarRef,
  title,
  compactHeader,
  newspaperMode,
  showTypography,
  theme,
  fontFamily,
  textScale,
  twoColumns,
  copy,
  onClose,
  onNewspaperMode,
  onToggleTypography,
  onTheme,
  onFontFamily,
  onTextScale,
  onToggleTwoColumns,
}: {
  backButtonRef: React.RefObject<HTMLButtonElement | null>;
  typographyRef: React.RefObject<HTMLDivElement | null>;
  progressBarRef: React.RefObject<HTMLDivElement | null>;
  title: string;
  compactHeader: boolean;
  newspaperMode: boolean;
  showTypography: boolean;
  theme: ThemeMode;
  fontFamily: ReaderFontFamily;
  textScale: TextScale;
  twoColumns: boolean;
  copy: ReaderCopy;
  onClose: () => void;
  onNewspaperMode: (value: boolean) => void;
  onToggleTypography: () => void;
  onTheme: (value: ThemeMode) => void;
  onFontFamily: (value: ReaderFontFamily) => void;
  onTextScale: (value: TextScale) => void;
  onToggleTwoColumns: () => void;
}) {
  const { t } = useI18n();

  return (
    <div className="reader-toolbar reader-toolbar-glass sticky top-0 z-20 px-4 pb-2.5 sm:px-7">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onClose}
          ref={backButtonRef}
          className="choice-pill inline-flex min-h-11 shrink-0 items-center gap-1 pr-3.5 pl-2.5"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          {t('back')}
        </button>

        <p
          className={`min-w-0 flex-1 truncate text-center text-xs font-semibold text-[var(--ink)] transition-opacity duration-200 ${
            compactHeader ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
          aria-hidden={!compactHeader}
        >
          {title}
        </p>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            className="glass-icon"
            aria-label={t('readerNewspaperMode')}
            aria-pressed={newspaperMode}
            title={t('readerNewspaperMode')}
            onClick={() => {
              triggerHaptic('toggle');
              onNewspaperMode(!newspaperMode);
            }}
          >
            <Newspaper size={18} className={newspaperMode ? 'text-[var(--accent)]' : undefined} aria-hidden="true" />
          </button>

          <div ref={typographyRef} className="relative shrink-0">
            <button
              type="button"
              className="glass-icon"
              aria-label={t('readerTypography')}
              aria-expanded={showTypography}
              onClick={() => {
                triggerHaptic('selection');
                onToggleTypography();
              }}
            >
              <Type size={18} aria-hidden="true" />
            </button>
            {showTypography && (
              <div
                data-testid="reader-typography-popover"
                className="settings-group motion-panel-in absolute right-0 top-[calc(100%+0.5rem)] z-30 w-72 max-w-[calc(100vw-2rem)] space-y-3.5 p-4 shadow-xl"
              >
                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-[var(--muted)]">{t('settingsAppearance')}</span>
                  <div className="segmented-control">
                    {([
                      ['system', t('system')],
                      ['light', t('light')],
                      ['dark', t('dark')],
                    ] as const).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        className="choice-pill text-xs"
                        aria-pressed={theme === id}
                        onClick={() => {
                          if (theme !== id) triggerHaptic('selection');
                          onTheme(id);
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-[var(--muted)]">{t('readerFont')}</span>
                  <div className="segmented-control" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
                    <button
                      type="button"
                      className="choice-pill"
                      aria-pressed={fontFamily === 'sans'}
                      onClick={() => {
                        if (fontFamily !== 'sans') triggerHaptic('selection');
                        onFontFamily('sans');
                      }}
                    >
                      Sans
                    </button>
                    <button
                      type="button"
                      className="choice-pill font-editorial-serif"
                      aria-pressed={fontFamily === 'serif'}
                      onClick={() => {
                        if (fontFamily !== 'serif') triggerHaptic('selection');
                        onFontFamily('serif');
                      }}
                    >
                      Serif
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-[var(--muted)]">{t('readerTextSize')}</span>
                  <div className="segmented-control">
                    {([['small', 'A-'], ['normal', 'A'], ['large', 'A+']] as const).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        className="choice-pill"
                        aria-pressed={textScale === id}
                        onClick={() => {
                          if (textScale !== id) triggerHaptic('selection');
                          onTextScale(id);
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-[var(--line)] pt-2.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)]">
                    <Newspaper size={14} aria-hidden="true" />
                    {t('readerNewspaperMode')}
                  </span>
                  <button
                    type="button"
                    className="choice-pill text-xs"
                    aria-pressed={newspaperMode}
                    onClick={() => {
                      triggerHaptic('toggle');
                      onNewspaperMode(!newspaperMode);
                    }}
                  >
                    {newspaperMode ? copy.onLabel : copy.offLabel}
                  </button>
                </div>

                {newspaperMode && (
                  <div className="hidden lg:flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)]">
                      <Columns2 size={14} aria-hidden="true" />
                      {t('readerNewspaperColumns')}
                    </span>
                    <button
                      type="button"
                      className="choice-pill text-xs"
                      aria-pressed={twoColumns}
                      onClick={() => {
                        triggerHaptic('toggle');
                        onToggleTwoColumns();
                      }}
                    >
                      {twoColumns ? '2' : '1'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="reader-progress-track" aria-hidden="true">
        <div ref={progressBarRef} className="reader-progress-fill" />
      </div>
    </div>
  );
}
