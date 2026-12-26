import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../lib/i18n/i18n';
import { DEFAULT_AI_CONFIG } from '../../lib/ai/aiClient';
import { DEFAULT_TTS_CONFIG } from '../../lib/audio/ttsClient';
import { notifyUpdateAvailable, dismissPwaUpdate } from '../../lib/platform/pwaUpdates';
import { getReaderCopy } from '../../lib/i18n/readerCopy';
import { ArticlePerspectives } from '../reader/ArticlePerspectives';
import { ArticleQuestions } from '../reader/ArticleQuestions';
import { ArticleReaderModal } from '../reader/ArticleReaderModal';
import { ReaderHeader } from '../reader/ReaderHeader';
import { PWAUpdateBanner } from '../settings/PWAInstallButton';
import { SettingsAISection } from '../settings/SettingsAISection';
import { SettingsTTSSection } from '../settings/SettingsTTSSection';
import type { NewsArticle } from '../../types/news';

vi.mock('../../lib/ai/aiClient', async () => {
  const actual = await vi.importActual<typeof import('../../lib/ai/aiClient')>('../../lib/ai/aiClient');
  return {
    ...actual,
    testAIConnection: vi.fn().mockResolvedValue({ ok: true, message: 'Verbunden' }),
  };
});

vi.mock('../../lib/audio/ttsClient', async () => {
  const actual = await vi.importActual<typeof import('../../lib/audio/ttsClient')>('../../lib/audio/ttsClient');
  return {
    ...actual,
    synthesizeSpeechBlob: vi.fn().mockRejectedValue(new Error('Offline')),
  };
});

const sampleArticle: NewsArticle = {
  id: 'reader-escape-1',
  title: 'Testartikel für Escape-Verhalten',
  summary: 'Kurze Zusammenfassung für den Tastaturtest.',
  paragraphs: ['Erster Absatz mit genug Inhalt für die Leseansicht.', 'Zweiter Absatz für die Prüfung.'],
  link: 'https://example.org/test-escape',
  sourceId: 'tagesschau',
  sourceName: 'Tagesschau',
  sourceShortCode: 'TS',
  sourceColor: '#1D4ED8',
  category: 'Politik',
  publishedAt: new Date().toISOString(),
  readingTimeMin: 3,
  keywords: ['politik'],
};

function ReaderHarness({ onClosed }: { onClosed: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <I18nProvider lang="de">
      <button type="button" data-testid="opener" onClick={() => setOpen(true)}>
        Öffnen
      </button>
      {open && (
        <ArticleReaderModal
          article={sampleArticle}
          allArticles={[sampleArticle]}
          perspectiveArticles={[]}
          sourceLanguage="de"
          translate={false}
          backgroundPlayback={false}
          reducedMotion={true}
          isBookmarked={false}
          isLiked={false}
          isDisliked={false}
          inQueue={false}
          highlights={[]}
          aiConfig={DEFAULT_AI_CONFIG}
          ttsConfig={DEFAULT_TTS_CONFIG}
          textScale="normal"
          fontFamily="sans"
          theme="light"
          newspaperMode={false}
          onTextScale={vi.fn()}
          onFontFamily={vi.fn()}
          onTheme={vi.fn()}
          onNewspaperMode={vi.fn()}
          onToggleBookmark={vi.fn()}
          onToggleLike={vi.fn()}
          onToggleDislike={vi.fn()}
          onToggleQueue={vi.fn()}
          onAddHighlight={vi.fn()}
          onOpenArticle={vi.fn()}
          onPlayRelatedAudio={vi.fn()}
          onRecordReadingDuration={vi.fn()}
          onOpenAISettings={vi.fn()}
          showSummary={false}
          onOpenSummary={vi.fn()}
          onClose={() => {
            setOpen(false);
            onClosed();
          }}
        />
      )}
    </I18nProvider>
  );
}

