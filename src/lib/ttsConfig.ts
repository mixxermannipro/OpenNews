import type { TTSProviderConfig, TTSScenarioId } from '../types/news';

export interface TTSScenarioMeta {
  id: TTSScenarioId;
  defaultSpeed: number;
  defaultStylePrompt: string;
  recommendedGoogleModel: string;
  recommendedGoogleVoice: string;
  recommendedOpenAIVoice: string;
  recommendedElevenVoice: string;
}

export const TTS_SCENARIOS: Record<TTSScenarioId, TTSScenarioMeta> = {
  article: {
    id: 'article',
    defaultSpeed: 1,
    defaultStylePrompt: 'Clear, calm, articulate editorial newsreader with natural pacing.',
    recommendedGoogleModel: 'gemini-3.8-flash-lite-tts',
    recommendedGoogleVoice: 'Kore',
    recommendedOpenAIVoice: 'sage',
    recommendedElevenVoice: '21m00Tcm4TlvDq8ikWAM',
  },
  briefing: {
    id: 'briefing',
    defaultSpeed: 1.05,
    defaultStylePrompt: 'Crisp, engaging morning radio news anchor delivering a daily briefing.',
    recommendedGoogleModel: 'gemini-3.8-flash-tts',
    recommendedGoogleVoice: 'Puck',
    recommendedOpenAIVoice: 'coral',
    recommendedElevenVoice: 'onwK4e9ZLuTAKqWW03F9',
  },
  focus: {
    id: 'focus',
    defaultSpeed: 0.92,
    defaultStylePrompt: 'Warm, relaxed, unhurried evening narrator for calm longform reading.',
    recommendedGoogleModel: 'gemini-3.8-flash-lite-tts',
    recommendedGoogleVoice: 'Charon',
    recommendedOpenAIVoice: 'cedar',
    recommendedElevenVoice: 'EXAVITQu4vr4xnSDxMaL',
  },
};

export const DEFAULT_TTS_CONFIG: TTSProviderConfig = {
  provider: 'system',
  apiKey: '',
  model: 'gemini-3.8-flash-lite-tts',
  voice: 'Kore',
  customEndpoint: '',
  scenarios: {
    article: {
      model: 'gemini-3.8-flash-lite-tts',
      voice: 'Kore',
      speed: 1,
      stylePrompt: TTS_SCENARIOS.article.defaultStylePrompt,
    },
    briefing: {
      model: 'gemini-3.8-flash-tts',
      voice: 'Puck',
      speed: 1.05,
      stylePrompt: TTS_SCENARIOS.briefing.defaultStylePrompt,
    },
    focus: {
      model: 'gemini-3.8-flash-lite-tts',
      voice: 'Charon',
      speed: 0.92,
      stylePrompt: TTS_SCENARIOS.focus.defaultStylePrompt,
    },
  },
};

export const DEPRECATED_TTS_MODEL_IDS: readonly string[] = [
  'gpt-4o-mini-tts',
  'gpt-4o-mini-tts-2025-03-20',
  'gpt-4o-mini-tts-2025-12-15',
  'tts-1',
  'tts-1-hd',
  'gpt-audio',
  'gpt-audio-mini',
  'gpt-audio-mini-2025-10-06',
  'gpt-audio-mini-2025-12-15',
];

const DEPRECATED_OPENAI_TTS_SET = new Set(DEPRECATED_TTS_MODEL_IDS);

export function isOpenAIChatAudioModel(model: string): boolean {
  return /^(?:gpt-audio|gpt-4o-audio)(?:$|-)/i.test(model.trim());
}

function isDeprecatedOpenAITtsModel(model: string): boolean {
  const m = model.trim();
  return DEPRECATED_OPENAI_TTS_SET.has(m) || /^(?:gpt-4o-mini-tts|tts-1|gpt-audio-mini)(?:-|$)/i.test(m) || m === 'gpt-audio';
}

export function migrateTTSConfig(config: TTSProviderConfig): TTSProviderConfig {
  if (config.provider === 'openai') {
    const migrateModel = (value: string | undefined): string | undefined =>
      value && isDeprecatedOpenAITtsModel(value) ? 'gpt-audio-1.5' : value;
    const migrateVoice = (value: string | undefined): string | undefined =>
      value === 'nova' ? 'coral' : value === 'onyx' ? 'cedar' : value;
    const scenarios = config.scenarios
      ? {
          article: {
            ...config.scenarios.article,
            model: migrateModel(config.scenarios.article?.model) || 'gpt-audio-1.5',
            voice: migrateVoice(config.scenarios.article?.voice) || 'sage',
          },
          briefing: {
            ...config.scenarios.briefing,
            model: migrateModel(config.scenarios.briefing?.model) || 'gpt-audio-1.5',
            voice: migrateVoice(config.scenarios.briefing?.voice) || 'coral',
          },
          focus: {
            ...config.scenarios.focus,
            model: migrateModel(config.scenarios.focus?.model) || 'gpt-audio-1.5',
            voice: migrateVoice(config.scenarios.focus?.voice) || 'cedar',
          },
        }
      : config.scenarios;
    return {
      ...config,
      model: migrateModel(config.model) || 'gpt-audio-1.5',
      voice: migrateVoice(config.voice) || 'sage',
      scenarios,
    };
  }
  if (config.provider === 'custom' && (config.model === 'tts-1' || config.model === 'tts-1-hd')) {
    return { ...config, model: 'kokoro' };
  }
  return config;
}
