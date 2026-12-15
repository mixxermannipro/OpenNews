import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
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
});
