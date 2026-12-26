import { isReasoningModel } from '../ai/aiConfig.ts';
import { isSafeHttpUrl } from './publicHttpUrl.ts';
import { safeParseJson } from './httpFetch.ts';
import { safeUpstreamErrorMessage } from './originGuard.ts';
import { MAX_AI_MODEL_CHARS, MAX_AI_PROMPT_CHARS, SAFE_MODEL_RE, type ApiResult, type ApiRuntimeDeps } from './types.ts';

export async function handleAiProxy(
  body: Record<string, unknown> | null,
  deps: ApiRuntimeDeps,
): Promise<ApiResult> {
  const provider = String(body?.provider || 'google');
  const apiKey = String(body?.apiKey || '').trim();
  const model = typeof body?.model === 'string' ? body.model.trim() : '';
  const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
  const customEndpoint = String(body?.customEndpoint || '').trim();
  const expectJson = body?.expectJson === true;
  const noStore = { 'Cache-Control': 'no-store' };

  if (!prompt || !model) {
    return { status: 400, headers: noStore, body: { error: 'ai_missing_input', code: 'ai_missing_input' }, kind: 'json' };
  }
  if (prompt.length > MAX_AI_PROMPT_CHARS) {
    return {
      status: 400,
      headers: noStore,
      body: { error: 'ai_prompt_too_long', code: 'ai_prompt_too_long' },
      kind: 'json',
    };
  }
  if (model.length > MAX_AI_MODEL_CHARS || !SAFE_MODEL_RE.test(model)) {
    return { status: 400, headers: noStore, body: { error: 'ai_invalid_model', code: 'ai_invalid_model' }, kind: 'json' };
  }
  if (!apiKey) {
    return {
      status: 400,
      headers: noStore,
      body: { error: 'ai_missing_api_key', code: 'ai_missing_api_key' },
      kind: 'json',
    };
  }
  if (!['google', 'anthropic', 'openai', 'mistral', 'custom'].includes(provider)) {
    return { status: 400, headers: noStore, body: { error: 'ai_unknown_provider', code: 'ai_unknown_provider' }, kind: 'json' };
  }
  if (provider === 'custom' && (!isSafeHttpUrl(customEndpoint) || new URL(customEndpoint).protocol !== 'https:')) {
    return {
      status: 400,
      headers: noStore,
      body: { error: 'ai_invalid_custom_endpoint', code: 'ai_invalid_custom_endpoint' },
      kind: 'json',
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);

  try {
    if (provider === 'google') {
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      const resp = await deps.fetchPublic(apiUrl, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            ...(expectJson ? { responseMimeType: 'application/json' } : {}),
          },
        }),
      });
      const json = await safeParseJson<{
        error?: { message?: string };
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      }>(resp, deps.readPublicText, apiKey);
      if (!resp.ok) {
        return {
          status: resp.status,
          headers: noStore,
          body: { error: safeUpstreamErrorMessage(json.error?.message, 'ai_upstream_failed', apiKey), code: 'ai_upstream_failed' },
          kind: 'json',
        };
      }
      const text = json.candidates?.[0]?.content?.parts?.find(part => typeof part.text === 'string')?.text || '';
      return { status: 200, headers: noStore, body: { text }, kind: 'json' };
    }

    if (provider === 'anthropic') {
      const resp = await deps.fetchPublic('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model,
          max_tokens: 1024,
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      const json = await safeParseJson<{
        error?: { message?: string };
        content?: Array<{ type?: string; text?: string }>;
      }>(resp, deps.readPublicText, apiKey);
      if (!resp.ok) {
        return {
          status: resp.status,
          headers: noStore,
          body: { error: safeUpstreamErrorMessage(json.error?.message, 'ai_upstream_failed', apiKey), code: 'ai_upstream_failed' },
          kind: 'json',
        };
      }
      const textBlock = json.content?.find(part => part.type === 'text')?.text ?? json.content?.[0]?.text ?? '';
      return { status: 200, headers: noStore, body: { text: textBlock }, kind: 'json' };
    }

    const endpoint =
      provider === 'openai'
        ? 'https://api.openai.com/v1/chat/completions'
        : provider === 'mistral'
          ? 'https://api.mistral.ai/v1/chat/completions'
          : customEndpoint;

    const openaiPayload: Record<string, unknown> = {
      model,
      messages: [{ role: 'user', content: prompt }],
    };
    if (!isReasoningModel(model)) {
      openaiPayload.temperature = 0.3;
    }
    if (expectJson && (provider === 'openai' || provider === 'mistral')) {
      openaiPayload.response_format = { type: 'json_object' };
    }

    const resp = await deps.fetchPublic(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify(openaiPayload),
    });
    const json = await safeParseJson<{
      error?: { message?: string };
      choices?: Array<{ message?: { content?: string } }>;
    }>(resp, deps.readPublicText, apiKey);
    if (!resp.ok) {
      return {
        status: resp.status,
        headers: noStore,
        body: { error: safeUpstreamErrorMessage(json.error?.message, 'ai_upstream_failed', apiKey), code: 'ai_upstream_failed' },
        kind: 'json',
      };
    }
    return {
      status: 200,
      headers: noStore,
      body: { text: json.choices?.[0]?.message?.content || '' },
      kind: 'json',
    };
  } catch {
    return {
      status: 502,
      headers: noStore,
      body: { error: 'ai_connection_failed', code: 'ai_connection_failed' },
      kind: 'json',
    };
  } finally {
    clearTimeout(timeout);
  }
}
