import { Capacitor, registerPlugin } from '@capacitor/core';

export interface NativeSpeechSpeakOptions {
  text: string;
  language?: string;
}

export interface NativeSpeechPlugin {
  speak(options: NativeSpeechSpeakOptions): Promise<void>;
  stop(): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
}

export function buildNativeSpeechOptions(text: string, language?: string): NativeSpeechSpeakOptions {
  const trimmedLanguage = language?.trim();
  return trimmedLanguage ? { text, language: trimmedLanguage } : { text };
}

export const NativeSpeech = registerPlugin<NativeSpeechPlugin>('BriefingSpeech');

export const isAndroidNative = (): boolean => Capacitor.getPlatform() === 'android';
