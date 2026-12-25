import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../lib/i18n/i18n';
import { createDefaultProfile } from '../../lib/search/personalization';
import { createDefaultBookmarkCollections } from '../../lib/storage/bookmarkCollections';
import { DEFAULT_AI_CONFIG } from '../../lib/ai/aiClient';
import { DiscoverSearch } from '../discover/DiscoverSearch';
import { HomeView } from '../home/HomeView';
import { SavedView } from '../saved/SavedView';
import { SettingsNotificationsSection } from '../settings/SettingsNotificationsSection';
import type { NewsArticle, NewsSource } from '../../types/news';

function makeSource(id: string, name: string): NewsSource {
  return {
    id,
    name,
    url: `https://example.com/${id}.xml`,
    category: 'Politik',
    shortCode: id.slice(0, 2).toUpperCase(),
    accentColor: '#2563eb',
    language: 'de',
    format: 'rss',
    description: `${name} Feed`,
    subscribed: true,
  };
}

function makeArticle(overrides: Partial<NewsArticle> = {}): NewsArticle {
  const id = overrides.id ?? 'a1';
  return {
    id,
    sourceId: overrides.sourceId ?? 'tagesschau',
    sourceName: overrides.sourceName ?? 'Tagesschau',
    sourceShortCode: overrides.sourceShortCode ?? 'TS',
    sourceColor: overrides.sourceColor ?? '#0b4da2',
    title: overrides.title ?? 'Energiewende im Bundestag',
    summary: overrides.summary ?? 'Neue Förderprogramme für Stromnetze und Speicher.',
    paragraphs: overrides.paragraphs ?? [
      'Die Bundesregierung beschließt heute den Ausbau von Wärmepumpen und Batteriespeichern in ganz Deutschland.',
    ],
    link: overrides.link ?? `https://www.tagesschau.de/wirtschaft/energiewende-${id}.html`,
    category: overrides.category ?? 'Politik',
    publishedAt: overrides.publishedAt ?? new Date().toISOString(),
    readingTimeMin: 3,
    keywords: overrides.keywords ?? ['Energie'],
    isBreaking: overrides.isBreaking,
  };
}

