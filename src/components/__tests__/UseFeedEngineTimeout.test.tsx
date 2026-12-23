import { describe, expect, it } from 'vitest';
import { FEED_BATCH_TIMEOUT_MS } from '../../hooks/useFeedEngine';
import { FEED_FETCH_TIMEOUT_MS } from '../../lib/api/feedsHandler';

describe('Issue #381 feed timeout coordination', () => {
  it('keeps the client batch timeout above the server per-feed timeout', () => {
    expect(FEED_BATCH_TIMEOUT_MS).toBe(18_000);
    expect(FEED_FETCH_TIMEOUT_MS).toBe(4_500);
    expect(FEED_BATCH_TIMEOUT_MS).toBeGreaterThan(FEED_FETCH_TIMEOUT_MS * 2);
  });
});
