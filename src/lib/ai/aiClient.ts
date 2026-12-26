import { createBrowserAISession, localAIAvailable, summarizeOnAndroid } from './localAI';
import { AI_OUTPUT_LANGUAGE_NAMES, getSummaryInstruction, resolveSummaryStyle, SUMMARY_STYLES } from './summaryStyles';
import { withAIResult } from './aiCache';
import { Capacitor } from '@capacitor/core';
import { buildGroundedPrompt, parseArticleAnswer, parseBriefingText, parseSourcedReport, parseSummaryBullets } from './aiResponse';
import { isReasoningModel } from './aiConfig';
import { isSafeHttpUrl } from '../api/publicHttpUrl';
import type { AIProviderConfig, AIProviderId, AISummaryResult, AppLanguage, NewsArticle, SummaryStyle } from '../../types/news';
import { recordTransfer } from '../storage/transparencyLog';
export { DEFAULT_AI_CONFIG, isReasoningModel, migrateAIConfig } from './aiConfig';

export interface AIProviderMeta {
  id: AIProviderId;
  name: string;
  keyPlaceholder: string;
  docsHint: string;
  models: Array<{ id: string; label: string }>;
}

export const AI_PROVIDERS: AIProviderMeta[] = [
  {
    id: 'google',
    name: 'Google AI Studio (Gemini)',
    keyPlaceholder: 'AIzaSy...',
    docsHint: 'Kostenloser oder Pay-as-you-go Key aus Google AI Studio.',
    models: [
      { id: 'gemini-flash-latest', label: 'Gemini Flash Latest (Schnell & Günstig)' },
      { id: 'gemini-flash-lite-latest', label: 'Gemini Flash Lite Latest (Ultra-sparsam)' },
      { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (Stark & aktuell)' },
    ],
  },
  {
    id: 'openai',
    name: 'OpenAI',
    keyPlaceholder: 'sk-proj-...',
    docsHint: 'API-Schlüssel aus developers.openai.com.',
    models: [
      { id: 'gpt-6-luna', label: 'GPT-6 Luna (Schnell & Günstig)' },
      { id: 'gpt-6.1-terra', label: 'GPT-6.1 Terra (Ausgewogen & Präzise)' },
      { id: 'gpt-6.2-sol', label: 'GPT-6.2 Sol (Stark & Redaktionell)' },
      { id: 'gpt-6.2-astra', label: 'GPT-6.2 Astra (Flaggschiff & Reasoning)' },
    ],
  },
  {
    id: 'anthropic',
    name: 'Anthropic (Claude)',
    keyPlaceholder: 'sk-ant-...',
    docsHint: 'API-Schlüssel aus platform.claude.com.',
    models: [
      { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5 (Schnell & Günstig)' },
      { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5 (Ausgewogen)' },
      { id: 'claude-opus-5-5', label: 'Claude Opus 5.5 (Max. Qualität)' },
    ],
  },
  {
    id: 'mistral',
    name: 'Mistral AI (EU)',
    keyPlaceholder: 'mistral-...',
    docsHint: 'Europäischer KI-Anbieter aus Paris (console.mistral.ai).',
    models: [
      { id: 'mistral-small-latest', label: 'Mistral Small 4 (Schnell & DSGVO-nah)' },
      { id: 'mistral-medium-latest', label: 'Mistral Medium 3.5 (Ausgewogen)' },
      { id: 'mistral-large-latest', label: 'Mistral Large 4 (Komplexe Einordnung)' },
    ],
  },
  {
    id: 'custom',
    name: 'OpenRouter / Custom Endpoint',
    keyPlaceholder: 'sk-or-... oder leer bei lokalem Ollama',
    docsHint: 'Kompatibel mit OpenRouter, Groq, Together oder lokalem Ollama.',
    models: [
      { id: 'google/gemini-3.8-flash', label: 'Gemini 3.8 Flash (via OpenRouter)' },
      { id: 'meta-llama/llama-3.3-70b-instruct', label: 'Llama 3.3 70B Instruct' },
      { id: 'qwen/qwen4-35b-a3b', label: 'Qwen 4 35B A3B (via OpenRouter)' },
      { id: 'qwen2.5:7b', label: 'Qwen 2.5 7B (Lokal / Ollama)' },
    ],
  },
  {
    id: 'device', name: 'Auf diesem Gerät (Gemini Nano)', keyPlaceholder: '',
    docsHint: 'Das Modell kann beim ersten Start heruntergeladen werden.',
    models: [{ id: 'gemini-nano', label: 'Gemini Nano' }],
  },
];

const DEFAULT_CUSTOM_AI_ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);

export type AIErrorCode =
  | 'ai_device_english_min_length'
  | 'ai_provider_required'
  | 'ai_model_required'
  | 'ai_missing_input'
  | 'ai_prompt_too_long'
  | 'ai_invalid_model'
  | 'ai_missing_api_key'
  | 'ai_unknown_provider'
  | 'ai_invalid_custom_endpoint'
  | 'ai_request_failed'
  | 'ai_upstream_failed'
  | 'ai_connection_failed'
  | 'ai_empty_reply'
  | 'ai_empty_question'
  | 'ai_device_unavailable'
  | 'ai_device_ready';

export class AIError extends Error {
  readonly code: AIErrorCode;
  readonly status?: number;
  constructor(code: AIErrorCode, status?: number) {
    super(code);
    this.name = 'AIError';
    this.code = code;
    this.status = status;
  }
}

const AI_ERROR_MESSAGES: Record<AppLanguage, Record<AIErrorCode, string>> = {
  de: {
    ai_device_english_min_length: 'Die Android-KI benötigt einen englischen Artikel mit mehr als 400 Zeichen.',
    ai_provider_required: 'Diese Funktion benötigt einen eingerichteten KI-Anbieter.',
    ai_model_required: 'Bitte gib eine Modell-ID ein.',
    ai_missing_input: 'Modell oder Prompt fehlt.',
    ai_prompt_too_long: 'Der Prompt überschreitet die maximal erlaubte Länge.',
    ai_invalid_model: 'Ungültiger Modellname.',
    ai_missing_api_key: 'Bitte gib zuerst einen API-Key ein.',
    ai_unknown_provider: 'Unbekannter KI-Anbieter.',
    ai_invalid_custom_endpoint: 'Der eigene KI-Endpunkt benötigt eine öffentliche HTTPS-Adresse (oder lokales http://localhost / http://127.0.0.1).',
    ai_request_failed: 'KI-Anfrage fehlgeschlagen.',
    ai_upstream_failed: 'Der KI-Anbieter hat einen Fehler gemeldet.',
    ai_connection_failed: 'Verbindung fehlgeschlagen. Prüfe API-Schlüssel, Modell-ID und Internetverbindung.',
    ai_empty_reply: 'Der Anbieter hat leer geantwortet.',
    ai_empty_question: 'Bitte gib eine Frage ein.',
    ai_device_unavailable: 'Dieses Gerät stellt kein lokales KI-Modell bereit.',
    ai_device_ready: 'Lokales Modell wird unterstützt.',
  },
  en: {
    ai_device_english_min_length: 'On-device Android AI requires an English article longer than 400 characters.',
    ai_provider_required: 'This feature requires a configured AI provider.',
    ai_model_required: 'Please enter a model ID.',
    ai_missing_input: 'Model or prompt is missing.',
    ai_prompt_too_long: 'The prompt exceeds the maximum allowed length.',
    ai_invalid_model: 'Invalid model name.',
    ai_missing_api_key: 'Please enter an API key first.',
    ai_unknown_provider: 'Unknown AI provider.',
    ai_invalid_custom_endpoint: 'The custom AI endpoint must use a public HTTPS address (or local http://localhost / http://127.0.0.1).',
    ai_request_failed: 'AI request failed.',
    ai_upstream_failed: 'The AI provider returned an error.',
    ai_connection_failed: 'Connection failed. Check your API key, model ID, and internet connection.',
    ai_empty_reply: 'The provider returned an empty response.',
    ai_empty_question: 'Please enter a question.',
    ai_device_unavailable: 'This device does not provide a local AI model.',
    ai_device_ready: 'Local model is supported.',
  },
  fr: {
    ai_device_english_min_length: 'L’IA locale Android nécessite un article en anglais de plus de 400 caractères.',
    ai_provider_required: 'Cette fonctionnalité nécessite un fournisseur d’IA configuré.',
    ai_model_required: 'Veuillez saisir un identifiant de modèle.',
    ai_missing_input: 'Modèle ou invite manquant.',
    ai_prompt_too_long: 'L’invite dépasse la longueur maximale autorisée.',
    ai_invalid_model: 'Nom de modèle invalide.',
    ai_missing_api_key: 'Veuillez d’abord saisir une clé API.',
    ai_unknown_provider: 'Fournisseur d’IA inconnu.',
    ai_invalid_custom_endpoint: 'Le point de terminaison IA personnalisé doit utiliser une adresse HTTPS publique (ou locale http://localhost / http://127.0.0.1).',
    ai_request_failed: 'La requête IA a échoué.',
    ai_upstream_failed: 'Le fournisseur d’IA a renvoyé une erreur.',
    ai_connection_failed: 'Échec de la connexion. Vérifiez la clé API, le modèle et la connexion Internet.',
    ai_empty_reply: 'Le fournisseur a renvoyé une réponse vide.',
    ai_empty_question: 'Veuillez saisir une question.',
    ai_device_unavailable: 'Cet appareil ne propose pas de modèle d’IA local.',
    ai_device_ready: 'Le modèle local est pris en charge.',
  },
  es: {
    ai_device_english_min_length: 'La IA local de Android requiere un artículo en inglés de más de 400 caracteres.',
    ai_provider_required: 'Esta función requiere un proveedor de IA configurado.',
    ai_model_required: 'Introduce un ID de modelo.',
    ai_missing_input: 'Falta el modelo o la instrucción.',
    ai_prompt_too_long: 'La instrucción supera la longitud máxima permitida.',
    ai_invalid_model: 'Nombre de modelo no válido.',
    ai_missing_api_key: 'Introduce primero una clave API.',
    ai_unknown_provider: 'Proveedor de IA desconocido.',
    ai_invalid_custom_endpoint: 'El endpoint de IA personalizado debe usar una dirección HTTPS pública (o local http://localhost / http://127.0.0.1).',
    ai_request_failed: 'La solicitud de IA ha fallado.',
    ai_upstream_failed: 'El proveedor de IA devolvió un error.',
    ai_connection_failed: 'Error de conexión. Revisa la clave API, el modelo y la conexión a Internet.',
    ai_empty_reply: 'El proveedor devolvió una respuesta vacía.',
    ai_empty_question: 'Introduce una pregunta.',
    ai_device_unavailable: 'Este dispositivo no ofrece un modelo de IA local.',
    ai_device_ready: 'El modelo local es compatible.',
  },
  it: {
    ai_device_english_min_length: 'L’IA locale Android richiede un articolo in inglese di oltre 400 caratteri.',
    ai_provider_required: 'Questa funzione richiede un provider IA configurato.',
    ai_model_required: 'Inserisci un ID modello.',
    ai_missing_input: 'Modello o prompt mancante.',
    ai_prompt_too_long: 'Il prompt supera la lunghezza massima consentita.',
    ai_invalid_model: 'Nome modello non valido.',
    ai_missing_api_key: 'Inserisci prima una chiave API.',
    ai_unknown_provider: 'Provider IA sconosciuto.',
    ai_invalid_custom_endpoint: 'L’endpoint IA personalizzato deve usare un indirizzo HTTPS pubblico (o locale http://localhost / http://127.0.0.1).',
    ai_request_failed: 'Richiesta IA non riuscita.',
    ai_upstream_failed: 'Il provider IA ha restituito un errore.',
    ai_connection_failed: 'Connessione non riuscita. Controlla chiave API, modello e connessione Internet.',
    ai_empty_reply: 'Il provider ha restituito una risposta vuota.',
    ai_empty_question: 'Inserisci una domanda.',
    ai_device_unavailable: 'Questo dispositivo non fornisce un modello IA locale.',
    ai_device_ready: 'Il modello locale è supportato.',
  },
  pt: {
    ai_device_english_min_length: 'A IA local do Android requer um artigo em inglês com mais de 400 caracteres.',
    ai_provider_required: 'Esta funcionalidade requer um fornecedor de IA configurado.',
    ai_model_required: 'Introduza um ID de modelo.',
    ai_missing_input: 'Modelo ou instrução em falta.',
    ai_prompt_too_long: 'A instrução excede o comprimento máximo permitido.',
    ai_invalid_model: 'Nome de modelo inválido.',
    ai_missing_api_key: 'Introduza primeiro uma chave API.',
    ai_unknown_provider: 'Fornecedor de IA desconhecido.',
    ai_invalid_custom_endpoint: 'O endpoint de IA personalizado deve usar um endereço HTTPS público (ou local http://localhost / http://127.0.0.1).',
    ai_request_failed: 'O pedido de IA falhou.',
    ai_upstream_failed: 'O fornecedor de IA devolveu um erro.',
    ai_connection_failed: 'Falha na ligação. Verifique a chave API, o modelo e a ligação à Internet.',
    ai_empty_reply: 'O fornecedor devolveu uma resposta vazia.',
    ai_empty_question: 'Introduza uma pergunta.',
    ai_device_unavailable: 'Este dispositivo não disponibiliza um modelo de IA local.',
    ai_device_ready: 'O modelo local é suportado.',
  },
};

export function formatAIError(code: AIErrorCode, lang: AppLanguage = 'de'): string {
  return (AI_ERROR_MESSAGES[lang] ?? AI_ERROR_MESSAGES.de)[code];
}

function resolveCustomEndpoint(raw?: string): string {
  return raw?.trim() || DEFAULT_CUSTOM_AI_ENDPOINT;
}

export function isAllowedCustomAIEndpoint(endpoint: string): boolean {
  const trimmed = endpoint.trim();
  if (!trimmed) return false;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return false;
  }
  if (url.username || url.password) return false;
  if (url.protocol === 'https:') {
    return isSafeHttpUrl(trimmed);
  }
  if (url.protocol === 'http:') {
    const rawHost = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (!rawHost || rawHost.includes('..')) return false;
    const host = rawHost.replace(/\.$/, '');
    return LOOPBACK_HOSTS.has(host);
  }
  return false;
}

export function hasCloudAI(config: AIProviderConfig) {
  return config.provider !== 'device' && (Boolean(config.apiKey.trim()) || config.provider === 'custom');
}

export function buildSummaryPrompt(
  article: Pick<NewsArticle, 'title' | 'category' | 'paragraphs' | 'summary' | 'sourceName'>,
  style: SummaryStyle,
  outputLang: AppLanguage = 'de',
): string {
  const preset = SUMMARY_STYLES[style];
  const instruction = getSummaryInstruction(style, outputLang);
  const body = article.paragraphs.join('\n\n') || article.summary;
  return buildGroundedPrompt(
    `${instruction} Return JSON only with up to ${preset.max} short bullet points: {"bullets":["Key point"]}.`,
    { source: article.sourceName.slice(0, 160), category: article.category, title: article.title.slice(0, 240), text: body.slice(0, 6000) },
  );
}

async function analyzeOnDevice(
  article: NewsArticle,
  config: AIProviderConfig,
  language?: AppLanguage,
  outputLang: AppLanguage = 'de',
) {
  const text = (article.paragraphs.join('\n\n') || article.summary).slice(0, 6000);
  const style = resolveSummaryStyle(config.summaryStyle);
  const native = Capacitor.getPlatform() === 'android';
  if (native && (language !== 'en' || text.length <= 400)) {
    throw new AIError('ai_device_english_min_length');
  }
  const prompt = native ? text : buildSummaryPrompt(article, style, outputLang);
  // Session creation on the web requires the user gesture for the initial model download.
  const session = native ? undefined : createBrowserAISession();
  try {
    return await withAIResult(config, 'device-summary', [article.id], prompt, async () => {
      const raw = session
        ? await (await session).prompt(prompt)
        : JSON.stringify({ bullets: [await summarizeOnAndroid(text)] });
      return {
        bullets: parseSummaryBullets(raw, SUMMARY_STYLES[style].max),
        mode: 'ai' as const, providerLabel: 'Gemini Nano (auf diesem Gerät)', generatedAt: new Date().toISOString(),
      };
    });
  } finally {
    if (session) void session.then(model => model.destroy()).catch(() => {});
  }
}

function combineAbortSignal(timeoutMs: number, externalSignal?: AbortSignal): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('KI-Anfrage hat das Zeitlimit überschritten.')), timeoutMs);
  const onExternalAbort = () => controller.abort(externalSignal?.reason);
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }
  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      externalSignal?.removeEventListener('abort', onExternalAbort);
    },
  };
}