describe('Issue #275 Core Features', () => {
  it('finds articles by body text in DiscoverSearch and highlights matched snippet', () => {
    const article = makeArticle({
      id: 'body-hit',
      title: 'Kabinettsbeschluss am Mittwoch',
      summary: 'Kurze Übersicht.',
      paragraphs: ['Im Detail geht es um klimaneutrale Wärmepumpen in ländlichen Gemeinden.'],
    });
    const onOpenArticle = vi.fn();

    render(
      <I18nProvider lang="de">
        <DiscoverSearch
          articles={[article]}
          sources={[makeSource('tagesschau', 'Tagesschau')]}
          query="Wärmepumpen"
          onQuery={vi.fn()}
          onToggleSubscribe={vi.fn()}
          profile={createDefaultProfile()}
          onOpenArticle={onOpenArticle}
          onToggleBookmark={vi.fn()}
          onToggleLike={vi.fn()}
        />
      </I18nProvider>,
    );

    expect(screen.getByTestId('article-search-results')).toBeInTheDocument();
    const snippet = screen.getByTestId('search-hit-snippet');
    expect(snippet.textContent).toContain('Wärmepumpen');
    expect(snippet.querySelector('mark')?.textContent?.toLowerCase()).toBe('wärmepumpen');
  });

  it('renders feed explanation, direct mute-source button, offline pack button, and Smart-Feed creation in HomeView', async () => {
    const article = makeArticle({ id: 'lead-1', isBreaking: true });
    const onMuteSource = vi.fn();
    const onDownloadOfflinePack = vi.fn();
    const onSaveSmartFeed = vi.fn();

    render(
      <I18nProvider lang="de">
        <HomeView
          stories={[{ lead: article, reports: [article] }]}
          allArticles={[article]}
          sources={[makeSource('tagesschau', 'Tagesschau')]}
          hasActiveSources={true}
          showHero={true}
          selectedCategory="Heute"
          onSelectCategory={vi.fn()}
          profile={createDefaultProfile()}
          isLoading={false}
          onRefresh={vi.fn(async () => {})}
          onOpenSources={vi.fn()}
          onApplyStarterPack={vi.fn()}
          onOpenArticle={vi.fn()}
          onToggleBookmark={vi.fn()}
          onToggleLike={vi.fn()}
          onMuteSource={onMuteSource}
          onDownloadOfflinePack={onDownloadOfflinePack}
          onSaveSmartFeed={onSaveSmartFeed}
          offlineLinks={new Set([article.link])}
        />
      </I18nProvider>,
    );

    expect(screen.getByTestId('feed-reason')).toBeInTheDocument();
    expect(screen.getByTestId('offline-ready-badge')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('card-more-btn'));
    fireEvent.click(screen.getByTestId('mute-source-btn'));
    expect(onMuteSource).toHaveBeenCalledWith('tagesschau', 'Tagesschau');

    // Open top-right 3-dots overflow menu for Offline Pack and Smart-Feed actions
    fireEvent.click(screen.getByTestId('home-more-menu-btn'));
    expect(screen.getByTestId('home-more-menu')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('offline-pack-btn'));
    expect(onDownloadOfflinePack).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('home-more-menu-btn'));
    fireEvent.click(screen.getByTestId('create-smart-feed-btn'));
    fireEvent.change(await screen.findByTestId('smart-feed-name-input'), { target: { value: 'Energie-Filter' } });
    fireEvent.change(screen.getByTestId('smart-feed-include-input'), { target: { value: 'Stromnetze' } });
    fireEvent.click(screen.getByTestId('smart-feed-save-btn'));
    expect(onSaveSmartFeed).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Energie-Filter',
        includeKeywords: ['Stromnetze'],
      }),
    );
  });

  it('organizes bookmarks into folders and tags in SavedView', () => {
    const a1 = makeArticle({ id: 'bm-1', title: 'Projektplan 2027' });
    const a2 = makeArticle({ id: 'bm-2', title: 'Sommerreise Alpen' });
    const profile = { ...createDefaultProfile(), bookmarkedIds: ['bm-1', 'bm-2'] };
    const collections = {
      ...createDefaultBookmarkCollections(),
      items: {
        'bm-1': { folderId: 'folder-arbeit', tags: ['projekt'] },
        'bm-2': { folderId: 'folder-urlaub', tags: ['alpen'] },
      },
    };
    const onCreateBookmarkFolder = vi.fn();
    const onSetBookmarkFolder = vi.fn();
    const onAddBookmarkTag = vi.fn();

    render(
      <I18nProvider lang="de">
        <SavedView
          aiConfig={DEFAULT_AI_CONFIG}
          initialPage="bookmarks"
          history={[]}
          articles={[a1, a2]}
          queueArticles={[]}
          highlights={[]}
          sources={[makeSource('tagesschau', 'Tagesschau')]}
          profile={profile}
          onOpenArticle={vi.fn()}
          onToggleBookmark={vi.fn()}
          onToggleLike={vi.fn()}
          onRemoveFromQueue={vi.fn()}
          onRemoveHighlight={vi.fn()}
          onClearHistory={vi.fn(async () => {})}
          bookmarkCollections={collections}
          onCreateBookmarkFolder={onCreateBookmarkFolder}
          onSetBookmarkFolder={onSetBookmarkFolder}
          onAddBookmarkTag={onAddBookmarkTag}
        />
      </I18nProvider>,
    );

    expect(screen.getByTestId('bookmark-collections-bar')).toBeInTheDocument();
    expect(screen.getAllByText('Projektplan 2027').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Sommerreise Alpen').length).toBeGreaterThan(0);

    // Filter to Arbeit folder
    fireEvent.click(screen.getByTestId('bookmark-folder-folder-arbeit'));
    expect(screen.getAllByTestId('bookmark-organize-btn')).toHaveLength(1);
    expect(screen.getAllByText('Projektplan 2027').length).toBeGreaterThan(0);

    // Create new custom folder
    fireEvent.click(screen.getByTestId('bookmark-new-folder-toggle'));
    fireEvent.change(screen.getByTestId('new-folder-input'), { target: { value: 'Kochen' } });
    fireEvent.click(screen.getByTestId('create-folder-btn'));
    expect(onCreateBookmarkFolder).toHaveBeenCalledWith('Kochen');

    // Open organizer on bm-1 and add a tag
    fireEvent.click(screen.getByTestId('bookmark-organize-btn'));
    fireEvent.change(screen.getByTestId('bookmark-folder-select'), { target: { value: 'folder-spaeter' } });
    expect(onSetBookmarkFolder).toHaveBeenCalledWith('bm-1', 'folder-spaeter');
    fireEvent.change(screen.getByTestId('bookmark-tag-input'), { target: { value: 'wichtig' } });
    fireEvent.click(screen.getByTestId('bookmark-tag-add-btn'));
    expect(onAddBookmarkTag).toHaveBeenCalledWith('bm-1', 'wichtig');
  });

  it('keeps topic selection visible when breakingOnly is checked in SettingsNotificationsSection', () => {
    const onUpdateNotifications = vi.fn();
    render(
      <I18nProvider lang="de">
        <SettingsNotificationsSection
          notifications={{ enabled: true, breakingOnly: true, topics: ['Politik'] }}
          pushStatus="Eilmeldungen aktiv (offener Tab)"
          pushPermissionDenied={false}
          requestingPushPermission={false}
          onUpdateNotifications={onUpdateNotifications}
          onSendTestNotification={vi.fn()}
        />
      </I18nProvider>,
    );

    expect(screen.getByTestId('notif-breaking-only-toggle')).toBeChecked();
    expect(screen.getByTestId('notif-topics-section')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Wirtschaft' })).toBeInTheDocument();
  });
});
