import { cleanExtractedBlocks } from '../../src/lib/reader/articleBlocks.ts';
import { isTrackingPixelUrl } from '../../src/lib/reader/articleMedia.ts';
import { handlePagesApiRequest, type ExtractedArticlePayload, type PagesApiEnv } from '../../src/lib/api/pagesApi.ts';
import { hasPaywallMarkup } from '../../src/lib/api/publisherPolicy.ts';

interface PagesContext {
  request: Request;
  env: PagesApiEnv;
}

interface HTMLRewriterElement {
  tagName?: string;
  getAttribute(name: string): string | null;
  onEndTag(handler: () => void): void;
}

interface HTMLRewriterText {
  text: string;
  lastInTextNode: boolean;
}

declare class HTMLRewriter {
  on(selector: string, handlers: {
    element?: (element: HTMLRewriterElement) => void;
    text?: (text: HTMLRewriterText) => void;
  }): HTMLRewriter;
  transform(response: Response): Response;
}

// Unified with Express (DEFAULT_ARTICLE_MAX_BYTES) and SECURITY.md: 1 MiB.
export const MAX_ARTICLE_HTML_BYTES = 1 * 1024 * 1024;
// JSON-LD paywall markers can sit deep in large structured-data blocks;
// scanning only the first 32 KiB missed them. Only this inspection buffer
// grows; the hard HTML limit stays MAX_ARTICLE_HTML_BYTES.
export const MAX_LD_JSON_BUFFER_CHARS = 131_072; // 128 KiB
const MAX_ACTIVE_BLOCK_CHARS = 16_384;
const MAX_EXTRACTED_BLOCKS = 300;

