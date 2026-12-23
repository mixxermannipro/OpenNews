import type { AppLanguage, NewsSource } from '../../types/news';
import type { RadioStation } from '../audio/radioCatalog';

export type UserRegion = 'DE' | 'AT' | 'CH' | 'UK' | 'US' | 'FR' | 'ES' | 'IT' | 'PT' | 'BR' | 'INT';
export type ContentFormat = 'text' | 'audio' | 'video' | 'radio';
export type MediaKind = 'text' | 'audio' | 'podcast' | 'video' | 'radio' | 'clips';

export const DEFAULT_CONTENT_FORMATS: readonly ContentFormat[] = ['text', 'audio', 'video', 'radio'];

export interface RegionInfo {
  code: UserRegion | 'EU';
  flag: string;
  defaultLanguage: AppLanguage;
  names: Record<AppLanguage, string>;
}

const REGION_MAP: Record<UserRegion | 'EU', RegionInfo> = {
  DE: {
    code: 'DE',
    flag: '🇩🇪',
    defaultLanguage: 'de',
    names: { de: 'Deutschland', en: 'Germany', fr: 'Allemagne', es: 'Alemania', it: 'Germania', pt: 'Alemanha' },
  },
  AT: {
    code: 'AT',
    flag: '🇦🇹',
    defaultLanguage: 'de',
    names: { de: 'Österreich', en: 'Austria', fr: 'Autriche', es: 'Austria', it: 'Austria', pt: 'Áustria' },
  },
  CH: {
    code: 'CH',
    flag: '🇨🇭',
    defaultLanguage: 'de',
    names: { de: 'Schweiz', en: 'Switzerland', fr: 'Suisse', es: 'Suiza', it: 'Svizzera', pt: 'Suíça' },
  },
  UK: {
    code: 'UK',
    flag: '🇬🇧',
    defaultLanguage: 'en',
    names: { de: 'Großbritannien', en: 'United Kingdom', fr: 'Royaume-Uni', es: 'Reino Unido', it: 'Regno Unito', pt: 'Reino Unido' },
  },
  US: {
    code: 'US',
    flag: '🇺🇸',
    defaultLanguage: 'en',
    names: { de: 'USA', en: 'United States', fr: 'États-Unis', es: 'Estados Unidos', it: 'Stati Uniti', pt: 'Estados Unidos' },
  },
  FR: {
    code: 'FR',
    flag: '🇫🇷',
    defaultLanguage: 'fr',
    names: { de: 'Frankreich', en: 'France', fr: 'France', es: 'Francia', it: 'Francia', pt: 'França' },
  },
  ES: {
    code: 'ES',
    flag: '🇪🇸',
    defaultLanguage: 'es',
    names: { de: 'Spanien', en: 'Spain', fr: 'Espagne', es: 'España', it: 'Spagna', pt: 'Espanha' },
  },
  IT: {
    code: 'IT',
    flag: '🇮🇹',
    defaultLanguage: 'it',
    names: { de: 'Italien', en: 'Italy', fr: 'Italie', es: 'Italia', it: 'Italia', pt: 'Itália' },
  },
  PT: {
    code: 'PT',
    flag: '🇵🇹',
    defaultLanguage: 'pt',
    names: { de: 'Portugal', en: 'Portugal', fr: 'Portugal', es: 'Portugal', it: 'Portogallo', pt: 'Portugal' },
  },
  BR: {
    code: 'BR',
    flag: '🇧🇷',
    defaultLanguage: 'pt',
    names: { de: 'Brasilien', en: 'Brazil', fr: 'Brésil', es: 'Brasil', it: 'Brasile', pt: 'Brasil' },
  },
  EU: {
    code: 'EU',
    flag: '🇪🇺',
    defaultLanguage: 'en',
    names: { de: 'Europa', en: 'Europe', fr: 'Europe', es: 'Europa', it: 'Europa', pt: 'Europa' },
  },
  INT: {
    code: 'INT',
    flag: '🌍',
    defaultLanguage: 'en',
    names: { de: 'International', en: 'International', fr: 'International', es: 'Internacional', it: 'Internazionale', pt: 'Internacional' },
  },
};

