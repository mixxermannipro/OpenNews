import type { NewsArticle, PersonalizationProfile } from '../../types/news';
import { distinctArticles } from '../feeds/newsFeed';

const week = 7 * 86_400_000;

export function reviewWeek(now: Date) {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
  return [monday.getFullYear(), monday.getMonth() + 1, monday.getDate()].join('-');
}

export function selectWeeklyArticles(
  articles: NewsArticle[],
  profile: Pick<PersonalizationProfile, 'bookmarkedIds' | 'likedIds'> & { readIds?: string[] },
  now: number,
) {
  const liked = new Set(profile.likedIds);
  const saved = new Set(profile.bookmarkedIds);
  const read = new Set(profile.readIds ?? []);
  return distinctArticles(
    articles
      .filter(article => {
        const published = Date.parse(article.publishedAt);
        return (
          published <= now &&
          published > now - week &&
          (liked.has(article.id) || saved.has(article.id) || read.has(article.id))
        );
      })
      .sort(
        (a, b) =>
          Number(liked.has(b.id)) - Number(liked.has(a.id)) ||
          Number(saved.has(b.id)) - Number(saved.has(a.id)) ||
          Date.parse(b.publishedAt) - Date.parse(a.publishedAt),
      ),
  ).slice(0, 8);
}

export interface LocalWeeklySummary {
  totalCount: number;
  savedCount: number;
  likedCount: number;
  readCount: number;
  topTopics: Array<{ topic: string; count: number }>;
  topSources: Array<{ sourceId: string; sourceName: string; count: number }>;
  highlights: NewsArticle[];
}

export function buildLocalWeeklyReview(
  articles: NewsArticle[],
  profile: Pick<PersonalizationProfile, 'bookmarkedIds' | 'likedIds'> & { readIds?: string[] },
  now: number,
): LocalWeeklySummary {
  const selected = selectWeeklyArticles(articles, profile, now);
  const liked = new Set(profile.likedIds);
  const saved = new Set(profile.bookmarkedIds);
  const read = new Set(profile.readIds ?? []);

  const topicCounts = new Map<string, number>();
  const sourceCounts = new Map<string, { sourceId: string; sourceName: string; count: number }>();

  let savedCount = 0;
  let likedCount = 0;
  let readCount = 0;

  for (const article of selected) {
    if (saved.has(article.id)) savedCount++;
    if (liked.has(article.id)) likedCount++;
    if (read.has(article.id)) readCount++;

    topicCounts.set(article.category, (topicCounts.get(article.category) ?? 0) + 1);
    const existing = sourceCounts.get(article.sourceId);
    if (existing) existing.count++;
    else sourceCounts.set(article.sourceId, { sourceId: article.sourceId, sourceName: article.sourceName, count: 1 });
  }

  return {
    totalCount: selected.length,
    savedCount,
    likedCount,
    readCount,
    topTopics: [...topicCounts.entries()]
      .map(([topic, count]) => ({ topic, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 4),
    topSources: [...sourceCounts.values()]
      .sort((a, b) => b.count - a.count)
      .slice(0, 4),
    highlights: selected.slice(0, 5),
  };
}
