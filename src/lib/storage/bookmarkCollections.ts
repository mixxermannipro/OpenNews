import type { NewsArticle } from '../../types/news';
import { foldSearchText } from '../search/textSearch';

export interface BookmarkFolder {
  id: string;
  name: string;
  createdAt: string;
}

export interface BookmarkItemMeta {
  folderId?: string;
  tags: string[];
}

export interface BookmarkCollectionsState {
  folders: BookmarkFolder[];
  items: Record<string, BookmarkItemMeta>;
}

export const BOOKMARK_COLLECTIONS_STORAGE_KEY = 'opennews_bookmark_collections';
const MAX_FOLDERS = 30;
const MAX_TAGS_PER_ARTICLE = 10;
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isSafeKey(key: string): boolean {
  return key.length > 0 && !UNSAFE_KEYS.has(key);
}

export function createDefaultBookmarkCollections(): BookmarkCollectionsState {
  return {
    folders: [
      { id: 'folder-arbeit', name: 'Arbeit', createdAt: '2026-01-01T00:00:00.000Z' },
      { id: 'folder-urlaub', name: 'Urlaub', createdAt: '2026-01-01T00:00:01.000Z' },
      { id: 'folder-spaeter', name: 'Später lesen', createdAt: '2026-01-01T00:00:02.000Z' },
    ],
    items: {},
  };
}

