import assert from 'node:assert/strict';
import test from 'node:test';
import { buildShareCardModel, traceRoundedRect, wrapCardLines } from './shareCard.ts';

test('wrapCardLines splits long text cleanly and caps at maxLines with ellipsis', () => {
  const text = 'Dies ist ein längerer redaktioneller Satz über erneuerbare Energien und stabile Stromnetze in Europa.';
  const lines = wrapCardLines(text, 300, 3, s => s.length * 14);
  assert.ok(lines.length <= 3);
  assert.ok(lines[lines.length - 1].endsWith('…'));
});

test('traceRoundedRect delegates to native roundRect when available', () => {
  const calls: unknown[][] = [];
  const ctx = {
    roundRect: (...args: unknown[]) => { calls.push(args); },
    moveTo: () => { throw new Error('fallback must not run'); },
    lineTo: () => { throw new Error('fallback must not run'); },
    arcTo: () => { throw new Error('fallback must not run'); },
    closePath: () => { throw new Error('fallback must not run'); },
  };
  traceRoundedRect(ctx, 10, 20, 300, 200, 40);
  assert.deepEqual(calls, [[10, 20, 300, 200, 40]]);
});

test('traceRoundedRect draws an arcTo path on WebViews without roundRect', () => {
  const arcs: number[][] = [];
  const moves: number[][] = [];
  const ctx = {
    // No roundRect: simulates Chromium < 99.
    moveTo: (x: number, y: number) => { moves.push([x, y]); },
    lineTo: () => {},
    arcTo: (...args: number[]) => { arcs.push(args); },
    closePath: () => {},
  };
  traceRoundedRect(ctx, 10, 20, 300, 200, 40);
  assert.equal(arcs.length, 4);
  assert.deepEqual(moves, [[50, 20]]);
  assert.deepEqual(arcs[0], [310, 20, 310, 60, 40]);
});

test('traceRoundedRect clamps an oversized radius to half the smaller side', () => {
  const arcs: number[][] = [];
  const ctx = {
    moveTo: () => {},
    lineTo: () => {},
    arcTo: (...args: number[]) => { arcs.push(args); },
    closePath: () => {},
  };
  traceRoundedRect(ctx, 0, 0, 100, 60, 999);
  assert.equal(arcs.length, 4);
  assert.ok(arcs.every(args => args[4] === 30));
});

test('buildShareCardModel formats quote cards and article cards with optional attribution', () => {
  const quoteModel = buildShareCardModel({
    quote: 'Vertrauen entsteht durch Transparenz.',
    title: 'Debatte um offene Quellen',
    sourceName: 'Tagesschau',
    categoryLabel: 'Politik',
    publishedLabel: '14.12.2026',
    includeAttribution: true,
    attributionText: 'Gelesen in OpenNews · opennews-app.pages.dev',
  });
  assert.equal(quoteModel.isQuote, true);
  assert.equal(quoteModel.kicker, 'POLITIK');
  assert.equal(quoteModel.headline, '„Vertrauen entsteht durch Transparenz.“');
  assert.equal(quoteModel.subline, 'Debatte um offene Quellen');
  assert.equal(quoteModel.sourceLine, 'Tagesschau · 14.12.2026');
  assert.equal(quoteModel.footerText, 'Gelesen in OpenNews · opennews-app.pages.dev');

  const noFooterModel = buildShareCardModel({
    title: 'Kurzmeldung zum Verkehr',
    summary: 'Neue Verbindungen ab Januar.',
    sourceName: 'SRF',
    categoryLabel: 'Europa',
    includeAttribution: false,
    attributionText: 'Gelesen in OpenNews',
  });
  assert.equal(noFooterModel.isQuote, false);
  assert.equal(noFooterModel.footerText, undefined);
});
