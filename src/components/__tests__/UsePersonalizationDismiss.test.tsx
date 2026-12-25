import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePersonalizationState } from '../../hooks/usePersonalizationState';
import { buildHomeSections } from '../../lib/feeds/newsFeed';
import { DEFAULT_SOURCES } from '../../lib/feeds/catalog';
import { createDefaultProfile, dismissArticleLessLikeThis } from '../../lib/search/personalization';
import { DEFAULT_PREFERENCES } from '../../lib/storage/preferences';
import type { NewsArticle } from '../../types/news';

function makeArticle(id: string, overrides: Partial<NewsArticle> = {}): NewsArticle {
  return {
    id,
    sourceId: 'tagesschau',
    sourceName: 'Tagesschau',
    sourceShortCode: 'TS',
    sourceColor: '#3B82F6',
    title: 'Bundestag beschließt neues Haushaltsgesetz für Infrastruktur',
    summary: 'Der Bundestag stimmt über Milliardeninvestitionen in Infrastruktur ab.',
    paragraphs: ['Die Abgeordneten beraten heute über den neuen Etat und Investitionen in Infrastruktur.'],
    link: `https://example.com/${id}`,
    category: 'Politik',
    publishedAt: '2026-11-12T10:00:00Z',
    readingTimeMin: 3,
    keywords: ['bundestag', 'haushalt', 'infrastruktur'],
    ...overrides,
  };
}

describe('Issue #368 cluster-aware dismiss', () => {
  const nowMs = new Date(2026, 10, 12, 12).getTime();

  beforeEach(() => {
    window.localStorage.clear();
  });

  it('adds all sibling report IDs to dislikedIds without double-penalizing weights and prevents resurfacing', () => {
    const publishedAt = new Date(nowMs - 30 * 60_000).toISOString();
    const lead = makeArticle('cluster-lead', {
      sourceId: 'tagesschau',
      publishedAt,
      imageUrl: 'https://example.com/img.jpg',
    });
    const sibling1 = makeArticle('cluster-sib-1', {
      sourceId: 'heise',
      sourceName: 'heise online',
      publishedAt,
      title: 'Bundestag beschließt neues Haushaltsgesetz für Infrastruktur',
    });
    const sibling2 = makeArticle('cluster-sib-2', {
      sourceId: 'dw',
      sourceName: 'DW',
      publishedAt,
      title: 'Bundestag beschließt neues Haushaltsgesetz für Infrastruktur',
    });
    const unrelated = makeArticle('other-story', {
      sourceId: 'heise',
      sourceName: 'heise online',
      title: 'Forschende entdecken neuen Exoplaneten',
      summary: 'Astronomen melden Fund eines erdähnlichen Planeten.',
      category: 'Wissenschaft',
      keywords: ['exoplanet', 'forschung'],
      publishedAt,
    });

    const clusterReportIds = [lead.id, sibling1.id, sibling2.id, sibling1.id];
    const sourcesById = new Map(DEFAULT_SOURCES.map(source => [source.id, source]));
    const onRemoveFromReaderSnapshot = vi.fn();
    const onClearReaderSnapshot = vi.fn();

    const { result } = renderHook(() =>
      usePersonalizationState({
        feedClock: nowMs,
        sourcesById,
        preferences: DEFAULT_PREFERENCES,
        setPreferences: vi.fn(),
        setSavedArticles: vi.fn(),
        getClusterReportIds: id => (id === lead.id ? clusterReportIds : [id]),
        onClearReaderSnapshot,
        onRemoveFromReaderSnapshot,
        onGoBack: vi.fn(),
      }),
    );

    const expectedSinglePenalty = dismissArticleLessLikeThis(
      createDefaultProfile(),
      lead,
      sourcesById.get(lead.sourceId),
    );

    act(() => {
      result.current.handleDismissLessLikeThis(lead);
    });

    expect(result.current.profile.dislikedIds).toEqual([lead.id, sibling1.id, sibling2.id]);
    expect(result.current.profile.topicWeights).toEqual(expectedSinglePenalty.topicWeights);
    expect(result.current.profile.sourceWeights).toEqual(expectedSinglePenalty.sourceWeights);
    expect(result.current.profile.keywordWeights).toEqual(expectedSinglePenalty.keywordWeights);
    expect(result.current.profile.formatWeights).toEqual(expectedSinglePenalty.formatWeights);
    expect(result.current.profile.regionWeights).toEqual(expectedSinglePenalty.regionWeights);
    expect(onRemoveFromReaderSnapshot).toHaveBeenCalledWith(lead.id);

    const sectionsAfterDismiss = buildHomeSections(
      [lead, sibling1, sibling2, unrelated],
      result.current.profile,
      DEFAULT_SOURCES,
      nowMs,
    );
    expect(sectionsAfterDismiss.Heute.map(story => story.lead.id)).toEqual([unrelated.id]);
    expect(sectionsAfterDismiss['Für dich'].map(story => story.lead.id)).toEqual([unrelated.id]);
    expect(sectionsAfterDismiss.Neueste.map(story => story.lead.id)).toEqual([unrelated.id]);
  });

  it('supports explicit siblingIds argument and undoes cluster dismiss cleanly', () => {
    const lead = makeArticle('explicit-lead');
    const sibling1 = makeArticle('explicit-sib-1', { sourceId: 'heise' });
    const sibling2 = makeArticle('explicit-sib-2', { sourceId: 'dw' });

    window.localStorage.setItem(
      'opennews_profile',
      JSON.stringify({
        ...createDefaultProfile(),
        likedIds: [sibling1.id],
        dislikedIds: [sibling2.id],
      }),
    );

    const { result } = renderHook(() =>
      usePersonalizationState({
        feedClock: nowMs,
        sourcesById: new Map(),
        preferences: DEFAULT_PREFERENCES,
        setPreferences: vi.fn(),
        setSavedArticles: vi.fn(),
        onClearReaderSnapshot: vi.fn(),
        onRemoveFromReaderSnapshot: vi.fn(),
        onGoBack: vi.fn(),
      }),
    );

    act(() => {
      result.current.handleDismissLessLikeThis(lead, [sibling1.id, sibling2.id, lead.id]);
    });

    expect(result.current.profile.dislikedIds).toEqual([lead.id, sibling1.id, sibling2.id]);
    expect(result.current.profile.likedIds).toEqual([]);

    act(() => {
      result.current.handleUndoDismiss();
    });

    expect(result.current.profile.dislikedIds).toEqual([sibling2.id]);
    expect(result.current.profile.likedIds).toEqual([sibling1.id]);
    expect(result.current.profile.topicWeights).toEqual({});
    expect(result.current.profile.sourceWeights).toEqual({});
  });
});
