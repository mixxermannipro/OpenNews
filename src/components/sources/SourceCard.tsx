import { Check, FileText, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useI18n } from '../../lib/i18n/i18n';
import { formatRegionBadge, getFormatLabel, isVideoSource } from '../../lib/i18n/regionFormat';
import { TOPICS } from '../../lib/storage/preferences';
import type { NewsCategory, NewsSource } from '../../types/news';
import { SourceIcon } from './SourceIcon';

export interface SourceEditDraft {
  name: string;
  url: string;
  category: Exclude<NewsCategory, 'Alle' | 'Für dich'>;
}

export function SourceCard({
  source,
  isEditing,
  editDraft,
  editError,
  healthText,
  isFailing,
  isRetrying,
  fullTextEnabled,
  onToggleSource,
  onRetrySource,
  onToggleFullText,
  onToggleEdit,
  onChangeDraft,
  onSaveEdit,
  onCancelEdit,
  onRemoveCustomSource,
}: {
  source: NewsSource;
  isEditing: boolean;
  editDraft: SourceEditDraft;
  editError: string | null;
  healthText: string | null;
  isFailing: boolean;
  isRetrying: boolean;
  fullTextEnabled: boolean;
  onToggleSource: (sourceId: string) => void;
  onRetrySource?: () => void;
  onToggleFullText?: (enabled: boolean) => void;
  onToggleEdit: () => void;
  onChangeDraft: (draft: SourceEditDraft) => void;
  onSaveEdit: () => void;
  onCancelEdit: () => void;
  onRemoveCustomSource: (sourceId: string) => void;
}) {
  const { lang, t, categoryLabel } = useI18n();

  return (
    <div
      data-selected={source.subscribed || undefined}
      className="source-card flex flex-col justify-between gap-2.5 rounded-[var(--card-radius)] border p-3.5"
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => onToggleSource(source.id)}
          aria-pressed={source.subscribed}
          className="flex min-w-0 flex-1 items-start gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-xl"
        >
          <SourceIcon source={source} size="h-10 w-10 mt-0.5" />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-1.5">
              <span className="truncate text-[15px] font-bold tracking-[-0.015em] text-[var(--ink)]">
                {source.name}
              </span>
            </div>
            <p className="mt-0.5 text-xs font-medium text-[var(--muted)] truncate">
              {formatRegionBadge(source.region) ? `${formatRegionBadge(source.region)} · ` : ''}
              {source.language.toUpperCase()} · {categoryLabel(source.category)}
              {source.format === 'podcast'
                ? ` · ${isVideoSource(source) ? getFormatLabel('video', lang) : getFormatLabel('podcast', lang)}`
                : ''}
            </p>
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--muted)]">
              {source.description}
            </p>
            {healthText && (
              <p className={`mt-1 text-[11px] font-medium tabular-nums ${isFailing ? 'text-rose-500' : 'text-[var(--muted)]'}`}>
                {healthText}
              </p>
            )}
          </div>
        </button>

        <div className="flex shrink-0 flex-col items-end gap-1">
          <button
            type="button"
            onClick={() => onToggleSource(source.id)}
            aria-pressed={source.subscribed}
            aria-label={source.subscribed ? `${source.name}: ${t('sourcesSelectedAction')}` : `${source.name}: ${t('sourcesSelectAction')}`}
            className="source-toggle-btn reaction-btn inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-semibold"
            data-active={source.subscribed || undefined}
          >
            {source.subscribed ? (
              <>
                <Check className="h-4 w-4 shrink-0" strokeWidth={2.5} aria-hidden="true" />
                <span className="hidden sm:inline">{t('sourcesSelectedAction')}</span>
              </>
            ) : (
              <>
                <Plus className="h-4 w-4 shrink-0" strokeWidth={2.25} aria-hidden="true" />
                <span className="hidden sm:inline">{t('sourcesSelectAction')}</span>
              </>
            )}
          </button>

          {(source.subscribed || source.isCustom) && (
            <div className="flex items-center gap-0.5">
              {isFailing && onRetrySource && (
                <button
                  type="button"
                  disabled={isRetrying}
                  onClick={onRetrySource}
                  aria-label={`${source.name} ${t('sourcesRetry')}`}
                  title={t('sourcesRetry')}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-rose-500 transition-colors hover:bg-rose-500/10 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isRetrying ? 'animate-spin' : ''}`} aria-hidden="true" />
                </button>
              )}
              {onToggleFullText && (
                <button
                  type="button"
                  aria-pressed={fullTextEnabled}
                  onClick={() => onToggleFullText(!fullTextEnabled)}
                  aria-label={`${source.name}: ${t('sourcesFullTextToggle')}`}
                  title={t('sourcesFullTextToggle')}
                  className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                    fullTextEnabled
                      ? 'bg-[var(--accent)]/15 text-[var(--accent)]'
                      : 'text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={onToggleEdit}
                aria-label={`${source.name} ${t('sourcesEdit')}`}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--muted)] transition-colors hover:bg-[var(--control)] hover:text-[var(--ink)]"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              {source.isCustom && (
                <button
                  type="button"
                  onClick={() => onRemoveCustomSource(source.id)}
                  aria-label={`${source.name} ${t('sourcesDelete')}`}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-rose-500 transition-colors hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {isEditing && (
        <div className="grid grid-cols-1 gap-2 rounded-2xl border border-[var(--line)] bg-[var(--control)] p-3 sm:grid-cols-2">
          <input
            type="text"
            value={editDraft.name}
            onChange={event => onChangeDraft({ ...editDraft, name: event.target.value })}
            aria-label={t('sourcesEdit')}
            className="rounded-xl border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-xs text-[var(--ink)]"
          />
          <input
            type="url"
            value={editDraft.url}
            onChange={event => onChangeDraft({ ...editDraft, url: event.target.value })}
            aria-label="URL"
            className="rounded-xl border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-xs text-[var(--ink)]"
          />
          <select
            value={editDraft.category}
            onChange={event =>
              onChangeDraft({
                ...editDraft,
                category: event.target.value as Exclude<NewsCategory, 'Alle' | 'Für dich'>,
              })
            }
            aria-label={t('sourcesCatAll')}
            className="rounded-xl border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-xs text-[var(--ink)]"
          >
            {TOPICS.map(c => (
              <option key={c} value={c}>
                {categoryLabel(c)}
              </option>
            ))}
          </select>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onCancelEdit}
              className="min-h-[44px] rounded-xl px-3 text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)]"
            >
              {t('cancel')}
            </button>
            <button
              type="button"
              onClick={onSaveEdit}
              className="primary-action min-h-[44px] px-4 text-xs"
            >
              {t('saveChanges')}
            </button>
          </div>
          {editError && (
            <p role="alert" className="text-xs font-medium text-rose-500 sm:col-span-2">
              {editError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
