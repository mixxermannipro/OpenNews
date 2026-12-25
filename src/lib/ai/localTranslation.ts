import { registerPlugin } from '@capacitor/core';

export interface LocalTranslationPlugin {
  translate(options: {
    texts: string[];
    sourceLanguage?: string;
    targetLanguage?: string;
  }): Promise<{ texts: string[] }>;
}

const LocalTranslation = registerPlugin<LocalTranslationPlugin>('LocalTranslation');

const BATCH_SIZE = 25;

let pluginOverride: LocalTranslationPlugin | null = null;

export function setLocalTranslationPluginForTests(plugin: LocalTranslationPlugin | null): void {
  pluginOverride = plugin;
}

export async function translateText(
  texts: string[],
  sourceLanguage = 'en',
  targetLanguage = 'de',
): Promise<string[]> {
  if (texts.length === 0 || sourceLanguage.trim().toLowerCase() === targetLanguage.trim().toLowerCase()) {
    return [...texts];
  }
  const plugin = pluginOverride ?? LocalTranslation;
  const result: string[] = [];
  for (let start = 0; start < texts.length; start += BATCH_SIZE) {
    const translated = await plugin.translate({
      texts: texts.slice(start, start + BATCH_SIZE),
      sourceLanguage,
      targetLanguage,
    });
    result.push(...translated.texts);
  }
  return result;
}

export async function translateToGerman(texts: string[], sourceLanguage = 'en'): Promise<string[]> {
  return translateText(texts, sourceLanguage, 'de');
}
