import { parentPort } from 'node:worker_threads';
import { JSDOM } from 'jsdom';
import type { ExtractedArticlePayload } from '../api/index.ts';
import { extractArticle, preStripHtml } from './articleExtraction.ts';
import { hasPaywallMarkup, hasRobotsNoArchiveOrNoAi } from '../api/publisherPolicy.ts';

export interface ArticleExtractWorkerInput {
  rawHtml: string;
  finalUrl: string;
  articleTitle?: string;
  responseHeaders: Array<[string, string]>;
}

export interface ArticleExtractWorkerRequest {
  type: 'extract';
  id: number;
  input: ArticleExtractWorkerInput;
}

export type ArticleExtractWorkerMessage =
  | { type: 'ready' }
  | { type: 'result'; id: number; ok: true; payload: ExtractedArticlePayload }
  | { type: 'result'; id: number; ok: false; error: string };

function runExtract(input: ArticleExtractWorkerInput): ExtractedArticlePayload {
  const headers = new Headers(input.responseHeaders);
  if (hasRobotsNoArchiveOrNoAi(headers, input.rawHtml)) {
    return { paragraphs: [], headingIndexes: [], unavailable: true };
  }
  if (hasPaywallMarkup(input.rawHtml)) {
    return { paragraphs: [], headingIndexes: [], unavailable: true, blockedWall: true };
  }
  const cleanHtml = preStripHtml(input.rawHtml);
  const dom = new JSDOM(cleanHtml, { url: input.finalUrl });
  try {
    const extracted = extractArticle(dom.window.document, input.finalUrl, input.articleTitle);
    if (extracted.paragraphs.length > 0) return extracted;
    return { ...extracted, unavailable: true };
  } finally {
    dom.window.close();
  }
}

if (parentPort) {
  const port = parentPort;
  // Warm JSDOM + Readability before signaling ready so the first request's parse timeout
  // is not consumed by one-time V8 JIT / parser initialization.
  try {
    const warmDom = new JSDOM('<!doctype html><html><body><article><p>warmup</p></article></body></html>');
    extractArticle(warmDom.window.document, 'https://opennews.invalid/');
    warmDom.window.close();
  } catch {
    // Ignore warmup failures; actual extract errors are reported per request
  }
  port.on('message', (msg: ArticleExtractWorkerRequest) => {
    if (!msg || msg.type !== 'extract') return;
    try {
      const payload = runExtract(msg.input);
      port.postMessage({ type: 'result', id: msg.id, ok: true, payload } satisfies ArticleExtractWorkerMessage);
    } catch (err) {
      port.postMessage({
        type: 'result',
        id: msg.id,
        ok: false,
        error: err instanceof Error ? err.message : 'Article extraction failed',
      } satisfies ArticleExtractWorkerMessage);
    }
  });
  port.postMessage({ type: 'ready' } satisfies ArticleExtractWorkerMessage);
}