export async function analyzeArticleWithBYOK(
  article: NewsArticle,
  config: AIProviderConfig,
  language?: AppLanguage,
  signal?: AbortSignal,
  outputLang: AppLanguage = 'de',
): Promise<AISummaryResult> {
  if (config.provider === 'device') return analyzeOnDevice(article, config, language, outputLang);
  const providerMeta = AI_PROVIDERS.find((p) => p.id === config.provider);
  const providerLabel = `${providerMeta?.name || config.provider} · ${config.model}`;
  const style = resolveSummaryStyle(config.summaryStyle);
  const prompt = buildSummaryPrompt(article, style, outputLang);
  return withAIResult(config, 'summary', [article.id], prompt, async () => ({
    bullets: parseSummaryBullets(await requestAI(config, prompt, true, signal), SUMMARY_STYLES[style].max),
    mode: 'ai', providerLabel, generatedAt: new Date().toISOString(),
  }));
}

const CORS_READY_BYOK_PROVIDERS = new Set<AIProviderId>(['google', 'mistral', 'anthropic', 'custom']);

async function callProxy(
  config: AIProviderConfig,
  model: string,
  customEndpoint: string,
  prompt: string,
  expectJson: boolean,
  signal: AbortSignal,
): Promise<{ text: string } | { notFound: true }> {
  const proxyResp = await fetch('/api/ai/proxy', {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: config.provider,
      apiKey: config.apiKey.trim(),
      model,
      customEndpoint: config.provider === 'custom' ? customEndpoint : undefined,
      prompt,
      expectJson,
    }),
  });

  if (proxyResp.ok) {
    const data = (await proxyResp.json()) as { text?: string; error?: string };
    if (data.error) throw new Error(data.error);
    if (typeof data.text === 'string') return { text: data.text };
    return { text: '' };
  }
  if (proxyResp.status === 404) return { notFound: true };

  const errData = (await proxyResp.json().catch(() => ({}))) as { error?: string; code?: string };
  if (errData.code && errData.code in AI_ERROR_MESSAGES.en) {
    throw new AIError(errData.code as AIErrorCode, proxyResp.status);
  }
  throw new Error(errData.error || new AIError('ai_request_failed', proxyResp.status).message);
}

