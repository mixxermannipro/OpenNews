import assert from 'node:assert/strict';
import test from 'node:test';
import type { NewsArticle } from '../../types/news.ts';
import {
  addArticleBookmarkTag,
  createBookmarkFolder,
  createDefaultBookmarkCollections,
  deleteBookmarkFolder,
  filterBookmarksByCollection,
  getAllBookmarkTagsWithCounts,
  getFolderArticleCounts,
  removeArticleBookmarkTag,
  sanitizeBookmarkCollections,
  setArticleBookmarkFolder,
} from './bookmarkCollections.ts';

function makeArt(id: string): NewsArticle {
  return {
    id,
    sourceId: 'tagesschau',
    sourceName: 'Tagesschau',
    sourceShortCode: 'TS',
    sourceColor: '#003875',
    title: `Artikel ${id}`,
    summary: 'Kurztext',
    paragraphs: [],
    link: `https://example.org/${id}`,
    category: 'Politik',
    publishedAt: '2026-12-11T08:00:00.000Z',
    readingTimeMin: 3,
    keywords: [],
  };
}

test('bookmark folders and tags assign, count, filter, and clean up on folder delete', () => {
  let state = createDefaultBookmarkCollections();
  const created = createBookmarkFolder(state, 'Recherche');
  state = created.state;
  assert.ok(created.folder);

  state = setArticleBookmarkFolder(state, 'a1', 'folder-arbeit');
  state = addArticleBookmarkTag(state, 'a1', '#wichtig');
  state = addArticleBookmarkTag(state, 'a1', 'Projekt Alpha');
  state = setArticleBookmarkFolder(state, 'a2', 'folder-urlaub');
  state = addArticleBookmarkTag(state, 'a2', 'wichtig');

  const articles = [makeArt('a1'), makeArt('a2'), makeArt('a3')];

  const counts = getFolderArticleCounts(articles, state);
  assert.equal(counts.all, 3);
  assert.equal(counts.unfiled, 1);
  assert.equal(counts.byFolder['folder-arbeit'], 1);
  assert.equal(counts.byFolder['folder-urlaub'], 1);

  const tags = getAllBookmarkTagsWithCounts(articles, state);
  assert.equal(tags[0].tag, 'wichtig');
  assert.equal(tags[0].count, 2);

  assert.deepEqual(
    filterBookmarksByCollection(articles, state, { folderId: 'folder-arbeit' }).map(a => a.id),
    ['a1'],
  );
  assert.deepEqual(
    filterBookmarksByCollection(articles, state, { tag: 'wichtig' }).map(a => a.id),
    ['a1', 'a2'],
  );
  assert.deepEqual(
    filterBookmarksByCollection(articles, state, { folderId: 'unfiled' }).map(a => a.id),
    ['a3'],
  );

  state = removeArticleBookmarkTag(state, 'a1', 'wichtig');
  assert.deepEqual(state.items.a1.tags, ['Projekt-Alpha']);

  state = deleteBookmarkFolder(state, 'folder-arbeit');
  assert.equal(state.items.a1.folderId, undefined);
  assert.deepEqual(state.items.a1.tags, ['Projekt-Alpha']);
});

test('sanitizeBookmarkCollections rejects invalid entries and preserves valid folders and tags', () => {
  const sanitized = sanitizeBookmarkCollections({
    folders: [{ id: 'f1', name: 'Arbeit' }, { id: '', name: 'Bad' }],
    items: {
      a1: { folderId: 'f1', tags: ['#Tag1', 'tag1', 'Tag 2'] },
      a2: { folderId: 'nonexistent', tags: [] },
    },
  });
  assert.equal(sanitized.folders.length, 1);
  assert.deepEqual(sanitized.items.a1, { folderId: 'f1', tags: ['Tag1', 'Tag-2'] });
  assert.equal(sanitized.items.a2, undefined);
});

test('sanitizeBookmarkCollections blocks prototype pollution keys (__proto__, constructor, prototype)', () => {
  const malicious = JSON.parse(
    '{"folders":[{"id":"f1","name":"Arbeit"},{"id":"__proto__","name":"Proto"},{"id":"constructor","name":"Ctor"},{"id":"prototype","name":"ProtoObj"}],"items":{"__proto__":{"folderId":"f1","tags":["evil"],"polluted":true},"constructor":{"folderId":"f1","tags":["evil"]},"prototype":{"folderId":"f1","tags":["evil"]},"a1":{"folderId":"f1","tags":["ok"]}}}',
  ) as unknown;
  const sanitized = sanitizeBookmarkCollections(malicious);

  assert.equal(({} as { polluted?: unknown }).polluted, undefined);
  assert.equal(Object.hasOwn(sanitized.items, '__proto__'), false);
  assert.equal(Object.hasOwn(sanitized.items, 'constructor'), false);
  assert.equal(Object.hasOwn(sanitized.items, 'prototype'), false);
  assert.deepEqual(sanitized.folders.map(f => f.id), ['f1']);
  assert.deepEqual(sanitized.items, { a1: { folderId: 'f1', tags: ['ok'] } });
});