export const USER_REGIONS: readonly UserRegion[] = [
  'DE', 'AT', 'CH', 'UK', 'US', 'FR', 'ES', 'IT', 'PT', 'BR', 'INT',
];

const VALID_USER_REGIONS = new Set<string>(USER_REGIONS);
const VALID_LANGUAGES = new Set<AppLanguage>(['de', 'en', 'fr', 'es', 'it', 'pt']);
const VALID_FORMATS = new Set<ContentFormat>(['text', 'audio', 'video', 'radio']);

/** Consistent format labels across all 6 languages. */
export const FORMAT_LABELS: Record<AppLanguage, Record<MediaKind, string>> = {
  de: { text: 'Text', audio: 'Audio', podcast: 'Podcast', video: 'Video', radio: 'Radio', clips: 'Clips' },
  en: { text: 'Text', audio: 'Audio', podcast: 'Podcast', video: 'Video', radio: 'Radio', clips: 'Clips' },
  fr: { text: 'Texte', audio: 'Audio', podcast: 'Podcast', video: 'Vidéo', radio: 'Radio', clips: 'Clips' },
  es: { text: 'Texto', audio: 'Audio', podcast: 'Pódcast', video: 'Vídeo', radio: 'Radio', clips: 'Clips' },
  it: { text: 'Testo', audio: 'Audio', podcast: 'Podcast', video: 'Video', radio: 'Radio', clips: 'Clip' },
  pt: { text: 'Texto', audio: 'Áudio', podcast: 'Podcast', video: 'Vídeo', radio: 'Rádio', clips: 'Clipes' },
};

export function getFormatLabel(kind: MediaKind, lang: AppLanguage): string {
  return (FORMAT_LABELS[lang] ?? FORMAT_LABELS.de)[kind];
}

export function normalizeRegionCode(region?: string): string | undefined {
  if (!region) return undefined;
  const upper = region.trim().toUpperCase();
  if (upper === 'GB') return 'UK';
  if (upper in REGION_MAP) return upper;
  return upper.slice(0, 4) || undefined;
}

export function getRegionFlag(region?: string): string {
  const code = normalizeRegionCode(region);
  if (!code) return '🌍';
  return (REGION_MAP as Record<string, RegionInfo | undefined>)[code]?.flag ?? '🌍';
}

export function getRegionName(region: string, lang: AppLanguage): string {
  const code = normalizeRegionCode(region);
  const info = code ? (REGION_MAP as Record<string, RegionInfo | undefined>)[code] : undefined;
  if (!info) return code ?? region;
  return info.names[lang] ?? info.names.en;
}

/** Uniform country/region badge used across all views: flag + ISO code (e.g. "🇩🇪 DE"). */
export function formatRegionBadge(region?: string): string {
  const code = normalizeRegionCode(region);
  if (!code) return '';
  return `${getRegionFlag(code)} ${code}`;
}

export function getRegionDefaultLanguage(region: UserRegion): AppLanguage {
  return REGION_MAP[region]?.defaultLanguage ?? 'de';
}

export function resolveUserRegion(value: unknown): UserRegion | undefined {
  if (typeof value !== 'string') return undefined;
  const normalized = normalizeRegionCode(value);
  return normalized && VALID_USER_REGIONS.has(normalized) ? (normalized as UserRegion) : undefined;
}

export function resolveContentLanguages(value: unknown, fallbackLang: AppLanguage): AppLanguage[] {
  if (!Array.isArray(value)) return [fallbackLang];
  const next: AppLanguage[] = [];
  for (const item of value) {
    if (typeof item === 'string' && VALID_LANGUAGES.has(item as AppLanguage) && !next.includes(item as AppLanguage)) {
      next.push(item as AppLanguage);
    }
  }
  return next.length > 0 ? next : [fallbackLang];
}

