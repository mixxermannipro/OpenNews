import express from 'express';
import helmet from 'helmet';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { fetchPublic, readPublicText } from './src/lib/api/publicHttp.ts';
import {
  ArticleExtractHttpError,
  checkApiOrigin,
  handleAiProxy,
  handleArticleExtract,
  handleDiagnosticsPost,
  handleFeedsDiscover,
  handleFeedsFetch,
  handleMediaTranscript,
  handleTtsProxy,
  RATE_LIMIT_AI,
  RATE_LIMIT_FEED_FORCE,
  RATE_LIMIT_GENERAL,
  RATE_LIMIT_TTS,
  type ApiResult,
  type ApiRuntimeDeps,
} from './src/lib/api/index.ts';
import {
  createArticleExtractRunner,
  type ArticleExtractLimits,
} from './src/lib/reader/articleExtractPool.ts';
import { hasPaywallMarkup, hasRobotsNoArchiveOrNoAi } from './src/lib/api/publisherPolicy.ts';
import { SyncHostStore } from './src/lib/api/syncHostStore.ts';
import { SYNC_MAX_DOCUMENT_BYTES } from './src/lib/storage/deviceSync.ts';
import { networkInterfaces } from 'node:os';
import fs from 'node:fs';
import http from 'node:http';
import { isIP } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildVersionPayload, readAppVersion, readGitShortSha } from './scripts/lib/appVersion.mjs';
import { promisify } from 'node:util';
import { brotliCompress, constants as zlibConstants, gzip } from 'node:zlib';
import { createServer as createViteServer } from 'vite';

const gzipAsync = promisify(gzip);
const brotliAsync = promisify(brotliCompress);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);

interface CachedFeedEntry {
  rawText: string;
  fetchedAt: number;
  etag?: string;
  lastModified?: string;
}

const FEED_CACHE_TTL_MS = 90_000;
const FEED_CACHE_MAX_ENTRIES = 140;

export interface ServerAppOptions {
  runtimeDeps?: Partial<ApiRuntimeDeps>;
  disableRateLimit?: boolean;
  configuredOrigin?: string;
  extractLimits?: Partial<ArticleExtractLimits>;
  syncHostStore?: SyncHostStore;
  /** Test seam: override LAN address discovery (defaults to `os.networkInterfaces`). */
  lanAddressesProvider?: () => string[];
}

async function sendJson(
  req: express.Request,
  res: express.Response,
  payload: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      res.setHeader(k, v);
    }
  }
  const body = JSON.stringify(payload);
  const acceptEncoding = req.get('accept-encoding') || '';
  if (status === 200 && body.length >= 1024 && /\bgzip\b/i.test(acceptEncoding)) {
    const compressed = await gzipAsync(Buffer.from(body, 'utf8'), { level: 5 });
    res
      .status(status)
      .setHeader('Content-Type', 'application/json; charset=utf-8')
      .setHeader('Content-Encoding', 'gzip')
      .setHeader('Vary', 'Accept-Encoding')
      .send(compressed);
    return;
  }
  res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8').send(body);
}

async function sendApiResult(req: express.Request, res: express.Response, result: ApiResult) {
  if (result.headers) {
    for (const [k, v] of Object.entries(result.headers)) {
      res.setHeader(k, v);
    }
  }
  if (result.kind === 'empty') {
    res.sendStatus(result.status);
    return;
  }
  if (result.kind === 'text') {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.status(result.status).type('text/plain').send(String(result.body ?? ''));
    return;
  }
  if (result.kind === 'bytes') {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const bytes = result.body instanceof Uint8Array ? result.body : new Uint8Array(0);
    res.status(result.status).send(Buffer.from(bytes));
    return;
  }
  await sendJson(req, res, result.body, result.status);
}

function isRfc1918Host(host: string): boolean {
  const parts = host.split('.');
  if (parts.length !== 4 || parts.some(part => !/^\d{1,3}$/.test(part))) return false;
  const [first, second] = parts.map(Number);
  if (parts.some(part => Number(part) > 255)) return false;
  return first === 10 || (first === 172 && second >= 16 && second <= 31) || (first === 192 && second === 168);
}