export function normalizeBookmarkTag(raw: string): string {
  return raw
    .trim()
    .replace(/^#+/, '')
    .replace(/\s+/g, '-')
    .slice(0, 32);
}

export function createBookmarkFolder(
  state: BookmarkCollectionsState,
  rawName: string,
): { state: BookmarkCollectionsState; folder?: BookmarkFolder } {
  const name = rawName.trim().slice(0, 48);
  if (!name || state.folders.length >= MAX_FOLDERS) return { state };
  const folded = foldSearchText(name);
  const existing = state.folders.find(f => foldSearchText(f.name) === folded);
  if (existing) return { state, folder: existing };

  const folder: BookmarkFolder = {
    id: `folder-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    createdAt: new Date().toISOString(),
  };
  return {
    folder,
    state: {
      ...state,
      folders: [...state.folders, folder],
    },
  };
}

export function deleteBookmarkFolder(
  state: BookmarkCollectionsState,
  folderId: string,
): BookmarkCollectionsState {
  const nextFolders = state.folders.filter(f => f.id !== folderId);
  const nextItems: Record<string, BookmarkItemMeta> = {};
  for (const [articleId, meta] of Object.entries(state.items)) {
    const nextFolderId = meta.folderId === folderId ? undefined : meta.folderId;
    if (nextFolderId || meta.tags.length > 0) {
      nextItems[articleId] = {
        ...(nextFolderId ? { folderId: nextFolderId } : {}),
        tags: meta.tags,
      };
    }
  }
  return { folders: nextFolders, items: nextItems };
}

export function setArticleBookmarkFolder(
  state: BookmarkCollectionsState,
  articleId: string,
  folderId: string | undefined,
): BookmarkCollectionsState {
  const existing = state.items[articleId] ?? { tags: [] };
  const validFolderId = folderId && state.folders.some(f => f.id === folderId) ? folderId : undefined;
  const nextItems = { ...state.items };
  if (!validFolderId && existing.tags.length === 0) {
    delete nextItems[articleId];
  } else {
    nextItems[articleId] = {
      ...(validFolderId ? { folderId: validFolderId } : {}),
      tags: existing.tags,
    };
  }
  return { ...state, items: nextItems };
}

export function addArticleBookmarkTag(
  state: BookmarkCollectionsState,
  articleId: string,
  rawTag: string,
): BookmarkCollectionsState {
  const tag = normalizeBookmarkTag(rawTag);
  if (!tag) return state;
  const existing = state.items[articleId] ?? { tags: [] };
  const folded = foldSearchText(tag);
  if (existing.tags.some(t => foldSearchText(t) === folded) || existing.tags.length >= MAX_TAGS_PER_ARTICLE) {
    return state;
  }
  return {
    ...state,
    items: {
      ...state.items,
      [articleId]: {
        ...(existing.folderId ? { folderId: existing.folderId } : {}),
        tags: [...existing.tags, tag],
      },
    },
  };
}

export function removeArticleBookmarkTag(
  state: BookmarkCollectionsState,
  articleId: string,
  tagToRemove: string,
): BookmarkCollectionsState {
  const existing = state.items[articleId];
  if (!existing) return state;
  const target = foldSearchText(tagToRemove);
  const nextTags = existing.tags.filter(t => foldSearchText(t) !== target);
  const nextItems = { ...state.items };
  if (!existing.folderId && nextTags.length === 0) {
    delete nextItems[articleId];
  } else {
    nextItems[articleId] = {
      ...(existing.folderId ? { folderId: existing.folderId } : {}),
      tags: nextTags,
    };
  }
  return { ...state, items: nextItems };
}

export function getFolderArticleCounts(
  articles: readonly NewsArticle[],
  state: BookmarkCollectionsState,
): { all: number; unfiled: number; byFolder: Record<string, number> } {
  const byFolder: Record<string, number> = {};
  for (const folder of state.folders) byFolder[folder.id] = 0;
  let unfiled = 0;
  for (const article of articles) {
    const folderId = state.items[article.id]?.folderId;
    if (folderId && folderId in byFolder) {
      byFolder[folderId] += 1;
    } else {
      unfiled += 1;
    }
  }
  return { all: articles.length, unfiled, byFolder };
}

export function getAllBookmarkTagsWithCounts(
  articles: readonly NewsArticle[],
  state: BookmarkCollectionsState,
): Array<{ tag: string; count: number }> {
  const map = new Map<string, { tag: string; count: number }>();
  for (const article of articles) {
    const tags = state.items[article.id]?.tags ?? [];
    for (const tag of tags) {
      const key = foldSearchText(tag);
      const entry = map.get(key);
      if (entry) entry.count += 1;
      else map.set(key, { tag, count: 1 });
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export function filterBookmarksByCollection(
  articles: readonly NewsArticle[],
  state: BookmarkCollectionsState,
  filter: { folderId?: string; tag?: string },
): NewsArticle[] {
  const targetTag = filter.tag ? foldSearchText(filter.tag) : '';
  return articles.filter(article => {
    const meta = state.items[article.id];
    if (filter.folderId && filter.folderId !== 'all') {
      if (filter.folderId === 'unfiled') {
        if (meta?.folderId && state.folders.some(f => f.id === meta.folderId)) return false;
      } else if (meta?.folderId !== filter.folderId) {
        return false;
      }
    }
    if (targetTag) {
      const tags = meta?.tags ?? [];
      if (!tags.some(t => foldSearchText(t) === targetTag)) return false;
    }
    return true;
  });
}

export function sanitizeBookmarkCollections(raw: unknown): BookmarkCollectionsState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createDefaultBookmarkCollections();
  }
  const obj = raw as Record<string, unknown>;
  const folders: BookmarkFolder[] = [];
  const validFolderIds = new Set<string>();
  if (Array.isArray(obj.folders)) {
    for (const f of obj.folders) {
      if (!f || typeof f !== 'object' || Array.isArray(f)) continue;
      const rec = f as Record<string, unknown>;
      if (typeof rec.id !== 'string' || !isSafeKey(rec.id.trim()) || typeof rec.name !== 'string' || !rec.name.trim()) continue;
      if (validFolderIds.has(rec.id)) continue;
      validFolderIds.add(rec.id);
      folders.push({
        id: rec.id.slice(0, 64),
        name: rec.name.trim().slice(0, 48),
        createdAt: typeof rec.createdAt === 'string' ? rec.createdAt : new Date(0).toISOString(),
      });
      if (folders.length >= MAX_FOLDERS) break;
    }
  } else {
    for (const def of createDefaultBookmarkCollections().folders) {
      validFolderIds.add(def.id);
      folders.push(def);
    }
  }

  const items: Record<string, BookmarkItemMeta> = {};
  if (obj.items && typeof obj.items === 'object' && !Array.isArray(obj.items)) {
    for (const [articleId, val] of Object.entries(obj.items as Record<string, unknown>)) {
      if (!isSafeKey(articleId) || articleId.length > 500 || !val || typeof val !== 'object' || Array.isArray(val)) continue;
      const rec = val as Record<string, unknown>;
      const folderId = typeof rec.folderId === 'string' && validFolderIds.has(rec.folderId)
        ? rec.folderId
        : undefined;
      const rawTags = Array.isArray(rec.tags)
        ? rec.tags.filter((t): t is string => typeof t === 'string').map(normalizeBookmarkTag).filter(Boolean)
        : [];
      const dedupTags: string[] = [];
      const seenTags = new Set<string>();
      for (const t of rawTags) {
        const key = foldSearchText(t);
        if (!seenTags.has(key)) {
          seenTags.add(key);
          dedupTags.push(t);
        }
        if (dedupTags.length >= MAX_TAGS_PER_ARTICLE) break;
      }
      if (folderId || dedupTags.length > 0) {
        items[articleId] = {
          ...(folderId ? { folderId } : {}),
          tags: dedupTags,
        };
      }
    }
  }
  return { folders, items };
}