describe('Issues #357/#358/#359 Reader Escape & contrast', () => {
  it('closes the share-card layer before closing the reader on Escape', () => {
    const onClosed = vi.fn();
    render(<ReaderHarness onClosed={onClosed} />);
    const opener = screen.getByTestId('opener');
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    const details = document.querySelector('details.reader-menu') as HTMLDetailsElement;
    const menuSummary = details.querySelector('summary') as HTMLElement;
    details.open = true;
    fireEvent.click(screen.getByTestId('reader-share-card-btn'));
    expect(details.open).toBe(false);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClosed).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(document.activeElement).toBe(menuSummary);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClosed).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(opener);
  });
  afterEach(() => {
    dismissPwaUpdate();
  });

  it('closes sub-popovers before closing the reader on Escape and restores focus to opener', () => {
    const onClosed = vi.fn();
    render(<ReaderHarness onClosed={onClosed} />);

    const opener = screen.getByTestId('opener');
    opener.focus();
    expect(document.activeElement).toBe(opener);
    fireEvent.click(opener);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Zurück' }));

    // Open typography popover -> first Escape closes popover only & focuses trigger
    const typographyBtn = screen.getByRole('button', { name: 'Schriftbild anpassen' });
    fireEvent.click(typographyBtn);
    expect(screen.getByTestId('reader-typography-popover')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('reader-typography-popover')).not.toBeInTheDocument();
    expect(onClosed).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(typographyBtn);

    // Open menu <details> -> Escape closes menu only & focuses summary
    const details = document.querySelector('details.reader-menu') as HTMLDetailsElement;
    const menuSummary = details.querySelector('summary') as HTMLElement;
    details.open = true;
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(details.open).toBe(false);
    expect(onClosed).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(menuSummary);

    // Next Escape closes the reader modal and restores focus to opener
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClosed).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(opener);
  });

  it('uses high-contrast --accent-ink text on PWAUpdateBanner reload button', () => {
    notifyUpdateAvailable(vi.fn());
    render(
      <I18nProvider lang="de">
        <PWAUpdateBanner />
      </I18nProvider>,
    );
    const banner = screen.getByTestId('pwa-update-banner');
    const reloadBtn = banner.querySelector('button.bg-\\[var\\(--accent\\)\\]');
    expect(reloadBtn).not.toBeNull();
    expect(reloadBtn?.className).toContain('text-[var(--accent-ink)]');
    expect(reloadBtn?.className).not.toContain('text-white');
  });

  it('uses WCAG AA emerald-700/rose-700 status colors in AI and TTS settings', async () => {
    render(
      <I18nProvider lang="de">
        <SettingsAISection
          aiConfig={{ ...DEFAULT_AI_CONFIG, provider: 'openai', apiKey: 'test-key' }}
          onUpdateAIConfig={vi.fn()}
          onResetAlgorithm={vi.fn()}
        />
        <SettingsTTSSection
          ttsConfig={{ ...DEFAULT_TTS_CONFIG, provider: 'openai', apiKey: 'test-key' }}
          aiConfig={DEFAULT_AI_CONFIG}
          onUpdateTTSConfig={vi.fn()}
        />
      </I18nProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'KI-Verbindung testen' }));
    const aiStatus = await screen.findByText('Verbunden');
    expect(aiStatus.className).toContain('text-emerald-700');
    expect(aiStatus.className).toContain('dark:text-emerald-400');

    fireEvent.click(screen.getByRole('button', { name: 'Stimme testen' }));
    await waitFor(() => {
      const ttsErr = screen.getByText(/Offline/i);
      expect(ttsErr.className).toContain('text-rose-700');
      expect(ttsErr.className).toContain('dark:text-rose-400');
    });
  });

  it('localizes reader UI components across EN, FR, ES, IT, and PT without German leaks', () => {
    const germanSnippets = [
      'Perspektiven vergleichen',
      'Frag den Artikel',
      'Deine Frage',
      'Übersetzung wird vorbereitet',
      'Übersetzung gerade nicht verfügbar',
      'Deutsch anzeigen',
      'Original anzeigen',
      'Artikel lesen:',
    ];
    for (const lang of ['en', 'fr', 'es', 'it', 'pt'] as const) {
      const copy = getReaderCopy(lang);
      const { container, unmount } = render(
        <I18nProvider lang={lang}>
          <ReaderHeader
            article={sampleArticle}
            title={sampleArticle.title}
            kicker="Politics"
            newspaperMode={false}
            effectiveSerif={false}
            readingMinutes={3}
            offlineSaved={false}
            registerBlockNode={() => () => {}}
            translate={true}
            translationError={false}
            hasTranslation={true}
            showOriginal={true}
            onToggleOriginal={vi.fn()}
            resumeBannerPct={null}
            onBackToTop={vi.fn()}
            onDismissResumeBanner={vi.fn()}
            copy={copy}
          />
          <ArticlePerspectives articles={[sampleArticle]} config={DEFAULT_AI_CONFIG} />
          <ArticleQuestions article={sampleArticle} config={DEFAULT_AI_CONFIG} disabled={false} />
        </I18nProvider>,
      );

      const text = container.textContent ?? '';
      for (const snippet of germanSnippets) {
        expect(text, `German leak "${snippet}" found in ${lang}`).not.toContain(snippet);
        expect(copy.readArticleAria('Test'), `German leak in aria for ${lang}`).not.toContain('Artikel lesen:');
      }
      expect(text).toContain(copy.showTranslated);
      expect(text).toContain(copy.perspectivesCompare);
      expect(text).toContain(copy.questionsTitle);
      unmount();
    }
  });
});