/**
 * Origins allowed to call `/api/sync/document` cross-origin: localhost /
 * loopback (incl. the Capacitor `https://localhost` origin) and plain-HTTP
 * RFC1918 LAN peers. HTTPS origins outside the LAN are never allowed.
 */
export function isAllowedSyncOrigin(origin: string | undefined): boolean {
  if (!origin) return false;
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }
  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1') return true;
  if (url.protocol !== 'http:') return false;
  return isRfc1918Host(host);
}

/** True for RFC1918 IPv4 addresses (10.*, 172.16-31.*, 192.168.*). */
export function isRfc1918Address(address: string): boolean {
  return isRfc1918Host(address);
}

/** RFC1918 addresses first, original order preserved within each group, so
 *  peer devices pick a LAN address before VPN/Docker/CGNAT candidates. */
export function sortLanAddresses(addresses: string[]): string[] {
  return [
    ...addresses.filter(isRfc1918Address),
    ...addresses.filter(address => !isRfc1918Address(address)),
  ];
}

/** `http://<RFC1918-address>:<port>` entries for CSP `connect-src`, so peer
 *  devices on the LAN can reach the sync document. Non-RFC1918 addresses
 *  (public, VPN, CGNAT) are never added. */
export function lanSyncConnectSrc(addresses: string[], port: number): string[] {
  const seen = new Set<string>();
  const entries: string[] = [];
  for (const address of addresses) {
    if (!isRfc1918Address(address) || seen.has(address)) continue;
    seen.add(address);
    entries.push(`http://${address}:${port}`);
  }
  return entries;
}

/** Production Content-Security-Policy. LAN sync origins are appended to
 *  `connect-src` only while a sync host is enabled. */
export function buildContentSecurityPolicy(lanConnectSrc: string[] = []): string {
  return [
    "default-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' https: data: blob:",
    "font-src 'self' https: data:",
    "media-src 'self' https: blob:",
    "frame-src https://www.youtube.com https://www.youtube-nocookie.com",
    "frame-ancestors 'self'",
    `connect-src 'self' https:${lanConnectSrc.length ? ` ${lanConnectSrc.join(' ')}` : ''}`,
    "worker-src 'self' blob:",
  ].join('; ');
}

function setSyncCorsHeaders(res: express.Response, origin: string): void {
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  res.setHeader('Vary', 'Origin');
}

