export type AudioChannel =
  | 'podcast-radio'
  | 'briefing'
  | 'reader-tts'
  | 'video-clips'
  | 'tts-preview';

interface ActiveChannelEntry {
  channel: AudioChannel;
  token: number;
  stop: () => void;
}

let nextToken = 1;
let activeEntry: ActiveChannelEntry | null = null;

/**
 * Claims exclusive audio playback for `channel`, stopping any previously active
 * channel (or prior callback on the same channel). Returns a claim token.
 */
export function claimAudioChannel(channel: AudioChannel, stopCallback: () => void): number {
  const prev = activeEntry;
  const token = nextToken++;
  activeEntry = { channel, token, stop: stopCallback };
  if (prev && prev.stop !== stopCallback) {
    try {
      prev.stop();
    } catch {
      // Never let a failing stop handler block a new playback stream.
    }
  }
  return token;
}

/**
 * Releases the active channel if it matches `channel` (and optional `token`).
 */
export function releaseAudioChannel(channel: AudioChannel, token?: number): void {
  if (!activeEntry || activeEntry.channel !== channel) return;
  if (token !== undefined && activeEntry.token !== token) return;
  activeEntry = null;
}

/**
 * Stops whichever audio channel is currently active (unless excluded).
 */
export function stopAllAudio(exceptChannel?: AudioChannel): void {
  if (!activeEntry) return;
  if (exceptChannel && activeEntry.channel === exceptChannel) return;
  const prev = activeEntry;
  activeEntry = null;
  try {
    prev.stop();
  } catch {
    // Ignore teardown errors.
  }
}

export function getActiveAudioChannel(): AudioChannel | null {
  return activeEntry?.channel ?? null;
}
