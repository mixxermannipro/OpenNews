import type { NewsArticle, NewsCategory, NewsSource, NotificationSettings } from '../../types/news';
import { articleIdentity } from '../feeds/newsFeed';
import { foldSearchText } from '../search/textSearch';

export const WEB_BREAKING_SYNC_TAG = 'opennews-breaking-check';
export const WEB_BREAKING_MESSAGE_SYNC = 'OPENNEWS_SYNC_ALERTS';
export const WEB_BREAKING_MESSAGE_OPEN = 'OPENNEWS_OPEN_ARTICLE';

export type WebBackgroundAlertCapability =
  | 'periodic-sync'
  | 'open-tab-only'
  | 'permission-denied'
  | 'unsupported';

export interface WebBreakingSyncPayload {
  enabled: boolean;
  breakingOnly: boolean;
  topics: NewsCategory[];
  from: string;
  until: string;
  intervalMinutes: number;
  mutedKeywords: string[];
  seenIds: string[];
  feeds: Array<{
    id: string;
    name: string;
    url: string;
    category: NewsCategory;
    format: NewsSource['format'];
    language: NewsSource['language'];
    accentColor: string;
    shortCode: string;
  }>;
}

/**
 * Checks whether local time HH:MM falls within the user's notification window.
 * Supports overnight windows (e.g. from 22:00 until 07:00).
 */
export function isWithinAlertWindow(now: Date, from = '00:00', until = '23:59'): boolean {
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const time = `${hh}:${mm}`;
  return from <= until ? time >= from && time <= until : time >= from || time <= until;
}

/**
 * Evaluates which incoming articles should trigger a breaking/topic alert according
 * to the user's NotificationSettings (breakingOnly + topic selection + quiet hours + muted keywords).
 */
export function findBreakingAlertCandidates(
  articles: readonly NewsArticle[],
  settings: NotificationSettings,
  seenIds: ReadonlySet<string>,
  options: {
    nowMs?: number;
    maxAgeMs?: number;
    mutedKeywords?: readonly string[];
  } = {},
): NewsArticle[] {
  if (!settings.enabled) return [];
  const nowMs = options.nowMs ?? Date.now();
  const maxAgeMs = options.maxAgeMs ?? 2 * 60 * 60_000;
  if (!isWithinAlertWindow(new Date(nowMs), settings.from ?? '00:00', settings.until ?? '23:59')) {
    return [];
  }

  const muted = (options.mutedKeywords ?? [])
    .map(k => foldSearchText(k).trim())
    .filter(Boolean);
  const topicFilter = settings.topics.length > 0 ? new Set(settings.topics) : null;

  const matches: NewsArticle[] = [];
  for (const article of articles) {
    const id = articleIdentity(article);
    if (seenIds.has(id)) continue;

    const publishedMs = Date.parse(article.publishedAt);
    if (!Number.isFinite(publishedMs)) continue;
    const age = nowMs - publishedMs;
    if (age < -5 * 60_000 || age > maxAgeMs) continue;

    // Respect BOTH breakingOnly AND user-selected topics!
    if (settings.breakingOnly && !article.isBreaking) continue;
    if (topicFilter && !topicFilter.has(article.category)) continue;

    if (muted.length > 0) {
      const hay = foldSearchText(`${article.title} ${article.summary}`);
      if (muted.some(kw => hay.includes(kw))) continue;
    }

    matches.push(article);
  }

  matches.sort((a, b) => (Date.parse(b.publishedAt) || 0) - (Date.parse(a.publishedAt) || 0));
  return matches;
}

export function buildWebBreakingSyncPayload(
  settings: NotificationSettings,
  activeSources: readonly NewsSource[],
  mutedKeywords: readonly string[],
  seenIds: readonly string[],
): WebBreakingSyncPayload {
  return {
    enabled: settings.enabled,
    breakingOnly: settings.breakingOnly,
    topics: [...settings.topics] as NewsCategory[],
    from: settings.from ?? '00:00',
    until: settings.until ?? '23:59',
    intervalMinutes: settings.intervalMinutes ?? 30,
    mutedKeywords: mutedKeywords.slice(0, 60),
    seenIds: seenIds.slice(-300),
    feeds: activeSources
      .filter(source => source.format !== 'podcast')
      .slice(0, 20)
      .map(source => ({
        id: source.id,
        name: source.name,
        url: source.url,
        category: source.category,
        format: source.format,
        language: source.language,
        accentColor: source.accentColor,
        shortCode: source.shortCode,
      })),
  };
}

interface PeriodicSyncManagerLike {
  register(tag: string, options?: { minInterval: number }): Promise<void>;
  unregister(tag: string): Promise<void>;
}

/**
 * Syncs breaking-alert configuration to the active Service Worker and registers/unregisters
 * Periodic Background Sync (Chromium PWA) when available, returning honest capability status.
 */
export async function syncWebBreakingAlertsToServiceWorker(
  payload: WebBreakingSyncPayload,
): Promise<WebBackgroundAlertCapability> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'denied') {
    return 'permission-denied';
  }
  if (!('serviceWorker' in navigator)) {
    return 'open-tab-only';
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    const target = registration.active ?? navigator.serviceWorker.controller;
    target?.postMessage({ type: WEB_BREAKING_MESSAGE_SYNC, payload });

    const periodicSync = (registration as ServiceWorkerRegistration & { periodicSync?: PeriodicSyncManagerLike }).periodicSync;
    if (!periodicSync) {
      return 'open-tab-only';
    }

    if (!payload.enabled) {
      await periodicSync.unregister(WEB_BREAKING_SYNC_TAG).catch(() => {});
      return 'open-tab-only';
    }

    if ('permissions' in navigator && typeof navigator.permissions.query === 'function') {
      try {
        const perm = await navigator.permissions.query({
          name: 'periodic-background-sync' as PermissionName,
        });
        if (perm.state !== 'granted') {
          return 'open-tab-only';
        }
      } catch {
        // Some browsers throw on periodic-background-sync permission query
      }
    }

    const minInterval = Math.max(15, payload.intervalMinutes) * 60 * 1000;
    await periodicSync.register(WEB_BREAKING_SYNC_TAG, { minInterval });
    return 'periodic-sync';
  } catch {
    return 'open-tab-only';
  }
}