export function resolvePreferredFormats(value: unknown): ContentFormat[] {
  if (!Array.isArray(value)) return [...DEFAULT_CONTENT_FORMATS];
  const next: ContentFormat[] = [];
  for (const item of value) {
    if (typeof item === 'string' && VALID_FORMATS.has(item as ContentFormat) && !next.includes(item as ContentFormat)) {
      next.push(item as ContentFormat);
    }
  }
  return next.length > 0 ? next : [...DEFAULT_CONTENT_FORMATS];
}

const TIMEZONE_TO_REGION: ReadonlyArray<[RegExp, UserRegion]> = [
  [/^Europe\/Vienna$/i, 'AT'],
  [/^Europe\/Zurich$/i, 'CH'],
  [/^Europe\/(Berlin|Busingen)$/i, 'DE'],
  [/^Europe\/London$/i, 'UK'],
  [/^Europe\/Paris$/i, 'FR'],
  [/^(Europe\/Madrid|Atlantic\/Canary|Africa\/Ceuta)$/i, 'ES'],
  [/^Europe\/Rome$/i, 'IT'],
  [/^(Europe\/Lisbon|Atlantic\/Madeira|Atlantic\/Azores)$/i, 'PT'],
  [/^America\/(Sao_Paulo|Fortaleza|Recife|Bahia|Belem|Manaus|Cuiaba|Porto_Velho|Boa_Vista|Campo_Grande|Maceio|Araguaina|Santarem|Noronha|Rio_Branco|Eirunepe)$/i, 'BR'],
  [/^(America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Indiana|Kentucky|Boise|Juneau|Nome|Sitka|Yakutat|Adak)|Pacific\/Honolulu)$/i, 'US'],
];

const LOCALE_REGION_MAP: Readonly<Record<string, UserRegion>> = {
  DE: 'DE',
  AT: 'AT',
  CH: 'CH',
  GB: 'UK',
  UK: 'UK',
  US: 'US',
  FR: 'FR',
  ES: 'ES',
  IT: 'IT',
  PT: 'PT',
  BR: 'BR',
};

const LANG_TO_FALLBACK_REGION: Readonly<Record<AppLanguage, UserRegion>> = {
  de: 'DE',
  en: 'US',
  fr: 'FR',
  es: 'ES',
  it: 'IT',
  pt: 'PT',
};

export interface DetectedUserLocale {
  region: UserRegion;
  contentLanguages: AppLanguage[];
  primaryLanguage: AppLanguage;
}

/**
 * Infers a suggested country/region and content languages from browser locale tags
 * and IANA timezone. Deterministic when arguments are passed (easy to unit-test).
 */
export function detectUserRegionAndLanguages(
  browserLanguages?: readonly string[],
  timeZone?: string,
): DetectedUserLocale {
  const langs = browserLanguages
    ?? (typeof navigator !== 'undefined'
      ? (navigator.languages?.length ? navigator.languages : [navigator.language])
      : ['de-DE']);
  const tz = timeZone
    ?? (typeof Intl !== 'undefined'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone
      : undefined);

  const detectedLanguages: AppLanguage[] = [];
  let localeRegion: UserRegion | undefined;

  for (const tag of langs) {
    if (!tag || typeof tag !== 'string') continue;
    const parts = tag.replace('_', '-').split('-');
    const base = parts[0]?.toLowerCase() as AppLanguage;
    if (VALID_LANGUAGES.has(base) && !detectedLanguages.includes(base)) {
      detectedLanguages.push(base);
    }
    if (!localeRegion && parts.length >= 2) {
      const regPart = parts.slice(1).find(part => part.length === 2)?.toUpperCase();
      if (regPart && LOCALE_REGION_MAP[regPart]) {
        localeRegion = LOCALE_REGION_MAP[regPart];
      }
    }
  }

  let tzRegion: UserRegion | undefined;
  if (tz) {
    for (const [pattern, region] of TIMEZONE_TO_REGION) {
      if (pattern.test(tz)) {
        tzRegion = region;
        break;
      }
    }
  }

  // Prefer explicit timezone country over generic browser language default,
  // unless an explicit locale country tag (e.g. de-AT, pt-BR) was provided.
  const region: UserRegion = tzRegion
    ?? localeRegion
    ?? (detectedLanguages[0] ? LANG_TO_FALLBACK_REGION[detectedLanguages[0]] : 'DE');

  const primaryLanguage: AppLanguage = detectedLanguages[0] ?? getRegionDefaultLanguage(region);
  const contentLanguages = detectedLanguages.length > 0
    ? detectedLanguages.slice(0, 3)
    : [primaryLanguage];

  return { region, contentLanguages, primaryLanguage };
}

