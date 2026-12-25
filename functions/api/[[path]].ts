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
export const MAX_ACTIVE_BLOCK_CHARS = 16_384;
export const MAX_EXTRACTED_BLOCKS = 300;
// Unified with Express Readability maxElemsToParse to bound Cloudflare Worker CPU.
export const MAX_PROCESSED_ELEMENTS = 30_000;
const MAX_RAW_BLOCKS_PER_SCOPE = 600;
const MAX_NOISE_STACK_DEPTH = 64;

const HARD_NOISE_SELECTOR =
  'nav, footer, aside, script, style, noscript, template, iframe, svg, form, button, figcaption';
const NOISE_ROLES = new Set(['navigation', 'banner', 'complementary', 'contentinfo']);
const SKIP_HEURISTIC_TAGS = new Set([
  'html',
  'body',
  'article',
  'main',
  'h1',
  'nav',
  'footer',
  'aside',
  'script',
  'style',
  'noscript',
  'template',
  'iframe',
  'svg',
  'form',
  'button',
  'figcaption',
]);

// Substring matches mirroring Express NOISE_SELECTORS (src/lib/reader/articleExtraction.ts)
// plus well-known consent-management vendors.
const NOISE_SUBSTRING_RE =
  /breadcrumb|paywall|consent|cookie|newsletter|outbrain|taboola|more-stories|recommendations?|audio-?player|podcast-player|print-error|print-notice|onetrust|cookiebot|didomi|sourcepoint|usercentrics|quantcast|sp_message|disqus/i;

// Token-bounded matches for shorter/ambiguous noise words so editorial names like
// "lead", "header", "commentary", "social-policy", or "market-share" are preserved.
const NOISE_COMPOUND_RE =
  /(?:^|[\s_-])(?:advert|advertis(?:ement|ing)|adslot|ad-?(?:slot|unit|container|box|wrapper|banner)|sponsored|dfp|gpt-ad|promotional|promo-?(?:box|banner|card|cta|unit|bar|block|container|wrapper|module|teaser|strip)|comments|comment-?(?:section|list|box|form|thread|widget|count|area|container|wrapper)|share-?(?:bar|box|buttons?|links?|tools?|widget|article|menu|container|panel|strip|list|icons?|actions?)|social-?(?:bar|box|buttons?|links?|tools?|widget|share|menu|container|panel|strip|list|icons?|follow|media)|related-?(?:articles?|links?|stories|posts?|content|items?|box|section|list|topics?|news|reads?|module|widget|cards?|container|block|wrapper)|read-?more|also-?read|further-?reading|subscribe-?(?:box|banner|card|cta|form|modal|widget|prompt|bar|wall|panel|module|now|teaser|block|container|wrapper|signup)?|subscription-?(?:box|banner|card|cta|form|modal|widget|prompt|bar|wall|panel|module)|paywall-?(?:box|banner|cta|modal|wall|prompt|teaser)|sharing)(?=$|[\s_-])/i;

const NOISE_WHOLE_TOKEN_RE = /(?:^|\s)(?:ads?|adv|cmp|gdpr|promo|share|social|related)(?=$|\s)/i;

function isNoiseAttrValue(value: string | null): boolean {
  if (!value) return false;
  return NOISE_SUBSTRING_RE.test(value) || NOISE_COMPOUND_RE.test(value) || NOISE_WHOLE_TOKEN_RE.test(value);
}

function isHeuristicNoiseElement(el: HTMLRewriterElement): boolean {
  const tag = (el.tagName || '').toLowerCase();
  if (!tag || SKIP_HEURISTIC_TAGS.has(tag)) return false;

  const role = (el.getAttribute('role') || '').trim().toLowerCase();
  if (role && NOISE_ROLES.has(role)) return true;

  if ((el.getAttribute('aria-hidden') || '').trim().toLowerCase() === 'true') return true;
  if (el.getAttribute('hidden') !== null) return true;

  return (
    isNoiseAttrValue(el.getAttribute('class'))
    || isNoiseAttrValue(el.getAttribute('id'))
    || isNoiseAttrValue(el.getAttribute('aria-label'))
    || isNoiseAttrValue(el.getAttribute('data-component'))
    || isNoiseAttrValue(el.getAttribute('data-testid'))
  );
}

