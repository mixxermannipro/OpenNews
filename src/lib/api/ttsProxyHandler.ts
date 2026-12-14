import { base64ToUint8Array } from '../storage/base64.ts';
import { isSafeHttpUrl } from './publicHttpUrl.ts';
import { ensureWavBytes, isOpenAIChatAudioModel } from '../audio/ttsConfig.ts';
import { readAudioBytesLimited } from './httpFetch.ts';
import { MAX_TTS_BYTES, SAFE_MODEL_RE, type ApiResult, type ApiRuntimeDeps } from './types.ts';

function mapTtsErrorResult(status: number, fallbackLabel: string): ApiResult {
  const error =
    status === 401 || status === 403
      ? 'API-Key ungültig oder ohne Berechtigung.'
      : status === 429
        ? 'Anbieter-Kontingent erreicht (429). Bitte später erneut versuchen.'
        : `${fallbackLabel} (${status})`;
  return { status, headers: { 'Cache-Control': 'no-store' }, body: { error }, kind: 'json' };
}

export async function handleTtsProxy(
  body: Record<string, unknown> | null,
  deps: ApiRuntimeDeps,
): Promise<ApiResult> {
  const provider = String(body?.provider || 'google');
  const apiKey = String(body?.apiKey || '').trim();
  const model = typeof body?.model === 'string' ? body.model.trim() : '';
  const voice = typeof body?.voice === 'string' ? body.voice.trim() : '';
  const stylePrompt = typeof body?.stylePrompt === 'string' ? body.stylePrompt.trim().slice(0, 300) : '';
  const customEndpoint = String(body?.customEndpoint || '').trim();
  const text = typeof body?.text === 'string' ? body.text.replace(/\s+/g, ' ').trim() : '';
  const rawSpeed = Number(body?.speed);
  const speed = Number.isFinite(rawSpeed) ? Math.max(0.75, Math.min(1.6, rawSpeed)) : 1;
  const noStore = { 'Cache-Control': 'no-store' };

  if (!text || text.length > 3000) {
    return {
      status: 400,
      headers: noStore,
      body: { error: 'Der Vorlesetext fehlt oder ist zu lang (max. 3.000 Zeichen).' },
      kind: 'json',
    };
  }
  if (!['google', 'openai', 'elevenlabs', 'custom'].includes(provider)) {
    return { status: 400, headers: noStore, body: { error: 'Unbekannter Vorlese-Anbieter.' }, kind: 'json' };
  }
  if (model && (model.length > 120 || !SAFE_MODEL_RE.test(model))) {
    return { status: 400, headers: noStore, body: { error: 'Ungültiges TTS-Modell.' }, kind: 'json' };
  }
  if (!apiKey && provider !== 'custom') {
    return {
      status: 400,
      headers: noStore,
      body: { error: 'Bitte hinterlege einen API-Key für den gewählten Vorlese-Anbieter.' },
      kind: 'json',
    };
  }
  if (provider === 'custom' && (!isSafeHttpUrl(customEndpoint) || new URL(customEndpoint).protocol !== 'https:')) {
    return {
      status: 400,
      headers: noStore,
      body: { error: 'Der eigene TTS-Endpunkt benötigt eine öffentliche HTTPS-Adresse.' },
      kind: 'json',
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);

  try {
    if (provider === 'google') {
      const targetModel = (model || 'gemini-3.8-flash-lite-tts').replace(/^models\//, '');
      const voiceName = /^[A-Za-z0-9_-]{2,40}$/.test(voice) ? voice : 'Kore';
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent`;
      const promptText = stylePrompt ? `${stylePrompt}\n\n${text}` : text;
      const resp = await deps.fetchPublic(apiUrl, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: promptText }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName } },
            },
          },
        }),
      });
      if (!resp.ok) {
        await resp.body?.cancel();
        return mapTtsErrorResult(resp.status, 'Google TTS Fehler');
      }
      const raw = await deps.readPublicText(resp, Math.ceil(MAX_TTS_BYTES * 1.4));
      const parsed = JSON.parse(raw) as {
        candidates?: Array<{ content?: { parts?: Array<{ inlineData?: { data?: string } }> } }>;
      };
      const base64Audio = parsed.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        return {
          status: 502,
          headers: noStore,
          body: { error: 'Google AI Studio hat keine Audiodaten zurückgegeben.' },
          kind: 'json',
        };
      }
      const rawAudioBytes = base64ToUint8Array(base64Audio);
      if (rawAudioBytes.byteLength > MAX_TTS_BYTES) {
        return {
          status: 502,
          headers: noStore,
          body: { error: 'Die erzeugte Audiodatei ist zu groß.' },
          kind: 'json',
        };
      }
      const wavBytes = ensureWavBytes(rawAudioBytes, 24000);
      return {
        status: 200,
        headers: { 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store' },
        body: wavBytes,
        kind: 'bytes',
      };
    }

    if (provider === 'elevenlabs') {
      const safeVoice = /^[A-Za-z0-9_-]{8,64}$/.test(voice) ? voice : '21m00Tcm4TlvDq8ikWAM';
      const resp = await deps.fetchPublic(
        `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(safeVoice)}`,
        {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            Accept: 'audio/mpeg',
            'xi-api-key': apiKey,
          },
          body: JSON.stringify({
            text,
            model_id: model || 'eleven_flash_v2_5',
          }),
        },
      );
      if (!resp.ok) {
        await resp.body?.cancel();
        return mapTtsErrorResult(resp.status, 'ElevenLabs Fehler');
      }
      const audio = await readAudioBytesLimited(resp);
      return {
        status: 200,
        headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' },
        body: audio,
        kind: 'bytes',
      };
    }

    if (provider === 'openai') {
      const targetModel = model || 'gpt-audio-1.5';
      const useChatAudio = isOpenAIChatAudioModel(targetModel);
      const endpoint = useChatAudio
        ? 'https://api.openai.com/v1/chat/completions'
        : 'https://api.openai.com/v1/audio/speech';
      const systemInstruction = stylePrompt
        ? `Read the user's text aloud verbatim without adding or omitting words. Style: ${stylePrompt}`
        : 'Read the user\'s text aloud verbatim without adding or omitting anything.';
      const requestBody = useChatAudio
        ? {
            model: targetModel,
            modalities: ['text', 'audio'],
            audio: { voice: voice || 'sage', format: 'mp3' },
            messages: [
              { role: 'system', content: systemInstruction },
              { role: 'user', content: text },
            ],
          }
        : {
            model: targetModel,
            input: text,
            voice: voice || 'sage',
            speed,
            response_format: 'mp3',
          };
      const resp = await deps.fetchPublic(endpoint, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(requestBody),
      });
      if (!resp.ok) {
        await resp.body?.cancel();
        return mapTtsErrorResult(resp.status, 'TTS-Anbieter Fehler');
      }
      if (useChatAudio) {
        const raw = await deps.readPublicText(resp, Math.ceil(MAX_TTS_BYTES * 1.4));
        const parsed = JSON.parse(raw) as {
          choices?: Array<{ message?: { audio?: { data?: string } } }>;
        };
        const base64Audio = parsed.choices?.[0]?.message?.audio?.data;
        if (!base64Audio) {
          return {
            status: 502,
            headers: noStore,
            body: { error: 'OpenAI hat keine Audiodaten zurückgegeben.' },
            kind: 'json',
          };
        }
        const rawAudioBytes = base64ToUint8Array(base64Audio.replace(/\s+/g, ''));
        if (rawAudioBytes.byteLength > MAX_TTS_BYTES) {
          return {
            status: 502,
            headers: noStore,
            body: { error: 'Die erzeugte Audiodatei ist zu groß.' },
            kind: 'json',
          };
        }
        return {
          status: 200,
          headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' },
          body: rawAudioBytes,
          kind: 'bytes',
        };
      }
      const contentType = resp.headers.get('content-type') || 'audio/mpeg';
      const audio = await readAudioBytesLimited(resp);
      return {
        status: 200,
        headers: {
          'Content-Type': /^audio\//i.test(contentType) ? contentType : 'audio/mpeg',
          'Cache-Control': 'no-store',
        },
        body: audio,
        kind: 'bytes',
      };
    }

    const endpoint = customEndpoint;
    const targetModel = model || 'kokoro';
    const resp = await deps.fetchPublic(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: targetModel,
        input: text,
        voice: voice || 'alloy',
        speed,
        response_format: 'mp3',
      }),
    });
    if (!resp.ok) {
      await resp.body?.cancel();
      return mapTtsErrorResult(resp.status, 'TTS-Anbieter Fehler');
    }
    const contentType = resp.headers.get('content-type') || 'audio/mpeg';
    const audio = await readAudioBytesLimited(resp);
    return {
      status: 200,
      headers: {
        'Content-Type': /^audio\//i.test(contentType) ? contentType : 'audio/mpeg',
        'Cache-Control': 'no-store',
      },
      body: audio,
      kind: 'bytes',
    };
  } catch {
    return {
      status: 502,
      headers: noStore,
      body: { error: 'Sprachausgabe beim Anbieter fehlgeschlagen.' },
      kind: 'json',
    };
  } finally {
    clearTimeout(timeout);
  }
}
