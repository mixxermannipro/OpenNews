import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { NativeFeedSource, NewsArticle, NotificationSettings } from '../../types/news';

export type NotificationFeedSource = NativeFeedSource;

export interface NotificationLaunchEvent {
  article?: Partial<NewsArticle>;
  pendingSaves?: Array<Partial<NewsArticle>>;
}

export const NewsPush = registerPlugin<{
  configure(
    options: NotificationSettings & {
      sources: string[];
      feeds?: NotificationFeedSource[];
      mutedKeywords?: string[];
    },
  ): Promise<{
    status: 'ready' | 'denied' | 'unconfigured';
    mode?: 'local' | 'fcm+local';
    lastCheckedAt?: number;
  }>;
  checkAccess(): Promise<{ allowed: boolean }>;
  requestAccess(): Promise<{ allowed: boolean }>;
  openSettings(): Promise<void>;
  getLaunchNotification(): Promise<NotificationLaunchEvent>;
  addListener(
    event: 'openNotification',
    listener: (data: NotificationLaunchEvent) => void,
  ): Promise<PluginListenerHandle>;
  test(): Promise<void>;
}>('NewsPush');
