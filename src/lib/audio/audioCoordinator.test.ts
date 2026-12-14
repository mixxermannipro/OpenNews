import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  claimAudioChannel,
  getActiveAudioChannel,
  releaseAudioChannel,
  stopAllAudio,
} from './audioCoordinator.ts';

describe('audioCoordinator', () => {
  afterEach(() => {
    stopAllAudio();
  });

  it('stops the previous channel when a different channel claims playback', () => {
    let podcastStopped = 0;
    let briefingStopped = 0;

    claimAudioChannel('podcast-radio', () => {
      podcastStopped += 1;
    });
    assert.equal(getActiveAudioChannel(), 'podcast-radio');

    claimAudioChannel('briefing', () => {
      briefingStopped += 1;
    });
    assert.equal(podcastStopped, 1);
    assert.equal(briefingStopped, 0);
    assert.equal(getActiveAudioChannel(), 'briefing');

    claimAudioChannel('reader-tts', () => {});
    assert.equal(briefingStopped, 1);
    assert.equal(getActiveAudioChannel(), 'reader-tts');
  });

  it('stops a previous callback on the same channel while ignoring identical callback re-claims', () => {
    let firstStops = 0;
    let secondStops = 0;
    const secondStop = () => {
      secondStops += 1;
    };

    claimAudioChannel('tts-preview', () => {
      firstStops += 1;
    });
    claimAudioChannel('tts-preview', secondStop);
    assert.equal(firstStops, 1);

    // Re-claiming with the exact same callback (e.g. advancing briefing segment) must not self-stop.
    claimAudioChannel('tts-preview', secondStop);
    assert.equal(secondStops, 0);
  });

  it('guards release by channel and token', () => {
    const token1 = claimAudioChannel('video-clips', () => {});
    const token2 = claimAudioChannel('podcast-radio', () => {});

    releaseAudioChannel('video-clips', token1);
    assert.equal(getActiveAudioChannel(), 'podcast-radio');

    releaseAudioChannel('podcast-radio', token1);
    assert.equal(getActiveAudioChannel(), 'podcast-radio');

    releaseAudioChannel('podcast-radio', token2);
    assert.equal(getActiveAudioChannel(), null);
  });

  it('continues claiming new audio even if previous stop callback throws', () => {
    claimAudioChannel('briefing', () => {
      throw new Error('broken stop');
    });
    claimAudioChannel('reader-tts', () => {});
    assert.equal(getActiveAudioChannel(), 'reader-tts');
  });
});
