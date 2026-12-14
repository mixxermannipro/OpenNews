import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { splitTextWithHighlights } from './readerHighlights.ts';

describe('splitTextWithHighlights', () => {
  it('highlights multiple distinct quotes within a single paragraph', () => {
    const text = 'Erster wichtiger Satz im Artikel. Danach folgt ein zweiter wichtiger Satz am Ende.';
    const segments = splitTextWithHighlights(text, [
      'zweiter wichtiger Satz',
      'Erster wichtiger Satz',
    ]);

    assert.deepEqual(
      segments.filter((s) => s.highlighted).map((s) => s.text),
      ['Erster wichtiger Satz', 'zweiter wichtiger Satz'],
    );
    assert.equal(segments.map((s) => s.text).join(''), text);
  });

  it('ignores short quotes under 8 chars and resolves ties to the longest non-overlapping match', () => {
    const text = 'Alpha Beta Gamma Delta Epsilon';
    const segments = splitTextWithHighlights(text, [
      'short',
      'Alpha Beta',
      'Alpha Beta Gamma',
      'Delta Epsilon',
    ]);

    assert.deepEqual(
      segments.filter((s) => s.highlighted).map((s) => s.text),
      ['Alpha Beta Gamma', 'Delta Epsilon'],
    );
  });

  it('handles empty text and unmatched quotes cleanly', () => {
    assert.deepEqual(splitTextWithHighlights('', ['something long']), []);
    assert.deepEqual(splitTextWithHighlights('Hallo Welt', ['nicht vorhanden']), [
      { text: 'Hallo Welt', highlighted: false },
    ]);
  });
});
