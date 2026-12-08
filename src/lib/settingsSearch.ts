import type { TranslationKey } from './i18n';

export type SettingsGroupId =
  | 'content'
  | 'sources'
  | 'audio'
  | 'notifications'
  | 'appearance'
  | 'reader'
  | 'ai'
  | 'privacy'
  | 'about'
  | 'advanced';

export type SettingsRouteTarget =
  | { kind: 'profile'; page: 'content' | 'appearance' | 'reader' | 'privacy' | 'about' | 'topics' | 'language'; expandAdvanced?: boolean }
  | { kind: 'settings'; section: 'sources' | 'audio' | 'ai' | 'notifications' | 'formats'; expandAdvanced?: boolean }
  | { kind: 'advanced'; anchor?: 'recommended' | 'featureFlags' | 'formats' | 'diagnostics' };

export interface SettingsRegistryItem {
  id: string;
  group: SettingsGroupId;
  groupLabelKey: TranslationKey;
  titleKey: TranslationKey;
  descKey?: TranslationKey;
  target: SettingsRouteTarget;
  synonyms: readonly string[];
  advanced?: boolean;
  androidOnly?: boolean;
  webOnly?: boolean;
}

export interface SettingsSearchHit {
  item: SettingsRegistryItem;
  title: string;
  groupLabel: string;
  description?: string;
  score: number;
}

/**
 * Complete index of user-facing settings matching docs/product/settings-map.md.
 * Synonyms cover German, English, and key terms across FR/ES/IT/PT.
 */
