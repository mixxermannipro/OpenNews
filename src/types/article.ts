import type { NewsCategory } from './feed';

export interface MediaAttachment {
  type: 'image' | 'video' | 'audio' | 'youtube';
  url: string;
  mimeType?: string;
  portrait?: boolean;
  durationSec?: number;
}

export interface NewsArticle {
  id: string;
  sourceId: string;
  sourceName: string;
  sourceShortCode: string;
  sourceColor: string;
  title: string;
  summary: string;
  contentHtml?: string;
  paragraphs: string[];
  link: string;
  linkIsFeed?: boolean;
  author?: string;
  category: Exclude<NewsCategory, 'Alle' | 'Für dich'>;
  publishedAt: string; // ISO string
  readingTimeMin: number;
  durationSec?: number;
  imageUrl?: string;
  media?: MediaAttachment[];
  transcript?: { url: string; format: string };
  chapters?: { url: string; type: string };
  videoUrl?: string;
  audioUrl?: string;
  youtubeId?: string;
  keywords: string[];
  isBreaking?: boolean;
}
