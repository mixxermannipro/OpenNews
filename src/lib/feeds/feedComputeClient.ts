import { buildHomeSections, type HomeStory } from './newsFeed';
import type { ArticleSearchIndex } from '../search/articleSearch';
import type { HomeTab } from '../storage/preferences';
import type { NewsArticle, NewsSource, PersonalizationProfile } from '../../types/news';
import type {
  DiscoverComputeParams,
  DiscoverComputeResult,
  FeedComputeRequest,
  FeedComputeResponse,
} from '../../workers/feedCompute.worker';

export const WORKER_MIN_ARTICLES = 36;

interface PendingJob {
  resolve: (response: FeedComputeResponse) => void;
  reject: (err: unknown) => void;
}

let workerInstance: Worker | null = null;
let workerReady = false;
let workerFailed = false;
let nextRequestId = 1;
const pendingJobs = new Map<number, PendingJob>();

function spawnWorker(): Worker | null {
  if (workerFailed || typeof Worker === 'undefined') return null;
  if (workerInstance) return workerInstance;
  try {
    const worker = new Worker(new URL('../../workers/feedCompute.worker.ts', import.meta.url), {
      type: 'module',
    });
    worker.addEventListener('message', (event: MessageEvent<FeedComputeResponse>) => {
      workerReady = true;
      const msg = event.data;
      if (!msg) return;
      const pending = pendingJobs.get(msg.id);
      if (!pending) return;
      pendingJobs.delete(msg.id);
      if (msg.ok) {
        pending.resolve(msg);
      } else {
        pending.reject(new Error(msg.error || 'Worker computation failed'));
      }
    });
    worker.addEventListener('error', () => {
      workerFailed = true;
      workerReady = false;
      try {
        worker.terminate();
      } catch {
        // Ignore termination errors
      }
      workerInstance = null;
      for (const [id, job] of pendingJobs) {
        pendingJobs.delete(id);
        job.reject(new Error('Worker crashed'));
      }
    });
    workerInstance = worker;
    return worker;
  } catch {
    workerFailed = true;
    return null;
  }
}

export function isFeedComputeWorkerReady(): boolean {
  return workerReady && !workerFailed && typeof Worker !== 'undefined';
}

/**
 * Pre-warms the feed computation Web Worker after first paint so subsequent
 * clustering/ranking updates run off the main thread without blocking LCP.
 */
export function warmFeedComputeWorker(): void {
  if (workerInstance || workerFailed || typeof Worker === 'undefined') return;
  const start = () => {
    const worker = spawnWorker();
    if (worker) {
      workerReady = true;
    }
  };
  if (typeof window !== 'undefined') {
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
    if (typeof ric === 'function') {
      ric(start, { timeout: 2500 });
      return;
    }
    window.setTimeout(start, 800);
  }
}

export function resetFeedComputeWorker(): void {
  if (workerInstance) {
    try {
      workerInstance.terminate();
    } catch {
      // Ignore termination errors
    }
    workerInstance = null;
  }
  workerReady = false;
  workerFailed = false;
  for (const [id, job] of pendingJobs) {
    pendingJobs.delete(id);
    job.reject(new Error('Worker reset'));
  }
}

async function runWorkerTask<T>(
  articleCount: number,
  buildRequest: (id: number) => FeedComputeRequest,
  extractResult: (response: FeedComputeResponse) => T | undefined,
  fallback: () => T | Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
  if (articleCount < WORKER_MIN_ARTICLES) {
    return fallback();
  }
  if (!workerReady) {
    warmFeedComputeWorker();
    return fallback();
  }
  const worker = spawnWorker();
  if (!worker) {
    return fallback();
  }

  const id = nextRequestId++;
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      pendingJobs.delete(id);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    const resolveWithFallback = () => {
      if (signal?.aborted) {
        reject(new DOMException('Aborted', 'AbortError'));
        return;
      }
      Promise.resolve()
        .then(() => fallback())
        .then(resolve, reject);
    };
    if (signal) {
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }

    pendingJobs.set(id, {
      resolve: (response) => {
        signal?.removeEventListener('abort', onAbort);
        const value = extractResult(response);
        if (value !== undefined) {
          resolve(value);
        } else {
          resolveWithFallback();
        }
      },
      reject: () => {
        signal?.removeEventListener('abort', onAbort);
        resolveWithFallback();
      },
    });

    try {
      worker.postMessage(buildRequest(id));
    } catch {
      pendingJobs.delete(id);
      signal?.removeEventListener('abort', onAbort);
      workerFailed = true;
      workerReady = false;
      resolveWithFallback();
    }
  });
}

/**
 * Computes Home feed sections (Heute / Für dich / Neueste) with clustering and ranking.
 * Uses the pre-warmed Web Worker for larger payloads so heavy work stays off the main
 * thread without adding a cold worker download waterfall to initial LCP.
 */
export async function computeHomeSectionsAsync(
  articles: NewsArticle[],
  profile: PersonalizationProfile,
  sources: NewsSource[],
  now: number,
  signal?: AbortSignal,
): Promise<Record<HomeTab, HomeStory[]>> {
  return runWorkerTask(
    articles.length,
    (id) => ({
      id,
      type: 'buildHomeSections',
      articles,
      profile,
      sources,
      now,
    }),
    (response) => response.sections,
    () => buildHomeSections(articles, profile, sources, now),
    signal,
  );
}

/**
 * Computes curated Discover stories and trending topics in a single clustering pass.
 * Offloads to the pre-warmed Web Worker when `articles.length >= WORKER_MIN_ARTICLES`
 * and falls back cleanly to the main thread when unavailable or on Worker error.
 */
export async function computeDiscoverDataAsync(
  params: DiscoverComputeParams,
  signal?: AbortSignal,
): Promise<DiscoverComputeResult> {
  return runWorkerTask(
    params.articles.length,
    (id) => ({
      id,
      type: 'computeDiscoverData',
      ...params,
    }),
    (response) => response.discover,
    async () => {
      const { computeDiscoverData } = await import('../../workers/feedCompute.worker');
      return computeDiscoverData(params);
    },
    signal,
  );
}

/**
 * Builds the pre-normalized article search index.
 * Offloads to the pre-warmed Web Worker when `articles.length >= WORKER_MIN_ARTICLES`
 * and falls back cleanly to the main thread when unavailable or on Worker error.
 */
export async function computeArticleSearchIndexAsync(
  articles: NewsArticle[],
  offlineTextByLink?: Record<string, string>,
  signal?: AbortSignal,
): Promise<ArticleSearchIndex> {
  return runWorkerTask(
    articles.length,
    (id) => ({
      id,
      type: 'buildArticleSearchIndex',
      articles,
      offlineTextByLink,
    }),
    (response) => response.searchIndex,
    async () => {
      const { buildArticleSearchIndex } = await import('../search/articleSearch');
      return buildArticleSearchIndex(articles, offlineTextByLink);
    },
    signal,
  );
}
