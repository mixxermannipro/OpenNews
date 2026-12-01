import { lookup } from 'node:dns';
import { Agent, fetch } from 'undici';

import {
  readPublicTextFromResponse,
  sanitizeRedirectHeaders,
} from './apiCore.ts';
import { isPublicAddress, isSafeHttpUrl } from './publicHttpUrl.ts';

export { decodeBytesWithCharset } from './apiCore.ts';
export { isPublicAddress, isSafeHttpUrl } from './publicHttpUrl.ts';

const dispatcher = new Agent({
  headersTimeout: 10_000,
  bodyTimeout: 15_000,
  connectTimeout: 6_000,
  connect: {
    lookup(hostname, options, callback) {
      lookup(hostname, { all: true, family: options.family }, (error, addresses) => {
        if (error) return callback(error, '', 0);
        if (!addresses.length || !addresses.every(({ address }) => isPublicAddress(address))) {
          return callback(new Error('Hostname resolves to a non-public address'), '', 0);
        }
        if (options.all) return callback(null, addresses);
        callback(null, addresses[0].address, addresses[0].family);
      });
    },
  },
});

export interface PublicNodeFetchOptions extends NonNullable<Parameters<typeof fetch>[1]> {
  httpsOnly?: boolean;
  onRedirect?: (nextUrl: string) => void;
}

export async function fetchPublic(rawUrl: string, options: PublicNodeFetchOptions = {}) {
  const { httpsOnly, onRedirect, ...fetchOptions } = options;
  let url = rawUrl;
  let currentHeaders = fetchOptions.headers;
  const signal = fetchOptions.signal ?? AbortSignal.timeout(10_000);
  for (let redirects = 0; redirects <= 5; redirects++) {
    if (!isSafeHttpUrl(url)) throw new Error('Invalid public URL');
    if (httpsOnly && !url.startsWith('https://')) throw new Error('HTTPS required');
    const response = await fetch(url, { ...fetchOptions, headers: currentHeaders, dispatcher, redirect: 'manual', signal });
    const location = response.headers.get('location');
    if (fetchOptions.method === 'POST' || !location || ![301, 302, 303, 307, 308].includes(response.status)) {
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
    currentHeaders = currentHeaders
      ? Object.fromEntries(sanitizeRedirectHeaders(currentHeaders as HeadersInit, url, nextUrl).entries())
      : undefined;
    url = nextUrl;
  }
  throw new Error('Too many redirects');
}

export async function readPublicText(
  response: Awaited<ReturnType<typeof fetchPublic>>,
  maxBytes = 4 * 1024 * 1024,
  options: { truncateOnLimit?: boolean } = {},
): Promise<string> {
  return readPublicTextFromResponse(response as unknown as Response, maxBytes, options);
}
