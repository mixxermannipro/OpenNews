import { Capacitor, registerPlugin } from '@capacitor/core';

export const NativeSpeech = registerPlugin<{
  speak(options: { text: string }): Promise<void>;
  stop(): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
}>('BriefingSpeech');

export const isAndroidNative = (): boolean => Capacitor.getPlatform() === 'android';
