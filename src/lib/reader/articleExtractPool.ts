import { Worker } from 'node:worker_threads';
import {
  ArticleExtractHttpError,
  DEFAULT_ARTICLE_MAX_BYTES,
  type ExtractedArticlePayload,
} from '../api/index.ts';
import type {
  ArticleExtractWorkerInput,
  ArticleExtractWorkerMessage,
  ArticleExtractWorkerRequest,
} from './articleExtractWorker.ts';

export interface ArticleExtractLimits {
  maxHtmlBytes: number;
  timeoutMs: number;
  maxConcurrent: number;
  maxQueue: number;
  retryAfterSeconds: number;
}

const DEFAULT_TIMEOUT_MS = 3_000;
const DEFAULT_CONCURRENCY = 2;
const DEFAULT_MAX_QUEUE = 8;
const DEFAULT_RETRY_AFTER_SECONDS = 5;
const MAX_JOBS_PER_WORKER = 100;
const IDLE_WORKER_TTL_MS = 60_000;
const STARTUP_TIMEOUT_MIN_MS = 15_000;

function parseBoundedInt(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (!raw || !raw.trim()) return fallback;
  const parsed = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

export function readArticleExtractLimits(
  env: Record<string, string | undefined> = process.env,
): ArticleExtractLimits {
  return {
    maxHtmlBytes: parseBoundedInt(
      env.OPENNEWS_ARTICLE_MAX_BYTES,
      DEFAULT_ARTICLE_MAX_BYTES,
      65_536,
      4 * 1024 * 1024,
    ),
    timeoutMs: parseBoundedInt(
      env.OPENNEWS_ARTICLE_PARSE_TIMEOUT_MS,
      DEFAULT_TIMEOUT_MS,
      200,
      15_000,
    ),
    maxConcurrent: parseBoundedInt(
      env.OPENNEWS_ARTICLE_PARSE_CONCURRENCY,
      DEFAULT_CONCURRENCY,
      1,
      8,
    ),
    maxQueue: parseBoundedInt(
      env.OPENNEWS_ARTICLE_PARSE_MAX_QUEUE,
      DEFAULT_MAX_QUEUE,
      0,
      64,
    ),
    retryAfterSeconds: DEFAULT_RETRY_AFTER_SECONDS,
  };
}

interface QueuedExtractJob {
  input: ArticleExtractWorkerInput;
  resolve: (value: ExtractedArticlePayload) => void;
  reject: (reason?: unknown) => void;
}

interface ActiveWorkerJob {
  id: number;
  resolve: (value: ExtractedArticlePayload) => void;
  reject: (reason?: unknown) => void;
  parseTimer?: ReturnType<typeof setTimeout>;
  settled: boolean;
}

interface PoolWorker {
  worker: Worker;
  ready: Promise<void>;
  jobsHandled: number;
  idleTimer?: ReturnType<typeof setTimeout>;
  terminated: boolean;
  currentJob?: ActiveWorkerJob;
}

export interface ArticleExtractRunner {
  readonly limits: ArticleExtractLimits;
  extract(
    rawHtml: string,
    finalUrl: string,
    articleTitle?: string,
    responseHeaders?: Array<[string, string]>,
  ): Promise<ExtractedArticlePayload>;
  close(): Promise<void>;
}

const WORKER_URL = new URL('./articleExtractWorker.ts', import.meta.url);

export function createArticleExtractRunner(
  overrides: Partial<ArticleExtractLimits> = {},
  env: Record<string, string | undefined> = process.env,
): ArticleExtractRunner {
  const base = readArticleExtractLimits(env);
  const limits: ArticleExtractLimits = {
    maxHtmlBytes: overrides.maxHtmlBytes ?? base.maxHtmlBytes,
    timeoutMs: overrides.timeoutMs ?? base.timeoutMs,
    maxConcurrent: overrides.maxConcurrent ?? base.maxConcurrent,
    maxQueue: overrides.maxQueue ?? base.maxQueue,
    retryAfterSeconds: overrides.retryAfterSeconds ?? base.retryAfterSeconds,
  };

  let activeCount = 0;
  let closed = false;
  let nextJobId = 0;
  const queue: QueuedExtractJob[] = [];
  const allWorkers = new Set<PoolWorker>();
  const idleWorkers: PoolWorker[] = [];

  const destroyWorker = (pw: PoolWorker) => {
    const idleIdx = idleWorkers.indexOf(pw);
    if (idleIdx !== -1) {
      idleWorkers.splice(idleIdx, 1);
    }
    if (pw.idleTimer) {
      clearTimeout(pw.idleTimer);
      pw.idleTimer = undefined;
    }
    if (pw.terminated) return;
    pw.terminated = true;
    allWorkers.delete(pw);
    void pw.worker.terminate().catch(() => {});
  };

  const spawnWorker = (): PoolWorker => {
    const worker = new Worker(WORKER_URL, {
      execArgv: ['--import', 'tsx'],
      resourceLimits: { maxOldGenerationSizeMb: 512 },
    });

    let resolveReady!: () => void;
    let rejectReady!: (err: unknown) => void;
    let readySettled = false;

    const ready = new Promise<void>((res, rej) => {
      resolveReady = res;
      rejectReady = rej;
    });
    ready.catch(() => {});

    const pw: PoolWorker = {
      worker,
      ready,
      jobsHandled: 0,
      terminated: false,
    };
    allWorkers.add(pw);

    const startupTimeoutMs = Math.max(STARTUP_TIMEOUT_MIN_MS, limits.timeoutMs * 4);
    const startupTimer = setTimeout(() => {
      if (!readySettled) {
        readySettled = true;
        destroyWorker(pw);
        rejectReady(new ArticleExtractHttpError(502, 'Artikel-Worker konnte nicht rechtzeitig gestartet werden.'));
      }
    }, startupTimeoutMs);
    startupTimer.unref();

    worker.on('message', (msg: ArticleExtractWorkerMessage) => {
      if (msg?.type === 'ready') {
        if (!readySettled) {
          readySettled = true;
          clearTimeout(startupTimer);
          resolveReady();
        }
        return;
      }

      if (msg?.type === 'result') {
        const job = pw.currentJob;
        if (!job || job.id !== msg.id || job.settled) return;
        job.settled = true;
        if (job.parseTimer) clearTimeout(job.parseTimer);
        pw.currentJob = undefined;
        pw.jobsHandled++;

        if (!closed && !pw.terminated && pw.jobsHandled < MAX_JOBS_PER_WORKER) {
          pw.worker.unref();
          pw.idleTimer = setTimeout(() => {
            destroyWorker(pw);
          }, IDLE_WORKER_TTL_MS);
          pw.idleTimer.unref();
          idleWorkers.push(pw);
        } else {
          destroyWorker(pw);
        }

        if (msg.ok) {
          job.resolve(msg.payload);
        } else {
          job.reject(new Error(msg.error || 'Artikel-Extraktion fehlgeschlagen.'));
        }
      }
    });

    worker.on('error', (err) => {
      destroyWorker(pw);
      if (!readySettled) {
        readySettled = true;
        clearTimeout(startupTimer);
        rejectReady(err);
      }
      const job = pw.currentJob;
      if (job && !job.settled) {
        job.settled = true;
        if (job.parseTimer) clearTimeout(job.parseTimer);
        pw.currentJob = undefined;
        const code = err && typeof err === 'object' && 'code' in err ? (err as { code?: string }).code : undefined;
        if (code === 'ERR_WORKER_OUT_OF_MEMORY') {
          job.reject(new ArticleExtractHttpError(413, 'Artikel-HTML benötigt zu viel Arbeitsspeicher.'));
        } else {
          job.reject(new ArticleExtractHttpError(502, 'Artikel-Extraktion fehlgeschlagen.'));
        }
      }
    });

    worker.on('exit', (code) => {
      destroyWorker(pw);
      if (!readySettled) {
        readySettled = true;
        clearTimeout(startupTimer);
        rejectReady(new ArticleExtractHttpError(502, `Artikel-Worker unerwartet beendet (${code}).`));
      }
      const job = pw.currentJob;
      if (job && !job.settled) {
        job.settled = true;
        if (job.parseTimer) clearTimeout(job.parseTimer);
        pw.currentJob = undefined;
        job.reject(new ArticleExtractHttpError(502, `Artikel-Extraktion unerwartet beendet (${code}).`));
      }
    });

    return pw;
  };

  const acquireWorker = (): PoolWorker => {
    while (idleWorkers.length > 0) {
      const pw = idleWorkers.pop()!;
      if (pw.idleTimer) {
        clearTimeout(pw.idleTimer);
        pw.idleTimer = undefined;
      }
      if (!pw.terminated) {
        pw.worker.ref();
        return pw;
      }
    }
    return spawnWorker();
  };

  const runJob = async (input: ArticleExtractWorkerInput): Promise<ExtractedArticlePayload> => {
    const pw = acquireWorker();
    try {
      await pw.ready;
    } catch (err) {
      destroyWorker(pw);
      if (closed) {
        throw new ArticleExtractHttpError(503, 'Artikel-Verarbeitung wurde gestoppt.', limits.retryAfterSeconds);
      }
      if (err instanceof ArticleExtractHttpError) throw err;
      throw new ArticleExtractHttpError(502, 'Artikel-Worker konnte nicht gestartet werden.');
    }

    if (closed || pw.terminated) {
      destroyWorker(pw);
      throw new ArticleExtractHttpError(503, 'Artikel-Verarbeitung wird beendet.', limits.retryAfterSeconds);
    }

    return new Promise<ExtractedArticlePayload>((resolve, reject) => {
      const id = ++nextJobId;
      const job: ActiveWorkerJob = { id, resolve, reject, settled: false };
      pw.currentJob = job;

      job.parseTimer = setTimeout(() => {
        if (job.settled) return;
        job.settled = true;
        pw.currentJob = undefined;
        destroyWorker(pw);
        job.reject(
          new ArticleExtractHttpError(
            504,
            'Artikel-Extraktion hat das Zeitlimit überschritten.',
          ),
        );
      }, limits.timeoutMs);

      pw.worker.postMessage({
        type: 'extract',
        id,
        input,
      } satisfies ArticleExtractWorkerRequest);
    });
  };

  const pumpQueue = () => {
    while (!closed && activeCount < limits.maxConcurrent && queue.length > 0) {
      const job = queue.shift();
      if (!job) break;
      activeCount++;
      runJob(job.input)
        .then(job.resolve, job.reject)
        .finally(() => {
          activeCount = Math.max(0, activeCount - 1);
          pumpQueue();
        });
    }
  };

  return {
    limits,
    async extract(rawHtml, finalUrl, articleTitle, responseHeaders = []) {
      if (closed) {
        throw new ArticleExtractHttpError(
          503,
          'Artikel-Verarbeitung wird beendet.',
          limits.retryAfterSeconds,
        );
      }
      if (Buffer.byteLength(rawHtml, 'utf8') > limits.maxHtmlBytes) {
        throw new ArticleExtractHttpError(
          413,
          'Artikel-HTML überschreitet das Größenlimit.',
        );
      }
      if (activeCount >= limits.maxConcurrent && queue.length >= limits.maxQueue) {
        throw new ArticleExtractHttpError(
          503,
          'Artikel-Verarbeitung ist ausgelastet. Bitte versuche es gleich erneut.',
          limits.retryAfterSeconds,
        );
      }

      return new Promise<ExtractedArticlePayload>((resolve, reject) => {
        queue.push({
          input: { rawHtml, finalUrl, articleTitle, responseHeaders },
          resolve,
          reject,
        });
        pumpQueue();
      });
    },
    async close() {
      closed = true;
      while (queue.length > 0) {
        const job = queue.shift();
        job?.reject(
          new ArticleExtractHttpError(
            503,
            'Artikel-Verarbeitung wurde gestoppt.',
            limits.retryAfterSeconds,
          ),
        );
      }
      const workers = [...allWorkers];
      idleWorkers.length = 0;
      await Promise.all(
        workers.map(async (pw) => {
          if (pw.idleTimer) {
            clearTimeout(pw.idleTimer);
            pw.idleTimer = undefined;
          }
          if (pw.currentJob && !pw.currentJob.settled) {
            const job = pw.currentJob;
            job.settled = true;
            if (job.parseTimer) clearTimeout(job.parseTimer);
            pw.currentJob = undefined;
            job.reject(
              new ArticleExtractHttpError(
                503,
                'Artikel-Verarbeitung wurde gestoppt.',
                limits.retryAfterSeconds,
              ),
            );
          }
          pw.terminated = true;
          allWorkers.delete(pw);
          await pw.worker.terminate().catch(() => {});
        }),
      );
    },
  };
}
