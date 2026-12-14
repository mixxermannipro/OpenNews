import { buildHomeSections, type HomeStory } from '../lib/feeds/newsFeed';
import type { HomeTab } from '../lib/storage/preferences';
import type { NewsArticle, NewsSource, PersonalizationProfile } from '../types/news';

export interface FeedComputeRequest {
  id: number;
  type: 'buildHomeSections';
  articles: NewsArticle[];
  profile: PersonalizationProfile;
  sources: NewsSource[];
  now: number;
}

export interface FeedComputeResponse {
  id: number;
  ok: boolean;
  sections?: Record<HomeTab, HomeStory[]>;
  error?: string;
}

self.addEventListener('message', (event: MessageEvent<FeedComputeRequest>) => {
  const payload = event.data;
  if (!payload || payload.type !== 'buildHomeSections') return;
  try {
    const sections = buildHomeSections(
      payload.articles,
      payload.profile,
      payload.sources,
      payload.now,
    );
    const response: FeedComputeResponse = {
      id: payload.id,
      ok: true,
      sections,
    };
    self.postMessage(response);
  } catch (err) {
    const response: FeedComputeResponse = {
      id: payload.id,
      ok: false,
      error: err instanceof Error ? err.message : 'Worker computation failed',
    };
    self.postMessage(response);
  }
});
