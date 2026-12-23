export type ShareCardTheme = 'light' | 'dark';

export interface ShareCardInput {
  quote?: string;
  title: string;
  summary?: string;
  sourceName: string;
  categoryLabel: string;
  publishedLabel?: string;
  includeAttribution?: boolean;
  attributionText?: string;
}

export interface ShareCardModel {
  kicker: string;
  headline: string;
  subline?: string;
  sourceLine: string;
  footerText?: string;
  isQuote: boolean;
}

export const SHARE_CARD_WIDTH = 1080;
export const SHARE_CARD_HEIGHT = 1350;

/**
 * Wraps text into balanced lines using a caller-provided width measurer (or char length fallback)
 * and caps the total line count cleanly with an ellipsis.
 */
export function wrapCardLines(
  text: string,
  maxWidth: number,
  maxLines: number,
  measure: (candidate: string) => number = s => s.length * 24,
): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean || maxLines <= 0) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (measure(candidate) <= maxWidth || !current) {
      current = candidate;
      continue;
    }
    lines.push(current);
    current = word;
    if (lines.length === maxLines) {
      const lastIdx = lines.length - 1;
      let truncated = lines[lastIdx];
      while (truncated.length > 4 && measure(`${truncated}…`) > maxWidth) {
        truncated = truncated.slice(0, -1).trimEnd();
      }
      lines[lastIdx] = `${truncated}…`;
      return lines;
    }
  }

  if (current) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

/**
 * Normalizes quote or article metadata into a renderable share card model.
 */
export function buildShareCardModel(input: ShareCardInput): ShareCardModel {
  const cleanQuote = input.quote?.replace(/\s+/g, ' ').trim();
  const isQuote = Boolean(cleanQuote);
  const headline = isQuote
    ? `„${cleanQuote}“`
    : input.title.replace(/\s+/g, ' ').trim();
  const subline = isQuote
    ? input.title.replace(/\s+/g, ' ').trim()
    : input.summary?.replace(/\s+/g, ' ').trim() || undefined;
  const sourceLine = input.publishedLabel
    ? `${input.sourceName} · ${input.publishedLabel}`
    : input.sourceName;

  return {
    kicker: input.categoryLabel.toUpperCase(),
    headline,
    ...(subline ? { subline } : {}),
    sourceLine,
    ...(input.includeAttribution !== false && input.attributionText
      ? { footerText: input.attributionText }
      : {}),
    isQuote,
  };
}

/**
 * Traces a rounded-rect path on the current canvas path (caller must have
 * called `beginPath()`). Uses the native `roundRect` when available and
 * falls back to a pure `arcTo` path for older WebViews (< Chromium 99).
 * The radius is clamped to half the smaller side.
 */
export function traceRoundedRect(
  ctx: Pick<CanvasRenderingContext2D, 'moveTo' | 'lineTo' | 'arcTo' | 'closePath'> & {
    roundRect?: CanvasRenderingContext2D['roundRect'];
  },
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, width, height, radius);
    return;
  }
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.arcTo(x + width, y, x + width, y + r, r);
  ctx.lineTo(x + width, y + height - r);
  ctx.arcTo(x + width, y + height, x + width - r, y + height, r);
  ctx.lineTo(x + r, y + height);
  ctx.arcTo(x, y + height, x, y + height - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

/**
 * Renders an editorial 1080×1350 PNG image card locally using HTML5 Canvas (zero external packages).
 */
export async function renderShareCardBlob(
  model: ShareCardModel,
  theme: ShareCardTheme = 'light',
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = SHARE_CARD_WIDTH;
  canvas.height = SHARE_CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const dark = theme === 'dark';
  const bg = dark ? '#15161A' : '#F6F5F2';
  const panel = dark ? '#1D1F25' : '#FFFFFF';
  const ink = dark ? '#F6F5F3' : '#1E2024';
  const muted = dark ? '#A4ACB8' : '#555D66';
  const line = dark ? '#343740' : '#DEDDD8';
  const accent = dark ? '#E2E4EA' : '#252932';

  // Canvas background + quiet editorial inner sheet
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);

  const pad = 64;
  const cardX = pad;
  const cardY = pad;
  const cardW = SHARE_CARD_WIDTH - pad * 2;
  const cardH = SHARE_CARD_HEIGHT - pad * 2;

  ctx.fillStyle = panel;
  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  traceRoundedRect(ctx, cardX, cardY, cardW, cardH, 40);
  ctx.fill();
  ctx.stroke();

  const innerX = cardX + 76;
  const innerW = cardW - 152;
  let y = cardY + 104;

  // Accent bar + Kicker
  ctx.fillStyle = accent;
  ctx.fillRect(innerX, y - 22, 48, 5);
  y += 24;

  ctx.fillStyle = muted;
  ctx.font = '700 26px system-ui, -apple-system, sans-serif';
  ctx.fillText(model.kicker, innerX, y);
  y += 72;

  // Main headline / quote
  const isLong = model.headline.length > 170;
  const fontSize = model.isQuote ? (isLong ? 46 : 54) : (isLong ? 48 : 56);
  const lineHeight = Math.round(fontSize * 1.32);
  ctx.fillStyle = ink;
  ctx.font = model.isQuote
    ? `700 ${fontSize}px Georgia, "Times New Roman", serif`
    : `800 ${fontSize}px system-ui, -apple-system, sans-serif`;

  const mainLines = wrapCardLines(
    model.headline,
    innerW,
    9,
    text => ctx.measureText(text).width,
  );
  for (const textLine of mainLines) {
    ctx.fillText(textLine, innerX, y);
    y += lineHeight;
  }

  // Optional subline (article title below quote, or summary below headline)
  if (model.subline) {
    y += 26;
    ctx.fillStyle = muted;
    ctx.font = '500 30px system-ui, -apple-system, sans-serif';
    const subLines = wrapCardLines(
      model.subline,
      innerW,
      3,
      text => ctx.measureText(text).width,
    );
    for (const subLine of subLines) {
      ctx.fillText(subLine, innerX, y);
      y += 44;
    }
  }

  // Bottom divider, source attribution & optional OpenNews mark
  const footerBaseY = cardY + cardH - 86;
  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(innerX, footerBaseY - 90);
  ctx.lineTo(innerX + innerW, footerBaseY - 90);
  ctx.stroke();

  ctx.fillStyle = ink;
  ctx.font = '700 30px system-ui, -apple-system, sans-serif';
  const sourceLines = wrapCardLines(model.sourceLine, innerW, 1, text => ctx.measureText(text).width);
  if (sourceLines[0]) {
    ctx.fillText(sourceLines[0], innerX, footerBaseY - 34);
  }

  if (model.footerText) {
    ctx.fillStyle = muted;
    ctx.font = '600 24px system-ui, -apple-system, sans-serif';
    ctx.fillText(model.footerText, innerX, footerBaseY + 14);
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error('PNG export failed'));
    }, 'image/png');
  });
}
