import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, Moon, Share2, Sun, X } from 'lucide-react';
import { useI18n } from '../../lib/i18n/i18n';
import {
  buildShareCardModel,
  renderShareCardBlob,
  type ShareCardInput,
  type ShareCardTheme,
} from '../../lib/platform/shareCard';

export const ShareCardModal: React.FC<{
  input: ShareCardInput;
  initialTheme?: ShareCardTheme;
  onClose: () => void;
}> = ({ input, initialTheme = 'light', onClose }) => {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [theme, setTheme] = useState<ShareCardTheme>(initialTheme);
  const [includeAttribution, setIncludeAttribution] = useState(true);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [blob, setBlob] = useState<Blob | null>(null);
  const [error, setError] = useState(false);
  const [copiedText, setCopiedText] = useState(false);

  const model = useMemo(
    () => buildShareCardModel({
      ...input,
      includeAttribution,
      attributionText: t('shareCardFooter'),
    }),
    [input, includeAttribution, t],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let createdUrl = '';
    setError(false);

    void renderShareCardBlob(model, theme)
      .then(nextBlob => {
        if (cancelled) return;
        createdUrl = URL.createObjectURL(nextBlob);
        setBlob(nextBlob);
        setPreviewUrl(createdUrl);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });

    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [model, theme]);

  const downloadBlob = () => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `opennews-card-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 500);
  };

  const handleShare = async () => {
    if (!blob) return;
    const file = new File([blob], 'opennews-card.png', { type: 'image/png' });
    const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
    if (typeof nav.share === 'function' && typeof nav.canShare === 'function' && nav.canShare({ files: [file] })) {
      try {
        await nav.share({
          files: [file],
          title: input.title,
          text: `${model.headline}\n— ${model.sourceLine}`,
        });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }
    downloadBlob();
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(`${model.headline}\n— ${model.sourceLine}`);
      setCopiedText(true);
      window.setTimeout(() => setCopiedText(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <dialog
      ref={dialogRef}
      data-testid="share-card-modal"
      aria-labelledby="share-card-title"
      className="motion-dialog reader-summary"
      onCancel={event => {
        event.preventDefault();
        onClose();
      }}
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="reader-summary-content space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 id="share-card-title" className="text-base font-bold text-[var(--ink)]">
            {t('shareCardTitle')}
          </h2>
          <button type="button" className="glass-icon" aria-label={t('close')} onClick={onClose}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--panel-2)] p-3">
          {error ? (
            <p className="py-12 text-center text-xs text-[var(--muted)]">{t('shareUnavailable')}</p>
          ) : previewUrl ? (
            <img
              src={previewUrl}
              alt={model.headline}
              className="mx-auto max-h-[52vh] w-auto rounded-xl object-contain shadow-sm"
            />
          ) : (
            <div className="image-shimmer mx-auto aspect-[4/5] max-h-[52vh] w-64 rounded-xl" />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="segmented-control" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
            <button
              type="button"
              className="choice-pill inline-flex items-center gap-1.5 text-xs"
              aria-pressed={theme === 'light'}
              onClick={() => setTheme('light')}
            >
              <Sun size={13} aria-hidden="true" />
              <span>{t('light')}</span>
            </button>
            <button
              type="button"
              className="choice-pill inline-flex items-center gap-1.5 text-xs"
              aria-pressed={theme === 'dark'}
              onClick={() => setTheme('dark')}
            >
              <Moon size={13} aria-hidden="true" />
              <span>{t('dark')}</span>
            </button>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--ink)]">
            <input
              type="checkbox"
              checked={includeAttribution}
              onChange={event => setIncludeAttribution(event.target.checked)}
            />
            <span>{t('shareCardShowFooter')}</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            data-testid="share-card-share-btn"
            disabled={!blob}
            onClick={() => void handleShare()}
            className="primary-action flex-1 justify-center gap-2 text-xs disabled:opacity-50"
          >
            <Share2 size={15} aria-hidden="true" />
            <span>{t('shareCardShareBtn')}</span>
          </button>
          <button
            type="button"
            data-testid="share-card-download-btn"
            disabled={!blob}
            onClick={downloadBlob}
            className="choice-pill inline-flex min-h-11 items-center gap-1.5 px-3 text-xs disabled:opacity-50"
          >
            <Download size={14} aria-hidden="true" />
            <span>{t('shareCardSaveBtn')}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopyText()}
            className="choice-pill inline-flex min-h-11 items-center gap-1.5 px-3 text-xs"
          >
            {copiedText ? <Check size={14} className="text-[var(--accent)]" aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
            <span>{copiedText ? t('savedExportCopied') : t('shareCardCopyText')}</span>
          </button>
        </div>
      </div>
    </dialog>
  );
};
