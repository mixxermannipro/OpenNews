export type AppLanguage = 'de' | 'en' | 'fr' | 'es' | 'it' | 'pt';
export type AppTab = 'home' | 'discover' | 'saved' | 'media' | 'settings' | 'profile';
export type ReaderFontFamily = 'sans' | 'serif';
export type ThemeMode = 'dark' | 'light' | 'system';

export interface NotificationSettings {
  enabled: boolean;
  breakingOnly: boolean;
  topics: string[];
  from?: string;
  until?: string;
  intervalMinutes?: 15 | 30 | 60;
}
