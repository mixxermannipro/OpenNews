import type { AIProviderConfig } from '../../types/news';

export const DEFAULT_AI_CONFIG: AIProviderConfig = {
  provider: 'google',
  apiKey: '',
  model: 'gemini-flash-latest',
  customEndpoint: 'https://openrouter.ai/api/v1/chat/completions',
  autoSummarize: true,
};

export const DEPRECATED_AI_MODEL_IDS: readonly string[] = [
  // Anthropic retired / retiring
  'claude-3-5-haiku-latest',
  'claude-3-5-haiku-20241022',
  'claude-3-7-sonnet-latest',
  'claude-3-7-sonnet-20250219',
  'claude-sonnet-4-5',
  'claude-sonnet-4-5-20250929',
  'claude-opus-4-5',
  'claude-opus-4-5-20251101',
  'claude-sonnet-4-20250514',
  'claude-opus-4-20250514',
  'claude-opus-4-1-20250805',
  'claude-3-opus-20240229',
  'claude-3-sonnet-20240229',
  'claude-3-haiku-20240307',
  // OpenAI retired / retiring
  'o4-mini',
  'o4-mini-2025-04-16',
  'o3',
  'o3-mini',
  'o3-pro',
  'gpt-5',
  'gpt-5-mini',
  'gpt-5-nano',
  'gpt-5-pro',
  'gpt-4o',
  'gpt-4o-mini',
  'gpt-4.1',
  'gpt-4.1-mini',
  'gpt-4.1-nano',
  'gpt-4-turbo',
  'gpt-3.5-turbo',
  // Google retired / legacy fixed versions
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.5-pro',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  // OpenRouter retired
  'google/gemini-2.5-flash',
];

const GOOGLE_MODEL_MIGRATIONS: Record<string, string> = {
  'gemini-2.5-flash': 'gemini-flash-latest',
  'gemini-2.5-flash-lite': 'gemini-flash-lite-latest',
  'gemini-2.5-pro': 'gemini-3.8-flash',
  'gemini-2.0-flash': 'gemini-flash-latest',
  'gemini-2.0-flash-lite': 'gemini-flash-lite-latest',
  'gemini-1.5-flash': 'gemini-flash-latest',
  'gemini-1.5-pro': 'gemini-3.8-flash',
};

const OPENAI_DEPRECATED_MODELS = new Set([
  'o4-mini',
  'o4-mini-2025-04-16',
  'o3',
  'o3-mini',
  'o3-pro',
  'gpt-5',
  'gpt-5-mini',
  'gpt-5-nano',
  'gpt-5-pro',
  'gpt-4o',
  'gpt-4o-mini',
  'gpt-4.1',
  'gpt-4.1-mini',
  'gpt-4.1-nano',
  'gpt-4-turbo',
  'gpt-3.5-turbo',
]);

const ANTHROPIC_DEPRECATED_MODELS = new Set([
  'claude-3-5-haiku-latest',
  'claude-3-5-haiku-20241022',
  'claude-3-7-sonnet-latest',
  'claude-3-7-sonnet-20250219',
  'claude-sonnet-4-5',
  'claude-sonnet-4-5-20250929',
  'claude-opus-4-5',
  'claude-opus-4-5-20251101',
  'claude-sonnet-4-20250514',
  'claude-opus-4-20250514',
  'claude-opus-4-1-20250805',
  'claude-3-opus-20240229',
  'claude-3-sonnet-20240229',
  'claude-3-haiku-20240307',
]);

export function isReasoningModel(model: string): boolean {
  return /^(?:o1|o3|o4|gpt-5|gpt-6)(?:$|[.-])/i.test(model.trim());
}

export function migrateAIConfig(config: AIProviderConfig): AIProviderConfig {
  const model = config.model.trim();
  if (config.provider === 'google') {
    const clean = model.replace(/^models\//, '');
    const nextModel = GOOGLE_MODEL_MIGRATIONS[clean];
    return nextModel ? { ...config, model: nextModel } : config;
  }
  if (config.provider === 'openai') {
    if (
      OPENAI_DEPRECATED_MODELS.has(model)
      || /^(?:o4-mini|o3|gpt-5|gpt-4o|gpt-4\.1)(?:-|$)/i.test(model)
    ) {
      return { ...config, model: 'gpt-6-luna' };
    }
    return config;
  }
  if (config.provider === 'anthropic') {
    if (
      ANTHROPIC_DEPRECATED_MODELS.has(model)
      || /^claude-(?:3|sonnet-4|opus-4)(?:-|$)/i.test(model)
    ) {
      return { ...config, model: 'claude-haiku-5-5' };
    }
    return config;
  }
  if (config.provider === 'custom') {
    if (model === 'google/gemini-2.5-flash') {
      return { ...config, model: 'google/gemini-3.8-flash' };
    }
    return config;
  }
  return config;
}
