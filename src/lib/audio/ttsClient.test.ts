import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_TTS_CONFIG,
  DEPRECATED_TTS_MODEL_IDS,
  ensureWavBytes,
  hasCloudTTS,
  isOpenAIChatAudioModel,
  migrateTTSConfig,
  normalizeTTSConfig,
  resolveEffectiveTTSApiKey,
  resolveScenarioTTS,
  TTS_PROVIDERS,
} from './ttsClient';
import { DEFAULT_AI_CONFIG } from '../ai/aiClient';

test('TTS_PROVIDERS contain no deprecated model IDs and migrateTTSConfig replaces legacy OpenAI TTS models while keeping apiKey', () => {
  const deprecatedSet = new Set(DEPRECATED_TTS_MODEL_IDS);
  for (const provider of TTS_PROVIDERS) {
    assert.ok(provider.models.length >= 1);
    for (const model of provider.models) {
      assert.equal(deprecatedSet.has(model.id), false, `Deprecated TTS model ID found in TTS_PROVIDERS: ${model.id}`);
    }
  }
  assert.equal(isOpenAIChatAudioModel('gpt-audio-1.5'), true);
  assert.equal(isOpenAIChatAudioModel('kokoro'), false);

  for (const legacyModel of ['gpt-4o-mini-tts', 'tts-1', 'tts-1-hd', 'gpt-audio-mini']) {
    const migrated = normalizeTTSConfig({
      provider: 'openai',
      apiKey: 'sk-tts-keep',
      model: legacyModel,
      voice: 'sage',
      scenarios: {
        article: { model: legacyModel, voice: 'sage', speed: 1.2 },
        briefing: { model: 'tts-1', voice: 'nova', speed: 1.1 },
        focus: { model: 'tts-1-hd', voice: 'onyx', speed: 0.9 },
      },
    });
    assert.equal(migrated.model, 'gpt-audio-1.5');
    assert.equal(migrated.apiKey, 'sk-tts-keep');
    assert.equal(migrated.scenarios.article.model, 'gpt-audio-1.5');
    assert.equal(migrated.scenarios.article.speed, 1.2);
    assert.equal(migrated.scenarios.briefing.model, 'gpt-audio-1.5');
    assert.equal(migrated.scenarios.briefing.voice, 'coral');
    assert.equal(migrated.scenarios.focus.model, 'gpt-audio-1.5');
    assert.equal(migrated.scenarios.focus.voice, 'cedar');
  }

  const migratedCustom = migrateTTSConfig({
    ...DEFAULT_TTS_CONFIG,
    provider: 'custom',
    model: 'tts-1',
    apiKey: 'custom-keep',
  });
  assert.equal(migratedCustom.model, 'kokoro');
  assert.equal(migratedCustom.apiKey, 'custom-keep');
});

test('normalizeTTSConfig preserves defaults and handles unknown provider safely', () => {
  const fallback = normalizeTTSConfig({ provider: 'unknown' as never });
  assert.equal(fallback.provider, 'system');
  assert.equal(fallback.scenarios.article.speed, 1);

  const google = normalizeTTSConfig({ provider: 'google', apiKey: 'AIza-test' });
  assert.equal(google.provider, 'google');
  assert.equal(google.scenarios.article.model, 'gemini-3.8-flash-lite-tts');
  assert.equal(google.scenarios.briefing.model, 'gemini-3.8-flash-tts');
  assert.equal(google.scenarios.focus.voice, 'Charon');
});

test('resolveEffectiveTTSApiKey reuses main AI provider key when matching provider has blank TTS key', () => {
  const tts = normalizeTTSConfig({ provider: 'google', apiKey: '' });
  const ai = { ...DEFAULT_AI_CONFIG, provider: 'google' as const, apiKey: 'AIza-shared-key' };
  assert.equal(resolveEffectiveTTSApiKey(tts, ai), 'AIza-shared-key');
  assert.equal(hasCloudTTS(tts, ai), true);

  const openaiTts = normalizeTTSConfig({ provider: 'openai', apiKey: '' });
  assert.equal(resolveEffectiveTTSApiKey(openaiTts, ai), '');
  assert.equal(hasCloudTTS(openaiTts, ai), false);
});

