import {
  buildHomeSections,
  isAdvertorial,
  isPromotionalNoise,
  type HomeStory,
} from '../lib/feeds/newsFeed';
import type { TrendingTopicItem } from '../lib/ai/localEditorialAI';
import { normalizeRegionCode, type UserRegion } from '../lib/i18n/regionFormat';
import { buildArticleSearchIndex, type ArticleSearchIndex } from '../lib/search/articleSearch';
import { clusterStories } from '../lib/search/storyClusters';
import type { HomeTab } from '../lib/storage/preferences';
import type {
  NewsArticle,
  NewsCategory,
  NewsSource,
  PersonalizationProfile,
} from '../types/news';

export interface DiscoverComputeParams {
  articles: NewsArticle[];
  category: NewsCategory;
  nowMs: number;
  dislikedIds: readonly string[];
  maxTopics?: number;
  profile?: PersonalizationProfile;
  sources?: NewsSource[];
  region?: UserRegion;
}

export interface DiscoverComputeResult {
  curated: NewsArticle[];
  trendingTopics: TrendingTopicItem[];
}

export type FeedComputeRequest =
  | {
      id: number;
      type: 'buildHomeSections';
      articles: NewsArticle[];
      profile: PersonalizationProfile;
      sources: NewsSource[];
      now: number;
    }
  | ({
      id: number;
      type: 'computeDiscoverData';
    } & DiscoverComputeParams)
  | {
      id: number;
      type: 'buildArticleSearchIndex';
      articles: NewsArticle[];
      offlineTextByLink?: Record<string, string>;
    };

export interface FeedComputeResponse {
  id: number;
  ok: boolean;
  sections?: Record<HomeTab, HomeStory[]>;
  discover?: DiscoverComputeResult;
  searchIndex?: ArticleSearchIndex;
  error?: string;
}

function isYouTubeThumbnail(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === 'ytimg.com' || host.endsWith('.ytimg.com');
  } catch {
    return false;
  }
}

/**
 * Computes both the curated Discover feed and trending multi-source topics
 * from a single `clusterStories()` pass so Discover never clusters twice.
 */
