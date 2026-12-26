import { useState } from 'react';
import { Copy, ExternalLink, MessageSquarePlus, Share2, Trash2 } from 'lucide-react';
import { useI18n } from '../../lib/i18n/i18n';
import type { ShareCardInput } from '../../lib/platform/shareCard';
import { safeHref } from '../../lib/reader/contentIdentity';
import type { ArticleHighlight } from '../../lib/reader/readerExtras';
import type { BookmarkCollectionsState } from '../../lib/storage/bookmarkCollections';
import type { NewsArticle } from '../../types/news';
import { ViewStatus } from '../shell/ViewStatus';

function singleLine(value: string): string {
  return value.replace(/\r?\n+/g, ' ').replace(/\s+/g, ' ').trim();
}

function escapeMarkdownLinkLabel(value: string): string {
  return singleLine(value).replace(/\\/g, '\\\\').replace(/\[/g, '\\[').replace(/\]/g, '\\]');
}

function yamlString(value: string): string {
  return JSON.stringify(singleLine(value));
}

function isoDateOnly(value?: string): string {
  if (!value) return new Date().toISOString().slice(0, 10);
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
}

export function exportSavedMarkdown({
  title,
  date,
  bookmarks = [],
  highlights = [],
  collections,
}: {
  title: string;
  date?: string;
  bookmarks?: readonly NewsArticle[];
  highlights?: readonly ArticleHighlight[];
  collections?: BookmarkCollectionsState;
}): string {
  const firstUrl = bookmarks.map(item => safeHref(item.link)).find(Boolean)
    ?? highlights.map(item => safeHref(item.articleLink)).find(Boolean);
  const allTags = new Set<string>();
  if (collections) {
    for (const article of bookmarks) {
      for (const tag of collections.items[article.id]?.tags ?? []) {
        const cleaned = singleLine(tag);
        if (cleaned) allTags.add(cleaned);
      }
    }
  }

  const frontmatter: string[] = [
    '---',
    `title: ${yamlString(title)}`,
  ];
  if (firstUrl) frontmatter.push(`url: ${yamlString(firstUrl)}`);
  frontmatter.push(`date: ${yamlString(isoDateOnly(date))}`);
  if (allTags.size > 0) {
    frontmatter.push(`tags: [${[...allTags].map(tag => yamlString(tag)).join(', ')}]`);
  }
  frontmatter.push(`bookmarks: ${bookmarks.length}`);
  frontmatter.push(`highlights: ${highlights.length}`);
  frontmatter.push('---');

  const sections: string[] = [frontmatter.join('\n')];

  if (bookmarks.length > 0) {
    const lines = bookmarks.map(article => {
      const label = escapeMarkdownLinkLabel(article.title || article.sourceName);
      const href = safeHref(article.link);
      const source = singleLine(article.sourceName);
      const published = isoDateOnly(article.publishedAt);
      const itemMeta = collections?.items[article.id];
      const folderName = itemMeta?.folderId
        ? collections?.folders.find(f => f.id === itemMeta.folderId)?.name
        : undefined;
      const metaParts = [source, published];
      if (folderName) metaParts.push(singleLine(folderName));
      const tags = (itemMeta?.tags ?? []).map(tag => `#${singleLine(tag)}`).filter(Boolean);
      const head = href ? `- [${label}](${href})` : `- ${label}`;
      return `${head} — ${metaParts.join(' · ')}${tags.length ? ` ${tags.join(' ')}` : ''}`;
    });
    sections.push(`## Bookmarks\n\n${lines.join('\n')}`);
  }

  if (highlights.length > 0) {
    const entries = highlights.map(item => {
      const quoteLines = item.quote
        .trim()
        .split(/\r?\n/)
        .map(line => `> ${line}`)
        .join('\n');
      const titleText = singleLine(item.articleTitle).replace(/\\/g, '\\\\').replace(/\*/g, '\\*');
      const sourceText = singleLine(item.sourceName);
      const href = safeHref(item.articleLink);
      const attr = `— **${titleText}** (${sourceText})${href ? ` ${href}` : ''}`;
      const note = item.note?.trim()
        ? `\n- Note: ${item.note.trim().replace(/\r?\n/g, '\n  ')}`
        : '';
      return `${quoteLines}\n${attr}${note}`;
    });
    sections.push(`## Highlights\n\n${entries.join('\n\n')}`);
  }

  return `${sections.join('\n\n')}\n`;
}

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
