export interface HighlightSegment {
  text: string;
  highlighted: boolean;
}

/**
 * Splits `text` into plain and highlighted segments covering all non-overlapping
 * quote matches (length >= 8, earliest match first, longest match on ties).
 */
export function splitTextWithHighlights(text: string, quotes: readonly string[]): HighlightSegment[] {
  if (!text) return [];
  const validQuotes = Array.from(new Set(quotes.filter((quote) => quote.length >= 8)));
  if (!validQuotes.length) return [{ text, highlighted: false }];

  const segments: HighlightSegment[] = [];
  let cursor = 0;

  while (cursor < text.length) {
    let bestIdx = -1;
    let bestQuote = '';

    for (const quote of validQuotes) {
      const idx = text.indexOf(quote, cursor);
      if (idx < 0) continue;
      if (bestIdx === -1 || idx < bestIdx || (idx === bestIdx && quote.length > bestQuote.length)) {
        bestIdx = idx;
        bestQuote = quote;
      }
    }

    if (bestIdx === -1) {
      segments.push({ text: text.slice(cursor), highlighted: false });
      break;
    }

    if (bestIdx > cursor) {
      segments.push({ text: text.slice(cursor, bestIdx), highlighted: false });
    }
    segments.push({ text: bestQuote, highlighted: true });
    cursor = bestIdx + bestQuote.length;
  }

  return segments;
}
