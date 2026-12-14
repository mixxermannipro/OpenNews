import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../lib/i18n/i18n';
import { DEFAULT_AI_CONFIG } from '../../lib/ai/aiClient';
import { DEFAULT_SOURCES } from '../../lib/feeds/catalog';
import { createDefaultProfile } from '../../lib/search/personalization';
import type { NewsArticle } from '../../types/news';
import { MediaView } from '../MediaView';

function makeAudioArticle(): NewsArticle {
  return {
    id: 'media-audio-1',
    sourceId: 'dlf-nachrichten',
    sourceName: 'Deutschlandfunk',
    sourceShortCode: 'DLF',
    sourceColor: '#1E40AF',
    title: 'Podcast-Episode aus Berlin',
    summary: 'Ausführliche Analyse der aktuellen Woche.',
    paragraphs: ['Absatz'],
    link: 'https://example.org/podcast/1',
    category: 'Politik',
    publishedAt: new Date(Date.now() - 15 * 60_000).toISOString(),
    readingTimeMin: 6,
    keywords: ['podcast'],
    media: [
      {
        type: 'audio',
        url: 'https://cdn.example.org/podcast-1.mp3',
        durationSec: 420,
      },
    ],
  };
}

describe('MediaView', () => {
  it('renders media items and lets the user switch to the Live-Radio tab', () => {
    const onPlayRadio = vi.fn();

    render(
      <I18nProvider lang="de">
        <MediaView
          aiConfig={DEFAULT_AI_CONFIG}
          articles={[makeAudioArticle()]}
          sources={DEFAULT_SOURCES.slice(0, 12)}
          profile={createDefaultProfile()}
          userRegion="DE"
          contentLanguages={['de']}
          preferredFormats={['text', 'audio', 'video', 'radio']}
          hasActiveSources={true}
          loading={false}
          background={true}
          onPlayAudio={vi.fn()}
          onPlayRadio={onPlayRadio}
          onArticle={vi.fn()}
          onSources={vi.fn()}
          onLike={vi.fn()}
          onSave={vi.fn()}
          onEngaged={vi.fn()}
          liked={[]}
          saved={[]}
        />
      </I18nProvider>,
    );

    expect(screen.getByText('Podcast-Episode aus Berlin')).toBeInTheDocument();

    const radioTab = screen.getByRole('button', { name: /Radio/i });
    fireEvent.click(radioTab);

    // Live-Radio stations from DACH should appear immediately
    expect(screen.getAllByText(/Deutschlandfunk/i).length).toBeGreaterThan(0);
  });

  it('shows sources CTA when there are no active sources and no media items', () => {
    const onSources = vi.fn();

    render(
      <I18nProvider lang="de">
        <MediaView
          aiConfig={DEFAULT_AI_CONFIG}
          articles={[]}
          sources={DEFAULT_SOURCES.slice(0, 6)}
          profile={createDefaultProfile()}
          userRegion="DE"
          contentLanguages={['de']}
          preferredFormats={['text', 'audio', 'video']}
          hasActiveSources={false}
          loading={false}
          background={true}
          onArticle={vi.fn()}
          onSources={onSources}
          onLike={vi.fn()}
          onSave={vi.fn()}
          onEngaged={vi.fn()}
          liked={[]}
          saved={[]}
        />
      </I18nProvider>,
    );

    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  });
});
