import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../lib/i18n/i18n';
import { DEFAULT_AI_CONFIG } from '../../lib/ai/aiClient';
import { DEFAULT_TTS_CONFIG } from '../../lib/audio/ttsClient';
import { DEFAULT_PREFERENCES } from '../../lib/storage/preferences';
import { ProfileView, type ProfilePage } from '../settings/Preferences';
import { ReaderSummaryDialog } from '../reader/ReaderSummaryDialog';
import { getReaderCopy } from '../../lib/i18n/readerCopy';
import type { NewsArticle } from '../../types/news';

function renderSettings(page: ProfilePage = 'preferences', overrides: Partial<Parameters<typeof ProfileView>[0]> = {}) {
  const onPreferences = vi.fn();
  const onTheme = vi.fn();
  const onApplyStarterPack = vi.fn();
  render(
    <I18nProvider lang="de">
      <ProfileView
        page={page}
        onPage={vi.fn()}
        onBack={vi.fn()}
        onSaved={vi.fn()}
        onHistory={vi.fn()}
        onSources={vi.fn()}
        onAudio={vi.fn()}
        onAI={vi.fn()}
        onNotifications={vi.fn()}
        onApplyStarterPack={onApplyStarterPack}
        backupControls={<div />}
        autoTranslate={false}
        onAutoTranslate={vi.fn()}
        theme="system"
        onTheme={onTheme}
        preferences={DEFAULT_PREFERENCES}
        onPreferences={onPreferences}
        fontFamily="sans"
        onFontFamily={vi.fn()}
        newspaperMode={false}
        onNewspaperMode={vi.fn()}
        aiConfig={DEFAULT_AI_CONFIG}
        onUpdateAIConfig={vi.fn()}
        ttsConfig={DEFAULT_TTS_CONFIG}
        onUpdateTTSConfig={vi.fn()}
        {...overrides}
      />
    </I18nProvider>,
  );
  return { onPreferences, onTheme, onApplyStarterPack };
}

describe('Issue #276 Simplified Settings & Reader AI Menu', () => {
  it('hides developer options in a collapsed drawer and omits protocol/module switches from the main menu', () => {
    renderSettings('preferences');

    expect(screen.getByRole('button', { name: /Inhalte & Sprache/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aussehen & Lesen' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lesen' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Feed-Formate/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Optionale Module/i)).not.toBeInTheDocument();

    const devDrawer = screen.getByTestId('settings-developer-drawer');
    expect(devDrawer).not.toHaveAttribute('open');
    expect(document.querySelector('#ai-endpoint')).toBeInTheDocument();
    expect(document.querySelector('#tts-endpoint')).toBeInTheDocument();
  });

  it('places App Language, Content Languages, Region, Topics/Starter Packs, and single Hide Media toggle in Inhalte & Sprache', () => {
    const { onPreferences, onApplyStarterPack } = renderSettings('content');

    expect(screen.getByLabelText('Sprache')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Deutschland/ })).toBeInTheDocument();
    expect(screen.queryByLabelText('Journalistische Voreinstellung')).not.toBeInTheDocument();

    const hideMediaSwitch = screen.getByTestId('settings-hide-media-toggle');
    expect(hideMediaSwitch).not.toBeChecked();
    fireEvent.click(hideMediaSwitch);
    expect(onPreferences).toHaveBeenCalledWith(expect.objectContaining({ hideMedia: true }));

    const starterPackBtn = screen.getByRole('button', { name: /DACH Kompakt/ });
    fireEvent.click(starterPackBtn);
    expect(onApplyStarterPack).toHaveBeenCalled();
  });

  it('unifies Theme, Text Size, and single Compact Mode switch in Aussehen & Lesen with no duplicate Language control', () => {
    const { onPreferences, onTheme } = renderSettings('appearance');

    expect(screen.queryByLabelText('Sprache')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Akzentfarbe')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Kartenstil')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Lesethema')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Dunkel' }));
    expect(onTheme).toHaveBeenCalledWith('dark');

    const compactToggle = screen.getByTestId('settings-compact-mode-toggle');
    expect(compactToggle).not.toBeChecked();
    fireEvent.click(compactToggle);
    expect(onPreferences).toHaveBeenCalledWith(expect.objectContaining({ compactMode: true }));
  });

  it('focuses ReaderSummaryDialog on Zusammenfassen + Fragen and bundles extra tools into one collapsed menu', () => {
    const article: NewsArticle = {
      id: 'a-1',
      sourceId: 'tagesschau',
      sourceName: 'Tagesschau',
      sourceShortCode: 'TS',
      sourceColor: '#003366',
      title: 'Testmeldung zur Vereinfachung',
      summary: 'Kurzer Teaser.',
      paragraphs: ['Erster Absatz der Meldung.', 'Zweiter Absatz mit Kontext.'],
      link: 'https://www.tagesschau.de/test',
      category: 'Politik',
      publishedAt: new Date().toISOString(),
      readingTimeMin: 2,
      keywords: ['politik'],
    };
    const prior: NewsArticle = {
      ...article,
      id: 'a-0',
      title: 'Frühere Meldung zum selben Thema',
    };

    render(
      <I18nProvider lang="de">
        <ReaderSummaryDialog
          dialogRef={{ current: null }}
          article={article}
          originalParagraphs={article.paragraphs}
          perspectiveArticles={[article, prior]}
          aiConfig={DEFAULT_AI_CONFIG}
          aiLoading={false}
          aiResult={{
            mode: 'local',
            providerLabel: 'Lokale Vorschau',
            bullets: ['Punkt 1'],
            generatedAt: new Date().toISOString(),
          }}
          aiError={null}
          hasBYOKKey={false}
          deviceSummary={false}
          style="highlights"
          showSummary={true}
          priorCoverage={[prior]}
          contextBullets={null}
          contextLoading={false}
          contextError={false}
          loadingFullText={false}
          copy={getReaderCopy('de')}
          onChangeStyle={vi.fn()}
          onRunBYOK={vi.fn()}
          onOpenAISettings={vi.fn()}
          onLoadContext={vi.fn()}
          onOpenArticle={vi.fn()}
          onClose={vi.fn()}
        />
      </I18nProvider>,
    );

    const tabs = screen.getByTestId('reader-ai-mode-tabs');
    expect(tabs).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Zusammenfassen', hidden: true })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Fragen', hidden: true })).toHaveAttribute('aria-pressed', 'false');

    const moreTools = screen.getByTestId('reader-more-ai-tools');
    expect(moreTools).not.toHaveAttribute('open');
    expect(moreTools.textContent).toContain('Weitere KI-Werkzeuge');
  });
});
