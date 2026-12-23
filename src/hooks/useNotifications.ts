import { Capacitor } from '@capacitor/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { pushSources } from '../lib/feeds/catalog';
import { useI18n } from '../lib/i18n/i18n';
import type { MutedKeywordRule } from '../lib/search/keywordFilter';
import { articleIdentity } from '../lib/feeds/newsFeed';
import {
  buildWebBreakingSyncPayload,
  findBreakingAlertCandidates,
  isWithinAlertWindow,
  syncWebBreakingAlertsToServiceWorker,
} from '../lib/platform/webBreakingAlerts';
import type { NewsArticle, NewsSource, NotificationSettings } from '../types/news';
import { useLocalStorage } from './useLocalStorage';

/** BASE_URL-prefixed notification icon (Vite guarantees a trailing slash). */
export function notificationIconUrl(): string {
  return `${import.meta.env.BASE_URL}pwa-192x192.png`;
}

/** BASE_URL-prefixed click target for a breaking-alert notification. */
export function notificationArticleUrl(link?: string): string {
  const base = import.meta.env.BASE_URL;
  return link ? `${base}?openArticle=${encodeURIComponent(link)}` : base;
}

export function useNotifications({
  activeSources,
  activeMutedRules,
  feedHasLoaded,
  initialArticleIds,
  showAlert,
}: {
  activeSources: NewsSource[];
  activeMutedRules: MutedKeywordRule[];
  feedHasLoaded: React.MutableRefObject<boolean>;
  initialArticleIds: React.MutableRefObject<Set<string>>;
  showAlert: (title: string, source: string) => void;
}) {
  const { t } = useI18n();
  const [notifications, setNotifications] = useLocalStorage<NotificationSettings>('opennews_notifications', {
    enabled: false,
    breakingOnly: false,
    topics: [],
  });
  const pushSyncVersion = useRef(0);
  const [pushStatus, setPushStatus] = useState('');
  const [pushPermissionDenied, setPushPermissionDenied] = useState(false);
  const [requestingPushPermission, setRequestingPushPermission] = useState(false);
  const announcedArticles = useRef(new Set<string>());

  const pushSourceIds = useMemo(
    () => activeSources
      .filter(source => pushSources.some(candidate => candidate.id === source.id && candidate.url === source.url))
      .map(source => source.id),
    [activeSources],
  );

  const configurePush = useCallback(async (settings: NotificationSettings) => {
    const version = ++pushSyncVersion.current;
    if (Capacitor.getPlatform() !== 'android') {
      const mutedKeywords = activeMutedRules.map(rule => rule.keyword);
      const seenIds = [...initialArticleIds.current, ...announcedArticles.current];
      const payload = buildWebBreakingSyncPayload(settings, activeSources, mutedKeywords, seenIds);
      const capability = await syncWebBreakingAlertsToServiceWorker(payload);
      if (version !== pushSyncVersion.current) return;
      if (!settings.enabled) {
        setPushPermissionDenied(false);
        setPushStatus('');
        return;
      }
      if (capability === 'permission-denied' || (typeof Notification !== 'undefined' && Notification.permission === 'denied')) {
        setPushPermissionDenied(true);
        setPushStatus(t('notifBrowserBlocked'));
        return;
      }
      setPushPermissionDenied(false);
      if (!activeSources.some(source => source.format !== 'podcast')) {
        setPushStatus(t('notifNeedSource'));
        return;
      }
      const mins = settings.intervalMinutes ?? 30;
      setPushStatus(
        capability === 'periodic-sync'
          ? t('notifWebPeriodicActive', { mins })
          : t('notifWebOpenTabOnly'),
      );
      return;
    }

    try {
      const { NewsPush } = await import('../lib/platform/newsPush');
      const feeds = activeSources
        .filter(source => source.format !== 'podcast')
        .slice(0, 25)
        .map(source => ({
          id: source.id,
          name: source.name,
          url: source.url,
          category: source.category,
          accentColor: source.accentColor,
          shortCode: source.shortCode,
        }));
      const mutedKeywords = activeMutedRules.map(rule => rule.keyword);
      const { status, mode } = await NewsPush.configure({
        ...settings,
        sources: pushSourceIds,
        feeds,
        mutedKeywords,
      });
      if (!settings.enabled || version !== pushSyncVersion.current) {
        return;
      }
      setPushPermissionDenied(status === 'denied');
      setPushStatus(
        status === 'unconfigured'
          ? t('notifUnconfigured')
          : status === 'denied'
            ? t('briefingPermissionHint')
            : settings.enabled && !feeds.length
              ? t('notifNeedSource')
              : settings.enabled && mode === 'local'
                ? t('notifLocalActive', { mins: settings.intervalMinutes ?? 30 })
                : settings.enabled
                  ? t('notifPushActive')
                  : '',
      );
    } catch {
      if (settings.enabled && version === pushSyncVersion.current) {
        setPushStatus(t('notifConnectError'));
      }
    }
  }, [activeMutedRules, activeSources, pushSourceIds, t]);

  useEffect(() => {
    const sync = () => { if (!document.hidden) void configurePush(notifications); };
    sync();
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('online', sync);
    return () => {
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('online', sync);
    };
  }, [configurePush, notifications]);

  const checkForAlert = useCallback((articles: NewsArticle[]) => {
    const firstLoad = !feedHasLoaded.current;
    const now = new Date();
    const seenBefore = new Set<string>([
      ...announcedArticles.current,
      ...initialArticleIds.current,
    ]);
    const candidates = findBreakingAlertCandidates(articles, notifications, seenBefore, {
      nowMs: now.getTime(),
      mutedKeywords: activeMutedRules.map(rule => rule.keyword),
    });
    for (const article of articles) {
      const identity = articleIdentity(article);
      if (announcedArticles.current.has(identity) || initialArticleIds.current.has(identity)) continue;
      announcedArticles.current.add(identity);
      if (announcedArticles.current.size > 500) {
        const oldest = announcedArticles.current.values().next().value;
        if (oldest !== undefined) announcedArticles.current.delete(oldest);
      }
    }
    const candidate = candidates[0];
    if (!firstLoad && notifications.enabled && isWithinAlertWindow(now, notifications.from ?? '00:00', notifications.until ?? '23:59') && candidate) {
      if (document.visibilityState === 'visible') {
        showAlert(candidate.title, candidate.sourceName);
      } else if (
        Capacitor.getPlatform() === 'web'
        && 'Notification' in window
        && Notification.permission === 'granted'
      ) {
        const tag = articleIdentity(candidate);
        const articleUrl = notificationArticleUrl(candidate.link);
        void navigator.serviceWorker?.ready
          ?.then(reg => reg.showNotification(candidate.title, {
            body: candidate.sourceName,
            icon: notificationIconUrl(),
            tag,
            data: { articleLink: candidate.link, url: articleUrl },
          }))
          .catch(() => {
            try {
              new Notification(candidate.title, { body: candidate.sourceName, tag });
            } catch {
              // Ignore restricted notification contexts
            }
          });
      }
    }
  }, [activeMutedRules, feedHasLoaded, initialArticleIds, notifications, showAlert]);

  const handleNotificationSettings = useCallback(async (next: NotificationSettings) => {
    if (Capacitor.getPlatform() === 'android' && next.enabled && !notifications.enabled) {
      setRequestingPushPermission(true);
      setPushStatus('');
      try {
        const { NewsPush } = await import('../lib/platform/newsPush');
        const { allowed } = await NewsPush.requestAccess();
        setPushPermissionDenied(!allowed);
        if (!allowed) {
          setPushStatus(t('briefingPermissionHint'));
          return;
        }
      } catch {
        setPushStatus(t('notifAndroidRequestError'));
        return;
      } finally {
        setRequestingPushPermission(false);
      }
    } else if (
      Capacitor.getPlatform() !== 'android'
      && next.enabled
      && !notifications.enabled
      && 'Notification' in window
      && Notification.permission === 'default'
    ) {
      setRequestingPushPermission(true);
      try {
        const perm = await Notification.requestPermission();
        if (perm === 'denied') {
          setPushPermissionDenied(true);
          setPushStatus(t('notifBrowserBlocked'));
          return;
        } else if (perm === 'granted') {
          setPushPermissionDenied(false);
          setPushStatus(t('notifBrowserEnabled'));
        }
      } catch {
        // Ignore restricted Notification.requestPermission contexts
      } finally {
        setRequestingPushPermission(false);
      }
    }
    if (!next.enabled) {
      pushSyncVersion.current++;
      setPushPermissionDenied(false);
      setPushStatus('');
    }
    setNotifications(next);
  }, [notifications.enabled, setNotifications, t]);

  const handleSendTestNotification = useCallback(() => {
    if (Capacitor.getPlatform() === 'android') {
      void import('../lib/platform/newsPush')
        .then(({ NewsPush }) => NewsPush.test())
        .catch(() => showAlert(t('notifAndroidBlockedAlert'), 'OpenNews · Test'));
    } else {
      showAlert(t('notifActiveAlert'), 'OpenNews · Test');
      if ('Notification' in window && Notification.permission === 'granted') {
        void navigator.serviceWorker?.ready
          ?.then(reg => reg.showNotification('OpenNews · Test', {
            body: t('notifBrowserEnabled'),
            icon: notificationIconUrl(),
            tag: 'opennews-test',
            data: { url: import.meta.env.BASE_URL },
          }))
          .catch(() => {
            try {
              new Notification('OpenNews · Test', { body: t('notifBrowserEnabled'), tag: 'opennews-test' });
            } catch {
              // Ignore Notification constructor errors in headless environments
            }
          });
      }
    }
  }, [showAlert, t]);

  return {
    notifications,
    setNotifications,
    pushStatus,
    pushPermissionDenied,
    requestingPushPermission,
    checkForAlert,
    handleNotificationSettings,
    handleSendTestNotification,
  };
}