interface CandidateBlock {
  text: string;
  isHeading: boolean;
  noiseIds: number[];
}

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
  let processedElements = 0;
  let elementCapReached = false;
  let robotsBlocked = false;
  let paywallDetected = false;
  let ldJsonBuffer = '';
  let insideLdJson = false;
  let nextNoiseId = 0;
  const noiseStack: number[] = [];
  const rescuedContainerIds = new Set<number>();

  const articleBlocks: CandidateBlock[] = [];
  const mainBlocks: CandidateBlock[] = [];
  const bodyBlocks: CandidateBlock[] = [];

  let activeBlock: {
    tag: string;
    buffer: string;
    scope: 'article' | 'main' | 'body';
    noiseIds: number[];
  } | null = null;

  const rescueOpenNoiseContainers = () => {
    for (const id of noiseStack) {
      rescuedContainerIds.add(id);
    }
  };

  const hasNestedNoise = (blockNoiseIds: number[]): boolean => {
    if (noiseStack.length === 0) return false;
    if (noiseStack.length === blockNoiseIds.length) {
      return noiseStack.some((id, index) => id !== blockNoiseIds[index]);
    }
    return noiseStack.some(id => !blockNoiseIds.includes(id));
  };

  const pushActive = () => {
    if (!activeBlock) return;
    const text = activeBlock.buffer
      .replace(/\u00a0/g, ' ')
      .replace(/[\u00ad\u200b-\u200d\ufeff]/g, '')
      .replace(/\s+/g, ' ')
      .replace(/\s+([,.;:!?])/g, '$1')
      .trim();
    const isHeading = activeBlock.tag === 'h2' || activeBlock.tag === 'h3';
    if (text.length >= (isHeading ? 4 : 25)) {
      const target =
        activeBlock.scope === 'article'
          ? articleBlocks
          : activeBlock.scope === 'main'
            ? mainBlocks
            : bodyBlocks;
      if (target.length < MAX_RAW_BLOCKS_PER_SCOPE) {
        target.push({ text, isHeading, noiseIds: activeBlock.noiseIds });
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
    .on('*', {
      element(el) {
        processedElements++;
        if (processedElements > MAX_PROCESSED_ELEMENTS) {
          elementCapReached = true;
          return;
        }
        if (ignoreDepth > 0 || noiseStack.length >= MAX_NOISE_STACK_DEPTH) return;
        if (!isHeuristicNoiseElement(el)) return;
        const id = ++nextNoiseId;
        noiseStack.push(id);
        el.onEndTag(() => {
          const idx = noiseStack.lastIndexOf(id);
          if (idx !== -1) noiseStack.splice(idx, 1);
        });
      },
    })
    .on('h1', {
      element() {
        if (elementCapReached) return;
        rescueOpenNoiseContainers();
      },
      text(chunk) {
        if (elementCapReached) return;
        if (!firstH1) firstH1 = chunk.text.trim();
        else if (firstH1.length < 300) firstH1 = `${firstH1}${chunk.text}`.trim();
      },
    })
    .on(HARD_NOISE_SELECTOR, {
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
        rescueOpenNoiseContainers();
        articleDepth++;
        el.onEndTag(() => {
          articleDepth = Math.max(0, articleDepth - 1);
        });
      },
    })
    .on('main', {
      element(el) {
        rescueOpenNoiseContainers();
        mainDepth++;
        el.onEndTag(() => {
          mainDepth = Math.max(0, mainDepth - 1);
        });
      },
    })
    .on('br', {
      element() {
        if (ignoreDepth > 0 || !activeBlock || hasNestedNoise(activeBlock.noiseIds)) return;
        if (activeBlock.buffer && !/\s$/.test(activeBlock.buffer) && activeBlock.buffer.length < MAX_ACTIVE_BLOCK_CHARS) {
          activeBlock.buffer += ' ';
        }
      },
    })
    .on('p, h2, h3, li, blockquote', {
      element(el) {
        if (elementCapReached || ignoreDepth > 0) return;
        if (activeBlock) {
          if (
            !hasNestedNoise(activeBlock.noiseIds)
            && activeBlock.buffer
            && !/\s$/.test(activeBlock.buffer)
            && activeBlock.buffer.length < MAX_ACTIVE_BLOCK_CHARS
          ) {
            activeBlock.buffer += ' ';
          }
          return;
        }
        const scope = articleDepth > 0 ? 'article' : mainDepth > 0 ? 'main' : 'body';
        activeBlock = {
          tag: el.tagName?.toLowerCase() || 'p',
          buffer: '',
          scope,
          noiseIds: noiseStack.length > 0 ? [...noiseStack] : [],
        };
        el.onEndTag(() => {
          pushActive();
        });
      },
      text(chunk) {
        if (ignoreDepth > 0 || !activeBlock || hasNestedNoise(activeBlock.noiseIds)) return;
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

  const keepRescued = (blocks: CandidateBlock[]): Array<{ text: string; isHeading: boolean }> =>
    blocks
      .filter(block => block.noiseIds.every(id => rescuedContainerIds.has(id)))
      .slice(0, MAX_EXTRACTED_BLOCKS)
      .map(({ text, isHeading }) => ({ text, isHeading }));

  const cleanArticleBlocks = keepRescued(articleBlocks);
  const cleanMainBlocks = keepRescued(mainBlocks);
  const cleanBodyBlocks = keepRescued(bodyBlocks);

  const chosen =
    cleanArticleBlocks.length >= 2
      ? cleanArticleBlocks
      : cleanMainBlocks.length >= 2
        ? cleanMainBlocks
        : cleanBodyBlocks;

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