export function createApp(options: ServerAppOptions = {}) {
  const app = express();
  const feedCache = new Map<string, CachedFeedEntry>();
  const syncHostStore = options.syncHostStore ?? new SyncHostStore();
  const lanAddressesProvider = options.lanAddressesProvider ?? (() => Object.values(networkInterfaces())
    .flat()
    .filter(entry => entry && !entry.internal && entry.family === 'IPv4')
    .map(entry => entry!.address));

  function touchFeedCache(key: string, entry: CachedFeedEntry) {
    if (feedCache.has(key)) feedCache.delete(key);
    feedCache.set(key, entry);
    while (feedCache.size > FEED_CACHE_MAX_ENTRIES) {
      const oldest = feedCache.keys().next().value;
      if (oldest === undefined) break;
      feedCache.delete(oldest);
    }
  }

  const trustedProxies = process.env.OPENNEWS_TRUST_PROXY?.split(',').map(proxy => proxy.trim()).filter(Boolean);
  if (trustedProxies?.length) {
    for (const proxy of trustedProxies) {
      const [address, prefix, extra] = proxy.split('/');
      const version = isIP(address);
      if (!version || extra !== undefined || (prefix !== undefined &&
        (!/^\d+$/.test(prefix) || Number(prefix) > (version === 4 ? 32 : 128) || Number(prefix) === 0))) {
        throw new Error('OPENNEWS_TRUST_PROXY erwartet einzelne IP-Adressen oder begrenzte CIDR-Netze.');
      }
    }
    app.set('trust proxy', trustedProxies);
  }

  const isProd = process.env.NODE_ENV === 'production';
  // CSP stays disabled in dev so Vite's inline preamble/module scripts can run.
  // In production a strict CSP is set per request, because `connect-src` must
  // gain the RFC1918 LAN sync hosts only while sync hosting is enabled.
  app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    strictTransportSecurity: isProd,
    referrerPolicy: { policy: 'no-referrer' },
  }));
  if (isProd) {
    app.use((_req: express.Request, res: express.Response, next: express.NextFunction) => {
      res.setHeader('Content-Security-Policy', buildContentSecurityPolicy(
        syncHostStore.isEnabled() ? lanSyncConnectSrc(lanAddressesProvider(), PORT) : [],
      ));
      next();
    });
  }
  app.use((_req, res, next) => {
    // camera=(self) erlaubt nur der eigenen Seite das Scannen von Sync-QR-Codes (Issue #273)
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=(), interest-cohort=()');
    next();
  });

  app.use('/api', (req, res, next) => {
    // Nur /api/sync/document wird per Bearer-Token von einem anderen Gerät im LAN aufgerufen;
    // /api/sync/enable und /api/sync/disable bleiben durch checkApiOrigin (Same-Origin) geschützt.
    if (req.path === '/sync/document') {
      next();
      return;
    }
    const fullUrl = `${req.protocol}://${req.get('host') || 'localhost'}${req.originalUrl}`;
    const originError = checkApiOrigin(
      req.headers,
      fullUrl,
      options.configuredOrigin ?? process.env.OPENNEWS_ORIGIN,
      req.originalUrl.split('?')[0],
    );
    if (originError) {
      res.status(403).json({ error: originError.error });
      return;
    }
    next();
  });

  // Use Express's resolved req.ip (direct socket address unless OPENNEWS_TRUST_PROXY is configured)
  // with ipKeyGenerator for IPv6 subnet normalization, and silence forwarded-header ValidationErrors
  // when running behind platform reverse proxies that attach X-Forwarded-For and RFC 7239 Forwarded.
  const rateLimitKeyGenerator = (req: express.Request): string =>
    ipKeyGenerator(req.ip || req.socket.remoteAddress || '127.0.0.1');
  const rateLimitValidate = {
    xForwardedForHeader: false,
    forwardedHeader: false,
  } as const;

  const feedForceLimiter = !options.disableRateLimit
    ? rateLimit({
        windowMs: RATE_LIMIT_FEED_FORCE.windowMs,
        limit: RATE_LIMIT_FEED_FORCE.limit,
        keyGenerator: rateLimitKeyGenerator,
        validate: rateLimitValidate,
        skip: (req) => !(req.body && typeof req.body === 'object' && !Array.isArray(req.body) && (req.body as Record<string, unknown>).force === true),
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        message: { error: 'Zu viele erzwungene Feed-Aktualisierungen. Bitte versuche es gleich erneut.' },
      })
    : (_req: express.Request, _res: express.Response, next: express.NextFunction) => next();

  if (!options.disableRateLimit) {
    app.use('/api', rateLimit({
      windowMs: RATE_LIMIT_GENERAL.windowMs,
      limit: RATE_LIMIT_GENERAL.limit,
      keyGenerator: rateLimitKeyGenerator,
      validate: rateLimitValidate,
      skip: (req) => req.path === '/health',
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: 'Zu viele Anfragen. Bitte versuche es gleich erneut.' },
    }));
    app.use('/api/ai/proxy', rateLimit({
      windowMs: RATE_LIMIT_AI.windowMs,
      limit: RATE_LIMIT_AI.limit,
      keyGenerator: rateLimitKeyGenerator,
      validate: rateLimitValidate,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: 'Zu viele KI-Anfragen. Bitte versuche es gleich erneut.' },
    }));
    app.use('/api/tts/proxy', rateLimit({
      windowMs: RATE_LIMIT_TTS.windowMs,
      limit: RATE_LIMIT_TTS.limit,
      keyGenerator: rateLimitKeyGenerator,
      validate: rateLimitValidate,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: 'Zu viele Vorlese-Anfragen. Bitte versuche es gleich erneut.' },
    }));
  }

  // --- Geräte-Abgleich ohne Cloud (Issue #273) -----------------------------------
  // Nur aktiv, wenn der Nutzer es einschaltet (Token wird per QR-Code geteilt).
  // Das Dokument bleibt auf diesem Gerät (nur RAM) und wird nie an Dritte weitergegeben.
  app.post('/api/sync/enable', express.json({ limit: '16kb' }), (req, res) => {
    const token = (req.body as { token?: unknown } | undefined)?.token;
    if (typeof token !== 'string' || !syncHostStore.enable(token)) {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.status(400).json({ error: 'Ungültiger Sync-Token.' });
      return;
    }
    const lanAddresses = sortLanAddresses(lanAddressesProvider());
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, lanAddresses, port: PORT });
  });

  app.post('/api/sync/disable', express.json({ limit: '16kb' }), (req, res) => {
    const token = (req.body as { token?: unknown } | undefined)?.token;
    if (typeof token !== 'string' || !syncHostStore.disable(token)) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(403).json({ error: 'Sync war nicht aktiv oder Token falsch.' });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true });
  });

  // CORS for the LAN sync document: browsers preflight Authorization-bearing
  // GET/PUT requests from peer devices, which previously hit the 404
  // fallback. Only localhost / loopback and RFC1918 HTTP origins pass.
  app.use('/api/sync/document', (req, res, next) => {
    const origin = req.headers.origin;
    if (req.method === 'OPTIONS') {
      if (!isAllowedSyncOrigin(origin)) {
        res.status(403).json({ error: 'Origin nicht erlaubt.' });
        return;
      }
      setSyncCorsHeaders(res, origin as string);
      res.setHeader('Access-Control-Max-Age', '600');
      res.status(204).end();
      return;
    }
    if (isAllowedSyncOrigin(origin)) setSyncCorsHeaders(res, origin as string);
    next();
  });

  app.get('/api/sync/document', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (!syncHostStore.isEnabled()) {
      res.status(503).json({ error: 'Sync-Ziel ist auf diesem Gerät nicht eingeschaltet.' });
      return;
    }
    if (!syncHostStore.authorized(req.headers.authorization)) {
      res.status(401).json({ error: 'Nicht berechtigt.' });
      return;
    }
    res.json(syncHostStore.getDocument() ?? { empty: true });
  });

  app.put(
    '/api/sync/document',
    express.json({ limit: `${SYNC_MAX_DOCUMENT_BYTES}b` }),
    (req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      if (!syncHostStore.isEnabled()) {
        res.status(503).json({ error: 'Sync-Ziel ist auf diesem Gerät nicht eingeschaltet.' });
        return;
      }
      if (!syncHostStore.authorized(req.headers.authorization)) {
        res.status(401).json({ error: 'Nicht berechtigt.' });
        return;
      }
      if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
        res.status(400).json({ error: 'Ungültiges Sync-Dokument.' });
        return;
      }
      const ok = syncHostStore.putDocument(JSON.stringify(req.body));
      if (!ok) {
        res.status(400).json({ error: 'Ungültiges oder zu großes Sync-Dokument.' });
        return;
      }
      res.json({ ok: true });
    },
  );

  app.use(express.json({ limit: '128kb' }));
  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err) {
      const errType = (err as { type?: string }).type;
      if (errType === 'entity.too.large') {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.status(413).json({ error: 'Anfrage ist zu groß.' });
        return;
      }
      if (errType === 'entity.parse.failed') {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.status(400).json({ error: 'Ungültige JSON-Anfrage.' });
        return;
      }
    }
    next(err);
  });

  const requirePlainJsonBody = (req: express.Request, res: express.Response): Record<string, unknown> | null => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.status(400).json({ error: 'Ungültige JSON-Anfrage.' });
      return null;
    }
    return req.body as Record<string, unknown>;
  };

  const defaultReadText: ApiRuntimeDeps['readPublicText'] = async (resp, maxBytes, opts) =>
    readPublicText(resp as unknown as Awaited<ReturnType<typeof fetchPublic>>, maxBytes, opts);

  const defaultFetchPublic: ApiRuntimeDeps['fetchPublic'] = async (url, init) =>
    fetchPublic(url, init as NonNullable<Parameters<typeof fetchPublic>[1]>) as unknown as Response;

  const extractRunner = createArticleExtractRunner(options.extractLimits);
  app.locals.closeExtractRunner = () => extractRunner.close();

  const runtimeDeps: ApiRuntimeDeps = {
    fetchPublic: options.runtimeDeps?.fetchPublic ?? defaultFetchPublic,
    readPublicText: options.runtimeDeps?.readPublicText ?? defaultReadText,
    extractArticle: options.runtimeDeps?.extractArticle ?? (async (resp, finalUrl, articleTitle) => {
      const rawLength = resp.headers.get('content-length');
      const declaredLength = rawLength !== null && /^\d+$/.test(rawLength.trim()) ? Number(rawLength.trim()) : null;
      if (declaredLength !== null && declaredLength > extractRunner.limits.maxHtmlBytes) {
        await resp.body?.cancel().catch(() => {});
        throw new ArticleExtractHttpError(413, 'Artikel-HTML überschreitet das Größenlimit.');
      }

      let rawHtml: string;
      try {
        rawHtml = await (options.runtimeDeps?.readPublicText ?? defaultReadText)(resp, extractRunner.limits.maxHtmlBytes);
      } catch (err) {
        if (err instanceof Error && /exceeds size limit/i.test(err.message)) {
          throw new ArticleExtractHttpError(413, 'Artikel-HTML überschreitet das Größenlimit.');
        }
        throw err;
      }

      if (hasRobotsNoArchiveOrNoAi(resp.headers, rawHtml)) {
        return { paragraphs: [], headingIndexes: [], unavailable: true };
      }
      if (hasPaywallMarkup(rawHtml)) {
        return { paragraphs: [], headingIndexes: [], unavailable: true, blockedWall: true };
      }

      const responseHeaders: Array<[string, string]> = [];
      resp.headers.forEach((value, key) => {
        responseHeaders.push([key, value]);
      });
      return extractRunner.extract(rawHtml, finalUrl, articleTitle, responseHeaders);
    }),
    diagnosticsEnabled: options.runtimeDeps?.diagnosticsEnabled ?? process.env.OPENNEWS_DIAGNOSTICS === '1',
    optOutDomainsCsv: options.runtimeDeps?.optOutDomainsCsv ?? process.env.OPENNEWS_OPTOUT_DOMAINS,
  };

  app.get('/api/diagnostics', (_req, res) => {
    res.set('Cache-Control', 'no-store').json({ enabled: Boolean(runtimeDeps.diagnosticsEnabled) });
  });

  app.post('/api/diagnostics', async (req, res) => {
    const body = requirePlainJsonBody(req, res);
    if (!body) return;
    await sendApiResult(req, res, handleDiagnosticsPost(body, Boolean(runtimeDeps.diagnosticsEnabled)));
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'OpenNews',
      runtime: 'express',
      rateLimit: {
        mode: options.disableRateLimit ? 'disabled' : 'memory',
        fallbackActive: false,
      },
    });
  });

  app.post('/api/feeds/fetch', feedForceLimiter, async (req, res) => {
    const body = requirePlainJsonBody(req, res);
    if (!body) return;
    const forceRefresh = body.force === true;
    const now = Date.now();
    const abortController = new AbortController();
    const onClose = () => {
      if (!res.writableEnded) abortController.abort();
    };
    res.on('close', onClose);
    try {
      const result = await handleFeedsFetch(body, runtimeDeps, {
        signal: abortController.signal,
        getCachedEntry: (normalizedUrl: string) => {
          const cached = feedCache.get(normalizedUrl);
          if (!cached) return undefined;
          return {
            rawText: cached.rawText,
            etag: cached.etag,
            lastModified: cached.lastModified,
            fresh: !forceRefresh && now - cached.fetchedAt < FEED_CACHE_TTL_MS,
            fetchedAt: cached.fetchedAt,
          };
        },
        onRawFeed: (normalizedUrl, rawText, validators) => {
          touchFeedCache(normalizedUrl, {
            rawText,
            fetchedAt: Date.now(),
            etag: validators?.etag,
            lastModified: validators?.lastModified,
          });
        },
        onNotModified: (normalizedUrl) => {
          const existing = feedCache.get(normalizedUrl);
          if (existing) {
            touchFeedCache(normalizedUrl, { ...existing, fetchedAt: Date.now() });
          }
        },
      });
      await sendApiResult(req, res, result);
    } finally {
      res.off('close', onClose);
    }
  });

  app.get('/api/feeds/discover', async (req, res) => {
    const rawQuery = typeof req.query.q === 'string' ? req.query.q : '';
    await sendApiResult(req, res, await handleFeedsDiscover(rawQuery, runtimeDeps));
  });

  app.get('/api/media/transcript', async (req, res) => {
    const targetUrl = typeof req.query.url === 'string' ? req.query.url : '';
    await sendApiResult(req, res, await handleMediaTranscript(targetUrl, runtimeDeps));
  });

  app.get('/api/article/extract', async (req, res) => {
    const url = typeof req.query.url === 'string' ? req.query.url : '';
    const articleTitle = typeof req.query.title === 'string' ? req.query.title.trim().slice(0, 300) : undefined;
    await sendApiResult(req, res, await handleArticleExtract(url, articleTitle, runtimeDeps));
  });

  app.post('/api/ai/proxy', async (req, res) => {
    const body = requirePlainJsonBody(req, res);
    if (!body) return;
    await sendApiResult(req, res, await handleAiProxy(body, runtimeDeps));
  });

  app.post('/api/tts/proxy', async (req, res) => {
    const body = requirePlainJsonBody(req, res);
    if (!body) return;
    await sendApiResult(req, res, await handleTtsProxy(body, runtimeDeps));
  });

  app.use('/api', (_req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.status(404).json({ error: 'Not found' });
  });

  app.use('/api', (err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    void err;
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.status(500).json({ error: 'Interner Serverfehler.' });
  });

  let cachedVersionJson: string | null = null;
  const resolveVersionJson = (): string => {
    if (cachedVersionJson !== null) return cachedVersionJson;
    const distVersionPath = path.resolve(__dirname, 'dist', 'version.json');
    if (fs.existsSync(distVersionPath)) {
      try {
        cachedVersionJson = fs.readFileSync(distVersionPath, 'utf8');
        return cachedVersionJson;
      } catch {
        // Fallback to live version computation if cached asset is unreadable
      }
    }
    const { version, versionCode } = readAppVersion(__dirname);
    const commit = readGitShortSha(__dirname);
    cachedVersionJson = JSON.stringify(buildVersionPayload({ version, versionCode, commit }));
    return cachedVersionJson;
  };

  app.get('/version.json', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.type('application/json').send(resolveVersionJson());
  });

  return app;
}

