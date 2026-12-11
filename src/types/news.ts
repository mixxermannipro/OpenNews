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

export type AppLanguage = 'de' | 'en' | 'fr' | 'es' | 'it' | 'pt';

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

export type FeedResult = { sourceId: string; ok: boolean; count: number };
export type FeedHealth = {
  url: string;
  checkedAt: number;
  lastSuccess?: number;
  consecutiveFailures: number;
  count: number;
  ok: boolean;
};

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
  videoUrl?: string;
  audioUrl?: string;
  youtubeId?: string;
  keywords: string[];
  isBreaking?: boolean;
}

export interface PersonalizationProfile {
  likedIds: string[];
  dislikedIds: string[];
  bookmarkedIds: string[];
  readIds: string[];
  topicWeights: Record<string, number>;
  sourceWeights: Record<string, number>;
  keywordWeights: Record<string, number>;
  readingSecondsByTopic: Record<string, number>;
  readingSecondsBySource: Record<string, number>;
  totalReadingSeconds: number;
  weightsUpdatedAt?: number;
  /** Local affinity weights per format: text, audio, video, radio, clips */
  formatWeights?: Record<string, number>;
  /** Local affinity weights per country/region code: DE, AT, CH, UK, US, FR, etc. */
  regionWeights?: Record<string, number>;
  /** Last opened timestamp (ms) per sourceId for stale-source suggestions */
  sourceLastOpenedAt?: Record<string, number>;
  /** First tracked subscription timestamp (ms) per sourceId */
  sourceFirstSeenAt?: Record<string, number>;
  /** Source IDs where user dismissed the unsubscribe suggestion ("Behalten") */
  dismissedUnsubscribeIds?: string[];
}

export type AIProviderId = 'google' | 'openai' | 'anthropic' | 'mistral' | 'custom' | 'device';

export type SummaryStyle = 'highlights' | 'five-w' | 'plain' | 'english';

export interface AIProviderConfig {
  provider: AIProviderId;
  apiKey: string;
  model: string;
  customEndpoint?: string;
  autoSummarize: boolean;
  summaryStyle?: SummaryStyle;
}

export type TTSProviderId = 'system' | 'google' | 'openai' | 'elevenlabs' | 'custom';

export type TTSScenarioId = 'article' | 'briefing' | 'focus';

export interface TTSScenarioConfig {
  model?: string;
  voice?: string;
  speed?: number;
  stylePrompt?: string;
}

export interface TTSProviderConfig {
  provider: TTSProviderId;
  apiKey: string;
  model: string;
  voice: string;
  customEndpoint?: string;
  scenarios: Record<TTSScenarioId, TTSScenarioConfig>;
}

export interface AISummaryResult {
  bullets: string[];
  mode: 'ai' | 'local';
  isPreviewOnly?: boolean;
  providerLabel: string;
  generatedAt: string;
}

export interface FormatPreferences {
  rssAtom: boolean;
  jsonFeed: boolean;
  openData: boolean;
  podcasts: boolean;
}

export interface NotificationSettings {
  enabled: boolean;
  breakingOnly: boolean;
  topics: string[];
  from?: string;
  until?: string;
  intervalMinutes?: 15 | 30 | 60;
}

export type AppTab = 'home' | 'discover' | 'saved' | 'media' | 'settings' | 'profile';
export type ReaderFontSize = 'normal' | 'large' | 'xlarge';
export type ReaderFontFamily = 'sans' | 'serif';
export type ThemeMode = 'dark' | 'light' | 'system';
