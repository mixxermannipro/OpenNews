import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../lib/i18n/i18n';
import { createDefaultProfile } from '../../lib/search/personalization';
import type { NewsArticle, NewsSource } from '../../types/news';
import { DiscoverView } from '../discover/DiscoverView';

const sources: NewsSource[] = [{
  id: 'tagesschau',
  name: 'tagesschau.de',
  url: 'https://www.tagesschau.de/api2/news/all/rss',
  format: 'rss',
  category: 'Politik',
  description: 'Nachrichten der Tagesschau',
  language: 'de',
  region: 'DE',
  accentColor: '#1D4ED8',
  shortCode: 'TS',
  isCustom: false,
  subscribed: true,
}];

function renderDiscover(articles: NewsArticle[]) {
  return render(
    <I18nProvider lang="de">
      <DiscoverView
        articles={articles}
        sources={sources}
        profile={createDefaultProfile()}
        mutedKeywords={[]}
        trackedKeywords={[]}
        onAddMuteKeyword={vi.fn()}
        onRemoveMuteKeyword={vi.fn()}
        onAddTrackedKeyword={vi.fn()}
        onRemoveTrackedKeyword={vi.fn()}
        onToggleSubscribe={vi.fn()}
        onOpenArticle={vi.fn()}
        onToggleBookmark={vi.fn()}
        onToggleLike={vi.fn()}
        onOpenSourcesSettings={vi.fn()}
      />
    </I18nProvider>,
  );
}

describe('Issue #363 Discover empty state', () => {
  it('shows only the empty-feed notice when no articles are loaded', () => {
    renderDiscover([]);
    expect(screen.getByText('Noch keine Nachrichten geladen')).toBeInTheDocument();
    expect(screen.queryByText('Keine passenden Beiträge gefunden')).not.toBeInTheDocument();
  });
});
