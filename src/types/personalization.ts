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
