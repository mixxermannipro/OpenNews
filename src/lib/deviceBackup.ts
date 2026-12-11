import { exportOpml, importOpml } from './opml';
import { createDefaultProfile } from './personalization';
import { DEFAULT_PREFERENCES, resolveHomeTab, resolveRetention, type AppPreferences } from './preferences';
import { resolveContentLanguages, resolvePreferredFormats, resolveUserRegion } from './regionFormat';
import type {
  AppLanguage,
  FeedFormat,
  MediaAttachment,
  NewsArticle,
  NewsCategory,
  NewsSource,
  PersonalizationProfile,
} from '../types/news';
import type { MutedKeywordRule } from './keywordFilter';
import type { ArticleHighlight, AudioPositionEntry, ReadingProgressEntry } from './readerExtras';
import { sanitizeSmartFeeds, type SmartFeed } from './smartFeeds';
import { sanitizeBookmarkCollections, type BookmarkCollectionsState } from './bookmarkCollections';

const LIMIT_BYTES = 5_000_000;
const reactionKeys = ['likedIds', 'dislikedIds', 'bookmarkedIds'] as const;
type Reactions = Pick<PersonalizationProfile, (typeof reactionKeys)[number]>;

const VALID_CATEGORIES = new Set<Exclude<NewsCategory, 'Alle' | 'Für dich'>>([
  'Politik', 'Wirtschaft', 'Technologie', 'Wissenschaft', 'Europa', 'Gesellschaft', 'Kultur', 'Sport',
]);
const VALID_LANGUAGES = new Set<AppLanguage>(['de', 'en', 'fr', 'es', 'it', 'pt']);
const VALID_FORMATS = new Set<FeedFormat>(['rss', 'atom', 'json', 'opendata', 'podcast']);

export interface DeviceBackupExtras {
  highlights?: ArticleHighlight[];
  readingQueueIds?: string[];
  mutedKeywords?: MutedKeywordRule[];
  trackedKeywords?: string[];
  preferences?: AppPreferences;
  radioFavorites?: string[];
  readingProgress?: Record<string, ReadingProgressEntry>;
  audioPositions?: Record<string, AudioPositionEntry>;
  smartFeeds?: SmartFeed[];
  bookmarkCollections?: BookmarkCollectionsState;
}

export interface ParsedDeviceBackup {
  version: 1 | 2;
  sources: NewsSource[];
  reactions: Reactions;
  profile: PersonalizationProfile;
  bookmarks: NewsArticle[];
  highlights: ArticleHighlight[];
  readingQueueIds: string[];
  mutedKeywords: MutedKeywordRule[];
  trackedKeywords: string[];
  preferences?: AppPreferences;
  radioFavorites: string[];
  readingProgress: Record<string, ReadingProgressEntry>;
  audioPositions: Record<string, AudioPositionEntry>;
  smartFeeds: SmartFeed[];
  bookmarkCollections?: BookmarkCollectionsState;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
}

function sanitizeStringArray(value: unknown, maxLen = 1000, maxItems = 2000): string[] {
  if (!Array.isArray(value)) return [];
  const result: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== 'string' || item.length === 0 || item.length > maxLen || seen.has(item)) continue;
    seen.add(item);
    result.push(item);
    if (result.length >= maxItems) break;
  }
  return result;
}

function sanitizeNumberMap(value: unknown, maxEntries = 2000): Record<string, number> {
  if (!isObject(value)) return {};
  const result: Record<string, number> = {};
  let count = 0;
  for (const [k, v] of Object.entries(value)) {
    if (!k || k.length > 200 || typeof v !== 'number' || !Number.isFinite(v)) continue;
    result[k] = v;
    count++;
    if (count >= maxEntries) break;
  }
  return result;
}

