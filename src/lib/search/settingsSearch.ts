import type { TranslationKey } from '../i18n/i18n';

export type SettingsGroupId =
  | 'content'
  | 'sources'
  | 'audio'
  | 'notifications'
  | 'appearance'
  | 'ai'
  | 'privacy'
  | 'about'
  | 'developer';

export type SettingsRouteTarget =
  | { kind: 'profile'; page: 'content' | 'appearance' | 'privacy' | 'about' | 'topics'; expandAdvanced?: boolean }
  | { kind: 'settings'; section: 'sources' | 'audio' | 'ai' | 'notifications'; expandAdvanced?: boolean }
  | { kind: 'developer'; anchor?: 'endpoints' | 'webKeys' | 'diagnostics' };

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
  androidAutoOnly?: boolean;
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
  // Inhalte & Sprache (Language, Content languages, Region, Topics, Starter packs, Start view, Hide Media)
  {
    id: 'content-language-region',
    group: 'content',
    groupLabelKey: 'settingsGroupContent',
    titleKey: 'profileLanguage',
    descKey: 'settingsLanguageExplain',
    target: { kind: 'profile', page: 'content' },
    synonyms: [
      'sprache', 'app sprache', 'inhaltssprache', 'inhaltssprachen', 'land', 'region', 'country',
      'language', 'languages', 'langue', 'idioma', 'lingua', 'deutsch', 'english', 'francais',
      'espanol', 'italiano', 'portugues', 'systemsprache', 'dach', 'deutschland', 'oesterreich', 'schweiz',
    ],
  },
  {
    id: 'content-topics',
    group: 'content',
    groupLabelKey: 'settingsGroupContent',
    titleKey: 'profileTopics',
    descKey: 'settingsStarterPacksHint',
    target: { kind: 'profile', page: 'content' },
    synonyms: [
      'themen', 'interessen', 'topics', 'interests', 'categories', 'kategorien',
      'starterpakete', 'starter packs', 'politik', 'wirtschaft', 'technologie', 'sport', 'kultur',
    ],
  },
  {
    id: 'content-start-view',
    group: 'content',
    groupLabelKey: 'settingsGroupContent',
    titleKey: 'settingsStartView',
    target: { kind: 'profile', page: 'content' },
    synonyms: ['startseite', 'start', 'home', 'heute', 'fuer dich', 'neueste', 'today', 'for you', 'latest', 'feed', 'aufbewahrung', 'retention', 'tage', 'days'],
  },
  {
    id: 'content-hide-paywalled',
    group: 'content',
    groupLabelKey: 'settingsGroupContent',
    titleKey: 'settingsHidePaywalled',
    descKey: 'settingsHidePaywalledDesc',
    target: { kind: 'profile', page: 'content' },
    synonyms: ['paywall', 'bezahlschranke', 'frei', 'free', 'kostenlos', 'abo', 'nur frei lesbar'],
  },
  {
    id: 'content-hide-media',
    group: 'content',
    groupLabelKey: 'settingsGroupContent',
    titleKey: 'settingsHideMedia',
    descKey: 'settingsHideMediaDesc',
    target: { kind: 'profile', page: 'content' },
    synonyms: ['medien', 'media', 'medien ausblenden', 'hide media', 'radio', 'clips', 'podcasts', 'video', 'audio', 'navigation', 'tab'],
  },

  // Quellen (Sources)
  {
    id: 'sources-manage',
    group: 'sources',
    groupLabelKey: 'sourcesTitle',
    titleKey: 'sourcesTitle',
    descKey: 'sourcesSubtitle',
    target: { kind: 'settings', section: 'sources' },
    synonyms: ['quellen', 'feeds', 'abos', 'abonnieren', 'abbestellen', 'unsubscribe', 'sources', 'subscriptions', 'starterpakete', 'starter packs', 'opml', 'import', 'export', 'volltext', 'full text', 'rss', 'atom', 'eigene quelle', 'custom feed'],
  },

  // Audio & Sprache (Voice / TTS, Background Playback, Android Auto if used)
  {
    id: 'audio-tts',
    group: 'audio',
    groupLabelKey: 'settingsGroupAudio',
    titleKey: 'ttsTitle',
    descKey: 'ttsSubtitle',
    target: { kind: 'settings', section: 'audio' },
    synonyms: ['vorlesen', 'stimme', 'stimmen', 'tts', 'speech', 'voice', 'read aloud', 'audio', 'briefing', 'cloud stimme', 'systemstimme', 'openai', 'elevenlabs', 'google', 'groq'],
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
    androidAutoOnly: true,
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

  // Aussehen & Lesen (Unified Appearance & Reading)
  {
    id: 'appearance-theme',
    group: 'appearance',
    groupLabelKey: 'settingsSectionLook',
    titleKey: 'settingsSectionLook',
    descKey: 'settingsUnifiedLookDesc',
    target: { kind: 'profile', page: 'appearance' },
    synonyms: [
      'aussehen', 'darstellung', 'lesen', 'reader', 'design', 'theme', 'dark', 'dark mode',
      'dunkel', 'dunkelmodus', 'hell', 'light', 'system', 'nacht', 'animation', 'animationen',
      'motion', 'reduced motion', 'bewegung', 'haptik', 'haptics', 'vibration',
      'schriftart', 'serif', 'sans', 'zeitungsmodus', 'newspaper', 'spalten', 'uebersetzen', 'translate',
      'apparence', 'apariencia', 'aspetto', 'lecture', 'lectura', 'lettura',
    ],
  },
  {
    id: 'appearance-text-scale',
    group: 'appearance',
    groupLabelKey: 'settingsSectionLook',
    titleKey: 'settingsTextScale',
    target: { kind: 'profile', page: 'appearance' },
    synonyms: ['schrift', 'schriftgroesse', 'textgroesse', 'font', 'font size', 'text size', 'scale', 'groesser', 'kleiner', 'barrierefreiheit', 'accessibility', 'artikel'],
  },
  {
    id: 'appearance-compact-mode',
    group: 'appearance',
    groupLabelKey: 'settingsSectionLook',
    titleKey: 'settingsCompactMode',
    descKey: 'settingsCompactModeDesc',
    target: { kind: 'profile', page: 'appearance' },
    synonyms: ['kompakt', 'kompaktmodus', 'compact', 'compact mode', 'karten', 'bilder', 'vorschaubilder', 'images', 'thumbnails', 'aufmacher', 'hero', 'datensparen', 'data saver'],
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

  // Daten & Datenschutz (Data & Privacy)
  {
    id: 'privacy-backup',
    group: 'privacy',
    groupLabelKey: 'settingsGroupDataPrivacy',
    titleKey: 'settingsGroupDataPrivacy',
    descKey: 'settingsBackupDesc',
    target: { kind: 'profile', page: 'privacy' },
    synonyms: ['daten', 'datenschutz', 'privacy', 'backup', 'sicherung', 'export', 'import', 'exportieren', 'importieren', 'json', 'lesezeichen', 'radio nutzung', 'radio loeschen', 'confidentialite', 'privacidad', 'privacidade', 'kontakt', 'impressum', 'standard', 'empfohlen', 'defaults', 'zuruecksetzen'],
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

  // Entwickler-Optionen (Collapsed Developer Drawer)
  {
    id: 'developer-endpoints',
    group: 'developer',
    groupLabelKey: 'settingsDeveloperTitle',
    titleKey: 'settingsDeveloperTitle',
    descKey: 'settingsDeveloperDesc',
    target: { kind: 'developer', anchor: 'endpoints' },
    synonyms: ['entwickler', 'developer', 'endpunkt', 'endpoint', 'custom endpoint', 'eigener endpunkt', 'openrouter', 'ollama', 'hosting', 'self host', 'tts endpunkt', 'ki endpunkt', 'sessionstorage', 'localstorage', 'dauerhaft speichern', 'persist keys', 'web key'],
    advanced: true,
  },
  {
    id: 'developer-diagnostics',
    group: 'developer',
    groupLabelKey: 'settingsDeveloperTitle',
    titleKey: 'settingsDiagnosticsTitle',
    descKey: 'diagLocalDesc',
    target: { kind: 'developer', anchor: 'diagnostics' },
    synonyms: ['diagnose', 'diagnostics', 'fehler', 'fehlerprotokoll', 'protokoll', 'log', 'logs', 'debug', 'bug', 'bericht', 'report', 'entwickler', 'developer'],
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
  options: { isAndroid?: boolean; isNative?: boolean; androidAutoUsed?: boolean } = {},
): SettingsSearchHit[] {
  const normalized = normalizeSettingsQuery(query);
  if (!normalized) return [];
  const tokens = normalized.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];

  const hits: SettingsSearchHit[] = [];

  for (const item of SETTINGS_REGISTRY) {
    if (item.androidOnly && !options.isAndroid) continue;
    if (item.androidAutoOnly && !options.androidAutoUsed) continue;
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
