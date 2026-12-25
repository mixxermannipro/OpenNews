import assert from 'node:assert/strict';
import test from 'node:test';
import {
  setLocalTranslationPluginForTests,
  translateText,
  translateToGerman,
} from './localTranslation';

test('translateText passes sourceLanguage and targetLanguage to the native plugin', async () => {
  const calls: Array<{ texts: string[]; sourceLanguage?: string; targetLanguage?: string }> = [];
  setLocalTranslationPluginForTests({
    async translate(options) {
      calls.push(options);
      return { texts: options.texts.map(text => `[${options.sourceLanguage}->${options.targetLanguage}] ${text}`) };
    },
  });

  try {
    const result = await translateText(['Bonjour', 'Monde'], 'fr', 'de');
    assert.deepEqual(result, ['[fr->de] Bonjour', '[fr->de] Monde']);
    assert.deepEqual(calls, [
      { texts: ['Bonjour', 'Monde'], sourceLanguage: 'fr', targetLanguage: 'de' },
    ]);
  } finally {
    setLocalTranslationPluginForTests(null);
  }
});

test('translateText defaults to en->de and translateToGerman remains backward compatible', async () => {
  const calls: Array<{ texts: string[]; sourceLanguage?: string; targetLanguage?: string }> = [];
  setLocalTranslationPluginForTests({
    async translate(options) {
      calls.push(options);
      return { texts: options.texts };
    },
  });

  try {
    assert.deepEqual(await translateText(['Hello']), ['Hello']);
    assert.deepEqual(await translateToGerman(['World']), ['World']);
    assert.deepEqual(calls, [
      { texts: ['Hello'], sourceLanguage: 'en', targetLanguage: 'de' },
      { texts: ['World'], sourceLanguage: 'en', targetLanguage: 'de' },
    ]);
  } finally {
    setLocalTranslationPluginForTests(null);
  }
});

test('translateText skips plugin calls when texts are empty or languages match', async () => {
  let called = false;
  setLocalTranslationPluginForTests({
    async translate(options) {
      called = true;
      return { texts: options.texts };
    },
  });

  try {
    assert.deepEqual(await translateText([], 'fr', 'de'), []);
    const input = ['Hallo', 'Welt'];
    const result = await translateText(input, 'de', 'DE');
    assert.deepEqual(result, ['Hallo', 'Welt']);
    assert.notEqual(result, input);
    assert.equal(called, false);
  } finally {
    setLocalTranslationPluginForTests(null);
  }
});

test('translateText batches requests in chunks of 25 with language pair preserved', async () => {
  const calls: Array<{ length: number; sourceLanguage?: string; targetLanguage?: string }> = [];
  setLocalTranslationPluginForTests({
    async translate(options) {
      calls.push({
        length: options.texts.length,
        sourceLanguage: options.sourceLanguage,
        targetLanguage: options.targetLanguage,
      });
      return { texts: options.texts.map(text => `${text}!`) };
    },
  });

  try {
    const input = Array.from({ length: 30 }, (_, index) => `p${index}`);
    const result = await translateText(input, 'es', 'fr');
    assert.equal(result.length, 30);
    assert.equal(result[0], 'p0!');
    assert.equal(result[29], 'p29!');
    assert.deepEqual(calls, [
      { length: 25, sourceLanguage: 'es', targetLanguage: 'fr' },
      { length: 5, sourceLanguage: 'es', targetLanguage: 'fr' },
    ]);
  } finally {
    setLocalTranslationPluginForTests(null);
  }
});
