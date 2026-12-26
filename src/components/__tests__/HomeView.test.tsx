import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../lib/i18n/i18n';
import { createDefaultProfile } from '../../lib/search/personalization';
import type { HomeStory } from '../../lib/feeds/newsFeed';
import type { NewsArticle } from '../../types/news';
import { HomeView } from '../home/HomeView';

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

    expect(screen.getAllByText('Leitartikel zur Europawahl').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Durchbruch bei Batterietechnik').length).toBeGreaterThan(0);

    fireEvent.click(screen.getAllByText('Leitartikel zur Europawahl')[0]);
    expect(onOpenArticle).toHaveBeenCalledTimes(1);
    expect(onOpenArticle.mock.calls[0][0].id).toBe('s1');

    fireEvent.click(screen.getByRole('button', { name: 'Neueste' }));
    expect(onSelectCategory).toHaveBeenCalledWith('Neueste');
  });

  it('exposes focusStories rows as data-story-id targets for j/k navigation', () => {
    Element.prototype.scrollIntoView = vi.fn();
    const stories: HomeStory[] = [
      makeStory('s1', 'Leitartikel zur Europawahl', 'Politik'),
      makeStory('s2', 'Durchbruch bei Batterietechnik', 'Technologie'),
      makeStory('s3', 'Konzertsaal eröffnet Saison', 'Kultur'),
      makeStory('s4', 'Forschungsteam meldet Fortschritt', 'Wissenschaft'),
    ];

    render(
      <I18nProvider lang="de">
        <HomeView
          stories={stories}
          hasActiveSources={true}
          showHero={true}
          selectedCategory="Heute"
          onSelectCategory={vi.fn()}
          profile={createDefaultProfile()}
          isLoading={false}
          onRefresh={async () => {}}
          onOpenSources={vi.fn()}
          onApplyStarterPack={vi.fn()}
          onOpenArticle={vi.fn()}
          onToggleBookmark={vi.fn()}
          onToggleLike={vi.fn()}
        />
      </I18nProvider>,
    );

    expect(document.querySelector('[data-story-id="s2"]')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'j' });
    fireEvent.keyDown(window, { key: 'j' });
    const row = document.querySelector('[data-story-id="s2"]');
    expect(row).toBeInTheDocument();
    expect(row?.querySelector('button')).toHaveFocus();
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

  it('shows 01 lead numbering, dynamic user-region filter, and clean Für dich feed without inline topic picker', () => {
    const stories: HomeStory[] = [
      makeStory('s1', 'Bundestag beschließt Gesetz für Deutschland', 'Politik'),
      makeStory('s2', 'Nationalrat in Wien berät über neues Budget', 'Politik'),
      makeStory('s3', 'EU-Kommission legt neuen Wirtschaftsbericht vor', 'Wirtschaft'),
      makeStory('s4', 'Forschungsteam meldet Fortschritt bei Solartechnik', 'Wissenschaft'),
    ];

    const { rerender } = render(
      <I18nProvider lang="de">
        <HomeView
          stories={stories}
          hasActiveSources={true}
          showHero={true}
          selectedCategory="Heute"
          onSelectCategory={vi.fn()}
          profile={createDefaultProfile()}
          isLoading={false}
          onRefresh={async () => {}}
          onOpenSources={vi.fn()}
          onApplyStarterPack={vi.fn()}
          onOpenArticle={vi.fn()}
          onToggleBookmark={vi.fn()}
          onToggleLike={vi.fn()}
          userRegion="AT"
        />
      </I18nProvider>,
    );

    expect(screen.getByTestId('lead-story-index')).toHaveTextContent('01');
    expect(screen.getByText('02')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Österreich' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Bayern' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Österreich' }));
    expect(screen.getByText('Nationalrat in Wien berät über neues Budget')).toBeInTheDocument();
    expect(screen.queryByText('Bundestag beschließt Gesetz für Deutschland')).not.toBeInTheDocument();

    rerender(
      <I18nProvider lang="de">
        <HomeView
          stories={stories}
          hasActiveSources={true}
          showHero={false}
          selectedCategory="Für dich"
          onSelectCategory={vi.fn()}
          profile={createDefaultProfile()}
          isLoading={false}
          onRefresh={async () => {}}
          onOpenSources={vi.fn()}
          onApplyStarterPack={vi.fn()}
          onOpenArticle={vi.fn()}
          onToggleBookmark={vi.fn()}
          onToggleLike={vi.fn()}
          selectedTopics={[]}
        />
      </I18nProvider>,
    );

    expect(screen.getByTestId('for-you-onboarding-card')).toBeInTheDocument();
    expect(screen.getByText('Noch keine Interessen hinterlegt')).toBeInTheDocument();
    expect(screen.queryByTestId('for-you-interests-bar')).not.toBeInTheDocument();
    expect(screen.getByText('Bundestag beschließt Gesetz für Deutschland')).toBeInTheDocument();

    rerender(
      <I18nProvider lang="de">
        <HomeView
          stories={stories}
          hasActiveSources={true}
          showHero={false}
          selectedCategory="Für dich"
          onSelectCategory={vi.fn()}
          profile={createDefaultProfile()}
          isLoading={false}
          onRefresh={async () => {}}
          onOpenSources={vi.fn()}
          onApplyStarterPack={vi.fn()}
          onOpenArticle={vi.fn()}
          onToggleBookmark={vi.fn()}
          onToggleLike={vi.fn()}
          selectedTopics={['Politik']}
        />
      </I18nProvider>,
    );

    expect(screen.queryByTestId('for-you-onboarding-card')).not.toBeInTheDocument();

    rerender(
      <I18nProvider lang="de">
        <HomeView
          stories={stories}
          hasActiveSources={true}
          showHero={false}
          selectedCategory="Für dich"
          onSelectCategory={vi.fn()}
          profile={{ ...createDefaultProfile(), topicWeights: { Politik: 0.4 } }}
          isLoading={false}
          onRefresh={async () => {}}
          onOpenSources={vi.fn()}
          onApplyStarterPack={vi.fn()}
          onOpenArticle={vi.fn()}
          onToggleBookmark={vi.fn()}
          onToggleLike={vi.fn()}
          selectedTopics={[]}
        />
      </I18nProvider>,
    );

    expect(screen.queryByTestId('for-you-onboarding-card')).not.toBeInTheDocument();
  });

  it('provides 1-click Frei lesbar toggle when paywalled articles are present and filters them when active', () => {
    const freeStory = makeStory('free-1', 'Freier Bericht zu Infrastruktur', 'Politik');
    const paywallArticle: NewsArticle = {
      ...makeArticle('pay-1', '(S+) Exklusiv-Analyse zur Haushaltslage', 'Wirtschaft'),
      sourceId: 'spiegel',
      sourceName: 'DER SPIEGEL',
      link: 'https://www.spiegel.de/wirtschaft/plus-haushalt.html',
    };
    const paywallStory: HomeStory = { lead: paywallArticle, reports: [paywallArticle] };
    const onToggleHidePaywalled = vi.fn();

    const { rerender } = render(
      <I18nProvider lang="de">
        <HomeView
          stories={[freeStory, paywallStory]}
          hasActiveSources={true}
          showHero={true}
          selectedCategory="Heute"
          onSelectCategory={vi.fn()}
          profile={createDefaultProfile()}
          isLoading={false}
          onRefresh={async () => {}}
          onOpenSources={vi.fn()}
          onApplyStarterPack={vi.fn()}
          onOpenArticle={vi.fn()}
          onToggleBookmark={vi.fn()}
          onToggleLike={vi.fn()}
          hidePaywalled={false}
          onToggleHidePaywalled={onToggleHidePaywalled}
        />
      </I18nProvider>,
    );

    const freeToggle = screen.getByTestId('free-only-toggle');
    expect(freeToggle).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('(S+) Exklusiv-Analyse zur Haushaltslage')).toBeInTheDocument();

    fireEvent.click(freeToggle);
    expect(onToggleHidePaywalled).toHaveBeenCalledTimes(1);

    rerender(
      <I18nProvider lang="de">
        <HomeView
          stories={[freeStory, paywallStory]}
          hasActiveSources={true}
          showHero={true}
          selectedCategory="Heute"
          onSelectCategory={vi.fn()}
          profile={createDefaultProfile()}
          isLoading={false}
          onRefresh={async () => {}}
          onOpenSources={vi.fn()}
          onApplyStarterPack={vi.fn()}
          onOpenArticle={vi.fn()}
          onToggleBookmark={vi.fn()}
          onToggleLike={vi.fn()}
          hidePaywalled={true}
          onToggleHidePaywalled={onToggleHidePaywalled}
        />
      </I18nProvider>,
    );

    expect(screen.getByTestId('free-only-toggle')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByText('(S+) Exklusiv-Analyse zur Haushaltslage')).not.toBeInTheDocument();
    expect(screen.getByText('Freier Bericht zu Infrastruktur')).toBeInTheDocument();
  });

  it('respects an explicit INT region instead of the language default', () => {
    const stories: HomeStory[] = [
      makeStory('s1', 'Bundestag beschließt Gesetz für Deutschland', 'Politik'),
      makeStory('s2', 'Nationalrat in Wien berät über neues Budget', 'Politik'),
    ];
    render(
      <I18nProvider lang="de">
        <HomeView
          stories={stories}
          hasActiveSources={true}
          showHero={true}
          selectedCategory="Heute"
          onSelectCategory={vi.fn()}
          profile={createDefaultProfile()}
          isLoading={false}
          onRefresh={async () => {}}
          onOpenSources={vi.fn()}
          onApplyStarterPack={vi.fn()}
          onOpenArticle={vi.fn()}
          onToggleBookmark={vi.fn()}
          onToggleLike={vi.fn()}
          userRegion="INT"
        />
      </I18nProvider>,
    );

    const regionPill = screen.getByRole('button', { name: 'International' });
    expect(regionPill).toHaveAttribute('data-region-filter', 'INT');
    expect(screen.queryByRole('button', { name: 'Deutschland' })).not.toBeInTheDocument();

    fireEvent.click(regionPill);
    expect(screen.getByText('Bundestag beschließt Gesetz für Deutschland')).toBeInTheDocument();
    expect(screen.getByText('Nationalrat in Wien berät über neues Budget')).toBeInTheDocument();
  });
});
