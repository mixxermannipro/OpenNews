import { formatMediaTime } from '../search/clipsEngine';
import type { PlayableMedia } from '../reader/articleMedia';
import type { NewsArticle } from '../../types/news';

export interface ActiveAudioTrack {
  article: NewsArticle;
  media: PlayableMedia;
  isLive?: boolean;
  radioStation?: {
    id: string;
    region: string;
    accentColor: string;
    shortCode: string;
    subtitle: string;
  };
}

export const AUDIO_SPEEDS = [0.85, 1, 1.25, 1.5, 1.75, 2] as const;
export const AUDIO_SPEED_STORAGE_KEY = 'opennews_audio_speed';

export function formatAudioClock(seconds: number): string {
  return formatMediaTime(seconds);
}