export function computeDiscoverData(
  params: DiscoverComputeParams,
  clusterFn: typeof clusterStories = clusterStories,
): DiscoverComputeResult {
  const {
    articles,
    category,
    nowMs,
    dislikedIds,
    maxTopics = 6,
    profile,
    sources,
    region,
  } = params;

  if (articles.length === 0) {
    return { curated: [], trendingTopics: [] };
  }

  const clusters = clusterFn(articles);

  const trendingTopics: TrendingTopicItem[] =
    articles.length < 2
      ? []
      : clusters
          .map((cluster) => {
            const seenSources = new Map<
              string,
              { id: string; name: string; shortCode: string; color: string }
            >();
            for (const report of cluster.reports) {
              if (!seenSources.has(report.sourceId)) {
                seenSources.set(report.sourceId, {
                  id: report.sourceId,
                  name: report.sourceName,
                  shortCode: report.sourceShortCode,
                  color: report.sourceColor,
                });
              }
            }
            const newestMs = Math.max(
              ...cluster.reports.map((report) => Date.parse(report.publishedAt) || 0),
            );
            const ageHours =
              newestMs > 0 ? Math.max(0, (nowMs - newestMs) / 3_600_000) : 72;
            const decay = Math.exp(-ageHours / 18);
            const trendScore =
              (seenSources.size * 10 + cluster.reports.length) * decay;
            return {
              id: cluster.lead.id,
              lead: cluster.lead,
              reports: cluster.reports,
              sourceCount: seenSources.size,
              sources: [...seenSources.values()],
              category: cluster.lead.category,
              newestMs,
              trendScore,
            };
          })
          .filter((item) => item.sourceCount >= 2)
          .sort((a, b) => {
            if (Math.abs(b.trendScore - a.trendScore) > 0.01) {
              return b.trendScore - a.trendScore;
            }
            if (b.sourceCount !== a.sourceCount) {
              return b.sourceCount - a.sourceCount;
            }
            return b.newestMs - a.newestMs;
          })
          .slice(0, maxTopics)
          .map(({ newestMs: _newestMs, trendScore: _trendScore, ...rest }) => rest);

  const dislikedSet = new Set(dislikedIds);
  const sourcesById = sources?.length
    ? new Map(sources.map((source) => [source.id, source]))
    : undefined;

  const reportEditorialScore = (report: NewsArticle) => {
    const publishedMs = Date.parse(report.publishedAt) || 0;
    const ageHours =
      publishedMs > 0 ? Math.max(0, (nowMs - publishedMs) / 3_600_000) : 48;
    const hasLandscapeImg =
      Boolean(report.imageUrl) &&
      !isYouTubeThumbnail(report.imageUrl!) &&
      !report.media?.some((m) => m.portrait);
    return (
      (hasLandscapeImg ? 18 : report.imageUrl ? 12 : 0) +
      (report.summary && report.summary.trim().length >= 60 ? 8 : 0) +
      (report.isBreaking ? 10 : 0) -
      (isPromotionalNoise(report) ? 40 : 0) -
      ageHours * 0.25
    );
  };

  const scored: Array<{
    article: NewsArticle;
    score: number;
    publishedMs: number;
  }> = [];
  for (const cluster of clusters) {
    const scopedReports = cluster.reports.filter((article) => {
      if (isAdvertorial(article) || dislikedSet.has(article.id)) return false;
      return category === 'Alle' || article.category === category;
    });
    if (scopedReports.length === 0) continue;

    const sortedReports = [...scopedReports].sort(
      (a, b) =>
        reportEditorialScore(b) - reportEditorialScore(a) ||
        (Date.parse(b.publishedAt) || 0) - (Date.parse(a.publishedAt) || 0),
    );
    const lead = sortedReports[0];
    const distinctSources = new Set(scopedReports.map((r) => r.sourceId)).size;
    const publishedMs = Date.parse(lead.publishedAt) || 0;
    const ageHours =
      publishedMs > 0 ? Math.max(0, (nowMs - publishedMs) / 3_600_000) : 48;

    let score = 0;
    score += Math.min(distinctSources - 1, 4) * 26;
    if (ageHours <= 4) score += 34;
    else if (ageHours <= 12) score += 26;
    else if (ageHours <= 24) score += 18;
    else if (ageHours <= 48) score += 10;
    else score += Math.max(0, 6 - ageHours / 48);

    if (lead.imageUrl) score += 14;
    if (lead.summary && lead.summary.trim().length >= 60) score += 8;
    if (lead.isBreaking) score += 12;
    if (isPromotionalNoise(lead)) score -= 48;

    if (profile) {
      const topicW = profile.topicWeights[lead.category] ?? 0;
      const sourceW = profile.sourceWeights[lead.sourceId] ?? 0;
      const src = sourcesById?.get(lead.sourceId);
      const srcRegion = normalizeRegionCode(src?.region);
      const regionW = srcRegion
        ? ((profile.regionWeights ?? {})[srcRegion] ?? 0)
        : 0;
      score += 10 * Math.tanh(topicW / 5);
      score += 7 * Math.tanh(sourceW / 4);
      score += 5 * Math.tanh(regionW / 4);
      if (region && region !== 'INT' && srcRegion === region) score += 4;
    }

    scored.push({ article: lead, score, publishedMs });
  }

  scored.sort((a, b) => b.score - a.score || b.publishedMs - a.publishedMs);

  const remaining = scored.map((item) => item.article);
  const curated: NewsArticle[] = [];
  const usedInTopFive = new Set<string>();

  while (remaining.length > 0) {
    const slot = curated.length;
    const prevSource = slot > 0 ? curated[slot - 1].sourceId : null;

    let pickIdx = -1;
    if (slot < 4) {
      pickIdx = remaining.findIndex(
        (item) =>
          !usedInTopFive.has(item.sourceId) &&
          Boolean(item.imageUrl) &&
          !isYouTubeThumbnail(item.imageUrl!) &&
          !item.media?.some((m) => m.portrait),
      );
    }
    if (pickIdx < 0 && slot < 4) {
      pickIdx = remaining.findIndex(
        (item) => !usedInTopFive.has(item.sourceId) && Boolean(item.imageUrl),
      );
    }
    if (pickIdx < 0 && slot < 5) {
      pickIdx = remaining.findIndex(
        (item) => !usedInTopFive.has(item.sourceId),
      );
    }
    if (pickIdx < 0 && prevSource) {
      pickIdx = remaining.findIndex((item) => item.sourceId !== prevSource);
    }
    if (pickIdx < 0) {
      pickIdx = 0;
    }

    const [picked] = remaining.splice(pickIdx, 1);
    curated.push(picked);
    if (slot < 5) usedInTopFive.add(picked.sourceId);
  }

  return { curated, trendingTopics };
}

function handleMessage(event: MessageEvent<FeedComputeRequest>): void {
  const payload = event.data;
  if (!payload) return;
  try {
    if (payload.type === 'buildHomeSections') {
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
      return;
    }
    if (payload.type === 'computeDiscoverData') {
      const discover = computeDiscoverData(payload);
      const response: FeedComputeResponse = {
        id: payload.id,
        ok: true,
        discover,
      };
      self.postMessage(response);
      return;
    }
    if (payload.type === 'buildArticleSearchIndex') {
      const searchIndex = buildArticleSearchIndex(
        payload.articles,
        payload.offlineTextByLink,
      );
      const response: FeedComputeResponse = {
        id: payload.id,
        ok: true,
        searchIndex,
      };
      self.postMessage(response);
    }
  } catch (err) {
    const response: FeedComputeResponse = {
      id: payload.id,
      ok: false,
      error: err instanceof Error ? err.message : 'Worker computation failed',
    };
    self.postMessage(response);
  }
}

const isWorkerRuntime =
  typeof self !== 'undefined' &&
  typeof self.addEventListener === 'function' &&
  typeof window === 'undefined';

if (isWorkerRuntime) {
  self.addEventListener('message', handleMessage);
}
