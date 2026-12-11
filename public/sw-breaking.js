/* OpenNews Service Worker extension for background breaking news alerts (Web) */
const ALERTS_CACHE = 'opennews-alerts-config-v1';
const ALERTS_CONFIG_KEY = '/__opennews_alerts_config__';
const BREAKING_SYNC_TAG = 'opennews-breaking-check';

function foldText(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function isWithinWindow(now, from, until) {
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const time = `${hh}:${mm}`;
  const start = from || '00:00';
  const end = until || '23:59';
  return start <= end ? time >= start && time <= end : time >= start || time <= end;
}

async function readAlertsConfig() {
  try {
    const cache = await caches.open(ALERTS_CACHE);
    const resp = await cache.match(ALERTS_CONFIG_KEY);
    if (!resp) return null;
    return await resp.json();
  } catch {
    return null;
  }
}

async function writeAlertsConfig(config) {
  try {
    const cache = await caches.open(ALERTS_CACHE);
    await cache.put(
      ALERTS_CONFIG_KEY,
      new Response(JSON.stringify(config), {
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  } catch {
    // Ignore CacheStorage write errors
  }
}

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'OPENNEWS_SYNC_ALERTS' || !data.payload) return;
  event.waitUntil(
    (async () => {
      const existing = await readAlertsConfig();
      const mergedSeen = Array.from(
        new Set([...(existing?.seenIds || []), ...(data.payload.seenIds || [])]),
      ).slice(-400);
      await writeAlertsConfig({
        ...data.payload,
        seenIds: mergedSeen,
      });
    })(),
  );
});

async function checkBreakingInBackground() {
  const config = await readAlertsConfig();
  if (!config || !config.enabled || !Array.isArray(config.feeds) || config.feeds.length === 0) {
    return;
  }
  const now = new Date();
  if (!isWithinWindow(now, config.from, config.until)) {
    return;
  }

  let articles = [];
  try {
    const resp = await fetch('/api/feeds/fetch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ feeds: config.feeds, force: false }),
    });
    if (!resp.ok) return;
    const json = await resp.json();
    articles = Array.isArray(json.articles) ? json.articles : [];
  } catch {
    return;
  }

  const seenSet = new Set(Array.isArray(config.seenIds) ? config.seenIds : []);
  const topics = Array.isArray(config.topics) ? config.topics : [];
  const muted = (Array.isArray(config.mutedKeywords) ? config.mutedKeywords : [])
    .map(foldText)
    .filter(Boolean);
  const nowMs = Date.now();
  const maxAgeMs = 2 * 60 * 60 * 1000;

  let chosen = null;
  for (const article of articles) {
    const key = article.link ? `url:${article.link}` : `id:${article.id}`;
    if (seenSet.has(key)) continue;
    seenSet.add(key);

    const publishedMs = Date.parse(article.publishedAt);
    if (!Number.isFinite(publishedMs)) continue;
    const age = nowMs - publishedMs;
    if (age < -300000 || age > maxAgeMs) continue;

    if (config.breakingOnly && !article.isBreaking) continue;
    if (topics.length > 0 && !topics.includes(article.category)) continue;

    if (muted.length > 0) {
      const hay = foldText(`${article.title || ''} ${article.summary || ''}`);
      if (muted.some((kw) => hay.includes(kw))) continue;
    }

    if (!chosen) {
      chosen = { article, key };
    }
  }

  await writeAlertsConfig({
    ...config,
    seenIds: Array.from(seenSet).slice(-400),
  });

  if (chosen && self.registration && typeof self.registration.showNotification === 'function') {
    const { article, key } = chosen;
    const prefix = article.isBreaking ? 'Eilmeldung · ' : '';
    await self.registration.showNotification(`${prefix}${article.title}`, {
      body: article.sourceName || 'OpenNews',
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: key,
      renotify: true,
      data: {
        articleLink: article.link || '',
        url: article.link ? `/?openArticle=${encodeURIComponent(article.link)}` : '/',
      },
    });
  }
}

self.addEventListener('periodicsync', (event) => {
  if (event.tag === BREAKING_SYNC_TAG) {
    event.waitUntil(checkBreakingInBackground());
  }
});

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: 'OpenNews · Eilmeldung', body: event.data ? event.data.text() : '' };
  }
  const title = payload.title || 'OpenNews · Eilmeldung';
  const body = payload.body || payload.sourceName || '';
  const articleLink = payload.articleLink || payload.link || '';
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: payload.tag || articleLink || 'opennews-breaking',
      data: {
        articleLink,
        url: articleLink ? `/?openArticle=${encodeURIComponent(articleLink)}` : '/',
      },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const targetUrl = data.url || '/';
  const articleLink = data.articleLink || '';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          if (articleLink) {
            client.postMessage({ type: 'OPENNEWS_OPEN_ARTICLE', articleLink });
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});
