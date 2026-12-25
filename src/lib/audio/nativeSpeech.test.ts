import assert from 'node:assert/strict';
import test from 'node:test';
import { buildNativeSpeechOptions, type NativeSpeechPlugin, type NativeSpeechSpeakOptions } from './nativeSpeech';

test('buildNativeSpeechOptions includes trimmed language when provided', () => {
  assert.deepEqual(buildNativeSpeechOptions('Hello briefing', 'en'), {
    text: 'Hello briefing',
    language: 'en',
  });
  assert.deepEqual(buildNativeSpeechOptions('Bonjour', ' fr '), {
    text: 'Bonjour',
    language: 'fr',
  });
});

test('buildNativeSpeechOptions omits language when absent or blank', () => {
  const withoutArg = buildNativeSpeechOptions('Hallo');
  assert.deepEqual(withoutArg, { text: 'Hallo' });
  assert.equal('language' in withoutArg, false);

  const blank = buildNativeSpeechOptions('Hallo', '   ');
  assert.deepEqual(blank, { text: 'Hallo' });
  assert.equal('language' in blank, false);
});

test('NativeSpeechPlugin.speak forwards language option when provided', async () => {
  const calls: NativeSpeechSpeakOptions[] = [];
  const fakePlugin: NativeSpeechPlugin = {
    async speak(options) {
      calls.push(options);
    },
    async stop() {},
    async pause() {},
    async resume() {},
  };

  await fakePlugin.speak(buildNativeSpeechOptions('Resumen diario', 'es'));
  await fakePlugin.speak(buildNativeSpeechOptions('Fallback text'));

  assert.deepEqual(calls, [
    { text: 'Resumen diario', language: 'es' },
    { text: 'Fallback text' },
  ]);
});