test('resolveScenarioTTS applies per-scenario voice, model, speed, and clamps out-of-range speed', () => {
  const tts = normalizeTTSConfig({
    provider: 'google',
    apiKey: 'AIza-123',
    scenarios: {
      ...DEFAULT_TTS_CONFIG.scenarios,
      briefing: { model: 'gemini-3.8-flash-tts', voice: 'Puck', speed: 3.5, stylePrompt: 'Morning anchor' },
    },
  });
  const briefing = resolveScenarioTTS(tts, 'briefing');
  assert.equal(briefing.model, 'gemini-3.8-flash-tts');
  assert.equal(briefing.voice, 'Puck');
  assert.equal(briefing.speed, 1.6);
  assert.equal(briefing.stylePrompt, 'Morning anchor');
});

test('ensureWavBytes passes through existing RIFF WAVE untouched and wraps raw PCM cleanly', () => {
  const rawPcm = new Uint8Array([0x01, 0x02, 0x03, 0x04]);
  const wrapped = ensureWavBytes(rawPcm, 24000);
  assert.equal(wrapped.length, 48);
  assert.equal(String.fromCharCode(wrapped[0], wrapped[1], wrapped[2], wrapped[3]), 'RIFF');
  assert.equal(String.fromCharCode(wrapped[8], wrapped[9], wrapped[10], wrapped[11]), 'WAVE');

  // Re-running on an already valid WAV must not double-wrap
  const passThrough = ensureWavBytes(wrapped, 24000);
  assert.equal(passThrough.length, 48);
  assert.equal(passThrough, wrapped);
});

test('splitSpeechChunks breaks long paragraphs into <= maxLen chunks without losing words', async () => {
  const { splitSpeechChunks } = await import('./ttsClient');
  const longText =
    'Erster Satz über die europäische Energiepolitik und die neuen Netzausbaupläne. ' +
    'Zweiter Satz beschreibt die Investitionen in Speichertechnologien für die kommenden zehn Jahre. ' +
    'Dritter Satz fasst die Reaktionen der Mitgliedstaaten zusammen.';
  const chunks = splitSpeechChunks(longText, 120);
  assert.ok(chunks.length >= 3);
  for (const chunk of chunks) {
    assert.ok(chunk.length <= 120, `chunk exceeded 120 chars: ${chunk.length}`);
  }
  assert.equal(chunks.join(' '), longText);
});

test('synthesizeSpeechBlob decouples inflight AbortSignals and sends speed: 1 to avoid double scaling', async () => {
  const { clearTTSAudioCache, synthesizeSpeechBlob } = await import('./ttsClient');
  clearTTSAudioCache();

  const originalFetch = globalThis.fetch;
  const capturedBodies: Array<Record<string, unknown>> = [];
  let fetchCount = 0;
  let resolveFetch!: (res: Response) => void;

  globalThis.fetch = (async (_url, init) => {
    fetchCount++;
    capturedBodies.push(JSON.parse(String(init?.body || '{}')) as Record<string, unknown>);
    return new Promise<Response>(resolve => {
      resolveFetch = resolve;
    });
  }) as typeof fetch;

  try {
    const tts = normalizeTTSConfig({
      provider: 'openai',
      apiKey: 'sk-test-key',
      scenarios: {
        ...DEFAULT_TTS_CONFIG.scenarios,
        article: { model: 'gpt-audio-1.5', voice: 'sage', speed: 1.4, stylePrompt: '' },
      },
    });
    const controllerA = new AbortController();
    const controllerB = new AbortController();

    const pA = synthesizeSpeechBlob('Gemeinsamer Text für beide Anfragen.', 'article', tts, undefined, 'de', controllerA.signal);
    const pB = synthesizeSpeechBlob('Gemeinsamer Text für beide Anfragen.', 'article', tts, undefined, 'de', controllerB.signal);

    assert.equal(fetchCount, 1);
    assert.equal(capturedBodies[0]?.speed, 1);

    // Aborting caller A must NOT abort caller B's awaited clip.
    controllerA.abort();
    await assert.rejects(pA);

    resolveFetch(new Response(new Uint8Array([0x49, 0x44, 0x33, 0x04]), { status: 200, headers: { 'Content-Type': 'audio/mpeg' } }));
    const blobB = await pB;
    assert.equal(blobB.size, 4);
  } finally {
    globalThis.fetch = originalFetch;
    clearTTSAudioCache();
  }
});

