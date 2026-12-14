import assert from 'node:assert/strict';
import test from 'node:test';
import { runViewTransition } from './viewTransition.ts';

test('runViewTransition uses document.startViewTransition when supported and motion is active', () => {
  let calledStart = 0;
  let calledUpdate = 0;
  const fakeDoc = {
    startViewTransition: (cb: () => void) => {
      calledStart += 1;
      cb();
      return {};
    },
  };

  const used = runViewTransition(() => {
    calledUpdate += 1;
  }, { motionPreference: 'system', doc: fakeDoc });

  assert.equal(used, true);
  assert.equal(calledStart, 1);
  assert.equal(calledUpdate, 1);
});

test('runViewTransition skips startViewTransition when reduced motion is active or API is missing', () => {
  let calledStart = 0;
  let calledUpdate = 0;
  const fakeDoc = {
    startViewTransition: (cb: () => void) => {
      calledStart += 1;
      cb();
      return {};
    },
  };

  const usedReduced = runViewTransition(() => {
    calledUpdate += 1;
  }, { motionPreference: 'reduced', doc: fakeDoc });

  assert.equal(usedReduced, false);
  assert.equal(calledStart, 0);
  assert.equal(calledUpdate, 1);

  const usedFallback = runViewTransition(() => {
    calledUpdate += 1;
  }, { motionPreference: 'system', doc: {} });

  assert.equal(usedFallback, false);
  assert.equal(calledUpdate, 2);
});