export interface RegionLanguageFilter {
  region?: UserRegion;
  contentLanguages?: readonly AppLanguage[];
}

/**
 * Returns true if an item (source, media entry, or radio station) belongs to the
 * user's chosen country/region or preferred content languages.
 */
export function matchesUserRegionOrLanguage(
  item: { region?: string; language?: AppLanguage },
  prefs: RegionLanguageFilter,
): boolean {
  const langs = prefs.contentLanguages?.length ? prefs.contentLanguages : undefined;
  const userRegion = prefs.region;
  if (!userRegion && !langs) return true;

  const itemRegion = normalizeRegionCode(item.region);
  if (userRegion && userRegion !== 'INT' && itemRegion === userRegion) {
    return true;
  }
  if (langs && item.language) {
    return langs.includes(item.language);
  }
  if (!item.language && !itemRegion) return true;
  if (userRegion === 'INT') return true;
  return false;
}

export function partitionByRegionAndLanguage<T>(
  items: readonly T[],
  getMeta: (item: T) => { region?: string; language?: AppLanguage },
  prefs: RegionLanguageFilter,
): { primary: T[]; otherCountries: T[] } {
  const primary: T[] = [];
  const otherCountries: T[] = [];
  for (const item of items) {
    if (matchesUserRegionOrLanguage(getMeta(item), prefs)) {
      primary.push(item);
    } else {
      otherCountries.push(item);
    }
  }
  return { primary, otherCountries };
}

export function isVideoSource(source: NewsSource): boolean {
  const tags = source.tags ?? [];
  return source.url.includes('youtube.com/feeds/videos.xml')
    || tags.some(t => ['video', 'youtube', 'clips', 'shorts'].includes(t.toLowerCase()));
}

export function isAudioPodcastSource(source: NewsSource): boolean {
  return source.format === 'podcast' && !isVideoSource(source);
}

export const REGION_TEXT_SEEDS: Readonly<Record<UserRegion, readonly string[]>> = {
  DE: ['tagesschau', 'zdfheute', 'deutschlandfunk', 'spiegel', 'zeit', 'heise'],
  AT: ['orf', 'standard', 'tagesschau', 'zdfheute', 'heise'],
  CH: ['srf', 'nzz', 'tagesschau', 'heise'],
  UK: ['bbc', 'guardian', 'euronews-en', 'nature', 'arstechnica'],
  US: ['npr', 'nytimes-world', 'cnbc', 'arstechnica', 'nasa'],
  FR: ['lemonde', 'france24-fr', 'franceinfo', 'lesechos', 'numerama'],
  ES: ['elpais', 'eldiario', 'elespanol', 'xataka', 'bbc-mundo'],
  IT: ['ansa', 'repubblica', 'corriere', 'ilpost', 'wired-it'],
  PT: ['publico', 'observador', 'rtp-noticias', 'bbc-brasil'],
  BR: ['folha', 'g1', 'bbc-brasil', 'tecnoblog'],
  INT: ['bbc', 'guardian', 'euronews-en', 'aljazeera', 'arstechnica'],
};