async function callDirectProvider(
  config: AIProviderConfig,
  model: string,
  customEndpoint: string,
  prompt: string,
  expectJson: boolean,
  signal: AbortSignal,
): Promise<string> {
  if (config.provider === 'google') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const res = await fetch(url, {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.apiKey.trim() },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.3, responseMimeType: expectJson ? 'application/json' : 'text/plain' },
      }),
    });
    if (!res.ok) throw new AIError('ai_upstream_failed', res.status);
    const json = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
    return json.candidates?.[0]?.content?.parts?.find(part => typeof part.text === 'string')?.text || '';
  }

  if (config.provider === 'anthropic') {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal,
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': config.apiKey.trim(),
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model,
        max_tokens: 1000,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!response.ok) throw new AIError('ai_upstream_failed', response.status);
    const json = (await response.json()) as { content?: Array<{ type?: string; text?: string }> };
    return json.content?.find(part => part.type === 'text')?.text || '';
  }

  const endpoint =
    config.provider === 'openai'
      ? 'https://api.openai.com/v1/chat/completions'
      : config.provider === 'mistral'
        ? 'https://api.mistral.ai/v1/chat/completions'
        : customEndpoint;

  const payload: Record<string, unknown> = {
    model,
    messages: [{ role: 'user', content: prompt }],
  };
  if (!isReasoningModel(model)) {
    payload.temperature = 0.3;
  }
  if (expectJson && (config.provider === 'openai' || config.provider === 'mistral')) {
    payload.response_format = { type: 'json_object' };
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      ...(config.apiKey.trim() ? { Authorization: `Bearer ${config.apiKey.trim()}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new AIError('ai_upstream_failed', res.status);
  const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return json.choices?.[0]?.message?.content || '';
}

async function requestAI(
  config: AIProviderConfig,
  prompt: string,
  expectJson: boolean,
  externalSignal?: AbortSignal,
): Promise<string> {
  if (config.provider === 'device') throw new AIError('ai_provider_required');
  const modelId = config.model.trim();
  const model = config.provider === 'google' ? modelId.replace(/^models\//, '') : modelId;
  if (!model) throw new AIError('ai_model_required');
  const customEndpoint = config.provider === 'custom' ? resolveCustomEndpoint(config.customEndpoint) : '';
  if (config.provider === 'custom' && !isAllowedCustomAIEndpoint(customEndpoint)) {
    throw new AIError('ai_invalid_custom_endpoint');
  }

  const { signal, cleanup } = combineAbortSignal(25_000, externalSignal);
  // Transparenz-Log (Issue #274): nur Empfänger + Weg merken, nie den Prompt selbst
  let transferPath: 'server' | 'direct' | null = null;
  const transferRecipient =
    config.provider === 'google' ? 'Google Gemini'
      : config.provider === 'openai' ? 'OpenAI'
        : config.provider === 'anthropic' ? 'Anthropic'
          : config.provider === 'mistral' ? 'Mistral'
            : config.provider === 'custom'
              ? (() => { try { return new URL(customEndpoint).hostname || 'Eigener KI-Endpunkt'; } catch { return 'Eigener KI-Endpunkt'; } })()
              : config.provider;

  try {
    const canUseProxy = !Capacitor.isNativePlatform() && (config.provider !== 'custom' || Boolean(config.apiKey.trim()));
    const preferDirect = Capacitor.isNativePlatform() || CORS_READY_BYOK_PROVIDERS.has(config.provider);

    if (preferDirect) {
      // Send BYOK keys directly from the browser for CORS-ready providers so keys
      // never pass through /api/ai/proxy unless a transport/CORS error forces fallback.
      transferPath = 'direct';
      try {
        return await callDirectProvider(config, model, customEndpoint, prompt, expectJson, signal);
      } catch (err) {
        if (!(err instanceof TypeError) || !canUseProxy) {
          throw err;
        }
        transferPath = 'server';
        const fallback = await callProxy(config, model, customEndpoint, prompt, expectJson, signal);
        if ('notFound' in fallback) throw err;
        return fallback.text;
      }
    }

    if (canUseProxy) {
      try {
        transferPath = 'server';
        const proxyResult = await callProxy(config, model, customEndpoint, prompt, expectJson, signal);
        if (!('notFound' in proxyResult)) {
          return proxyResult.text;
        }
      } catch (err) {
        if (!(err instanceof TypeError)) {
          throw err;
        }
      }
    }

    transferPath = 'direct';
    return await callDirectProvider(config, model, customEndpoint, prompt, expectJson, signal);
  } finally {
    cleanup();
    if (transferPath) {
      recordTransfer({ category: 'ai', recipient: transferRecipient, path: transferPath });
    }
  }
}

export async function testAIConnection(
  config: AIProviderConfig,
  lang: AppLanguage = 'de',
): Promise<{ ok: boolean; code?: AIErrorCode; message: string }> {
  if (config.provider === 'device') {
    const ok = await localAIAvailable();
    const code: AIErrorCode = ok ? 'ai_device_ready' : 'ai_device_unavailable';
    return { ok, code, message: formatAIError(code, lang) };
  }
  if (!config.apiKey.trim() && config.provider !== 'custom') {
    return { ok: false, code: 'ai_missing_api_key', message: formatAIError('ai_missing_api_key', lang) };
  }
  if (config.provider === 'custom' && !isAllowedCustomAIEndpoint(resolveCustomEndpoint(config.customEndpoint))) {
    return { ok: false, code: 'ai_invalid_custom_endpoint', message: formatAIError('ai_invalid_custom_endpoint', lang) };
  }
  try {
    const reply = await requestAI(config, 'Antworte nur mit dem Wort OK.', false);
    if (!reply.trim()) return { ok: false, code: 'ai_empty_reply', message: formatAIError('ai_empty_reply', lang) };
    return { ok: true, message: `OK · ${config.model.trim()}` };
  } catch {
    return { ok: false, code: 'ai_connection_failed', message: formatAIError('ai_connection_failed', lang) };
  }
}

export async function createAudioBriefing(
  config: AIProviderConfig,
  articles: NewsArticle[],
  lang: AppLanguage = 'de',
): Promise<string> {
  const targetLang = AI_OUTPUT_LANGUAGE_NAMES[lang] ?? 'Deutsch';
  const text = articles.slice(0, 8).map(article => ({
    title: article.title.slice(0, 240),
    source: article.sourceName.slice(0, 160),
    summary: (article.summary || article.paragraphs[0] || '').slice(0, 600),
  }));
  const prompt = buildGroundedPrompt([
    `Create a neutral, spoken news briefing in ${targetLang} with at most 320 words.`,
    'Mention the source names in the text exactly as provided. Do not use Markdown or personal recommendations.',
    'Return JSON only: {"text":"News briefing"}.',
  ].join(' '), { articles: text });
  return withAIResult(config, 'briefing', articles.slice(0, 8).map(article => article.id), prompt,
    async () => parseBriefingText(await requestAI(config, prompt, true), text.map(article => article.source)));
}

export function buildArticleQuestionPrompt(article: NewsArticle, question: string) {
  const text = (article.paragraphs.join('\n\n') || article.summary).slice(0, 12_000);
  const prompt = buildGroundedPrompt(
    'Answer the question in the language of the question using only the article text. ' +
    'Return JSON only: {"answer":"Short answer","quote":"Verbatim contiguous quote from text"}. ' +
    'If the answer cannot be supported by the text, return {"answer":null,"quote":null}.',
    { question: question.trim().slice(0, 400), text },
  );
  return { prompt, text };
}

export function askArticleQuestion(article: NewsArticle, config: AIProviderConfig, question: string) {
  if (!question.trim()) return Promise.reject(new AIError('ai_empty_question'));
  const { prompt, text } = buildArticleQuestionPrompt(article, question);
  return withAIResult(config, 'question', [article.id], prompt,
    async () => parseArticleAnswer(await requestAI(config, prompt, true), text));
}

export function comparePerspectives(
  articles: NewsArticle[],
  config: AIProviderConfig,
  lang: AppLanguage = 'de',
) {
  const targetLang = AI_OUTPUT_LANGUAGE_NAMES[lang] ?? 'Deutsch';
  const input = articles.map((article, index) => ({
    id: index + 1,
    source: article.sourceName.slice(0, 160),
    title: article.title.slice(0, 240),
    text: (article.summary || article.paragraphs[0] || '').slice(0, 650),
  }));
  const prompt = buildGroundedPrompt(
    `Neutrally compare the focus, regional perspectives, and wording of the provided excerpts in ${targetLang} (even if sources are multilingual). ` +
    'Clearly separate shared facts from differing emphases. Refer to missing details only relative to the provided excerpts. ' +
    'Output two to three short sections, cite the matching numeric source IDs in every section, and cover all sources. ' +
    'Return JSON only: {"sections":[{"text":"Comparison","sources":[1,2]}]}.',
    { articles: input },
  );
  return withAIResult(config, 'perspectives', articles.map(article => article.id), prompt,
    async () => parseSourcedReport(await requestAI(config, prompt, true), input.length));
}

export function createArticleContext(
  article: NewsArticle,
  config: AIProviderConfig,
  lang: AppLanguage = 'de',
): Promise<string[]> {
  const targetLang = AI_OUTPUT_LANGUAGE_NAMES[lang] ?? 'Deutsch';
  const body = (article.paragraphs.join('\n\n') || article.summary).slice(0, 7000);
  const prompt = buildGroundedPrompt(
    `Explain neutrally "What happened so far" in ${targetLang} using only the provided article text: ` +
    'List the key actors, timeline background, and open questions in up to 4 short, clear bullet points. ' +
    'Do not invent facts outside the text. Return JSON only: {"bullets":["Context point"]}.',
    { source: article.sourceName.slice(0, 160), title: article.title.slice(0, 240), text: body },
  );
  return withAIResult(config, 'context', [article.id], prompt,
    async () => parseSummaryBullets(await requestAI(config, prompt, true), 4));
}

export function createWeeklyReview(
  articles: NewsArticle[],
  config: AIProviderConfig,
  week: string,
  lang: AppLanguage = 'de',
) {
  const targetLang = AI_OUTPUT_LANGUAGE_NAMES[lang] ?? 'Deutsch';
  const input = articles.map((article, index) => ({
    id: index + 1, title: article.title.slice(0, 240), source: article.sourceName.slice(0, 160),
    text: (article.summary || article.paragraphs[0] || '').slice(0, 450),
  }));
  const prompt = buildGroundedPrompt(
    `Create a neutral weekly review in ${targetLang}. Group the reports by topic and describe recognizable developments. ` +
    'Write two to three short sections and reference the matching article IDs in each section. ' +
    'Cover all articles. Return JSON only: {"sections":[{"text":"Topic","sources":[1,2]}]}.',
    { week, articles: input },
  );
  return withAIResult(config, 'weekly', articles.map(article => article.id), prompt,
    async () => parseSourcedReport(await requestAI(config, prompt, true), input.length));
}

export function summarizeMediaTranscript(
  article: NewsArticle,
  text: string,
  config: AIProviderConfig,
  lang: AppLanguage = 'de',
) {
  const targetLang = AI_OUTPUT_LANGUAGE_NAMES[lang] ?? 'Deutsch';
  const prompt = buildGroundedPrompt(
    `Summarize the spoken content of the transcript neutrally in ${targetLang} in up to four short bullet points. ` +
    'Return JSON only: {"bullets":["Key point"]}.',
    { title: article.title.slice(0, 240), text },
  );
  return withAIResult(config, 'transcript', [article.id], prompt,
    async () => parseSummaryBullets(await requestAI(config, prompt, true)));
}
