import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, Eye, EyeOff, KeyRound, Volume2 } from 'lucide-react';
import type { AIProviderConfig, TTSProviderConfig, TTSProviderId, TTSScenarioId } from '../../types/news';
import { claimAudioChannel, releaseAudioChannel } from '../../lib/audioCoordinator';
import {
  buildProviderDefaults,
  getTTSProviderMeta,
  getTTSSampleText,
  normalizeTTSConfig,
  resolveEffectiveTTSApiKey,
  synthesizeSpeechBlob,
  TTS_PROVIDERS,
} from '../../lib/ttsClient';
import { useI18n } from '../../lib/i18n';
import { getSettingsCopy } from '../../lib/settingsCopy';

interface SettingsTTSSectionProps {
  ttsConfig: TTSProviderConfig;
  aiConfig: AIProviderConfig;
  cloudTtsEnabled?: boolean;
  defaultExpandAdvanced?: boolean;
  onUpdateTTSConfig: (config: TTSProviderConfig) => void;
}

export const SettingsTTSSection: React.FC<SettingsTTSSectionProps> = ({
  ttsConfig,
  aiConfig,
  cloudTtsEnabled = true,
  defaultExpandAdvanced = false,
  onUpdateTTSConfig,
}) => {
  const { lang, locale, t } = useI18n();
  const normalizedTTS = normalizeTTSConfig(ttsConfig);
  const effectiveProvider: TTSProviderId = cloudTtsEnabled ? normalizedTTS.provider : 'system';
  const activeTTSMeta = getTTSProviderMeta(effectiveProvider);
  const availableProviders = cloudTtsEnabled ? TTS_PROVIDERS : TTS_PROVIDERS.filter(p => p.id === 'system');
  const [ttsScenario, setTtsScenario] = useState<TTSScenarioId>('article');
  const [showTTSKey, setShowTTSKey] = useState(false);
  const [testingTTS, setTestingTTS] = useState(false);
  const [ttsTestStatus, setTtsTestStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const claimTokenRef = useRef<number | undefined>(undefined);
  const testRunRef = useRef(0);

  const stopPreview = useCallback(() => {
    testRunRef.current += 1;
    if (previewAudioRef.current) {
      previewAudioRef.current.onended = null;
      previewAudioRef.current.onerror = null;
      previewAudioRef.current.pause();
      previewAudioRef.current.src = '';
      previewAudioRef.current = null;
    }
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    releaseAudioChannel('tts-preview', claimTokenRef.current);
  }, []);

  useEffect(() => () => stopPreview(), [stopPreview]);

  const handleTTSProviderChange = (providerId: TTSProviderId) => {
    const defaults = buildProviderDefaults(providerId);
    onUpdateTTSConfig({
      ...normalizedTTS,
      provider: providerId,
      apiKey: '',
      model: defaults.model,
      voice: defaults.voice,
      scenarios: defaults.scenarios,
    });
    setTtsTestStatus(null);
  };

  const handleUpdateScenario = (updates: { model?: string; voice?: string; speed?: number }) => {
    const nextScenarios = {
      ...normalizedTTS.scenarios,
      [ttsScenario]: {
        ...normalizedTTS.scenarios[ttsScenario],
        ...updates,
      },
    };
    onUpdateTTSConfig({
      ...normalizedTTS,
      ...(ttsScenario === 'article' && updates.model ? { model: updates.model } : {}),
      ...(ttsScenario === 'article' && updates.voice ? { voice: updates.voice } : {}),
      scenarios: nextScenarios,
    });
    setTtsTestStatus(null);
  };

  const handleTestTTS = async () => {
    const copy = getSettingsCopy(lang);
    stopPreview();
    const runId = testRunRef.current;
    claimTokenRef.current = claimAudioChannel('tts-preview', stopPreview);
    setTestingTTS(true);
    setTtsTestStatus(null);
    const sample = getTTSSampleText(lang, ttsScenario);
    try {
      if (!cloudTtsEnabled || normalizedTTS.provider === 'system') {
        if (!('speechSynthesis' in window)) {
          releaseAudioChannel('tts-preview', claimTokenRef.current);
          setTtsTestStatus({ ok: false, message: copy.ttsSystemUnsupported });
          return;
        }
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(sample);
        u.lang = locale;
        u.rate = normalizedTTS.scenarios[ttsScenario]?.speed ?? 1;
        u.onend = () => releaseAudioChannel('tts-preview', claimTokenRef.current);
        u.onerror = () => releaseAudioChannel('tts-preview', claimTokenRef.current);
        window.speechSynthesis.speak(u);
        setTtsTestStatus({ ok: true, message: copy.ttsSystemPlaying });
        return;
      }
      const blob = await synthesizeSpeechBlob(sample, ttsScenario, normalizedTTS, aiConfig, lang);
      if (runId !== testRunRef.current) return;
      const url = URL.createObjectURL(blob);
      previewUrlRef.current = url;
      const audio = new Audio(url);
      previewAudioRef.current = audio;
      const cleanup = () => {
        if (previewAudioRef.current === audio) previewAudioRef.current = null;
        if (previewUrlRef.current === url) {
          URL.revokeObjectURL(url);
          previewUrlRef.current = null;
        }
        releaseAudioChannel('tts-preview', claimTokenRef.current);
      };
      audio.onended = cleanup;
      audio.onerror = cleanup;
      await audio.play();
      setTtsTestStatus({ ok: true, message: copy.ttsProviderPlaying(activeTTSMeta.name) });
    } catch (err) {
      if (runId === testRunRef.current) {
        releaseAudioChannel('tts-preview', claimTokenRef.current);
        setTtsTestStatus({
          ok: false,
          message: err instanceof Error ? err.message : copy.ttsTestFailed,
        });
      }
    } finally {
      if (runId === testRunRef.current) {
        setTestingTTS(false);
      }
    }
  };

  const expandCloudDrawer = defaultExpandAdvanced || (cloudTtsEnabled && normalizedTTS.provider !== 'system');

  return (
    <div className="liquid-glass rounded-[26px] p-5 space-y-4">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--control)] text-[var(--accent)]">
          <Volume2 className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-base font-bold text-[var(--ink)]">{t('ttsTitle')}</h2>
          <p className="text-xs text-[var(--muted)]">{t('ttsSubtitle')}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => void handleTestTTS()}
          disabled={testingTTS}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--accent)] px-5 text-xs font-semibold text-[var(--accent-ink)] transition hover:opacity-90 active:scale-95 disabled:opacity-60"
        >
          <Volume2 className="h-4 w-4" aria-hidden="true" />
          {testingTTS ? t('ttsTesting') : t('ttsTestVoice')}
        </button>
        {ttsTestStatus && (
          <span className={`text-xs font-semibold ${ttsTestStatus.ok ? 'text-emerald-500' : 'text-rose-500'}`}>
            {ttsTestStatus.message}
          </span>
        )}
      </div>

      <details
        data-testid="audio-advanced-drawer"
        open={expandCloudDrawer || undefined}
        className="group rounded-2xl border border-[var(--line)] bg-[var(--panel-2)] px-4 py-2"
      >
        <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 text-xs font-bold text-[var(--ink)]">
          <span>{t('settingsAdvancedAudioTitle')}</span>
          <ChevronDown className="h-4 w-4 text-[var(--muted)] transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>

        <div className="space-y-4 pb-3 pt-2">
          <div>
            <label htmlFor="tts-provider" className="mb-1.5 block text-xs font-semibold text-[var(--muted)]">
              {t('ttsProviderLabel')}
            </label>
            <select
              id="tts-provider"
              value={effectiveProvider}
              onChange={e => handleTTSProviderChange(e.target.value as TTSProviderId)}
              disabled={!cloudTtsEnabled}
              className="w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--panel)] px-3.5 text-sm font-medium text-[var(--ink)] disabled:opacity-60"
            >
              {availableProviders.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <p className="mt-1 text-xs text-[var(--muted)]">
              {cloudTtsEnabled ? activeTTSMeta.freeTierHint : t('ttsCloudDisabledHint')}
            </p>
          </div>

          {cloudTtsEnabled && normalizedTTS.provider !== 'system' && (
            <>
              <div className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-3.5">
                <div
                  role="group"
                  aria-label={t('ttsTitle')}
                  className="segmented-control sliding-tabs"
                  style={{
                    '--tab-count': 3,
                    '--tab-index': (['article', 'briefing', 'focus'] as const).indexOf(ttsScenario),
                  } as React.CSSProperties}
                >
                  <span className="tab-track" aria-hidden="true"><span className="tab-selection" /></span>
                  {([
                    { id: 'article', label: t('ttsScenarioArticle') },
                    { id: 'briefing', label: t('ttsScenarioBriefing') },
                    { id: 'focus', label: t('ttsScenarioFocus') },
                  ] as const).map(item => (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={ttsScenario === item.id}
                      onClick={() => setTtsScenario(item.id)}
                      className="choice-pill whitespace-nowrap text-xs"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-2">
                  <label htmlFor="tts-scenario-model" className="block text-xs font-semibold text-[var(--muted)]">
                    {t('ttsModelLabel')}
                  </label>
                  <select
                    id="tts-scenario-model"
                    value={normalizedTTS.scenarios[ttsScenario]?.model || normalizedTTS.model}
                    onChange={e => handleUpdateScenario({ model: e.target.value })}
                    className="w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--panel)] px-3.5 text-sm text-[var(--ink)]"
                  >
                    {activeTTSMeta.models.map(m => (
                      <option key={m.id} value={m.id}>{m.label}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <span className="block text-xs font-semibold text-[var(--muted)]">{t('ttsVoiceLabel')}</span>
                  <div className="flex flex-wrap gap-2">
                    {activeTTSMeta.voices.map(voice => {
                      const activeVoice = (normalizedTTS.scenarios[ttsScenario]?.voice || normalizedTTS.voice) === voice.id;
                      return (
                        <button
                          key={voice.id}
                          type="button"
                          aria-pressed={activeVoice}
                          className="choice-pill min-h-[44px] text-xs"
                          onClick={() => handleUpdateScenario({ voice: voice.id })}
                        >
                          {voice.label} · <span className="opacity-70">{voice.tone}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {normalizedTTS.provider === 'custom' && (
                <div>
                  <label htmlFor="tts-endpoint" className="mb-1.5 block text-xs font-semibold text-[var(--muted)]">
                    {t('ttsCustomEndpointLabel')}
                  </label>
                  <input
                    id="tts-endpoint"
                    type="url"
                    value={normalizedTTS.customEndpoint || ''}
                    onChange={e => onUpdateTTSConfig({ ...normalizedTTS, customEndpoint: e.target.value })}
                    placeholder="https://api.groq.com/openai/v1/audio/speech"
                    className="w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--panel)] px-3.5 text-sm text-[var(--ink)]"
                  />
                </div>
              )}

              <div>
                <label htmlFor="tts-apikey" className="mb-1.5 block text-xs font-semibold text-[var(--muted)]">
                  {t('ttsApiKeyLabel')}
                </label>
                <div className="relative flex items-center">
                  <KeyRound className="pointer-events-none absolute left-3.5 z-10 h-4 w-4 text-[var(--muted)]" />
                  <input
                    id="tts-apikey"
                    type={showTTSKey ? 'text' : 'password'}
                    value={normalizedTTS.apiKey}
                    onChange={e => onUpdateTTSConfig({ ...normalizedTTS, apiKey: e.target.value })}
                    placeholder={activeTTSMeta.keyPlaceholder}
                    className="w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--panel)] pl-10 pr-12 text-sm text-[var(--ink)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowTTSKey(s => !s)}
                    aria-label={showTTSKey ? t('aiHideKey') : t('aiShowKey')}
                    className="absolute right-0.5 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--muted)] hover:text-[var(--ink)]"
                  >
                    {showTTSKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {(normalizedTTS.provider === 'google' || normalizedTTS.provider === 'openai') && (
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    {t('ttsUseMainKeyHint')}
                    {!normalizedTTS.apiKey.trim() && resolveEffectiveTTSApiKey(normalizedTTS, aiConfig)
                      ? ' ✓'
                      : ''}
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </details>
    </div>
  );
};
