import assert from 'node:assert/strict';
import test from 'node:test';
import { buildShareCardModel, wrapCardLines } from './shareCard.ts';

test('wrapCardLines splits long text cleanly and caps at maxLines with ellipsis', () => {
  const text = 'Dies ist ein längerer redaktioneller Satz über erneuerbare Energien und stabile Stromnetze in Europa.';
  const lines = wrapCardLines(text, 300, 3, s => s.length * 14);
  assert.ok(lines.length <= 3);
  assert.ok(lines[lines.length - 1].endsWith('…'));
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
