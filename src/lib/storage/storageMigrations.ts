import type { AIProviderConfig, TTSProviderConfig } from '../../types/news';

interface LegacyFormatPreferences {
  rssAtom: boolean;
  jsonFeed: boolean;
  openData: boolean;
  podcasts: boolean;
}
import { migrateAIConfig } from '../ai/aiConfig';
import { resolveHomeTab, resolveRetention } from './preferences';
import { DEFAULT_CONTENT_FORMATS, resolvePreferredFormats } from '../i18n/regionFormat';
import { migrateTTSConfig } from '../audio/ttsConfig';
import { STORAGE_SCHEMA_KEY, STORAGE_SCHEMA_VERSION } from './storage';

const DEAD_PREFERENCE_KEYS = [
  'accent',
  'glass',
  'corners',
  'cards',
  'edition',
  'sourcePresetApplied',
  'hero',
  'images',
] as const;

const OBSOLETE_STORAGE_KEYS = [
  'opennews_formats',
  'opennews_feature_flags',
  'opennews_reader_theme',
  'opennews_font_size',
] as const;

function getLocal(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function getSession(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

/**
 * Runs idempotent, versioned storage migrations once per schema bump.
 */
export function runStorageMigrations(
  local: Storage | null = getLocal(),
  session: Storage | null = getSession(),
  options: { isNative?: boolean } = {},
): number {
  if (!local) return STORAGE_SCHEMA_VERSION;
  let currentVersion = 0;
  try {
    const raw = local.getItem(STORAGE_SCHEMA_KEY);
    if (raw) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed > 0) currentVersion = parsed;
    }
  } catch {
    return STORAGE_SCHEMA_VERSION;
  }

  if (currentVersion >= STORAGE_SCHEMA_VERSION) {
    return currentVersion;
  }

  // Migration v1: normalize deprecated AI & TTS model aliases to current provider defaults
  if (currentVersion < 1) {
    try {
      const rawAi = local.getItem('opennews_ai_config');
      if (rawAi) {
        const parsed = JSON.parse(rawAi) as AIProviderConfig;
        const migrated = migrateAIConfig(parsed);
        local.setItem('opennews_ai_config', JSON.stringify(migrated));
      }
      const rawTts = local.getItem('opennews_tts_config');
      if (rawTts) {
        const parsedTts = JSON.parse(rawTts) as TTSProviderConfig;
        const migratedTts = migrateTTSConfig(parsedTts);
        local.setItem('opennews_tts_config', JSON.stringify(migratedTts));
      }
      local.setItem('opennews_ai_aliases_migrated', 'true');
    } catch {
      // Keep user data untouched if malformed
    }
  }

  // Migration v2: move plaintext web API keys from localStorage into sessionStorage unless persisted opt-in
  if (currentVersion < 2 && !options.isNative) {
    const persistOptIn = local.getItem('opennews_persist_web_keys') === 'true';
    for (const [configKey, secretName] of [
      ['opennews_ai_config', 'ai_api_key'],
      ['opennews_tts_config', 'tts_api_key'],
    ] as const) {
      try {
        const raw = local.getItem(configKey);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        const apiKey = typeof parsed?.apiKey === 'string' ? parsed.apiKey.trim() : '';
        if (!apiKey) continue;
        session?.setItem(`opennews_web_secret_${secretName}`, apiKey);
        if (persistOptIn) {
          local.setItem(`opennews_web_secret_${secretName}`, apiKey);
        } else {
          local.setItem(configKey, JSON.stringify({ ...parsed, apiKey: '' }));
        }
      } catch {
        // Ignore malformed legacy config
      }
    }
  }

  // Migration v3: normalize legacy preferences without changing storage keys or losing settings
  if (currentVersion < 3) {
    try {
      const rawPrefs = local.getItem('opennews_preferences');
      if (rawPrefs) {
        const parsed = JSON.parse(rawPrefs) as Record<string, unknown>;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const next: Record<string, unknown> = { ...parsed };
          if ('home' in next) {
            next.home = resolveHomeTab(next.home);
          }
          if ('retention' in next) {
            next.retention = resolveRetention(next.retention);
          }
          if (!Array.isArray(next.preferredFormats) || next.preferredFormats.length === 0) {
            let derived = [...DEFAULT_CONTENT_FORMATS];
            try {
              const rawFormats = local.getItem('opennews_formats');
              if (rawFormats) {
                const fp = JSON.parse(rawFormats) as Partial<LegacyFormatPreferences>;
                if (fp && fp.podcasts === false) {
                  derived = derived.filter(fmt => fmt !== 'audio');
                }
              }
            } catch {
              // Ignore malformed format prefs
            }
            next.preferredFormats = derived;
          } else {
            next.preferredFormats = resolvePreferredFormats(next.preferredFormats);
          }
          local.setItem('opennews_preferences', JSON.stringify(next));
        }
      }
    } catch {
      // Keep user preferences untouched if malformed
    }
  }

  // Migration v4: unify typography/theme, derive compactMode, and strip dead settings & obsolete keys
  if (currentVersion < 4) {
    try {
      let legacyFontSize: string | null = null;
      try {
        const rawFontSize = local.getItem('opennews_font_size');
        if (rawFontSize) {
          const parsedFont = JSON.parse(rawFontSize);
          if (typeof parsedFont === 'string') legacyFontSize = parsedFont;
        }
      } catch {
        // Ignore malformed legacy font size
      }

      try {
        const rawReaderTheme = local.getItem('opennews_reader_theme');
        const parsedReaderTheme = rawReaderTheme ? JSON.parse(rawReaderTheme) : null;
        const rawAppTheme = local.getItem('opennews_theme');
        const parsedAppTheme = rawAppTheme ? JSON.parse(rawAppTheme) : null;
        if (parsedReaderTheme === 'night' && (!parsedAppTheme || parsedAppTheme === 'system')) {
          local.setItem('opennews_theme', JSON.stringify('dark'));
        }
      } catch {
        // Ignore malformed legacy theme
      }

      const rawPrefs = local.getItem('opennews_preferences');
      if (rawPrefs) {
        const parsed = JSON.parse(rawPrefs) as Record<string, unknown>;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const next: Record<string, unknown> = { ...parsed };
          if (typeof next.compactMode !== 'boolean') {
            next.compactMode =
              parsed.cards === 'compact'
              || parsed.hero === false
              || parsed.images === false;
          }
          if (typeof next.hideMedia !== 'boolean') {
            next.hideMedia = false;
          }
          if (
            (legacyFontSize === 'large' || legacyFontSize === 'xlarge')
            && (!next.textScale || next.textScale === 'normal')
          ) {
            next.textScale = 'large';
          } else if (legacyFontSize === 'small' && !next.textScale) {
            next.textScale = 'small';
          }
          for (const deadKey of DEAD_PREFERENCE_KEYS) {
            delete next[deadKey];
          }
          local.setItem('opennews_preferences', JSON.stringify(next));
        }
      }

      for (const obsoleteKey of OBSOLETE_STORAGE_KEYS) {
        try {
          local.removeItem(obsoleteKey);
        } catch {
          // Ignore removal failure
        }
      }
    } catch {
      // Keep user preferences untouched if malformed
    }
  }

  // Migration v5: upgrade old default 4-day retention to 14 days so users don't lose articles after a few days away
  if (currentVersion < 5) {
    try {
      const rawPrefs = local.getItem('opennews_preferences');
      if (rawPrefs) {
        const parsed = JSON.parse(rawPrefs) as Record<string, unknown>;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.retention === '4') {
          local.setItem('opennews_preferences', JSON.stringify({ ...parsed, retention: '14' }));
        }
      }
    } catch {
      // Keep user preferences untouched if malformed
    }
  }

  try {
    local.setItem(STORAGE_SCHEMA_KEY, String(STORAGE_SCHEMA_VERSION));
  } catch {
    // Ignore storage write restriction
  }
  return STORAGE_SCHEMA_VERSION;
}
