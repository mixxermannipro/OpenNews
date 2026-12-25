import { DEFAULT_PREFERENCES, resolveHomeTab, resolveRetention, type AppPreferences } from './preferences';
import { resolveContentLanguages, resolvePreferredFormats, resolveUserRegion } from '../i18n/regionFormat';
import type {
  AIProviderConfig,
  AppLanguage,
  FeedFormat,
  MediaAttachment,
  NewsArticle,
  NewsCategory,
  NewsSource,
  NotificationSettings,
  ReaderFontFamily,
  ThemeMode,
  TTSProviderConfig,
} from '../../types/news';
import type { MutedKeywordRule } from '../search/keywordFilter';
import type { ArticleHighlight, AudioPositionEntry, ReadingProgressEntry } from '../reader/readerExtras';
import type { AndroidAutoSettings } from '../audio/androidAuto';
import type { DailyBriefingSettings } from '../audio/dailyBriefing';

export interface ReaderBackupSettings {
  fontFamily: ReaderFontFamily;
  newspaperMode: boolean;
}

export type AiBackupSettings = Omit<AIProviderConfig, 'apiKey'>;
export type TtsBackupSettings = Omit<TTSProviderConfig, 'apiKey'>;

const VALID_CATEGORIES = new Set<Exclude<NewsCategory, 'Alle' | 'Für dich'>>([
  'Politik', 'Wirtschaft', 'Technologie', 'Wissenschaft', 'Europa', 'Gesellschaft', 'Kultur', 'Sport',
]);
const VALID_LANGUAGES = new Set<AppLanguage>(['de', 'en', 'fr', 'es', 'it', 'pt']);
const VALID_FORMATS = new Set<FeedFormat>(['rss', 'atom', 'json', 'opendata', 'podcast']);
const VALID_AI_PROVIDERS = new Set(['google', 'openai', 'anthropic', 'mistral', 'custom', 'device']);
const VALID_TTS_PROVIDERS = new Set(['system', 'google', 'openai', 'elevenlabs', 'custom']);
const VALID_SUMMARY_STYLES = new Set(['highlights', 'five-w', 'plain', 'english']);
const VALID_AUDIO_SPEEDS = [0.85, 1, 1.25, 1.5, 1.75, 2];

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function isSafeKey(key: string): boolean {
  return key.length > 0 && !UNSAFE_KEYS.has(key);
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function sanitizeStringArray(value: unknown, maxLen = 1000, maxItems = 2000): string[] {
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

export function sanitizeNumberMap(value: unknown, maxEntries = 2000): Record<string, number> {
  if (!isPlainObject(value)) return {};
  const result: Record<string, number> = {};
  let count = 0;
  for (const [k, v] of Object.entries(value)) {
    if (!isSafeKey(k) || k.length > 200 || typeof v !== 'number' || !Number.isFinite(v)) continue;
    result[k] = v;
    count++;
    if (count >= maxEntries) break;
  }
  return result;
}

export function sanitizeBookmark(item: unknown): NewsArticle {
  if (!isPlainObject(item) || typeof item.id !== 'string' || typeof item.link !== 'string' || typeof item.title !== 'string' || typeof item.sourceName !== 'string' || !isHttpUrl(item.link)) {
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
          isPlainObject(m) &&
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

  const transcript = isPlainObject(item.transcript) &&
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

export function sanitizeCustomSourceMeta(raw: unknown): NewsSource[] {
  if (!Array.isArray(raw)) return [];
  const list: NewsSource[] = [];
  for (const item of raw) {
    if (!isPlainObject(item) || typeof item.url !== 'string' || !isHttpUrl(item.url) || typeof item.name !== 'string') continue;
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

export function sanitizePreferences(raw: unknown): AppPreferences | undefined {
  if (!isPlainObject(raw)) return undefined;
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
  const hidePaywalled = typeof raw.hidePaywalled === 'boolean' ? raw.hidePaywalled : DEFAULT_PREFERENCES.hidePaywalled;
  const autoOfflinePreload = typeof raw.autoOfflinePreload === 'boolean' ? raw.autoOfflinePreload : DEFAULT_PREFERENCES.autoOfflinePreload;
  const mutedSourceIds = sanitizeStringArray(raw.mutedSourceIds, 200, 300);

  return {
    language: resolvedLang,
    ...(region && { region }),
    ...(contentLanguages && { contentLanguages }),
    preferredFormats,
    compactMode,
    hideMedia,
    hidePaywalled,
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

export function sanitizeHighlights(raw: unknown): ArticleHighlight[] {
  if (!Array.isArray(raw)) return [];
  const result: ArticleHighlight[] = [];
  for (const item of raw) {
    if (
      !isPlainObject(item) ||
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

export function sanitizeMutedKeywords(raw: unknown): MutedKeywordRule[] {
  if (!Array.isArray(raw)) return [];
  const result: MutedKeywordRule[] = [];
  for (const item of raw) {
    if (
      !isPlainObject(item) ||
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

export function sanitizeReadingProgress(raw: unknown, maxEntries = 2000): Record<string, ReadingProgressEntry> {
  if (!isPlainObject(raw)) return {};
  const result: Record<string, ReadingProgressEntry> = {};
  let count = 0;
  for (const [key, entry] of Object.entries(raw)) {
    if (
      !isSafeKey(key) || key.length > 300 ||
      !isPlainObject(entry) ||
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
    count++;
    if (count >= maxEntries) break;
  }
  return result;
}

export function sanitizeAudioPositions(raw: unknown, maxEntries = 2000): Record<string, AudioPositionEntry> {
  if (!isPlainObject(raw)) return {};
  const result: Record<string, AudioPositionEntry> = {};
  let count = 0;
  for (const [key, entry] of Object.entries(raw)) {
    if (
      !isSafeKey(key) || key.length > 500 ||
      !isPlainObject(entry) ||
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
    count++;
    if (count >= maxEntries) break;
  }
  return result;
}

export function sanitizeReaderSettings(raw: unknown): ReaderBackupSettings | undefined {
  if (!isPlainObject(raw)) return undefined;
  return {
    fontFamily: raw.fontFamily === 'serif' ? 'serif' : 'sans',
    newspaperMode: raw.newspaperMode === true,
  };
}

export function sanitizeNotifications(raw: unknown): NotificationSettings | undefined {
  if (!isPlainObject(raw)) return undefined;
  const timeValue = (value: unknown): string | undefined =>
    typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : undefined;
  const interval = raw.intervalMinutes;
  return {
    enabled: raw.enabled === true,
    breakingOnly: raw.breakingOnly === true,
    topics: sanitizeStringArray(raw.topics, 40, 20).filter((t): t is NewsCategory =>
      VALID_CATEGORIES.has(t as Exclude<NewsCategory, 'Alle' | 'Für dich'>)),
    ...(timeValue(raw.from) && { from: timeValue(raw.from) }),
    ...(timeValue(raw.until) && { until: timeValue(raw.until) }),
    ...(interval === 15 || interval === 30 || interval === 60 ? { intervalMinutes: interval } : {}),
  };
}

export function sanitizeBriefing(raw: unknown): DailyBriefingSettings | undefined {
  if (!isPlainObject(raw)) return undefined;
  return {
    enabled: raw.enabled === true,
    time: typeof raw.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(raw.time) ? raw.time : '07:30',
  };
}

export function sanitizeAndroidAuto(raw: unknown): AndroidAutoSettings | undefined {
  if (!isPlainObject(raw)) return undefined;
  return {
    mode: raw.mode === 'subscribed_only' ? 'subscribed_only' : 'all_audio',
    autoplayQueue: raw.autoplayQueue !== false,
    showLiveRadio: raw.showLiveRadio !== false,
    directFeedRefresh: raw.directFeedRefresh !== false,
    wifiPrebuffer: raw.wifiPrebuffer !== false,
  };
}

function sanitizeEndpoint(raw: unknown): string | undefined {
  return typeof raw === 'string' && raw.length <= 300 && isHttpsUrl(raw) ? raw : undefined;
}

/** API-Schlüssel werden bewusst nicht übernommen – auch nicht aus einer präparierten Datei. */
export function sanitizeAiSettings(raw: unknown): AiBackupSettings | undefined {
  if (!isPlainObject(raw)) return undefined;
  const provider = VALID_AI_PROVIDERS.has(String(raw.provider)) ? (raw.provider as AiBackupSettings['provider']) : 'google';
  const endpoint = sanitizeEndpoint(raw.customEndpoint);
  return {
    provider,
    model: typeof raw.model === 'string' && raw.model.trim() ? raw.model.slice(0, 120) : '',
    ...(endpoint && { customEndpoint: endpoint }),
    autoSummarize: raw.autoSummarize !== false,
    ...(typeof raw.summaryStyle === 'string' && VALID_SUMMARY_STYLES.has(raw.summaryStyle)
      ? { summaryStyle: raw.summaryStyle as NonNullable<AiBackupSettings['summaryStyle']> }
      : {}),
  };
}

function sanitizeTtsScenario(raw: unknown): TtsBackupSettings['scenarios'][keyof TtsBackupSettings['scenarios']] {
  if (!isPlainObject(raw)) return {};
  const speed = typeof raw.speed === 'number' && Number.isFinite(raw.speed) ? Math.min(3, Math.max(0.5, raw.speed)) : undefined;
  return {
    ...(typeof raw.model === 'string' && raw.model ? { model: raw.model.slice(0, 120) } : {}),
    ...(typeof raw.voice === 'string' && raw.voice ? { voice: raw.voice.slice(0, 80) } : {}),
    ...(speed !== undefined && { speed }),
    ...(typeof raw.stylePrompt === 'string' && raw.stylePrompt ? { stylePrompt: raw.stylePrompt.slice(0, 500) } : {}),
  };
}

export function sanitizeTtsSettings(raw: unknown): TtsBackupSettings | undefined {
  if (!isPlainObject(raw)) return undefined;
  const provider = VALID_TTS_PROVIDERS.has(String(raw.provider)) ? (raw.provider as TtsBackupSettings['provider']) : 'system';
  const scenarios = isPlainObject(raw.scenarios) ? raw.scenarios : {};
  const endpoint = sanitizeEndpoint(raw.customEndpoint);
  return {
    provider,
    model: typeof raw.model === 'string' && raw.model.trim() ? raw.model.slice(0, 120) : 'system',
    voice: typeof raw.voice === 'string' && raw.voice ? raw.voice.slice(0, 80) : 'default',
    ...(endpoint && { customEndpoint: endpoint }),
    scenarios: {
      article: sanitizeTtsScenario(scenarios.article),
      briefing: sanitizeTtsScenario(scenarios.briefing),
      focus: sanitizeTtsScenario(scenarios.focus),
    },
  };
}

export function sanitizeAudioSpeed(raw: unknown): number | undefined {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return undefined;
  return VALID_AUDIO_SPEEDS.includes(raw) ? raw : undefined;
}

export function sanitizeArticleList(raw: unknown, maxItems = 200): NewsArticle[] {
  if (!Array.isArray(raw)) return [];
  const result: NewsArticle[] = [];
  for (const item of raw.slice(0, maxItems)) {
    try {
      result.push(sanitizeBookmark(item));
    } catch {
      // Einzelne kaputte Einträge überspringen statt den ganzen Import abzubrechen
    }
  }
  return result;
}

export const VALID_THEME_MODES_SET = new Set<ThemeMode>(['dark', 'light', 'system']);
