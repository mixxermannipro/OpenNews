import { Readability } from '@mozilla/readability';
import {
  cleanExtractedBlocks,
  preStripHtml,
  type CleanArticleResult,
  type ExtractedBlock,
} from './articleBlocks.ts';
import { isTrackingPixelUrl } from './articleMedia.ts';

export { cleanExtractedBlocks, preStripHtml, type CleanArticleResult, type ExtractedBlock };

export interface ExtractedArticle extends CleanArticleResult {
  ogImage?: string;
}

const NOISE_SELECTORS = [
  'script',
  'style',
  'noscript',
  'template',
  'iframe',
  'form',
  'button',
  'svg',
  'nav',
  'aside',
  '[role="navigation"]',
  '[role="banner"]',
  '[role="complementary"]',
  '[role="contentinfo"]',
  '[aria-hidden="true"]',
  '[hidden]',
  '[aria-label*="breadcrumb" i]',
  '[class*="breadcrumb" i]',
  '[id*="breadcrumb" i]',
  '[class*="paywall" i]',
  '[id*="paywall" i]',
  '[data-component*="paywall" i]',
  '[class*="consent" i]',
  '[id*="consent" i]',
  '[class*="cookie" i]',
  '[id*="cookie" i]',
  '[class*="newsletter" i]',
  '[class*="outbrain" i]',
  '[class*="taboola" i]',
  '[class*="related-article" i]',
  '[class*="related-links" i]',
  '[class*="more-stories" i]',
  '[class*="recommendations" i]',
  '[class*="audio-player" i]',
  '[class*="audioplayer" i]',
  '[class*="podcast-player" i]',
  '[class*="share-bar" i]',
  '[class*="social-share" i]',
  '[class*="print-error" i]',
  '[class*="print-notice" i]',
].join(', ');

function removeDomNoise(document: Document): void {
  const candidates = document.querySelectorAll(NOISE_SELECTORS);
  for (const el of candidates) {
    // Never remove a wrapper that contains the main article or headline.
    if (el.querySelector('article, main, h1')) continue;
    el.remove();
  }
}

function extractCleanNodeText(node: Element): string {
  const parts: string[] = [];
  const walk = (current: Node) => {
    if (current.nodeType === 3) {
      parts.push(current.textContent ?? '');
      return;
    }
    if (current.nodeType !== 1) return;
    const el = current as Element;
    const tag = el.tagName;
    if (tag === 'BR') {
      parts.push(' ');
      return;
    }
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'SVG' || tag === 'BUTTON') {
      return;
    }
    const beforeLen = parts.length;
    for (const child of el.childNodes) {
      walk(child);
    }
    const added = parts.slice(beforeLen).join('');
    // Insert boundary space between adjacent non-dropcap element siblings (e.g., BBC byline spans).
    if (added && !/\s$/.test(added) && el.nextSibling) {
      const trimmedAdded = added.trim();
      const nextText = el.nextSibling.textContent ?? '';
      const isInlineFormat = /^(?:SPAN|EM|STRONG|B|I|U|MARK|SMALL|SUB|SUP|ABBR|CITE|CODE|Q|A)$/i.test(tag);
      const isDropCap = trimmedAdded.length === 1 && /^\p{Lu}$/u.test(trimmedAdded) && /^\p{Ll}/u.test(nextText);
      const startsWithPunct = /^[\s.,;:!?)\]»”’"'–—-]/.test(nextText);
      const endsWithOpen = /[\s([«„“‘"'-]$/.test(added);
      if (!isDropCap && !startsWithPunct && !endsWithOpen) {
        // Add space for block-like children or when a word boundary was lost across spans (e.g., "By"+"Olga", "Kiryukhina"+"BBC")
        const camelBoundary = /[\p{Ll}\p{N}]$/u.test(added) && /^\p{Lu}/u.test(nextText);
        if (!isInlineFormat || camelBoundary) {
          parts.push(' ');
        }
      }
    }
  };
  walk(node);
  return parts
    .join('')
    .replace(/\u00a0/g, ' ')
    .replace(/[\u00ad\u200b-\u200d\ufeff]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();
}

export function extractArticle(document: Document, url: string, articleTitle?: string): ExtractedArticle {
  const image =
    document.querySelector('meta[property="og:image"]')?.getAttribute('content')
    || document.querySelector('meta[name="twitter:image"]')?.getAttribute('content');
  let ogImage: string | undefined;
  if (image) {
    try {
      const candidate = new URL(image, url);
      if (['http:', 'https:'].includes(candidate.protocol) && !isTrackingPixelUrl(candidate.href)) {
        ogImage = candidate.href;
      }
    } catch {
      // A broken image URL does not prevent reading.
    }
  }

  const pageTitle =
    articleTitle
    || document.querySelector('meta[property="og:title"]')?.getAttribute('content')?.trim()
    || document.querySelector('h1')?.textContent?.replace(/\s+/g, ' ').trim();

  removeDomNoise(document);

  const content = new Readability(document, {
    serializer: element => element as Element,
    maxElemsToParse: 30_000,
    charThreshold: 300,
  }).parse()?.content;

  const rawBlocks: ExtractedBlock[] = [];
  if (content && typeof content !== 'string') {
    for (const node of content.querySelectorAll('p, h2, h3, li, blockquote')) {
      // Skip wrapper nodes that contain child editorial blocks (prevents duplicate headings/paragraphs)
      if (node.querySelector('p, h2, h3, li, blockquote')) continue;
      // Skip figcaption text that Readability may have preserved
      if (node.closest('figcaption')) continue;
      const text = extractCleanNodeText(node);
      if (!text) continue;
      rawBlocks.push({
        text,
        isHeading: /^H[23]$/.test(node.tagName),
      });
    }
  }

  const cleaned = cleanExtractedBlocks(rawBlocks, { title: pageTitle });
  return { ...cleaned, ogImage };
}