test('ttsClient handles provider defaults, validation errors, caching, prefetch, and localized sample texts', async () => {
  const {
    buildProviderDefaults,
    clearTTSAudioCache,
    getTTSSampleText,
    prefetchSpeechClip,
    splitSpeechChunks,
    synthesizeSpeechBlob,
  } = await import('./ttsClient');

  assert.equal(buildProviderDefaults('openai').model, 'gpt-audio-1.5');
  assert.equal(buildProviderDefaults('elevenlabs').model, 'eleven_flash_v2_5');
  assert.equal(buildProviderDefaults('custom').model, 'kokoro');
  assert.equal(buildProviderDefaults('custom').voice, 'alloy');
  assert.equal(hasCloudTTS(normalizeTTSConfig({ provider: 'system' })), false);
  assert.equal(hasCloudTTS(normalizeTTSConfig({ provider: 'custom', customEndpoint: '' })), false);
  assert.equal(hasCloudTTS(normalizeTTSConfig({ provider: 'custom', customEndpoint: 'https://tts.example.org' })), true);

  assert.deepEqual(splitSpeechChunks('   '), []);
  assert.deepEqual(splitSpeechChunks('Kurzer Text.', 180), ['Kurzer Text.']);
  const longWordSplit = splitSpeechChunks('alpha beta gamma delta epsilon zeta eta theta iota', 16);
  assert.ok(longWordSplit.every((c) => c.length <= 16));

  for (const lang of ['de', 'en', 'fr', 'es', 'it', 'pt'] as const) {
    assert.ok(getTTSSampleText(lang, 'article').length > 10);
    assert.ok(getTTSSampleText(lang, 'briefing').length > 10);
    assert.ok(getTTSSampleText(lang, 'focus').length > 10);
  }

  const openaiCfg = normalizeTTSConfig({ provider: 'openai', apiKey: 'sk-123' });
  await assert.rejects(() => synthesizeSpeechBlob('   ', 'article', openaiCfg, undefined, 'de'), { code: 'tts_text_required' });
  await assert.rejects(() => synthesizeSpeechBlob('Hallo', 'article', normalizeTTSConfig({ provider: 'system' }), undefined, 'de'), { code: 'tts_system_no_cloud' });
  await assert.rejects(() => synthesizeSpeechBlob('Hallo', 'article', normalizeTTSConfig({ provider: 'openai', apiKey: '' }), undefined, 'de'), { code: 'tts_missing_api_key' });

  const { formatTTSError } = await import('./ttsClient');
  for (const lang of ['de', 'en', 'fr', 'es', 'it', 'pt'] as const) {
    const msg = formatTTSError('tts_missing_api_key', lang);
    assert.ok(msg.length > 5);
    if (lang !== 'de') {
      assert.doesNotMatch(msg, /Bitte hinterlege|Vorlese-Anbieter/);
    }
  }

  const preAborted = new AbortController();
  preAborted.abort();
  await assert.rejects(() => synthesizeSpeechBlob('Hallo', 'article', openaiCfg, undefined, 'de', preAborted.signal));

  clearTTSAudioCache();
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => {
    calls++;
    if (calls === 1) {
      return new Response(JSON.stringify({ error: 'Rate limit' }), { status: 429 });
    }
    return new Response(new Uint8Array([0x01, 0x02, 0x03]), { status: 200, headers: { 'Content-Type': 'audio/mpeg' } });
  }) as typeof fetch;

  try {
    await assert.rejects(() => synthesizeSpeechBlob('Fehlertext', 'article', openaiCfg, undefined, 'de'), /Rate limit/);

    const first = await synthesizeSpeechBlob('Cache-Text', 'article', openaiCfg, undefined, 'de');
    const second = await synthesizeSpeechBlob('Cache-Text', 'article', openaiCfg, undefined, 'de');
    assert.equal(first, second);
    assert.equal(calls, 2);

    // Prefetch is a no-op for system voice and silent on valid config
    prefetchSpeechClip('Ignored', 'article', normalizeTTSConfig({ provider: 'system' }), undefined, 'de');
    prefetchSpeechClip('Prefetch-Text', 'briefing', openaiCfg, undefined, 'de');
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(calls, 3);
  } finally {
    globalThis.fetch = originalFetch;
    clearTTSAudioCache();
  }
});
