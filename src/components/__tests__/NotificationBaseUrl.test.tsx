import { describe, expect, it } from 'vitest';
import { notificationArticleUrl, notificationIconUrl } from '../../hooks/useNotifications';

describe('Issue #436 notification BASE_URL prefix', () => {
  it('prefixes icon and click URL with BASE_URL', () => {
    const base = import.meta.env.BASE_URL;
    expect(base.endsWith('/')).toBe(true);
    expect(notificationIconUrl()).toBe(`${base}pwa-192x192.png`);
    expect(notificationArticleUrl('https://example.org/a b?x=1')).toBe(
      `${base}?openArticle=${encodeURIComponent('https://example.org/a b?x=1')}`,
    );
    expect(notificationArticleUrl()).toBe(base);
  });
});
