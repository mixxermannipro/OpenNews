import React, { useEffect, useMemo, useState } from 'react';
import { Check, SlidersHorizontal, Trash2, X } from 'lucide-react';
import type { NewsArticle, NewsSource } from '../types/news';
import { useI18n } from '../lib/i18n/i18n';
import { TOPICS } from '../lib/storage/preferences';
import {
  createSmartFeed,
  evaluateSmartFeed,
  parseKeywordInput,
  type SmartFeed,
  type SmartFeedCategory,
} from '../lib/search/smartFeeds';

interface SmartFeedModalProps {
  initial?: SmartFeed | null;
  sources: NewsSource[];
  articles: NewsArticle[];
  readIds?: ReadonlySet<string> | readonly string[];
  offlineLinks?: ReadonlySet<string>;
  mutedSourceIds?: ReadonlySet<string>;
  onSave: (feed: SmartFeed) => void;
  onDelete?: (id: string) => void;
  onClose: () => void;
}

export const SmartFeedModal: React.FC<SmartFeedModalProps> = ({
  initial,
  sources,
  articles,
  readIds,
  offlineLinks,
  mutedSourceIds,
  onSave,
  onDelete,
  onClose,
}) => {
  const { t, categoryLabel } = useI18n();
  const [name, setName] = useState(initial?.name ?? '');
  const [sourceIds, setSourceIds] = useState<string[]>(initial?.sourceIds ?? []);
  const [categories, setCategories] = useState<SmartFeedCategory[]>(initial?.categories ?? []);
  const [includeText, setIncludeText] = useState((initial?.includeKeywords ?? []).join(', '));
  const [excludeText, setExcludeText] = useState((initial?.excludeKeywords ?? []).join(', '));
  const [unreadOnly, setUnreadOnly] = useState(initial?.unreadOnly ?? false);
  const [breakingOnly, setBreakingOnly] = useState(initial?.breakingOnly ?? false);
  const [offlineOnly, setOfflineOnly] = useState(initial?.offlineOnly ?? false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const activeSources = useMemo(
    () => sources.filter(s => s.subscribed && s.format !== 'podcast' && !mutedSourceIds?.has(s.id)),
    [sources, mutedSourceIds],
  );

  const previewFeed = useMemo(
    () =>
      createSmartFeed({
        id: initial?.id ?? 'preview',
        name: name.trim() || 'Smart-Feed',
        sourceIds,
        categories,
        includeKeywords: parseKeywordInput(includeText),
        excludeKeywords: parseKeywordInput(excludeText),
        unreadOnly,
        breakingOnly,
        offlineOnly,
        createdAt: initial?.createdAt,
      }),
    [initial, name, sourceIds, categories, includeText, excludeText, unreadOnly, breakingOnly, offlineOnly],
  );

  const previewCount = useMemo(
    () => evaluateSmartFeed(previewFeed, articles, { readIds, offlineLinks, mutedSourceIds }).length,
    [previewFeed, articles, readIds, offlineLinks, mutedSourceIds],
  );

  const toggleSource = (id: string) => {
    setSourceIds(prev => (prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]));
  };

  const toggleCategory = (cat: SmartFeedCategory) => {
    setCategories(prev => (prev.includes(cat) ? prev.filter(item => item !== cat) : [...prev, cat]));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onSave(
      createSmartFeed({
        id: initial?.id,
        name: trimmed,
        sourceIds,
        categories,
        includeKeywords: parseKeywordInput(includeText),
        excludeKeywords: parseKeywordInput(excludeText),
        unreadOnly,
        breakingOnly,
        offlineOnly,
        createdAt: initial?.createdAt,
      }),
    );
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="smart-feed-modal-title"
      data-testid="smart-feed-modal"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="motion-modal-in settings-group flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl bg-[var(--panel)] shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal size={18} className="text-[var(--accent)]" aria-hidden="true" />
            <h2 id="smart-feed-modal-title" className="text-base font-bold text-[var(--ink)]">
              {initial ? t('smartFeedEditTitle') : t('smartFeedNewTitle')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
            <div className="space-y-1.5">
              <label htmlFor="smart-feed-name" className="block text-xs font-bold uppercase tracking-wide text-[var(--muted)]">
                {t('smartFeedNameLabel')}
              </label>
              <input
                id="smart-feed-name"
                data-testid="smart-feed-name-input"
                type="text"
                required
                autoFocus
                maxLength={64}
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder={t('smartFeedNamePlaceholder')}
                className="preference-input w-full rounded-2xl text-sm"
              />
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="smart-feed-include" className="block text-xs font-bold uppercase tracking-wide text-[var(--muted)]">
                  {t('smartFeedIncludeLabel')}
                </label>
                <input
                  id="smart-feed-include"
                  data-testid="smart-feed-include-input"
                  type="text"
                  value={includeText}
                  onChange={e => setIncludeText(e.target.value)}
                  placeholder={t('smartFeedIncludePlaceholder')}
                  className="preference-input w-full rounded-2xl text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="smart-feed-exclude" className="block text-xs font-bold uppercase tracking-wide text-[var(--muted)]">
                  {t('smartFeedExcludeLabel')}
                </label>
                <input
                  id="smart-feed-exclude"
                  data-testid="smart-feed-exclude-input"
                  type="text"
                  value={excludeText}
                  onChange={e => setExcludeText(e.target.value)}
                  placeholder={t('smartFeedExcludePlaceholder')}
                  className="preference-input w-full rounded-2xl text-sm"
                />
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-[var(--muted)]">
                {t('smartFeedTopicsLabel')}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {TOPICS.map(cat => {
                  const active = categories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleCategory(cat)}
                      className="choice-pill inline-flex min-h-9 items-center gap-1.5 px-3 text-xs"
                    >
                      {active && <Check size={12} strokeWidth={2.5} aria-hidden="true" />}
                      <span>{categoryLabel(cat)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {activeSources.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wide text-[var(--muted)]">
                  {t('smartFeedSourcesLabel')}
                </p>
                <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto pr-1">
                  {activeSources.map(src => {
                    const active = sourceIds.includes(src.id);
                    return (
                      <button
                        key={src.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleSource(src.id)}
                        className="choice-pill inline-flex min-h-9 items-center gap-1.5 px-3 text-xs"
                      >
                        {active && <Check size={12} strokeWidth={2.5} aria-hidden="true" />}
                        <span>{src.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-2 border-t border-[var(--line)] pt-3">
              <label className="preference-row min-h-[44px] justify-between px-1">
                <span className="text-sm font-medium text-[var(--ink)]">{t('smartFeedUnreadOnly')}</span>
                <input
                  type="checkbox"
                  data-testid="smart-feed-unread-toggle"
                  checked={unreadOnly}
                  onChange={e => setUnreadOnly(e.target.checked)}
                />
              </label>
              <label className="preference-row min-h-[44px] justify-between px-1">
                <span className="text-sm font-medium text-[var(--ink)]">{t('smartFeedBreakingOnly')}</span>
                <input
                  type="checkbox"
                  checked={breakingOnly}
                  onChange={e => setBreakingOnly(e.target.checked)}
                />
              </label>
              <label className="preference-row min-h-[44px] justify-between px-1">
                <span className="text-sm font-medium text-[var(--ink)]">{t('smartFeedOfflineOnly')}</span>
                <input
                  type="checkbox"
                  checked={offlineOnly}
                  onChange={e => setOfflineOnly(e.target.checked)}
                />
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] bg-[var(--panel-2)]/60 px-5 py-3.5">
            <div className="flex items-center gap-2">
              {initial && onDelete && (
                <button
                  type="button"
                  data-testid="smart-feed-delete-btn"
                  onClick={() => onDelete(initial.id)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                >
                  <Trash2 size={14} aria-hidden="true" />
                  <span>{t('smartFeedDelete')}</span>
                </button>
              )}
              <span data-testid="smart-feed-preview-count" className="text-xs font-semibold text-[var(--muted)] tabular-nums">
                {t('smartFeedPreviewCount', { count: previewCount })}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={onClose} className="choice-pill min-h-11 px-4 text-xs">
                {t('cancel')}
              </button>
              <button
                type="submit"
                data-testid="smart-feed-save-btn"
                disabled={!name.trim()}
                className="primary-action min-h-11 px-5 text-xs disabled:opacity-45"
              >
                {t('save')}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
