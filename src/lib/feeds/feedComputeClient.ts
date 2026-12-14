import { buildHomeSections, type HomeStory } from './newsFeed';
import type { HomeTab } from '../storage/preferences';
import type { NewsArticle, NewsSource, PersonalizationProfile } from '../../types/news';
import type { FeedComputeRequest, FeedComputeResponse } from '../../workers/feedCompute.worker';

const WORKER_MIN_ARTICLES = 36;

interface PendingJob {
  resolve: (sections: Record<HomeTab, HomeStory[]>) => void;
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
      if (msg.ok && msg.sections) {
        pending.resolve(msg.sections);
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
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
  if (articles.length < WORKER_MIN_ARTICLES) {
    return buildHomeSections(articles, profile, sources, now);
  }
  if (!workerReady) {
    warmFeedComputeWorker();
    return buildHomeSections(articles, profile, sources, now);
  }
  const worker = spawnWorker();
  if (!worker) {
    return buildHomeSections(articles, profile, sources, now);
  }

  const id = nextRequestId++;
  return new Promise<Record<HomeTab, HomeStory[]>>((resolve, reject) => {
    const onAbort = () => {
      pendingJobs.delete(id);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    if (signal) {
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }

    pendingJobs.set(id, {
      resolve: (sections) => {
        signal?.removeEventListener('abort', onAbort);
        resolve(sections);
      },
      reject: () => {
        signal?.removeEventListener('abort', onAbort);
        if (signal?.aborted) {
          reject(new DOMException('Aborted', 'AbortError'));
          return;
        }
        try {
          resolve(buildHomeSections(articles, profile, sources, now));
        } catch (syncErr) {
          reject(syncErr);
        }
      },
    });

    const request: FeedComputeRequest = {
      id,
      type: 'buildHomeSections',
      articles,
      profile,
      sources,
      now,
    };
    try {
      worker.postMessage(request);
    } catch {
      pendingJobs.delete(id);
      signal?.removeEventListener('abort', onAbort);
      workerFailed = true;
      workerReady = false;
      resolve(buildHomeSections(articles, profile, sources, now));
    }
  });
}