function sanitizeBookmark(item: unknown): NewsArticle {
  if (!isObject(item) || typeof item.id !== 'string' || typeof item.link !== 'string' || typeof item.title !== 'string' || typeof item.sourceName !== 'string' || !isHttpUrl(item.link)) {
    throw new Error('Ungültige Lesezeichen.');
  }
  const category = typeof item.category === 'string' && VALID_CATEGORIES.has(item.category as Exclude<NewsCategory, 'Alle' | 'Für dich'>)
    ? (item.category as Exclude<NewsCategory, 'Alle' | 'Für dich'>)
    : 'Gesellschaft';

  const paragraphs = Array.isArray(item.paragraphs)
    ? item.paragraphs.filter((p): p is string => typeof p === 'string').slice(0, 60)
    : [];

  const media = Array.isArray(item.media)
    ? item.media
        .filter((m): m is MediaAttachment =>
          isObject(m) &&
          typeof m.url === 'string' &&
          isHttpUrl(m.url) &&
          ['image', 'video', 'audio', 'youtube'].includes(String(m.type)),
        )
        .map((m) => ({
          type: m.type,
          url: m.url,
          ...(typeof m.mimeType === 'string' && { mimeType: m.mimeType }),
          ...(typeof m.portrait === 'boolean' && { portrait: m.portrait }),
          ...(typeof m.durationSec === 'number' && Number.isFinite(m.durationSec) && { durationSec: m.durationSec }),
        }))
    : undefined;

  const transcript = isObject(item.transcript) &&
    typeof item.transcript.url === 'string' &&
    isHttpUrl(item.transcript.url) &&
    typeof item.transcript.format === 'string'
    ? { url: item.transcript.url, format: item.transcript.format }
    : undefined;

  return {
    id: item.id,
    link: item.link,
    title: item.title,
    sourceName: item.sourceName,
    sourceId: typeof item.sourceId === 'string' ? item.sourceId : '',
    sourceShortCode: typeof item.sourceShortCode === 'string' ? item.sourceShortCode : '',
    sourceColor: typeof item.sourceColor === 'string' ? item.sourceColor : '#475569',
    category,
    summary: typeof item.summary === 'string' ? item.summary : '',
    paragraphs,
    keywords: sanitizeStringArray(item.keywords, 120, 40),
    publishedAt: typeof item.publishedAt === 'string' ? item.publishedAt : new Date(0).toISOString(),
    readingTimeMin: typeof item.readingTimeMin === 'number' && Number.isFinite(item.readingTimeMin)
      ? Math.max(1, Math.round(item.readingTimeMin))
      : 1,
    ...(typeof item.linkIsFeed === 'boolean' && { linkIsFeed: item.linkIsFeed }),
    ...(typeof item.author === 'string' && item.author && { author: item.author }),
    ...(typeof item.durationSec === 'number' && Number.isFinite(item.durationSec) && { durationSec: item.durationSec }),
    ...(typeof item.imageUrl === 'string' && isHttpUrl(item.imageUrl) && { imageUrl: item.imageUrl }),
    ...(media?.length ? { media } : {}),
    ...(transcript && { transcript }),
    ...(typeof item.videoUrl === 'string' && isHttpUrl(item.videoUrl) && { videoUrl: item.videoUrl }),
    ...(typeof item.audioUrl === 'string' && isHttpUrl(item.audioUrl) && { audioUrl: item.audioUrl }),
    ...(typeof item.youtubeId === 'string' && /^[\w-]{11}$/.test(item.youtubeId) && { youtubeId: item.youtubeId }),
    ...(typeof item.isBreaking === 'boolean' && { isBreaking: item.isBreaking }),
  };
}

function sanitizeCustomSourceMeta(raw: unknown): NewsSource[] {
  if (!Array.isArray(raw)) return [];
  const list: NewsSource[] = [];
  for (const item of raw) {
    if (!isObject(item) || typeof item.url !== 'string' || !isHttpUrl(item.url) || typeof item.name !== 'string') continue;
    const category = typeof item.category === 'string' && VALID_CATEGORIES.has(item.category as Exclude<NewsCategory, 'Alle' | 'Für dich'>)
      ? (item.category as Exclude<NewsCategory, 'Alle' | 'Für dich'>)
      : 'Gesellschaft';
    const language = typeof item.language === 'string' && VALID_LANGUAGES.has(item.language as AppLanguage)
      ? (item.language as AppLanguage)
      : 'de';
    const format = typeof item.format === 'string' && VALID_FORMATS.has(item.format as FeedFormat)
      ? (item.format as FeedFormat)
      : 'rss';
    list.push({
      id: typeof item.id === 'string' && item.id ? item.id : `opml:${item.url}`,
      name: item.name.slice(0, 100),
      url: item.url,
      format,
      category,
      description: typeof item.description === 'string' ? item.description.slice(0, 400) : 'Importierte Quelle',
      language,
      ...(typeof item.region === 'string' && item.region && { region: item.region.slice(0, 8) }),
      ...(Array.isArray(item.tags) && { tags: sanitizeStringArray(item.tags, 50, 15) }),
      subscribed: true,
      isCustom: true,
      accentColor: typeof item.accentColor === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(item.accentColor)
        ? item.accentColor
        : '#52525B',
      shortCode: typeof item.shortCode === 'string' && item.shortCode
        ? item.shortCode.slice(0, 6)
        : item.name.slice(0, 3).toUpperCase(),
    });
    if (list.length >= 500) break;
  }
  return list;
}

