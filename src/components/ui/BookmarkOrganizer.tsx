import { Folder, Plus, X } from 'lucide-react';
import { useState } from 'react';
import type { BookmarkCollectionsState } from '../../lib/storage/bookmarkCollections';

export function BookmarkOrganizer({
  articleId,
  collections,
  folderNoneLabel,
  folderLabel,
  addTagPlaceholder,
  addTagLabel,
  removeTagLabel,
  onSetFolder,
  onAddTag,
  onRemoveTag,
  compact = false,
}: {
  articleId: string;
  collections: BookmarkCollectionsState;
  folderNoneLabel: string;
  folderLabel: string;
  addTagPlaceholder: string;
  addTagLabel: string;
  removeTagLabel: (tag: string) => string;
  onSetFolder: (articleId: string, folderId: string | undefined) => void;
  onAddTag: (articleId: string, tag: string) => void;
  onRemoveTag: (articleId: string, tag: string) => void;
  compact?: boolean;
}) {
  const [tagDraft, setTagDraft] = useState('');
  const meta = collections.items[articleId];
  const currentFolderId = meta?.folderId ?? '';
  const tags = meta?.tags ?? [];

  return (
    <div className={`flex flex-wrap items-center gap-2 ${compact ? 'text-xs' : 'text-xs'}`}>
      {collections.folders.length > 0 && (
        <label className="inline-flex items-center gap-1.5 text-[var(--muted)]">
          <Folder size={13} aria-hidden="true" />
          <span className="sr-only">{folderLabel}</span>
          <select
            aria-label={folderLabel}
            value={currentFolderId}
            onChange={event => onSetFolder(articleId, event.target.value || undefined)}
            className="choice-pill min-h-8 px-2.5 py-0.5 text-xs"
          >
            <option value="">{folderNoneLabel}</option>
            {collections.folders.map(folder => (
              <option key={folder.id} value={folder.id}>
                {folder.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {tags.map(tag => (
        <span
          key={tag}
          className="inline-flex items-center gap-1 rounded-full bg-[var(--control)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink)]"
        >
          #{tag}
          <button
            type="button"
            onClick={() => onRemoveTag(articleId, tag)}
            aria-label={removeTagLabel(tag)}
            className="ml-0.5 rounded-full p-0.5 text-[var(--muted)] hover:text-[var(--ink)]"
          >
            <X size={11} aria-hidden="true" />
          </button>
        </span>
      ))}
      <form
        onSubmit={event => {
          event.preventDefault();
          const cleaned = tagDraft.trim();
          if (!cleaned) return;
          onAddTag(articleId, cleaned);
          setTagDraft('');
        }}
        className="inline-flex items-center gap-1"
      >
        <input
          type="text"
          value={tagDraft}
          onChange={event => setTagDraft(event.target.value)}
          placeholder={addTagPlaceholder}
          aria-label={addTagPlaceholder}
          className="preference-input min-h-8 w-28 px-2 py-0.5 text-xs"
        />
        <button
          type="submit"
          disabled={!tagDraft.trim()}
          aria-label={addTagLabel}
          className="choice-pill grid h-8 w-8 place-items-center p-0 disabled:opacity-40"
        >
          <Plus size={13} aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}
