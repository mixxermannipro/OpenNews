import type { DE } from './de';

export type TranslationKey = keyof typeof DE;
export type Dictionary = Record<TranslationKey, string>;
