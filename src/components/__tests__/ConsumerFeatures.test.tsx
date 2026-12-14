import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../lib/i18n/i18n';
import type { NewsArticle, NewsSource } from '../../types/news';
import { DailyBriefingCard } from '../home/DailyBriefingCard';
import { ReaderPerspectivesStrip } from '../reader/ReaderPerspectivesStrip';

function makeSource(id: string, name: string, region: string): NewsSource {
  return {
    id,
    name,
    url: `https://example.org/${id}.xml`,
    format: 'rss',
    category: 'Politik',
    description: `${name} Feed`,
    language: 'de',
    region,
    accentColor: '#1d4ed8',
    shortCode: id.slice(0, 2).toUpperCase(),
    subscribed: true,
  };
}

function makeArticle(overrides: Partial<NewsArticle>): NewsArticle {
  return {
    id: 'a1',
    sourceId: 'tagesschau',
    sourceName: 'Tagesschau',
    sourceShortCode: 'TS',
    sourceColor: '#003875',
    title: 'Standardmeldung zur Wirtschaft',
    summary: 'Ausführliche Zusammenfassung der aktuellen Lage im Land.',
    paragraphs: ['Erster Absatz.'],
    link: 'https://www.tagesschau.de/wirtschaft/100.html',
    category: 'Wirtschaft',
    publishedAt: new Date(Date.now() - 10 * 60_000).toISOString(),
    readingTimeMin: 3,
    keywords: ['wirtschaft'],
    ...overrides,
  };
}

describe('Consumer Growth Features (Briefing & Zero-API Perspectives)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders inline DailyBriefingCard, expands to all stories, triggers audio playback, and remembers dismissal for today', () => {
    const articles = [
      makeArticle({ id: 'b1', title: 'Klimagipfel beschließt Stromnetze', category: 'Politik', isBreaking: true }),
      makeArticle({ id: 'b2', sourceId: 'zdfheute', sourceName: 'ZDFheute', title: 'Bahn baut Fernverkehr aus', category: 'Europa' }),
      makeArticle({ id: 'b3', sourceId: 'heise', sourceName: 'heise online', title: 'Neue Batterietechnik im Test', category: 'Technologie' }),
      makeArticle({ id: 'b4', sourceId: 'srf', sourceName: 'SRF News', title: 'Handel mit der Schweiz wächst', category: 'Wirtschaft' }),
      makeArticle({ id: 'b5', sourceId: 'orf', sourceName: 'ORF', title: 'Forschungsprojekt in Wien gestartet', category: 'Wissenschaft' }),
    ];
    const onOpenArticle = vi.fn();
    const onPlayBriefing = vi.fn();

    render(
      <I18nProvider lang="de">
        <DailyBriefingCard
          articles={articles}
          onOpenArticle={onOpenArticle}
          onPlayBriefing={onPlayBriefing}
        />
      </I18nProvider>,
    );

    expect(screen.getByTestId('daily-briefing-card')).toBeInTheDocument();
    expect(screen.getByText('Klimagipfel beschließt Stromnetze')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('daily-briefing-toggle-all'));
    expect(screen.getByText('Forschungsprojekt in Wien gestartet')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('daily-briefing-listen'));
    expect(onPlayBriefing).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('daily-briefing-done'));
    expect(screen.getByTestId('daily-briefing-collapsed')).toBeInTheDocument();
  });

  it('renders Zero-API ReaderPerspectivesStrip with free alternatives, focus terms, and 1-click switching', () => {
    const current = makeArticle({
      id: 'p-cur',
      sourceId: 'spiegel',
      sourceName: 'DER SPIEGEL',
      title: '(S+) Haushaltsdebatte: Streit um Industriestrompreis',
      link: 'https://www.spiegel.de/politik/plus-1.html',
    });
    const freeAlt = makeArticle({
      id: 'p-alt',
      sourceId: 'srf',
      sourceName: 'SRF News',
      title: 'Haushaltsdebatte: Folgen für Schweizer Stromhandel',
      link: 'https://www.srf.ch/news/strom-1',
    });
    const onOpenArticle = vi.fn();

    render(
      <I18nProvider lang="de">
        <ReaderPerspectivesStrip
          currentArticle={current}
          perspectiveArticles={[current, freeAlt]}
          sources={[
            makeSource('spiegel', 'DER SPIEGEL', 'DE'),
            makeSource('srf', 'SRF News', 'CH'),
          ]}
          hasBYOKKey={false}
          onOpenArticle={onOpenArticle}
        />
      </I18nProvider>,
    );

    const strip = screen.getByTestId('reader-perspectives-strip');
    expect(strip).toBeInTheDocument();
    expect(strip.textContent).toContain('So berichten 2 Quellen');
    expect(strip.textContent).toContain('SRF News');
    expect(strip.textContent).toContain('Schweizer');

    fireEvent.click(screen.getByText('Haushaltsdebatte: Folgen für Schweizer Stromhandel'));
    expect(onOpenArticle).toHaveBeenCalledWith(freeAlt);
  });
});