export async function extractArticleWithHtmlRewriter(
  response: Response,
  finalUrl: string,
  articleTitle?: string,
): Promise<ExtractedArticlePayload> {
  const rawLength = response.headers.get('content-length');
  const declaredLength = rawLength !== null && /^\d+$/.test(rawLength.trim()) ? Number(rawLength.trim()) : null;
  if (declaredLength !== null && declaredLength > MAX_ARTICLE_HTML_BYTES) {
    await response.body?.cancel().catch(() => {});
    return { paragraphs: [], headingIndexes: [], unavailable: true };
  }

  let ogImage: string | undefined;
  let twitterImage: string | undefined;
  let ogTitle: string | undefined;
  let firstH1: string | undefined;
  let ignoreDepth = 0;
  let articleDepth = 0;
  let mainDepth = 0;
  let robotsBlocked = false;
  let paywallDetected = false;
  let ldJsonBuffer = '';
  let insideLdJson = false;

  const articleBlocks: Array<{ text: string; isHeading: boolean }> = [];
  const mainBlocks: Array<{ text: string; isHeading: boolean }> = [];
  const bodyBlocks: Array<{ text: string; isHeading: boolean }> = [];

  let activeBlock: { tag: string; buffer: string; scope: 'article' | 'main' | 'body' } | null = null;

  const pushActive = () => {
    if (!activeBlock) return;
    const text = activeBlock.buffer.replace(/\s+/g, ' ').trim();
    const isHeading = activeBlock.tag === 'h2' || activeBlock.tag === 'h3';
    if (text.length >= (isHeading ? 4 : 25)) {
      const target =
        activeBlock.scope === 'article'
          ? articleBlocks
          : activeBlock.scope === 'main'
            ? mainBlocks
            : bodyBlocks;
      if (target.length < MAX_EXTRACTED_BLOCKS) {
        target.push({ text, isHeading });
      }
    }
    activeBlock = null;
  };

  const rewriter = new HTMLRewriter()
    .on('meta[name], meta[property]', {
      element(el) {
        const name = (el.getAttribute('name') || el.getAttribute('property') || '').trim().toLowerCase();
        const content = el.getAttribute('content') || '';
        if (['robots', 'googlebot', 'bingbot', 'gptbot', 'ccbot', 'anthropic-ai'].includes(name)) {
          if (/\b(?:noarchive|noai|noimageai)\b/i.test(content)) {
            robotsBlocked = true;
          }
        }
        if ((name === 'article:content_tier' || name === 'piano:tier')
          && /^(?:locked|paid|subscriber|subscriber-only)$/i.test(content.trim())) {
          paywallDetected = true;
        }
      },
    })
    .on('[itemprop="isAccessibleForFree"]', {
      element(el) {
        if ((el.getAttribute('content') || '').trim().toLowerCase() === 'false') {
          paywallDetected = true;
        }
      },
    })
    .on('[data-paywall-state]', {
      element(el) {
        if (/^(?:locked|closed|active)$/i.test((el.getAttribute('data-paywall-state') || '').trim())) {
          paywallDetected = true;
        }
      },
    })
    .on('script[type="application/ld+json"]', {
      element(el) {
        insideLdJson = true;
        ldJsonBuffer = '';
        el.onEndTag(() => {
          insideLdJson = false;
          if (hasPaywallMarkup(ldJsonBuffer)) {
            paywallDetected = true;
          }
          ldJsonBuffer = '';
        });
      },
      text(chunk) {
        if (insideLdJson && ldJsonBuffer.length < MAX_LD_JSON_BUFFER_CHARS) {
          ldJsonBuffer += chunk.text;
        }
      },
    })
    .on('meta[property="og:image"], meta[name="twitter:image"]', {
      element(el) {
        const prop = (el.getAttribute('property') || el.getAttribute('name') || '').toLowerCase();
        const content = el.getAttribute('content');
        if (!content) return;
        try {
          const candidate = new URL(content, finalUrl);
          if (['http:', 'https:'].includes(candidate.protocol) && !isTrackingPixelUrl(candidate.href)) {
            if (prop === 'og:image' && !ogImage) ogImage = candidate.href;
            if (prop === 'twitter:image' && !twitterImage) twitterImage = candidate.href;
          }
        } catch {
          // Ignore malformed og:image/twitter:image URLs.
        }
      },
    })
    .on('meta[property="og:title"]', {
      element(el) {
        if (ogTitle) return;
        const content = (el.getAttribute('content') || '').trim();
        if (content) ogTitle = content;
      },
    })
    .on('h1', {
      text(chunk) {
        if (!firstH1) firstH1 = chunk.text.trim();
        else if (firstH1.length < 300) firstH1 = `${firstH1}${chunk.text}`.trim();
      },
    })
    .on('nav, footer, aside, script, style, noscript, svg, form, button, figcaption', {
      element(el) {
        ignoreDepth++;
        el.onEndTag(() => {
          ignoreDepth = Math.max(0, ignoreDepth - 1);
        });
      },
    })
    .on('header', {
      element(el) {
        if (articleDepth > 0) return;
        ignoreDepth++;
        el.onEndTag(() => {
          ignoreDepth = Math.max(0, ignoreDepth - 1);
        });
      },
    })
    .on('article', {
      element(el) {
        articleDepth++;
        el.onEndTag(() => {
          articleDepth = Math.max(0, articleDepth - 1);
        });
      },
    })
    .on('main', {
      element(el) {
        mainDepth++;
        el.onEndTag(() => {
          mainDepth = Math.max(0, mainDepth - 1);
        });
      },
    })
    .on('p, h2, h3, li, blockquote', {
      element(el) {
        if (ignoreDepth > 0) return;
        if (activeBlock) {
          if (activeBlock.buffer && !/\s$/.test(activeBlock.buffer) && activeBlock.buffer.length < MAX_ACTIVE_BLOCK_CHARS) {
            activeBlock.buffer += ' ';
          }
          return;
        }
        const scope = articleDepth > 0 ? 'article' : mainDepth > 0 ? 'main' : 'body';
        activeBlock = { tag: el.tagName?.toLowerCase() || 'p', buffer: '', scope };
        el.onEndTag(() => {
          pushActive();
        });
      },
      text(chunk) {
        if (ignoreDepth > 0 || !activeBlock) return;
        if (activeBlock.buffer.length < MAX_ACTIVE_BLOCK_CHARS) {
          const remaining = MAX_ACTIVE_BLOCK_CHARS - activeBlock.buffer.length;
          activeBlock.buffer += chunk.text.slice(0, remaining);
        }
      },
    });

  let sourceResponse = response;
  if (response.body) {
    let totalBytes = 0;
    const limiter = new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        totalBytes += chunk.byteLength;
        if (totalBytes > MAX_ARTICLE_HTML_BYTES) {
          controller.error(new Error('Response exceeds size limit'));
          return;
        }
        controller.enqueue(chunk);
      },
    });
    const limitedStream = response.body.pipeThrough(limiter);
    sourceResponse = new Response(limitedStream, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    });
  }

  try {
    await rewriter.transform(sourceResponse).arrayBuffer();
  } catch {
    await sourceResponse.body?.cancel().catch(() => {});
    return { paragraphs: [], headingIndexes: [], unavailable: true };
  }

  if (robotsBlocked) {
    return { paragraphs: [], headingIndexes: [], unavailable: true };
  }
  if (paywallDetected) {
    return { paragraphs: [], headingIndexes: [], unavailable: true, blockedWall: true };
  }

  const chosen =
    articleBlocks.length >= 2 ? articleBlocks : mainBlocks.length >= 2 ? mainBlocks : bodyBlocks;

  const cleaned = cleanExtractedBlocks(chosen, { title: articleTitle || ogTitle || firstH1 });
  return {
    ...cleaned,
    ogImage: ogImage ?? twitterImage,
    ...(cleaned.paragraphs.length === 0 ? { unavailable: true } : {}),
  };
}

export async function onRequest(context: PagesContext): Promise<Response> {
  return handlePagesApiRequest(context.request, context.env, {
    extractArticle: extractArticleWithHtmlRewriter,
  });
}
