import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../lib/i18n/i18n';
import { DEFAULT_SOURCES } from '../../lib/feeds/catalog';
import { createDefaultProfile } from '../../lib/search/personalization';
import type { NewsArticle } from '../../types/news';
import { MediaPlayer } from '../media/MediaPlayer';
import { MediaView } from '../media/MediaView';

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

describe('MediaPlayer (YouTube clips)', () => {
  it('mounts clip YouTube iframes with mute=1 and autoplay=1 even when muted is false and unmutes on load', () => {
    const { rerender } = render(
      <I18nProvider lang="de">
        <MediaPlayer
          media={{ type: 'youtube', url: 'https://www.youtube-nocookie.com/embed/abc12345678' }}
          title="YouTube Short"
          background={false}
          clip
          autoPlay
          muted={false}
        />
      </I18nProvider>,
    );

    const iframe = screen.getByTitle('YouTube Short') as HTMLIFrameElement;
    const src = new URL(iframe.src);
    expect(src.searchParams.get('autoplay')).toBe('1');
    expect(src.searchParams.get('mute')).toBe('1');
    expect(src.searchParams.get('playsinline')).toBe('1');
    expect(src.searchParams.get('enablejsapi')).toBe('1');

    const postMessage = vi.fn();
    Object.defineProperty(iframe, 'contentWindow', {
      value: { postMessage },
      configurable: true,
    });

    fireEvent.load(iframe);

    expect(postMessage).toHaveBeenCalledWith(
      JSON.stringify({ event: 'command', func: 'unMute', args: '' }),
      'https://www.youtube-nocookie.com',
    );

    postMessage.mockClear();
    rerender(
      <I18nProvider lang="de">
        <MediaPlayer
          media={{ type: 'youtube', url: 'https://www.youtube-nocookie.com/embed/abc12345678' }}
          title="YouTube Short"
          background={false}
          clip
          autoPlay
          muted={true}
        />
      </I18nProvider>,
    );

    expect(postMessage).toHaveBeenCalledWith(
      JSON.stringify({ event: 'command', func: 'mute', args: '' }),
      'https://www.youtube-nocookie.com',
    );
  });

  it('sends pauseVideo instead of unmounting the YouTube iframe when document becomes hidden', () => {
    const originalHidden = Object.getOwnPropertyDescriptor(document, 'hidden');
    const setDocHidden = (value: boolean) => {
      Object.defineProperty(document, 'hidden', {
        value,
        configurable: true,
      });
    };

    try {
      setDocHidden(false);
      render(
        <I18nProvider lang="de">
          <MediaPlayer
            media={{ type: 'youtube', url: 'https://www.youtube-nocookie.com/embed/xyz98765432' }}
            title="YouTube Clip"
            background={false}
            clip
            autoPlay
            muted={true}
          />
        </I18nProvider>,
      );

      const iframe = screen.getByTitle('YouTube Clip') as HTMLIFrameElement;
      const initialSrc = iframe.src;
      const postMessage = vi.fn();
      Object.defineProperty(iframe, 'contentWindow', {
        value: { postMessage },
        configurable: true,
      });

      fireEvent.load(iframe);
      postMessage.mockClear();

      act(() => {
        setDocHidden(true);
        document.dispatchEvent(new Event('visibilitychange'));
      });

      expect(postMessage).toHaveBeenCalledWith(
        JSON.stringify({ event: 'command', func: 'pauseVideo', args: '' }),
        'https://www.youtube-nocookie.com',
      );
      expect(screen.getByTitle('YouTube Clip')).toBe(iframe);
      expect(iframe.src).toBe(initialSrc);

      act(() => {
        setDocHidden(false);
        document.dispatchEvent(new Event('visibilitychange'));
      });

      expect(screen.getByTitle('YouTube Clip')).toBe(iframe);
      expect(iframe.src).toBe(initialSrc);
    } finally {
      if (originalHidden) {
        Object.defineProperty(document, 'hidden', originalHidden);
      } else {
        Object.defineProperty(document, 'hidden', { value: false, configurable: true });
      }
    }
  });
});
