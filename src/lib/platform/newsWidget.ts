import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { NativeFeedSource, NewsArticle, ThemeMode } from '../../types/news';

type WidgetArticle = NewsArticle & { widgetSaved?: boolean };

export type WidgetFeedSource = NativeFeedSource;

export interface WidgetSnapshot {
  today: WidgetArticle[];
  personal: WidgetArticle[];
  latest: WidgetArticle[];
  language?: string;
  theme?: ThemeMode;
  feeds?: WidgetFeedSource[];
  mutedKeywords?: string[];
}

export interface WidgetLaunch {
  article?: NewsArticle;
  refresh?: boolean;
  discover?: boolean;
  save?: boolean;
  section?: string;
}

export const NewsWidget = registerPlugin<{
  update(options: WidgetSnapshot): Promise<void>;
  getLaunchArticle(): Promise<WidgetLaunch>;
  addListener(event: 'openStory', listener: (event: WidgetLaunch) => void): Promise<PluginListenerHandle>;
}>('NewsWidget');
