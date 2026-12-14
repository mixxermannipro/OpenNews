import type { LanguageSetting } from '../i18n/i18n';
import type { AppLanguage, NewsCategory } from '../../types/news';
import { DEFAULT_FREE_FULL_TEXT_SOURCE_IDS } from '../api/publisherPolicy';
import { DEFAULT_CONTENT_FORMATS, type ContentFormat, type UserRegion } from '../i18n/regionFormat';

export const TOPICS = [
  'Politik', 'Wirtschaft', 'Technologie', 'Wissenschaft', 'Europa', 'Gesellschaft', 'Kultur', 'Sport',
] as const satisfies readonly NewsCategory[];

export const HOME_TABS = ['Heute', 'Für dich', 'Neueste'] as const;
export const HOME_TAB_LABELS = { Heute: 'Heute', 'Für dich': 'Für dich', Neueste: 'Neueste' } as const;
export type HomeTab = typeof HOME_TABS[number];
export type TextScale = 'small' | 'normal' | 'large';

export function resolveHomeTab(value: unknown): HomeTab {
  if (value === 'Für dich') return 'Für dich';
  if (value === 'Neueste' || value === 'Alle') return 'Neueste';
  return 'Heute';
}

export const RETENTION_KEYS = ['2', '4', '7', '14', '30', '90'] as const;
export type Retention = typeof RETENTION_KEYS[number];

export function resolveRetention(value: unknown): Retention {
  return typeof value === 'string' && (RETENTION_KEYS as readonly string[]).includes(value)
    ? value as Retention
    : DEFAULT_PREFERENCES.retention;
}

export interface AppPreferences {
  language: LanguageSetting;
  region?: UserRegion;
  contentLanguages?: AppLanguage[];
  preferredFormats?: ContentFormat[];
  compactMode: boolean;
  hideMedia?: boolean;
  hidePaywalled?: boolean;
  autoOfflinePreload?: boolean;
  mutedSourceIds?: string[];
  textScale: TextScale;
  motion: 'system' | 'reduced';
  haptics?: boolean;
  home: HomeTab;
  retention: Retention;
  topics: NewsCategory[];
  fullTextSourceIds?: string[];
  fullTextDisabledSourceIds?: string[];
}

export function resolveFullTextSourceIds(
  storedEnabled?: readonly string[],
  storedDisabled?: readonly string[],
): string[] {
  const disabled = new Set(storedDisabled ?? []);
  const merged = new Set<string>(storedEnabled ?? []);
  for (const id of DEFAULT_FREE_FULL_TEXT_SOURCE_IDS) {
    if (!disabled.has(id)) merged.add(id);
  }
  return [...merged];
}

export const DEFAULT_PREFERENCES: AppPreferences = {
  language: 'system',
  preferredFormats: [...DEFAULT_CONTENT_FORMATS],
  compactMode: false,
  hideMedia: false,
  hidePaywalled: false,
  autoOfflinePreload: false,
  mutedSourceIds: [],
  textScale: 'normal',
  motion: 'system',
  haptics: true,
  home: 'Heute',
  retention: '14',
  topics: [],
  fullTextSourceIds: [...DEFAULT_FREE_FULL_TEXT_SOURCE_IDS],
  fullTextDisabledSourceIds: [],
};