function sanitizePreferences(raw: unknown): AppPreferences | undefined {
  if (!isObject(raw)) return undefined;
  const textScale = new Set(['small', 'normal', 'large']);
  const motion = new Set(['system', 'reduced']);
  const languages = new Set(['system', 'de', 'en', 'fr', 'es', 'it', 'pt']);

  const resolvedLang = languages.has(String(raw.language))
    ? (raw.language as AppPreferences['language'])
    : DEFAULT_PREFERENCES.language;
  const fallbackLang: AppLanguage = resolvedLang !== 'system' ? resolvedLang : 'de';
  const region = resolveUserRegion(raw.region);
  const contentLanguages = Array.isArray(raw.contentLanguages)
    ? resolveContentLanguages(raw.contentLanguages, fallbackLang)
    : undefined;
  const preferredFormats = Array.isArray(raw.preferredFormats)
    ? resolvePreferredFormats(raw.preferredFormats)
    : DEFAULT_PREFERENCES.preferredFormats;
  const compactMode = typeof raw.compactMode === 'boolean'
    ? raw.compactMode
    : raw.cards === 'compact' || raw.hero === false || raw.images === false;
  const hideMedia = typeof raw.hideMedia === 'boolean' ? raw.hideMedia : DEFAULT_PREFERENCES.hideMedia;
  const autoOfflinePreload = typeof raw.autoOfflinePreload === 'boolean' ? raw.autoOfflinePreload : DEFAULT_PREFERENCES.autoOfflinePreload;
  const mutedSourceIds = sanitizeStringArray(raw.mutedSourceIds, 200, 300);

  return {
    language: resolvedLang,
    ...(region && { region }),
    ...(contentLanguages && { contentLanguages }),
    preferredFormats,
    compactMode,
    hideMedia,
    autoOfflinePreload,
    mutedSourceIds,
    textScale: textScale.has(String(raw.textScale)) ? (raw.textScale as AppPreferences['textScale']) : DEFAULT_PREFERENCES.textScale,
    motion: motion.has(String(raw.motion)) ? (raw.motion as AppPreferences['motion']) : DEFAULT_PREFERENCES.motion,
    ...(typeof raw.haptics === 'boolean' && { haptics: raw.haptics }),
    home: resolveHomeTab(raw.home),
    retention: resolveRetention(raw.retention),
    topics: sanitizeStringArray(raw.topics, 40, 20).filter((t): t is NewsCategory =>
      VALID_CATEGORIES.has(t as Exclude<NewsCategory, 'Alle' | 'Für dich'>),
    ),
    fullTextSourceIds: sanitizeStringArray(raw.fullTextSourceIds, 300, 500),
    ...(Array.isArray(raw.fullTextDisabledSourceIds) && {
      fullTextDisabledSourceIds: sanitizeStringArray(raw.fullTextDisabledSourceIds, 300, 500),
    }),
  };
}

function sanitizeHighlights(raw: unknown): ArticleHighlight[] {
  if (!Array.isArray(raw)) return [];
  const result: ArticleHighlight[] = [];
  for (const item of raw) {
    if (
      !isObject(item) ||
      typeof item.id !== 'string' ||
      typeof item.articleId !== 'string' ||
      typeof item.articleTitle !== 'string' ||
      typeof item.articleLink !== 'string' ||
      typeof item.sourceName !== 'string' ||
      typeof item.quote !== 'string' ||
      typeof item.createdAt !== 'string' ||
      !isHttpUrl(item.articleLink)
    ) {
      continue;
    }
    result.push({
      id: item.id,
      articleId: item.articleId,
      articleTitle: item.articleTitle,
      articleLink: item.articleLink,
      sourceName: item.sourceName,
      quote: item.quote,
      ...(typeof item.note === 'string' && item.note && { note: item.note }),
      createdAt: item.createdAt,
    });
    if (result.length >= 1000) break;
  }
  return result;
}

function sanitizeMutedKeywords(raw: unknown): MutedKeywordRule[] {
  if (!Array.isArray(raw)) return [];
  const result: MutedKeywordRule[] = [];
  for (const item of raw) {
    if (
      !isObject(item) ||
      typeof item.id !== 'string' ||
      typeof item.keyword !== 'string' ||
      typeof item.createdAt !== 'number' ||
      !Number.isFinite(item.createdAt)
    ) {
      continue;
    }
    result.push({
      id: item.id,
      keyword: item.keyword,
      createdAt: item.createdAt,
      ...(typeof item.expiresAt === 'number' && Number.isFinite(item.expiresAt) && { expiresAt: item.expiresAt }),
    });
    if (result.length >= 500) break;
  }
  return result;
}

