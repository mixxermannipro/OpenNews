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

export type FeedErrorKind = 'timeout' | 'rate-limited' | 'http' | 'network' | 'invalid';

export type FeedResult = {
  sourceId: string;
  ok: boolean;
  count: number;
  notModified?: boolean;
  etag?: string;
  lastModified?: string;
  /** Why the fetch failed; absent on success. */
  errorKind?: FeedErrorKind;
  /** Upstream HTTP status when known. */
  status?: number;
  /** Upstream `Retry-After` hint in seconds, when sent. */
  retryAfterSeconds?: number;
  /** Articles come from the last successful fetch, not the current one. */
  stale?: boolean;
  /** When the stale payload was fetched successfully (ms epoch). */
  lastSuccessAt?: number;
};

export type FeedHealth = {
  url: string;
  checkedAt: number;
  lastSuccess?: number;
  consecutiveFailures: number;
  count: number;
  ok: boolean;
  lastErrorKind?: FeedErrorKind;
  lastStatus?: number;
  retryAfterSeconds?: number;
  stale?: boolean;
};
