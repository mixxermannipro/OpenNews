import { Capacitor } from '@capacitor/core';
import type { NewsArticle } from '../../types/news';
import { extractNativeArticle } from '../feeds/nativeFeed';
import {
  isOfflineStorageSupported,
  listOfflineArticleLinks,
  storeOfflineArticle,
} from './offlineArticle';
import { isLikelyPaywalledArticle } from '../api/publisherPolicy';
import { recipientHostOf, recordTransfer } from '../storage/transparencyLog';

export interface OfflinePackProgress {
  total: number;
  completed: number;
  newlySaved: number;
  alreadyOffline: number;
  failed: number;
  currentTitle: string;
}

export interface OfflinePackResult {
  total: number;
  newlySaved: number;
  alreadyOffline: number;
  failed: number;
  aborted: boolean;
}

export interface OfflinePackExtractorResult {
  paragraphs?: string[];
  headingIndexes?: number[];
  ogImage?: string;
  unavailable?: boolean;
}

export interface DownloadArticlesForOfflineOptions {
  maxCount?: number;
  concurrency?: number;
  manual?: boolean;
  readIds?: ReadonlySet<string>;
  fullTextSourceIds?: ReadonlySet<string>;
  signal?: AbortSignal;
  onProgress?: (progress: OfflinePackProgress) => void;
  extractArticle?: (article: NewsArticle, signal?: AbortSignal) => Promise<OfflinePackExtractorResult | null>;
}

async function defaultExtractArticle(
  article: NewsArticle,
  signal?: AbortSignal,
): Promise<OfflinePackExtractorResult | null> {
  if (Capacitor.isNativePlatform()) {
    recordTransfer({ category: 'extract', recipient: recipientHostOf(article.link), path: 'direct' });
    return extractNativeArticle(article.link, article.title);
  }
  recordTransfer({ category: 'extract', recipient: 'OpenNews-Server', path: 'server' });
  const response = await fetch(
    `/api/article/extract?url=${encodeURIComponent(article.link)}&title=${encodeURIComponent(article.title.slice(0, 200))}&preload=1`,
    { signal },
  );
  if (!response.ok) return null;
  return (await response.json()) as OfflinePackExtractorResult;
}

function buildFallbackParagraphs(article: NewsArticle): string[] {
  const existing = article.paragraphs.map(p => p.trim()).filter(Boolean);
  if (existing.length > 0) return existing;
  const summary = article.summary.trim();
  return summary ? [summary] : [article.title];
}

/**
 * Downloads recent feed articles into IndexedDB for offline reading ("Für unterwegs laden").
 * Prioritizes unread articles when readIds is provided, uses full-text extraction for allowed
 * free sources, and falls back cleanly to feed text so every selected article stays readable offline.
 */
export async function downloadArticlesForOffline(
  articles: readonly NewsArticle[],
  options: DownloadArticlesForOfflineOptions = {},
): Promise<OfflinePackResult> {
  if (!isOfflineStorageSupported() || articles.length === 0) {
    return { total: 0, newlySaved: 0, alreadyOffline: 0, failed: 0, aborted: false };
  }

  const maxCount = Math.max(1, options.maxCount ?? 25);
  const concurrency = Math.max(1, Math.min(4, options.concurrency ?? 3));
  const manual = options.manual ?? true;
  const extract = options.extractArticle ?? defaultExtractArticle;
  const readIds = options.readIds;

  const prioritized = readIds && readIds.size > 0
    ? [
      ...articles.filter(article => !readIds.has(article.id)),
      ...articles.filter(article => readIds.has(article.id)),
    ]
    : articles;

  const existingLinks = new Set(await listOfflineArticleLinks());
  const deduped: NewsArticle[] = [];
  const seenLinks = new Set<string>();
  for (const article of prioritized) {
    if (!article.link || seenLinks.has(article.link)) continue;
    seenLinks.add(article.link);
    deduped.push(article);
    if (deduped.length >= maxCount) break;
  }

  const pending: NewsArticle[] = [];
  let alreadyOffline = 0;
  for (const article of deduped) {
    if (existingLinks.has(article.link)) {
      alreadyOffline++;
    } else {
      pending.push(article);
    }
  }

  const total = pending.length;
  let completed = 0;
  let newlySaved = 0;
  let failed = 0;

  if (total === 0) {
    options.onProgress?.({
      total: 0,
      completed: 0,
      newlySaved: 0,
      alreadyOffline,
      failed: 0,
      currentTitle: '',
    });
    return { total: 0, newlySaved: 0, alreadyOffline, failed: 0, aborted: false };
  }

  let cursor = 0;
  const worker = async () => {
    while (cursor < pending.length) {
      if (options.signal?.aborted) return;
      const article = pending[cursor++];
      options.onProgress?.({
        total,
        completed,
        newlySaved,
        alreadyOffline,
        failed,
        currentTitle: article.title,
      });

      try {
        let paragraphs = buildFallbackParagraphs(article);
        let headingIndexes: number[] = [];
        let imageUrl = article.imageUrl;

        const canExtract = !isLikelyPaywalledArticle(article)
          && (!options.fullTextSourceIds || options.fullTextSourceIds.has(article.sourceId));

        if (canExtract) {
          try {
            const extracted = await extract(article, options.signal);
            if (extracted && !extracted.unavailable && extracted.paragraphs && extracted.paragraphs.length > 0) {
              paragraphs = extracted.paragraphs;
              headingIndexes = extracted.headingIndexes ?? [];
              imageUrl = imageUrl || extracted.ogImage;
            }
          } catch {
            // Fall back to feed summary/paragraphs cleanly
          }
        }

        if (options.signal?.aborted) return;
        await storeOfflineArticle(article.link, paragraphs, headingIndexes, imageUrl, {
          manual,
          skipCrossOriginImageFetch: true,
        });
        newlySaved++;
      } catch {
        failed++;
      } finally {
        completed++;
        options.onProgress?.({
          total,
          completed,
          newlySaved,
          alreadyOffline,
          failed,
          currentTitle: article.title,
        });
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, pending.length) }, () => worker()));

  return {
    total,
    newlySaved,
    alreadyOffline,
    failed,
    aborted: Boolean(options.signal?.aborted),
  };
}
