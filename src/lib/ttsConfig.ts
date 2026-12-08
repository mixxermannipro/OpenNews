import type { TTSProviderConfig } from '../types/news';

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
