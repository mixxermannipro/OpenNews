import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../lib/i18n';
import { createDefaultProfile } from '../../lib/personalization';
import type { HomeStory } from '../../lib/newsFeed';
import type { NewsArticle } from '../../types/news';
import { HomeView } from '../HomeView';

function makeArticle(id: string, title: string, category: NewsArticle['category'] = 'Politik'): NewsArticle {
  return {
    id,
    sourceId: 'tagesschau',
    sourceName: 'tagesschau.de',
    sourceShortCode: 'TS',
    sourceColor: '#1D4ED8',
    title,
    summary: `Zusammenfassung für ${title}`,
    paragraphs: [`Absatz für ${title}`],
    link: `https://example.org/${id}`,
    category,
    publishedAt: new Date(Date.now() - 10 * 60_000).toISOString(),
    readingTimeMin: 3,
    keywords: ['politik'],
  };
}

function makeStory(id: string, title: string, category: NewsArticle['category'] = 'Politik'): HomeStory {
  const lead = makeArticle(id, title, category);
  return {
    lead,
    reports: [lead],
  };
}

describe('HomeView', () => {
  it('renders lead and secondary stories, handles category switching and article clicks', () => {
    const onSelectCategory = vi.fn();
    const onOpenArticle = vi.fn();
    const onToggleBookmark = vi.fn();
    const onToggleLike = vi.fn();
    const stories: HomeStory[] = [
      makeStory('s1', 'Leitartikel zur Europawahl', 'Politik'),
      makeStory('s2', 'Durchbruch bei Batterietechnik', 'Technologie'),
      makeStory('s3', 'Konzertsaal eröffnet Saison', 'Kultur'),
    ];

    render(
      <I18nProvider lang="de">
        <HomeView
          stories={stories}
          hasActiveSources={true}
          showHero={true}
          selectedCategory="Heute"
          onSelectCategory={onSelectCategory}
          profile={createDefaultProfile()}
          isLoading={false}
          onRefresh={async () => {}}
          onOpenSources={vi.fn()}
          onApplyStarterPack={vi.fn()}
          onOpenArticle={onOpenArticle}
          onToggleBookmark={onToggleBookmark}
          onToggleLike={onToggleLike}
        />
      </I18nProvider>,
    );

    expect(screen.getByText('Leitartikel zur Europawahl')).toBeInTheDocument();
    expect(screen.getByText('Durchbruch bei Batterietechnik')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Leitartikel zur Europawahl'));
    expect(onOpenArticle).toHaveBeenCalledTimes(1);
    expect(onOpenArticle.mock.calls[0][0].id).toBe('s1');

    fireEvent.click(screen.getByRole('button', { name: 'Neueste' }));
    expect(onSelectCategory).toHaveBeenCalledWith('Neueste');
  });

  it('shows empty state with starter packs when no sources are active', () => {
    const onOpenSources = vi.fn();
    render(
      <I18nProvider lang="de">
        <HomeView
          stories={[]}
          hasActiveSources={false}
          showHero={true}
          selectedCategory="Heute"
          onSelectCategory={vi.fn()}
          profile={createDefaultProfile()}
          isLoading={false}
          onRefresh={async () => {}}
          onOpenSources={onOpenSources}
          onApplyStarterPack={vi.fn()}
          onOpenArticle={vi.fn()}
          onToggleBookmark={vi.fn()}
          onToggleLike={vi.fn()}
        />
      </I18nProvider>,
    );

    expect(screen.getByText('Wähle deine Nachrichtenquellen')).toBeInTheDocument();
  });
});