export const SETTINGS_REGISTRY: readonly SettingsRegistryItem[] = [
  // Inhalte (Content, Country, Languages, Formats, Topics, Start view)
  {
    id: 'content-region-formats',
    group: 'content',
    groupLabelKey: 'settingsGroupContent',
    titleKey: 'settingsRegionFormats',
    descKey: 'settingsRegionFormatsDesc',
    target: { kind: 'profile', page: 'content' },
    synonyms: ['land', 'region', 'country', 'pays', 'pais', 'paese', 'sprache', 'sprachen', 'language', 'languages', 'langue', 'idioma', 'lingua', 'formate', 'formats', 'dach', 'deutschland', 'oesterreich', 'schweiz', 'text', 'audio', 'video', 'radio'],
  },
  {
    id: 'content-topics',
    group: 'content',
    groupLabelKey: 'settingsGroupContent',
    titleKey: 'profileTopics',
    target: { kind: 'profile', page: 'content' },
    synonyms: ['themen', 'interessen', 'topics', 'interests', 'categories', 'kategorien', 'politik', 'wirtschaft', 'technologie', 'sport', 'kultur'],
  },
  {
    id: 'content-start-view',
    group: 'content',
    groupLabelKey: 'settingsGroupContent',
    titleKey: 'settingsStartView',
    target: { kind: 'profile', page: 'content' },
    synonyms: ['startseite', 'start', 'home', 'heute', 'fuer dich', 'neueste', 'today', 'for you', 'latest', 'feed', 'aufmacher', 'hero', 'bilder', 'images', 'vorschaubilder', 'thumbnails'],
  },
  {
    id: 'content-images',
    group: 'content',
    groupLabelKey: 'settingsGroupContent',
    titleKey: 'settingsShowImages',
    target: { kind: 'profile', page: 'content' },
    synonyms: ['bilder', 'vorschaubilder', 'fotos', 'images', 'thumbnails', 'datensparen', 'data saver', 'hero', 'aufmacher'],
  },
  {
    id: 'content-feed-advanced',
    group: 'content',
    groupLabelKey: 'settingsGroupContent',
    titleKey: 'settingsAdvancedFeedTitle',
    target: { kind: 'profile', page: 'content', expandAdvanced: true },
    synonyms: ['aufbewahrung', 'retention', 'tage', 'days', 'redaktion', 'edition', 'voreinstellung', 'preset', 'speicherdauer', 'feed'],
    advanced: true,
  },

  // Quellen (Sources)
  {
    id: 'sources-manage',
    group: 'sources',
    groupLabelKey: 'sourcesTitle',
    titleKey: 'sourcesTitle',
    descKey: 'sourcesSubtitle',
    target: { kind: 'settings', section: 'sources' },
    synonyms: ['quellen', 'feeds', 'abos', 'abonnieren', 'abbestellen', 'unsubscribe', 'sources', 'subscriptions', 'starterpakete', 'starter packs', 'opml', 'import', 'export', 'volltext', 'full text', 'rss', 'atom', 'eigene quelle', 'custom feed', 'fuer dich'],
  },

  // Audio & Sprache (Voice / TTS, Background Playback, Android Auto)
  {
    id: 'audio-tts',
    group: 'audio',
    groupLabelKey: 'settingsGroupAudio',
    titleKey: 'ttsTitle',
    descKey: 'ttsSubtitle',
    target: { kind: 'settings', section: 'audio' },
    synonyms: ['vorlesen', 'stimme', 'stimmen', 'sprache', 'tts', 'speech', 'voice', 'read aloud', 'audio', 'briefing', 'cloud stimme', 'systemstimme', 'openai', 'elevenlabs', 'google', 'groq', 'endpunkt', 'endpoint'],
  },
  {
    id: 'audio-bg-playback',
    group: 'audio',
    groupLabelKey: 'settingsGroupAudio',
    titleKey: 'settingsBgPlayback',
    descKey: 'settingsBgPlaybackHelp',
    target: { kind: 'settings', section: 'audio' },
    synonyms: ['hintergrund', 'hintergrundwiedergabe', 'background', 'playback', 'sperrbildschirm', 'lockscreen', 'podcast', 'radio', 'ton', 'audio'],
  },
  {
    id: 'audio-android-auto',
    group: 'audio',
    groupLabelKey: 'settingsGroupAudio',
    titleKey: 'ffAndroidAuto',
    target: { kind: 'settings', section: 'audio' },
    synonyms: ['android auto', 'auto', 'car', 'fahrzeug', 'wlan', 'prebuffer', 'autoplay', 'warteschlange'],
    androidOnly: true,
  },

  // Benachrichtigungen (Notifications)
  {
    id: 'notifications-main',
    group: 'notifications',
    groupLabelKey: 'settingsNotifications',
    titleKey: 'settingsNotifications',
    target: { kind: 'settings', section: 'notifications' },
    synonyms: ['benachrichtigungen', 'hinweise', 'push', 'notifications', 'alerts', 'eilmeldungen', 'breaking', 'ruhezeit', 'zeitfenster', 'quiet hours', 'test', 'intervall', 'tagesbriefing', 'daily briefing', 'notificaciones', 'notifiche'],
  },

  // Darstellung (Appearance)
  {
    id: 'appearance-theme',
    group: 'appearance',
    groupLabelKey: 'settingsAppearance',
    titleKey: 'settingsAppearance',
    target: { kind: 'profile', page: 'appearance' },
    synonyms: ['darstellung', 'design', 'theme', 'dark', 'dark mode', 'dunkel', 'dunkelmodus', 'hell', 'light', 'system', 'nacht', 'akzent', 'akzentfarbe', 'accent', 'farbe', 'color', 'karten', 'kompakt', 'compact', 'animation', 'animationen', 'motion', 'reduced motion', 'bewegung', 'haptik', 'haptics', 'haptic', 'vibration', 'vibrieren', 'tactile', 'feedback', 'apparence', 'apariencia', 'aspetto'],
  },
  {
    id: 'appearance-language',
    group: 'appearance',
    groupLabelKey: 'settingsAppearance',
    titleKey: 'profileLanguage',
    target: { kind: 'profile', page: 'appearance' },
    synonyms: ['sprache', 'app sprache', 'language', 'deutsch', 'english', 'francais', 'espanol', 'italiano', 'portugues', 'systemsprache', 'langue', 'idioma', 'lingua'],
  },
  {
    id: 'appearance-text-scale',
    group: 'appearance',
    groupLabelKey: 'settingsAppearance',
    titleKey: 'settingsTextScale',
    target: { kind: 'profile', page: 'appearance' },
    synonyms: ['schrift', 'schriftgroesse', 'textgroesse', 'font', 'font size', 'text size', 'scale', 'groesser', 'kleiner', 'barrierefreiheit', 'accessibility'],
  },

  // Lesen (Reader)
  {
    id: 'reader-typography',
    group: 'reader',
    groupLabelKey: 'settingsReader',
    titleKey: 'settingsReader',
    target: { kind: 'profile', page: 'reader' },
    synonyms: ['lesen', 'reader', 'artikel', 'schrift', 'schriftart', 'serif', 'sans', 'schriftgroesse', 'font', 'lesethema', 'papier', 'paper', 'sepia', 'nacht', 'night', 'zeitungsmodus', 'newspaper', 'spalten', 'uebersetzen', 'translate', 'auto translate', 'lecture', 'lectura', 'lettura'],
  },

  // KI (optional)
  {
    id: 'ai-local-reset',
    group: 'ai',
    groupLabelKey: 'settingsGroupAIOptional',
    titleKey: 'aiLocalRecTitle',
    descKey: 'aiLocalRecDesc',
    target: { kind: 'settings', section: 'ai' },
    synonyms: ['algorithmus', 'personalisierung', 'empfehlungen', 'zuruecksetzen', 'reset', 'algorithm', 'personalization', 'recommendations', 'lernen', 'learning', 'fuer dich'],
  },
  {
    id: 'ai-byok',
    group: 'ai',
    groupLabelKey: 'settingsGroupAIOptional',
    titleKey: 'aiByokTitle',
    descKey: 'aiByokSubtitle',
    target: { kind: 'settings', section: 'ai' },
    synonyms: ['ki', 'ai', 'ia', 'byok', 'api', 'api key', 'api-key', 'schluessel', 'key', 'gemini', 'openai', 'claude', 'anthropic', 'mistral', 'groq', 'zusammenfassung', 'summary', 'stil', 'style', 'modell', 'model', 'auto summarize'],
  },
  {
    id: 'ai-advanced-endpoints',
    group: 'ai',
    groupLabelKey: 'settingsGroupAIOptional',
    titleKey: 'settingsAdvancedAITitle',
    target: { kind: 'settings', section: 'ai', expandAdvanced: true },
    synonyms: ['endpunkt', 'endpoint', 'custom endpoint', 'eigener endpunkt', 'openrouter', 'ollama', 'hosting', 'self host', 'sessionstorage', 'localstorage', 'dauerhaft speichern', 'persist keys', 'web key'],
    advanced: true,
  },

  // Daten & Datenschutz (Data & Privacy)
  {
    id: 'privacy-backup',
    group: 'privacy',
    groupLabelKey: 'settingsGroupDataPrivacy',
    titleKey: 'settingsGroupDataPrivacy',
    descKey: 'settingsBackupDesc',
    target: { kind: 'profile', page: 'privacy' },
    synonyms: ['daten', 'datenschutz', 'privacy', 'backup', 'sicherung', 'export', 'import', 'exportieren', 'importieren', 'json', 'lesezeichen', 'radio nutzung', 'radio loeschen', 'confidentialite', 'privacidad', 'privacidade', 'kontakt', 'impressum'],
  },

  // Über (About)
  {
    id: 'about-info',
    group: 'about',
    groupLabelKey: 'settingsAbout',
    titleKey: 'settingsAbout',
    target: { kind: 'profile', page: 'about' },
    synonyms: ['ueber', 'about', 'version', 'build', 'lizenz', 'license', 'agpl', 'open source', 'quellcode', 'source code', 'github', 'impressum', 'imprint', 'a propos', 'acerca', 'informazioni', 'sobre'],
  },

  // Erweitert (Collapsed Advanced Drawer)
  {
    id: 'advanced-formats',
    group: 'advanced',
    groupLabelKey: 'settingsAdvanced',
    titleKey: 'sourcesFormats',
    descKey: 'publicSourcesDesc',
    target: { kind: 'advanced', anchor: 'formats' },
    synonyms: ['rss', 'atom', 'json', 'json feed', 'open data', 'podcasts', 'protokoll', 'protokolle', 'feed formate', 'quellenoptionen', 'erweitert', 'advanced'],
    advanced: true,
  },
  {
    id: 'advanced-feature-flags',
    group: 'advanced',
    groupLabelKey: 'settingsAdvanced',
    titleKey: 'featureFlagsTitle',
    descKey: 'featureFlagsDesc',
    target: { kind: 'advanced', anchor: 'featureFlags' },
    synonyms: ['module', 'optionale module', 'feature flags', 'flags', 'experimentell', 'experimental', 'live radio', 'clips', 'wochenrueckblick', 'weekly review', 'cloud tts', 'push monitor', 'erweitert', 'advanced'],
    advanced: true,
  },
  {
    id: 'advanced-diagnostics',
    group: 'advanced',
    groupLabelKey: 'settingsAdvanced',
    titleKey: 'settingsDiagnosticsTitle',
    descKey: 'diagLocalDesc',
    target: { kind: 'advanced', anchor: 'diagnostics' },
    synonyms: ['diagnose', 'diagnostics', 'fehler', 'fehlerprotokoll', 'protokoll', 'log', 'logs', 'debug', 'bug', 'bericht', 'report', 'erweitert', 'advanced'],
    advanced: true,
  },
  {
    id: 'advanced-recommended-defaults',
    group: 'advanced',
    groupLabelKey: 'settingsAdvanced',
    titleKey: 'settingsApplyRecommended',
    target: { kind: 'advanced', anchor: 'recommended' },
    synonyms: ['standard', 'standards', 'empfohlen', 'recommended', 'zuruecksetzen', 'defaults', 'reset', 'werkseinstellungen', 'erweitert', 'advanced'],
    advanced: true,
  },
];