export async function start() {
  const isProd = process.env.NODE_ENV === 'production';
  const app = createApp();
  const httpServer = http.createServer(app);

  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const MIME_BY_EXT: Record<string, string> = {
      '.js': 'application/javascript; charset=utf-8',
      '.mjs': 'application/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.html': 'text/html; charset=utf-8',
      '.svg': 'image/svg+xml; charset=utf-8',
      '.json': 'application/json; charset=utf-8',
      '.webmanifest': 'application/manifest+json; charset=utf-8',
      '.txt': 'text/plain; charset=utf-8',
      '.xml': 'application/xml; charset=utf-8',
    };
    const compressedCache = new Map<string, { mtimeMs: number; data: Buffer }>();
    const MAX_COMPRESSED_CACHE = 120;

    const cacheControlForPath = (urlPath: string): string => {
      if (urlPath.startsWith('/assets/')) {
        return 'public, max-age=31536000, immutable';
      }
      if (
        urlPath === '/'
        || urlPath === '/index.html'
        || urlPath === '/sw.js'
        || urlPath === '/manifest.webmanifest'
        || urlPath === '/version.json'
      ) {
        return 'no-cache';
      }
      return 'public, max-age=3600';
    };

    const serveCompressedFile = async (
      req: express.Request,
      res: express.Response,
      resolvedFile: string,
      urlPath: string,
    ): Promise<boolean> => {
      const ext = path.extname(resolvedFile).toLowerCase();
      const contentType = MIME_BY_EXT[ext];
      if (!contentType) return false;
      const acceptEncoding = req.get('accept-encoding') || '';
      const encoding = /\bbr\b/i.test(acceptEncoding)
        ? 'br'
        : /\bgzip\b/i.test(acceptEncoding)
          ? 'gzip'
          : null;
      if (!encoding) return false;

      let stat: fs.Stats;
      try {
        stat = await fs.promises.stat(resolvedFile);
      } catch {
        return false;
      }
      if (!stat.isFile() || stat.size < 512 || stat.size > 2 * 1024 * 1024) return false;

      const cacheKey = `${resolvedFile}|${encoding}`;
      let entry = compressedCache.get(cacheKey);
      if (!entry || entry.mtimeMs !== stat.mtimeMs) {
        const raw = await fs.promises.readFile(resolvedFile);
        const compressed = encoding === 'br'
          ? await brotliAsync(raw, {
              params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 5 },
            })
          : await gzipAsync(raw, { level: 6 });
        if (compressedCache.has(cacheKey)) compressedCache.delete(cacheKey);
        entry = { mtimeMs: stat.mtimeMs, data: compressed };
        compressedCache.set(cacheKey, entry);
        while (compressedCache.size > MAX_COMPRESSED_CACHE) {
          const oldest = compressedCache.keys().next().value;
          if (oldest === undefined) break;
          compressedCache.delete(oldest);
        }
      }

      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Encoding', encoding);
      res.setHeader('Vary', 'Accept-Encoding');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', cacheControlForPath(urlPath));
      if (req.method === 'HEAD') {
        res.setHeader('Content-Length', String(entry.data.length));
        res.status(200).end();
      } else {
        res.status(200).send(entry.data);
      }
      return true;
    };

    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      if (req.path === '/api' || req.path.startsWith('/api/')) {
        next();
        return;
      }
      let decodedPath: string;
      try {
        decodedPath = decodeURIComponent(req.path);
      } catch {
        next();
        return;
      }
      const relative = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
      const candidate = path.resolve(distPath, relative);
      if (candidate !== distPath && !candidate.startsWith(`${distPath}${path.sep}`)) {
        next();
        return;
      }
      void serveCompressedFile(req, res, candidate, decodedPath).then(
        (served) => {
          if (!served) next();
        },
        () => next(),
      );
    });

    app.use(express.static(distPath, {
      setHeaders: (res, filePath) => {
        const rel = `/${path.relative(distPath, filePath).replaceAll(path.sep, '/')}`;
        res.setHeader('Cache-Control', cacheControlForPath(rel));
      },
    }));

    const indexPath = path.join(distPath, 'index.html');
    app.use((req, res, next) => {
      if (req.path === '/api' || req.path.startsWith('/api/')) {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'no-store');
        res.status(404).json({ error: 'Not found' });
        return;
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      void serveCompressedFile(req, res, indexPath, '/index.html').then(
        (served) => {
          if (!served) {
            res.setHeader('Cache-Control', 'no-cache');
            res.sendFile(indexPath);
          }
        },
        () => {
          res.setHeader('Cache-Control', 'no-cache');
          res.sendFile(indexPath);
        },
      );
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`OpenNews server running on http://localhost:${PORT}`);
  });

  const shutdown = () => {
    const closeRunner = typeof app.locals.closeExtractRunner === 'function'
      ? (app.locals.closeExtractRunner as () => Promise<void>)
      : undefined;
    void closeRunner?.();
    httpServer.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

const isDirectRun = Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  void start();
}
