import { useState } from 'react';
import { Copy, ExternalLink, MessageSquarePlus, Share2, Trash2 } from 'lucide-react';
import { useI18n } from '../../lib/i18n/i18n';
import type { ShareCardInput } from '../../lib/platform/shareCard';
import { safeHref } from '../../lib/reader/contentIdentity';
import type { ArticleHighlight } from '../../lib/reader/readerExtras';
import { ViewStatus } from '../shell/ViewStatus';

export function SavedQuotesTab({
  highlightsCount,
  filteredQuotes,
  copiedQuotes,
  onCopyMarkdown,
  onOpenQuoteArticle,
  onShareCard,
  onUpdateHighlightNote,
  onRemoveHighlight,
}: {
  highlightsCount: number;
  filteredQuotes: ArticleHighlight[];
  copiedQuotes: boolean;
  onCopyMarkdown: () => Promise<void>;
  onOpenQuoteArticle: (item: ArticleHighlight) => void;
  onShareCard: (input: ShareCardInput) => void;
  onUpdateHighlightNote?: (id: string, note: string) => void;
  onRemoveHighlight: (id: string) => void;
}) {
  const { t } = useI18n();
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  if (highlightsCount === 0) {
    return (
      <ViewStatus title={t('savedQuotesEmpty')}>
        {t('savedQuotesEmptyHint')}
      </ViewStatus>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          className="choice-pill inline-flex items-center gap-2"
          onClick={() => void onCopyMarkdown()}
        >
          <Copy size={15} aria-hidden="true" />
          {copiedQuotes ? t('savedExportCopied') : t('savedExportMarkdown')}
        </button>
      </div>
      <ul className="space-y-3">
        {filteredQuotes.map(item => {
          const isEditingNote = editingNoteId === item.id;
          const href = safeHref(item.articleLink);
          return (
            <li key={item.id} className="settings-group saved-quote-card p-4 space-y-2.5">
              <blockquote className="border-s-2 border-[var(--accent)] ps-3 text-[15px] leading-relaxed text-[var(--ink)] font-editorial-serif">
                „{item.quote}“
              </blockquote>

              {item.note && !isEditingNote && (
                <p className="rounded-xl bg-[var(--control)] px-3 py-2 text-xs leading-relaxed text-[var(--ink)]">
                  {item.note}
                </p>
              )}

              {isEditingNote && onUpdateHighlightNote && (
                <div className="space-y-2 pt-1">
                  <textarea
                    rows={2}
                    value={noteDraft}
                    onChange={event => setNoteDraft(event.target.value)}
                    placeholder={t('savedNotePlaceholder')}
                    aria-label={t('savedNotePlaceholder')}
                    className="preference-input w-full rounded-2xl p-2.5 text-xs text-[var(--ink)]"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingNoteId(null)}
                      className="choice-pill text-xs"
                    >
                      {t('cancel')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateHighlightNote(item.id, noteDraft);
                        setEditingNoteId(null);
                      }}
                      className="primary-action min-h-9 px-3.5 text-xs"
                    >
                      {t('save')}
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenQuoteArticle(item)}
                  className="min-w-0 flex-1 truncate text-start text-xs font-medium text-[var(--muted)] hover:text-[var(--accent)]"
                >
                  <span className="font-semibold text-[var(--ink)]">{item.sourceName}</span> · {item.articleTitle}
                </button>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    data-testid="saved-quote-card-btn"
                    onClick={() =>
                      onShareCard({
                        quote: item.quote,
                        title: item.articleTitle,
                        sourceName: item.sourceName,
                        categoryLabel: t('savedTabQuotes'),
                      })
                    }
                    aria-label={t('readerShareAsCard')}
                    title={t('readerShareAsCard')}
                    className="grid h-9 w-9 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
                  >
                    <Share2 size={14} aria-hidden="true" />
                  </button>
                  {onUpdateHighlightNote && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isEditingNote) {
                          setEditingNoteId(null);
                        } else {
                          setEditingNoteId(item.id);
                          setNoteDraft(item.note ?? '');
                        }
                      }}
                      aria-label={item.note ? t('savedNoteEdit') : t('savedNoteAdd')}
                      title={item.note ? t('savedNoteEdit') : t('savedNoteAdd')}
                      className="grid h-9 w-9 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
                    >
                      <MessageSquarePlus size={15} aria-hidden="true" />
                    </button>
                  )}
                  {href && (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={t('readerOpenOriginal')}
                      title={t('readerOpenOriginal')}
                      className="grid h-9 w-9 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
                    >
                      <ExternalLink size={14} aria-hidden="true" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => onRemoveHighlight(item.id)}
                    aria-label={t('sourcesDelete')}
                    className="grid h-9 w-9 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
