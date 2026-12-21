import assert from 'node:assert/strict';
import test from 'node:test';
import { findMissingSignedOff, hasSignedOff, isExemptAuthor, parseCommits } from './check-dco.mjs';

test('Signed-off-by trailer is detected', () => {
  assert.equal(hasSignedOff('change\n\nSigned-off-by: Ada Example <ada@example.com>\n'), true);
  assert.equal(hasSignedOff('change without trailer'), false);
  assert.equal(hasSignedOff('Signed-off-by: incomplete'), false);
});

test('bots and the repository owner are exempt', () => {
  assert.equal(isExemptAuthor({ authorName: 'dependabot[bot]', authorEmail: '49699333+dependabot[bot]@users.noreply.github.com' }), true);
  assert.equal(isExemptAuthor({ authorName: 'github-actions[bot]', authorEmail: '41898282+github-actions[bot]@users.noreply.github.com' }), true);
  assert.equal(isExemptAuthor({ authorName: 'mixxermannipro', authorEmail: '123+mixxermannipro@users.noreply.github.com' }), true);
  assert.equal(isExemptAuthor({ authorName: 'Ada Example', authorEmail: 'ada@example.com' }), false);
});

test('parseCommits + findMissingSignedOff mark unsigned commits', () => {
  const raw = [
    'aaa\x1fAda Example\x1fada@example.com\x1ffeat: x\n\nSigned-off-by: Ada Example <ada@example.com>\n\x1e',
    'bbb\x1fBob Example\x1fbob@example.com\x1ffeat: y\x1e',
    'ccc\x1fdependabot[bot]\x1fbot@example.com\x1fchore: deps\x1e',
  ].join('');
  const missing = findMissingSignedOff(parseCommits(raw));
  assert.deepEqual(missing.map((c) => c.sha), ['bbb']);
});
