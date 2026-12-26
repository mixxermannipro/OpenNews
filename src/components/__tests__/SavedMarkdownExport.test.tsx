import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../lib/i18n/i18n';
import type { ArticleHighlight } from '../../lib/reader/readerExtras';
import { createDefaultProfile } from '../../lib/search/personalization';
import type { NewsArticle } from '../../types/news';
import { exportSavedMarkdown } from '../saved/SavedQuotesTab';
import { SavedView } from '../saved/SavedView';

const sampleBookmark: NewsArticle = {
  id: 'bm-1',
  sourceId: 'src-1',
  sourceName: 'Example: News',
  sourceShortCode: 'EN',
  sourceColor: '#1d4ed8',
  title: 'Headline [special] "quotes": line 1\nline 2',
  summary: 'Summary',
  paragraphs: ['Body'],
  link: 'https://example.org/article-1',
  category: 'Politik',
  publishedAt: '2026-12-20T09:30:00Z',
  readingTimeMin: 4,
  keywords: ['politik'],
};

const sampleHighlight: ArticleHighlight = {
  id: 'hl-1',
  articleId: 'bm-1',
  articleTitle: 'Headline *bold* "quote": part',
  articleLink: 'https://example.org/article-1',
  sourceName: 'Example: News',
  quote: 'First line\nSecond line',
  note: 'Important context note',
  createdAt: '2026-12-21T10:00:00Z',
};

describe('exportSavedMarkdown', () => {
  it('emits Obsidian frontmatter with escaped special characters, bookmarks, highlights, and notes', () => {
    const md = exportSavedMarkdown({
      title: 'Saved: "Focus"\nNotes',
      date: '2026-12-26T08:00:00Z',
      bookmarks: [sampleBookmark],
      highlights: [sampleHighlight],
      collections: {
        folders: [{ id: 'f-work', name: 'Work', createdAt: '2026-12-01T00:00:00Z' }],
        items: { 'bm-1': { folderId: 'f-work', tags: ['policy', 'eu'] } },
      },
    });

    expect(md).toContain('---\n');
    expect(md).toContain('title: "Saved: \\"Focus\\" Notes"');
    expect(md).toContain('url: "https://example.org/article-1"');
    expect(md).toContain('date: "2026-12-26"');
    expect(md).toContain('tags: ["policy", "eu"]');
    expect(md).toContain('bookmarks: 1');
    expect(md).toContain('highlights: 1');
    expect(md).toContain('## Bookmarks');
    expect(md).toContain('- [Headline \\[special\\] "quotes": line 1 line 2](https://example.org/article-1)');
    expect(md).toContain('#policy #eu');
    expect(md).toContain('## Highlights');
    expect(md).toContain('> First line\n> Second line');
    expect(md).toContain('— **Headline \\*bold\\* "quote": part** (Example: News) https://example.org/article-1');
    expect(md).toContain('- Note: Important context note');
  });

  it('drops unsafe links from frontmatter and markdown output', () => {
    const md = exportSavedMarkdown({
      title: 'Unsafe test',
      date: '2026-12-26',
      bookmarks: [{ ...sampleBookmark, link: 'javascript:alert(1)' }],
      highlights: [{ ...sampleHighlight, articleLink: 'javascript:alert(1)' }],
    });

    expect(md).not.toContain('javascript:');
    expect(md).not.toContain('\nurl:');
  });

  it('copies frontmatter Markdown from SavedView bookmarks export action', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const profile = { ...createDefaultProfile(), bookmarkedIds: ['bm-1'] };
    render(
      <I18nProvider lang="en">
        <SavedView
          aiConfig={{ provider: 'device', apiKey: '', model: '', autoSummarize: false }}
          initialPage="bookmarks"
          history={[]}
          articles={[sampleBookmark]}
          queueArticles={[]}
          highlights={[sampleHighlight]}
          sources={[]}
          profile={profile}
          onOpenArticle={vi.fn()}
          onToggleBookmark={vi.fn()}
          onToggleLike={vi.fn()}
          onRemoveFromQueue={vi.fn()}
          onRemoveHighlight={vi.fn()}
          onClearHistory={async () => {}}
          bookmarkCollections={{ folders: [], items: {} }}
        />
      </I18nProvider>,
    );

    fireEvent.click(screen.getByTestId('saved-bookmarks-export-md'));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const copied = writeText.mock.calls[0][0] as string;
    expect(copied).toMatch(/^---\n/);
    expect(copied).toContain('url: "https://example.org/article-1"');
    expect(copied).toContain('## Bookmarks');
    expect(copied).toContain('## Highlights');
    expect(copied).toContain('- Note: Important context note');
  });
});