function sanitizeReadingProgress(raw: unknown): Record<string, ReadingProgressEntry> {
  if (!isObject(raw)) return {};
  const result: Record<string, ReadingProgressEntry> = {};
  for (const [key, entry] of Object.entries(raw)) {
    if (
      !isObject(entry) ||
      typeof entry.articleId !== 'string' ||
      typeof entry.ratio !== 'number' ||
      !Number.isFinite(entry.ratio) ||
      typeof entry.updatedAt !== 'number' ||
      !Number.isFinite(entry.updatedAt)
    ) {
      continue;
    }
    result[key] = {
      articleId: entry.articleId,
      ratio: Math.min(1, Math.max(0, entry.ratio)),
      updatedAt: entry.updatedAt,
    };
  }
  return result;
}

function sanitizeAudioPositions(raw: unknown): Record<string, AudioPositionEntry> {
  if (!isObject(raw)) return {};
  const result: Record<string, AudioPositionEntry> = {};
  for (const [key, entry] of Object.entries(raw)) {
    if (
      !isObject(entry) ||
      typeof entry.url !== 'string' ||
      !isHttpUrl(entry.url) ||
      typeof entry.seconds !== 'number' ||
      !Number.isFinite(entry.seconds) ||
      typeof entry.duration !== 'number' ||
      !Number.isFinite(entry.duration) ||
      typeof entry.updatedAt !== 'number' ||
      !Number.isFinite(entry.updatedAt)
    ) {
      continue;
    }
    result[key] = {
      url: entry.url,
      seconds: Math.max(0, entry.seconds),
      duration: Math.max(0, entry.duration),
      updatedAt: entry.updatedAt,
    };
  }
  return result;
}

export function createDeviceBackup(
  sources: NewsSource[],
  profile: PersonalizationProfile,
  saved: Record<string, NewsArticle>,
  extras: DeviceBackupExtras = {},
): string {
  const subscribed = sources.filter(source => source.subscribed);
  const customSources = subscribed.filter(source => source.isCustom).map(source => ({
    id: source.id,
    name: source.name,
    url: source.url,
    format: source.format,
    category: source.category,
    description: source.description,
    language: source.language,
    ...(source.region ? { region: source.region } : {}),
    ...(source.tags?.length ? { tags: source.tags } : {}),
    accentColor: source.accentColor,
    shortCode: source.shortCode,
  }));

  const bookmarkedSet = new Set(profile.bookmarkedIds);
  const bookmarks = Object.values(saved)
    .filter(article => bookmarkedSet.has(article.id))
    .map((article): NewsArticle => {
      // Omit raw contentHtml to keep backups compact; preserve full structured reader data
      const { contentHtml: _omit, ...snapshot } = article;
      return snapshot;
    });

  const payload = {
    version: 2,
    sources: exportOpml(subscribed),
    customSources,
    reactions: Object.fromEntries(reactionKeys.map(key => [key, profile[key]])),
    profile: {
      likedIds: profile.likedIds,
      dislikedIds: profile.dislikedIds,
      bookmarkedIds: profile.bookmarkedIds,
      readIds: profile.readIds,
      topicWeights: profile.topicWeights,
      sourceWeights: profile.sourceWeights,
      keywordWeights: profile.keywordWeights,
      readingSecondsByTopic: profile.readingSecondsByTopic,
      readingSecondsBySource: profile.readingSecondsBySource,
      totalReadingSeconds: profile.totalReadingSeconds,
      formatWeights: profile.formatWeights ?? {},
      regionWeights: profile.regionWeights ?? {},
      sourceLastOpenedAt: profile.sourceLastOpenedAt ?? {},
      sourceFirstSeenAt: profile.sourceFirstSeenAt ?? {},
      dismissedUnsubscribeIds: profile.dismissedUnsubscribeIds ?? [],
      ...(profile.weightsUpdatedAt !== undefined && { weightsUpdatedAt: profile.weightsUpdatedAt }),
    },
    bookmarks,
    highlights: extras.highlights ?? [],
    readingQueueIds: extras.readingQueueIds ?? [],
    mutedKeywords: extras.mutedKeywords ?? [],
    trackedKeywords: extras.trackedKeywords ?? [],
    ...(extras.preferences && { preferences: sanitizePreferences(extras.preferences) }),
    radioFavorites: extras.radioFavorites ?? [],
    readingProgress: extras.readingProgress ?? {},
    audioPositions: extras.audioPositions ?? {},
    ...(extras.smartFeeds?.length ? { smartFeeds: extras.smartFeeds } : {}),
    ...(extras.bookmarkCollections ? { bookmarkCollections: extras.bookmarkCollections } : {}),
  };

  return JSON.stringify(payload, null, 2);
}

