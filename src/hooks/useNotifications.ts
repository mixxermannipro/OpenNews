import { Capacitor } from '@capacitor/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { pushSources } from '../lib/catalog';
import { useI18n } from '../lib/i18n';
import type { MutedKeywordRule } from '../lib/keywordFilter';
import { articleIdentity } from '../lib/newsFeed';
import type { NewsArticle, NewsSource, NotificationSettings } from '../types/news';
import { useLocalStorage } from './useLocalStorage';

export function useNotifications({
  activeSources,
  activeMutedRules,
  feedHasLoaded,
  initialArticleIds,
  showAlert,
  pushMonitorEnabled = true,
}: {
  activeSources: NewsSource[];
  activeMutedRules: MutedKeywordRule[];
  feedHasLoaded: React.MutableRefObject<boolean>;
  initialArticleIds: React.MutableRefObject<Set<string>>;
  showAlert: (title: string, source: string) => void;
  pushMonitorEnabled?: boolean;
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
    if (Capacitor.getPlatform() !== 'android') return;
    const effectiveSettings = pushMonitorEnabled ? settings : { ...settings, enabled: false };
    const version = ++pushSyncVersion.current;
    try {
      const { NewsPush } = await import('../lib/newsPush');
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
        ...effectiveSettings,
        sources: pushSourceIds,
        feeds,
        mutedKeywords,
      });
      if (!effectiveSettings.enabled || version !== pushSyncVersion.current) {
        if (!pushMonitorEnabled) setPushStatus('');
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
  }, [activeMutedRules, activeSources, pushMonitorEnabled, pushSourceIds, t]);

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
    if (!pushMonitorEnabled) return;
    const firstLoad = !feedHasLoaded.current;
    const now = new Date();
    const time = now.toTimeString().slice(0, 5);
    const from = notifications.from ?? '00:00';
    const until = notifications.until ?? '23:59';
    const withinWindow = from <= until ? time >= from && time <= until : time >= from || time <= until;
    let candidate: NewsArticle | undefined;
    for (const article of articles) {
      const identity = articleIdentity(article);
      if (announcedArticles.current.has(identity) || initialArticleIds.current.has(identity)) continue;
      announcedArticles.current.add(identity);
      if (announcedArticles.current.size > 500) {
        const oldest = announcedArticles.current.values().next().value;
        if (oldest !== undefined) announcedArticles.current.delete(oldest);
      }
      const age = now.getTime() - Date.parse(article.publishedAt);
      if (
        !candidate
        && age >= 0
        && age <= 2 * 60 * 60_000
        && (notifications.breakingOnly
          ? article.isBreaking
          : !notifications.topics.length || notifications.topics.includes(article.category))
      ) {
        candidate = article;
      }
    }
    if (!firstLoad && notifications.enabled && withinWindow && candidate) {
      if (document.visibilityState === 'visible') {
        showAlert(candidate.title, candidate.sourceName);
      } else if (
        Capacitor.getPlatform() === 'web'
        && 'Notification' in window
        && Notification.permission === 'granted'
      ) {
        const tag = articleIdentity(candidate);
        void navigator.serviceWorker?.ready
          ?.then(reg => reg.showNotification(candidate.title, {
            body: candidate.sourceName,
            icon: '/pwa-192x192.png',
            tag,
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
  }, [feedHasLoaded, initialArticleIds, notifications, pushMonitorEnabled, showAlert]);

  const handleNotificationSettings = useCallback(async (next: NotificationSettings) => {
    if (Capacitor.getPlatform() === 'android' && next.enabled && !notifications.enabled) {
      setRequestingPushPermission(true);
      setPushStatus('');
      try {
        const { NewsPush } = await import('../lib/newsPush');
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
          setPushStatus(t('notifBrowserBlocked'));
        } else if (perm === 'granted') {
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
      void import('../lib/newsPush')
        .then(({ NewsPush }) => NewsPush.test())
        .catch(() => showAlert(t('notifAndroidBlockedAlert'), 'OpenNews · Test'));
    } else {
      showAlert(t('notifActiveAlert'), 'OpenNews · Test');
      if ('Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification('OpenNews · Test', { body: t('notifBrowserEnabled'), tag: 'opennews-test' });
        } catch {
          // Ignore Notification constructor errors in headless environments
        }
      }
    }
  }, [showAlert, t]);

  return {
    notifications,
    pushStatus,
    pushPermissionDenied,
    requestingPushPermission,
    checkForAlert,
    handleNotificationSettings,
    handleSendTestNotification,
  };
}
