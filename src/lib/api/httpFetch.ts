import { isSafeHttpUrl } from './publicHttpUrl.ts';
import { redactSecrets } from './originGuard.ts';
import { MAX_RESPONSE_BYTES, MAX_TTS_BYTES, type ApiRuntimeDeps, type PublicFetchOptions } from './types.ts';

const SENSITIVE_REDIRECT_HEADERS = [
  'authorization',
  'proxy-authorization',
  'x-api-key',
  'x-goog-api-key',
  'xi-api-key',
  'cookie',
];

export function sanitizeRedirectHeaders(
  headers: HeadersInit | undefined,
  fromUrl: string,
  toUrl: string,
): Headers {
  const next = new Headers(headers);
  try {
    if (new URL(fromUrl).origin !== new URL(toUrl).origin) {
      for (const name of SENSITIVE_REDIRECT_HEADERS) {
        next.delete(name);
      }
    }
  } catch {
    for (const name of SENSITIVE_REDIRECT_HEADERS) {
      next.delete(name);
    }
  }
  return next;
}

export async function fetchPublicWithRedirects(
  rawUrl: string,
  options: PublicFetchOptions = {},
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const { httpsOnly, onRedirect, ...fetchInit } = options;
  let url = rawUrl;
  let requestHeaders = new Headers(fetchInit.headers);
  const signal = fetchInit.signal ?? AbortSignal.timeout(10_000);
  for (let redirects = 0; redirects <= 5; redirects++) {
    if (!isSafeHttpUrl(url)) throw new Error('Invalid public URL');
    if (httpsOnly && !url.startsWith('https://')) throw new Error('HTTPS required');
    const response = await fetchImpl(url, {
      ...fetchInit,
      headers: requestHeaders,
      redirect: 'manual',
      signal,
    });
    const location = response.headers.get('location');
    const method = (fetchInit.method || 'GET').toUpperCase();
    if (method === 'POST' || !location || ![301, 302, 303, 307, 308].includes(response.status)) {
      if (!response.url) {
        try {
          Object.defineProperty(response, 'url', { value: url, configurable: true });
        } catch {
          // Ignore read-only Response.url
        }
      }
      return response;
    }
    await response.body?.cancel();
    const nextUrl = new URL(location, url).href;
    onRedirect?.(nextUrl);
    requestHeaders = sanitizeRedirectHeaders(requestHeaders, url, nextUrl);
    url = nextUrl;
  }
  throw new Error('Too many redirects');
}

function detectCharset(bytes: Uint8Array, contentType?: string | null): string {
  const headerMatch = contentType?.match(/charset\s*=\s*["']?([^"'\s;]+)/i);
  if (headerMatch?.[1]) return headerMatch[1].trim().toLowerCase();
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 1024));
  const xmlMatch = head.match(/<\?xml[^>]+encoding\s*=\s*["']([^"']+)["']/i);
  if (xmlMatch?.[1]) return xmlMatch[1].trim().toLowerCase();
  const metaCharset = head.match(/<meta[^>]+charset\s*=\s*["']?([^"'\s/>;]+)/i);
  if (metaCharset?.[1]) return metaCharset[1].trim().toLowerCase();
  return 'utf-8';
}

export function decodeBytesWithCharset(bytes: Uint8Array, contentType?: string | null): string {
  const charset = detectCharset(bytes, contentType);
  if (charset && charset !== 'utf-8' && charset !== 'utf8') {
    try {
      return new TextDecoder(charset).decode(bytes);
    } catch {
      // Fallback to UTF-8 if charset label is unsupported.
    }
  }
  return new TextDecoder('utf-8').decode(bytes);
}

export async function readPublicTextFromResponse(
  response: Response,
  maxBytes = MAX_RESPONSE_BYTES,
  options: { truncateOnLimit?: boolean } = {},
): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      if (bytes + value.byteLength > maxBytes) {
        if (options.truncateOnLimit) {
          const remaining = maxBytes - bytes;
          if (remaining > 0) {
            chunks.push(value.subarray(0, remaining));
            bytes += remaining;
          }
          break;
        }
        throw new Error('Response exceeds size limit');
      }
      bytes += value.byteLength;
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  const combined = new Uint8Array(bytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return decodeBytesWithCharset(combined, response.headers.get('content-type'));
}

export async function readAudioBytesLimited(
  response: Response,
  maxBytes = MAX_TTS_BYTES,
): Promise<Uint8Array> {
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array(0);
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      if (bytes + value.byteLength > maxBytes) {
        throw new Error('Audio response exceeds size limit');
      }
      bytes += value.byteLength;
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  const combined = new Uint8Array(bytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return combined;
}

export async function safeParseJson<T extends Record<string, unknown>>(
  resp: Response,
  readText: ApiRuntimeDeps['readPublicText'],
  apiKey?: string,
): Promise<T> {
  const raw = await readText(resp);
  if (!raw.trim()) return {} as T;
  try {
    const parsed = JSON.parse(raw);
    return (parsed && typeof parsed === 'object' ? parsed : {}) as T;
  } catch {
    return {
      error: {
        message: redactSecrets(raw.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200), apiKey),
      },
    } as unknown as T;
  }
}