export const REGION_AUDIO_SEEDS: Readonly<Record<UserRegion, readonly string[]>> = {
  DE: ['tagesschau-100s-audio', 'lage-der-nation'],
  AT: ['tagesschau-100s-audio', 'lage-der-nation'],
  CH: ['srf-echo-der-zeit', 'tagesschau-100s-audio'],
  UK: ['bbc-global-podcast', 'guardian-today-focus'],
  US: ['npr-up-first', 'vergecast'],
  FR: ['rfi-francais-facile'],
  ES: ['bbc-global-podcast'],
  IT: ['ilpost-scienza'],
  PT: ['bbc-global-podcast'],
  BR: ['bbc-global-podcast'],
  INT: ['bbc-global-podcast', 'npr-up-first'],
};

export const REGION_VIDEO_SEEDS: Readonly<Record<UserRegion, readonly string[]>> = {
  DE: ['tagesschau-youtube', 'zdfheute-clips', 'kurzgesagt-de'],
  AT: ['tagesschau-youtube', 'zdfheute-clips'],
  CH: ['tagesschau-youtube', 'zdfheute-clips'],
  UK: ['bbc-yt', 'euronews-yt'],
  US: ['vox-yt', 'mkbhd-yt', 'kurzgesagt-en'],
  FR: ['france24-fr-yt', 'arte-fr'],
  ES: ['rtve-yt', 'dw-es-yt'],
  IT: ['fanpage-it', 'euronews-yt', 'bbc-yt'],
  PT: ['bbc-br-yt', 'euronews-yt', 'bbc-yt'],
  BR: ['bbc-br-yt', 'bbc-yt', 'euronews-yt'],
  INT: ['bbc-yt', 'euronews-yt', 'kurzgesagt-en'],
};

export interface OnboardingRecommendationInput {
  region: UserRegion;
  contentLanguages: readonly AppLanguage[];
  preferredFormats: readonly ContentFormat[];
  sources: readonly NewsSource[];
  radioStations: readonly RadioStation[];
}

export interface OnboardingRecommendationResult {
  sourceIds: string[];
  radioFavoriteIds: string[];
  enablePodcastsFormat: boolean;
  recommendedMediaTab: 'all' | 'video' | 'audio' | 'radio';
}

/**
 * Computes a lean, tailored starter selection (sources, radio defaults, format emphasis)
 * from the user's chosen region, content languages, and preferred formats.
 */