export function normalizeSettingsQuery(input: string): string {
  return input
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function searchSettings(
  query: string,
  t: (key: TranslationKey) => string,
  options: { isAndroid?: boolean; isNative?: boolean } = {},
): SettingsSearchHit[] {
  const normalized = normalizeSettingsQuery(query);
  if (!normalized) return [];
  const tokens = normalized.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];

  const hits: SettingsSearchHit[] = [];

  for (const item of SETTINGS_REGISTRY) {
    if (item.androidOnly && !options.isAndroid) continue;
    if (item.webOnly && options.isNative) continue;

    const title = t(item.titleKey);
    const groupLabel = t(item.groupLabelKey);
    const description = item.descKey ? t(item.descKey) : undefined;

    const normTitle = normalizeSettingsQuery(title);
    const normGroup = normalizeSettingsQuery(groupLabel);
    const normDesc = description ? normalizeSettingsQuery(description) : '';
    const normSynonyms = item.synonyms.map(normalizeSettingsQuery);
    const haystack = [normTitle, normGroup, normDesc, ...normSynonyms].join(' ');

    const allTokensMatch = tokens.every(tok => haystack.includes(tok));
    if (!allTokensMatch) continue;

    let score = 0;
    if (normTitle === normalized) score += 100;
    else if (normTitle.startsWith(normalized)) score += 70;
    else if (normTitle.includes(normalized)) score += 50;

    if (normSynonyms.some(s => s === normalized)) score += 60;
    else if (normSynonyms.some(s => s.startsWith(normalized))) score += 35;
    else if (normSynonyms.some(s => s.includes(normalized))) score += 20;

    if (normGroup.includes(normalized)) score += 25;
    if (normDesc.includes(normalized)) score += 12;

    for (const tok of tokens) {
      if (normTitle.includes(tok)) score += 15;
      else if (normSynonyms.some(s => s.includes(tok))) score += 10;
      else if (normGroup.includes(tok)) score += 6;
      else score += 3;
    }

    if (!item.advanced) score += 4;

    hits.push({ item, title, groupLabel, description, score });
  }

  return hits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
}