export function parseDeviceBackup(text: string): ParsedDeviceBackup {
  if (text.length > LIMIT_BYTES) throw new Error('Sicherung ist größer als 5 MB.');
  const data: unknown = JSON.parse(text);
  if (
    !isObject(data) ||
    (data.version !== 1 && data.version !== 2) ||
    typeof data.sources !== 'string' ||
    !isObject(data.reactions) ||
    !Array.isArray(data.bookmarks)
  ) {
    throw new Error('Unbekanntes Sicherungsformat.');
  }

  const reactions = {} as Reactions;
  for (const key of reactionKeys) {
    const list = data.reactions[key];
    if (!Array.isArray(list) || !list.every(id => typeof id === 'string' && id.length <= 1000)) {
      throw new Error('Ungültige Reaktionen.');
    }
    reactions[key] = [...new Set(list)];
  }

  const bookmarks = data.bookmarks.map(sanitizeBookmark);
  const opmlSources = importOpml(data.sources);
  const customMetaByUrl = new Map(sanitizeCustomSourceMeta(data.customSources).map(s => [s.url, s]));
  const sources = opmlSources.map(source => customMetaByUrl.get(source.url) ?? source);

  const rawProfile = isObject(data.profile) ? data.profile : {};
  const baseProfile = createDefaultProfile();
  const profile: PersonalizationProfile = {
    ...baseProfile,
    likedIds: sanitizeStringArray(rawProfile.likedIds ?? reactions.likedIds).length
      ? sanitizeStringArray(rawProfile.likedIds ?? reactions.likedIds)
      : reactions.likedIds,
    dislikedIds: sanitizeStringArray(rawProfile.dislikedIds ?? reactions.dislikedIds).length
      ? sanitizeStringArray(rawProfile.dislikedIds ?? reactions.dislikedIds)
      : reactions.dislikedIds,
    bookmarkedIds: sanitizeStringArray(rawProfile.bookmarkedIds ?? reactions.bookmarkedIds).length
      ? sanitizeStringArray(rawProfile.bookmarkedIds ?? reactions.bookmarkedIds)
      : reactions.bookmarkedIds,
    readIds: sanitizeStringArray(rawProfile.readIds),
    topicWeights: sanitizeNumberMap(rawProfile.topicWeights),
    sourceWeights: sanitizeNumberMap(rawProfile.sourceWeights),
    keywordWeights: sanitizeNumberMap(rawProfile.keywordWeights),
    readingSecondsByTopic: sanitizeNumberMap(rawProfile.readingSecondsByTopic),
    readingSecondsBySource: sanitizeNumberMap(rawProfile.readingSecondsBySource),
    totalReadingSeconds: typeof rawProfile.totalReadingSeconds === 'number' && Number.isFinite(rawProfile.totalReadingSeconds)
      ? Math.max(0, rawProfile.totalReadingSeconds)
      : 0,
    formatWeights: sanitizeNumberMap(rawProfile.formatWeights),
    regionWeights: sanitizeNumberMap(rawProfile.regionWeights),
    sourceLastOpenedAt: sanitizeNumberMap(rawProfile.sourceLastOpenedAt),
    sourceFirstSeenAt: sanitizeNumberMap(rawProfile.sourceFirstSeenAt),
    dismissedUnsubscribeIds: sanitizeStringArray(rawProfile.dismissedUnsubscribeIds, 200, 300),
    ...(typeof rawProfile.weightsUpdatedAt === 'number' && Number.isFinite(rawProfile.weightsUpdatedAt) && {
      weightsUpdatedAt: rawProfile.weightsUpdatedAt,
    }),
  };

  return {
    version: data.version,
    sources,
    reactions,
    profile,
    bookmarks,
    highlights: sanitizeHighlights(data.highlights),
    readingQueueIds: sanitizeStringArray(data.readingQueueIds),
    mutedKeywords: sanitizeMutedKeywords(data.mutedKeywords),
    trackedKeywords: sanitizeStringArray(data.trackedKeywords, 200, 300),
    preferences: sanitizePreferences(data.preferences),
    radioFavorites: sanitizeStringArray(data.radioFavorites, 200, 200),
    readingProgress: sanitizeReadingProgress(data.readingProgress),
    audioPositions: sanitizeAudioPositions(data.audioPositions),
    smartFeeds: sanitizeSmartFeeds(data.smartFeeds),
    ...(data.bookmarkCollections ? { bookmarkCollections: sanitizeBookmarkCollections(data.bookmarkCollections) } : {}),
  };
}
