import type { AppLanguage } from './settings';

export type NewsCategory =
  | 'Alle'
  | 'Für dich'
  | 'Politik'
  | 'Wirtschaft'
  | 'Technologie'
  | 'Wissenschaft'
  | 'Europa'
  | 'Gesellschaft'
  | 'Kultur'
  | 'Sport';

export type FeedFormat = 'rss' | 'atom' | 'json' | 'opendata' | 'podcast';

export interface NewsSource {
  id: string;
  name: string;
  url: string;
  format: FeedFormat;
  category: Exclude<NewsCategory, 'Alle' | 'Für dich'>;
  description: string;
  language: AppLanguage;
  region?: string;
  tags?: string[];
  /** Alternate names/spellings (other scripts, abbreviations) used by search. */
  aliases?: readonly string[];
  recommended?: boolean;
  subscribed: boolean;
  accentColor: string;
  shortCode: string;
  isCustom?: boolean;
}

export interface NativeFeedSource {
  id: string;
  name: string;
  url: string;
  category: string;
  accentColor: string;
  shortCode: string;
}

export type FeedResult = { sourceId: string; ok: boolean; count: number };

export type FeedHealth = {
  url: string;
  checkedAt: number;
  lastSuccess?: number;
  consecutiveFailures: number;
  count: number;
  ok: boolean;
};
