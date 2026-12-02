import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeNextFocusedIndex,
  isEditableTarget,
  shouldHandleGlobalShortcut,
} from './keyboardShortcuts';

test('isEditableTarget detects form fields and contentEditable elements safely', () => {
  assert.equal(isEditableTarget(null), false);
  assert.equal(isEditableTarget({ tagName: 'DIV', isContentEditable: false } as unknown as EventTarget), false);
  assert.equal(isEditableTarget({ tagName: 'INPUT' } as unknown as EventTarget), true);
  assert.equal(isEditableTarget({ tagName: 'textarea' } as unknown as EventTarget), true);
  assert.equal(isEditableTarget({ tagName: 'SELECT' } as unknown as EventTarget), true);
  assert.equal(isEditableTarget({ tagName: 'DIV', isContentEditable: true } as unknown as EventTarget), true);
});

test('shouldHandleGlobalShortcut blocks modifier combos and editable targets', () => {
  const div = { tagName: 'DIV', isContentEditable: false } as unknown as EventTarget;
  const input = { tagName: 'INPUT', isContentEditable: false } as unknown as EventTarget;

  assert.equal(shouldHandleGlobalShortcut({ target: div }), true);
  assert.equal(shouldHandleGlobalShortcut({ target: div, ctrlKey: true }), false);
  assert.equal(shouldHandleGlobalShortcut({ target: div, metaKey: true }), false);
  assert.equal(shouldHandleGlobalShortcut({ target: div, altKey: true }), false);
  assert.equal(shouldHandleGlobalShortcut({ target: input }), false);
});

test('computeNextFocusedIndex clamps cleanly within bounds', () => {
  assert.equal(computeNextFocusedIndex(-1, 0, 'next'), -1);
  assert.equal(computeNextFocusedIndex(-1, 5, 'next'), 0);
  assert.equal(computeNextFocusedIndex(-1, 5, 'prev'), 4);
  assert.equal(computeNextFocusedIndex(2, 5, 'next'), 3);
  assert.equal(computeNextFocusedIndex(4, 5, 'next'), 4);
  assert.equal(computeNextFocusedIndex(2, 5, 'prev'), 1);
  assert.equal(computeNextFocusedIndex(0, 5, 'prev'), 0);
});