export function buildOnboardingRecommendations({
  region,
  contentLanguages,
  preferredFormats,
  sources,
  radioStations,
}: OnboardingRecommendationInput): OnboardingRecommendationResult {
  const byId = new Map(sources.map(s => [s.id, s]));
  const langs = contentLanguages.length > 0 ? contentLanguages : [getRegionDefaultLanguage(region)];
  const formats = new Set<ContentFormat>(preferredFormats.length > 0 ? preferredFormats : DEFAULT_CONTENT_FORMATS);

  const selected = new Set<string>();
  const addIfExists = (id: string) => {
    if (byId.has(id)) selected.add(id);
  };

  const primaryLang = langs[0];

  if (formats.has('text')) {
    const regionSeeds = REGION_TEXT_SEEDS[region] ?? [];
    for (const id of regionSeeds) {
      const src = byId.get(id);
      if (src && (langs.includes(src.language) || src.region === region)) {
        addIfExists(id);
      }
    }
    // Ensure Switzerland with French gets RTS Info too
    if (region === 'CH' && langs.includes('fr')) addIfExists('rts-info');

    // Add top recommended text sources for each selected language not yet covered
    for (const lang of langs) {
      const alreadyInLang = [...selected].filter(id => byId.get(id)?.language === lang && byId.get(id)?.format !== 'podcast').length;
      const targetForLang = lang === primaryLang ? 5 : 2;
      if (alreadyInLang < targetForLang) {
        const candidates = sources
          .filter(s => s.format !== 'podcast' && s.language === lang && !selected.has(s.id))
          .sort((a, b) => {
            const aExact = a.region === region ? 1 : 0;
            const bExact = b.region === region ? 1 : 0;
            if (aExact !== bExact) return bExact - aExact;
            return Number(Boolean(b.recommended)) - Number(Boolean(a.recommended));
          });
        for (const candidate of candidates.slice(0, targetForLang - alreadyInLang)) {
          selected.add(candidate.id);
        }
      }
    }
  }

  if (formats.has('audio')) {
    for (const id of REGION_AUDIO_SEEDS[region] ?? []) {
      const src = byId.get(id);
      if (src && (langs.includes(src.language) || src.region === region)) {
        addIfExists(id);
      }
    }
    for (const lang of langs) {
      const audioCount = [...selected].filter(id => {
        const s = byId.get(id);
        return s && isAudioPodcastSource(s) && s.language === lang;
      }).length;
      if (audioCount === 0) {
        const candidate = sources.find(s => isAudioPodcastSource(s) && s.language === lang && s.recommended)
          ?? sources.find(s => isAudioPodcastSource(s) && s.language === lang);
        if (candidate) selected.add(candidate.id);
      }
    }
  }

  if (formats.has('video')) {
    for (const id of REGION_VIDEO_SEEDS[region] ?? []) {
      const src = byId.get(id);
      if (src && (langs.includes(src.language) || src.region === region)) {
        addIfExists(id);
      }
    }
    for (const lang of langs) {
      const videoCount = [...selected].filter(id => {
        const s = byId.get(id);
        return s && isVideoSource(s) && s.language === lang;
      }).length;
      if (videoCount === 0) {
        const candidate = sources.find(s => isVideoSource(s) && s.language === lang && s.recommended)
          ?? sources.find(s => isVideoSource(s) && s.language === lang);
        if (candidate) selected.add(candidate.id);
      }
    }
  }

  // Fallback if user selected only 'radio': keep 2 lightweight news sources so Home isn't broken
  if (selected.size === 0) {
    const fallback = sources
      .filter(s => s.format !== 'podcast' && (s.region === region || langs.includes(s.language)))
      .slice(0, 3);
    for (const s of fallback) selected.add(s.id);
  }

  // Pick up to 3 tailored default radio favorites when radio is enabled
  let radioFavoriteIds: string[] = [];
  if (formats.has('radio')) {
    const matchingStations = [...radioStations]
      .filter(st => matchesUserRegionOrLanguage(st, { region, contentLanguages: langs }))
      .sort((a, b) => {
        const aExact = a.region === region ? 1 : 0;
        const bExact = b.region === region ? 1 : 0;
        if (aExact !== bExact) return bExact - aExact;
        const aNews = a.category === 'music' ? 0 : 1;
        const bNews = b.category === 'music' ? 0 : 1;
        if (aNews !== bNews) return bNews - aNews;
        return a.popularityRank - b.popularityRank;
      });
    radioFavoriteIds = matchingStations.slice(0, 3).map(st => st.id);
  }

  let recommendedMediaTab: 'all' | 'video' | 'audio' | 'radio' = 'all';
  if (formats.has('radio') && !formats.has('audio') && !formats.has('video')) {
    recommendedMediaTab = 'radio';
  } else if (formats.has('audio') && !formats.has('video') && !formats.has('radio')) {
    recommendedMediaTab = 'audio';
  } else if (formats.has('video') && !formats.has('audio') && !formats.has('radio')) {
    recommendedMediaTab = 'video';
  }

  return {
    sourceIds: [...selected],
    radioFavoriteIds,
    enablePodcastsFormat: formats.has('audio') || formats.has('video'),
    recommendedMediaTab,
  };
}
