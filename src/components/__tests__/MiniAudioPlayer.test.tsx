import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../lib/i18n/i18n';
import { MiniAudioPlayer, type ActiveAudioTrack } from '../media/MiniAudioPlayer';

function makeTrack(overrides?: Partial<ActiveAudioTrack>): ActiveAudioTrack {
  return {
    article: {
      id: 'ep-1',
      sourceId: 'dlf',
      sourceName: 'Deutschlandfunk',
      sourceShortCode: 'DLF',
      sourceColor: '#1E40AF',
      title: 'Nachrichten am Morgen',
      summary: 'Tagesaktuelles Audio-Update.',
      paragraphs: ['Absatz'],
      link: 'https://example.org/ep-1',
      category: 'Politik',
      publishedAt: new Date().toISOString(),
      readingTimeMin: 5,
      keywords: ['audio'],
    },
    media: {
      type: 'audio',
      url: 'https://cdn.example.org/ep-1.mp3',
      durationSec: 320,
    },
    ...overrides,
  };
}

describe('MiniAudioPlayer', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders episode title, cycles playback speed with safeStorage persistence, and closes cleanly', () => {
    window.localStorage.clear();
    const onClose = vi.fn();

    render(
      <I18nProvider lang="de">
        <MiniAudioPlayer
          track={makeTrack()}
          background={true}
          onSavePosition={vi.fn()}
          onEngaged={vi.fn()}
          onOpenArticle={vi.fn()}
          onClose={onClose}
        />
      </I18nProvider>,
    );

    expect(screen.getByText('Nachrichten am Morgen')).toBeInTheDocument();
    expect(screen.getByText('Deutschlandfunk')).toBeInTheDocument();

    const speedBtn = screen.getByRole('button', { name: 'Wiedergabegeschwindigkeit' });
    fireEvent.click(speedBtn);
    expect(window.localStorage.getItem('opennews_audio_speed')).toBe('1.25');

    const closeBtn = screen.getByRole('button', { name: 'Player schließen' });
    fireEvent.click(closeBtn);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders live radio metadata badge when track isLive', () => {
    render(
      <I18nProvider lang="de">
        <MiniAudioPlayer
          track={makeTrack({
            isLive: true,
            radioStation: {
              id: 'dlf-live',
              region: 'DE',
              accentColor: '#1E40AF',
              shortCode: 'DLF',
              subtitle: 'Deutschland · Nachrichten',
            },
          })}
          background={true}
          onSavePosition={vi.fn()}
          onEngaged={vi.fn()}
          onOpenArticle={vi.fn()}
          onClose={vi.fn()}
        />
      </I18nProvider>,
    );

    expect(screen.getAllByText(/LIVE/i).length).toBeGreaterThan(0);
  });

  it('marks the expanded state on the player element so content padding can adapt', () => {
    const { container } = render(
      <I18nProvider lang="de">
        <MiniAudioPlayer
          track={makeTrack()}
          background={true}
          onSavePosition={vi.fn()}
          onEngaged={vi.fn()}
          onOpenArticle={vi.fn()}
          onClose={vi.fn()}
        />
      </I18nProvider>,
    );

    const aside = container.querySelector('aside.mini-audio-player');
    expect(aside).not.toBeNull();
    expect(aside?.className).not.toContain('mini-audio-player--expanded');

    fireEvent.click(screen.getByRole('button', { name: 'Aktuell läuft & Warteschlange anzeigen' }));

    expect(aside?.className).toContain('mini-audio-player--expanded');
  });

  it('fetches Podcasting 2.0 chapters safely, renders jump targets, and seeks on click', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        version: '1.2.0',
        chapters: [
          { startTime: 0, title: 'Begrüßung' },
          { startTime: 95, title: 'Hauptthema' },
          { startTime: 240, title: 'Ausblick' },
          { startTime: 180, title: 'Hidden', toc: false },
          { startTime: -5, title: 'Invalid negative' },
        ],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const track = makeTrack();
    track.article.chapters = {
      url: 'https://cdn.example.org/ep-1-chapters.json',
      type: 'application/json+chapters',
    };

    const { container } = render(
      <I18nProvider lang="de">
        <MiniAudioPlayer
          track={track}
          background={true}
          onSavePosition={vi.fn()}
          onEngaged={vi.fn()}
          onOpenArticle={vi.fn()}
          onClose={vi.fn()}
        />
      </I18nProvider>,
    );

    const buttons = await screen.findAllByTestId('mini-player-chapter-btn');
    expect(buttons).toHaveLength(3);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://cdn.example.org/ep-1-chapters.json',
      expect.objectContaining({ credentials: 'omit' }),
    );
    expect(screen.queryByText('Hidden')).not.toBeInTheDocument();

    const audio = container.querySelector('audio') as HTMLAudioElement;
    Object.defineProperty(audio, 'duration', { value: 320, configurable: true });
    fireEvent.click(buttons[1]);
    expect(audio.currentTime).toBe(95);
    expect(buttons[1]).toHaveAttribute('aria-current', 'true');
  });

  it('does not fetch unsafe chapter URLs or render chapters UI when absent', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const track = makeTrack();
    track.article.chapters = {
      url: 'https://192.168.1.1/chapters.json',
      type: 'application/json+chapters',
    };

    const { rerender } = render(
      <I18nProvider lang="de">
        <MiniAudioPlayer
          track={track}
          background={true}
          onSavePosition={vi.fn()}
          onEngaged={vi.fn()}
          onOpenArticle={vi.fn()}
          onClose={vi.fn()}
        />
      </I18nProvider>,
    );

    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByTestId('mini-player-chapters')).not.toBeInTheDocument();

    rerender(
      <I18nProvider lang="de">
        <MiniAudioPlayer
          track={makeTrack()}
          background={true}
          onSavePosition={vi.fn()}
          onEngaged={vi.fn()}
          onOpenArticle={vi.fn()}
          onClose={vi.fn()}
        />
      </I18nProvider>,
    );

    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByTestId('mini-player-chapters')).not.toBeInTheDocument();
  });
});
