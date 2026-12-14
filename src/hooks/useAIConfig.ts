import { Capacitor } from '@capacitor/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_AI_CONFIG, migrateAIConfig } from '../lib/ai/aiConfig';
import { DEFAULT_TTS_CONFIG, migrateTTSConfig } from '../lib/audio/ttsConfig';
import { getSecureSecret, removeSecureSecret, setSecureSecret } from '../lib/storage/secureSecrets';
import {
  isWebKeyPersistenceEnabled,
  readWebSecret,
  setWebKeyPersistence,
  writeWebSecret,
} from '../lib/storage/webSecretStorage';
import type { AIProviderConfig, TTSProviderConfig } from '../types/news';
import { useLocalStorage } from './useLocalStorage';

export function useAIConfig() {
  const [storedAIConfig, setAiConfig] = useLocalStorage<AIProviderConfig>('opennews_ai_config', DEFAULT_AI_CONFIG);
  const [androidAIKey, setAndroidAIKey] = useState('');
  const [androidTTSKey, setAndroidTTSKey] = useState('');
  const [storedTTSConfig, setStoredTTSConfig] = useLocalStorage<TTSProviderConfig>(
    'opennews_tts_config',
    DEFAULT_TTS_CONFIG,
  );
  const isAndroidPlatform = Capacitor.getPlatform() === 'android';
  const androidKeysHydratedRef = useRef(!isAndroidPlatform);
  const [persistWebKeys, setPersistWebKeys] = useState<boolean>(() => isWebKeyPersistenceEnabled());
  const [secretStorageError, setSecretStorageError] = useState(false);
  const [webAIKey, setWebAIKey] = useState<string>(() => (isAndroidPlatform ? '' : readWebSecret('ai_api_key')));
  const [webTTSKey, setWebTTSKey] = useState<string>(() => (isAndroidPlatform ? '' : readWebSecret('tts_api_key')));

  useEffect(() => {
    if (!isAndroidPlatform) return;
    let active = true;
    void (async () => {
      const legacyAI = storedAIConfig.apiKey?.trim() || '';
      const legacyTTS = storedTTSConfig.apiKey?.trim() || '';
      const storedAI = (await getSecureSecret('ai_api_key')) ?? '';
      const storedTTS = (await getSecureSecret('tts_api_key')) ?? '';

      let finalAI = storedAI;
      if (!finalAI && legacyAI) {
        if (await setSecureSecret('ai_api_key', legacyAI)) {
          finalAI = legacyAI;
          setAiConfig(prev => ({ ...prev, apiKey: '' }));
        } else if (active) {
          setSecretStorageError(true);
        }
      } else if (storedAI && legacyAI) {
        setAiConfig(prev => ({ ...prev, apiKey: '' }));
      }

      let finalTTS = storedTTS;
      if (!finalTTS && legacyTTS) {
        if (await setSecureSecret('tts_api_key', legacyTTS)) {
          finalTTS = legacyTTS;
          setStoredTTSConfig(prev => ({ ...prev, apiKey: '' }));
        } else if (active) {
          setSecretStorageError(true);
        }
      } else if (storedTTS && legacyTTS) {
        setStoredTTSConfig(prev => ({ ...prev, apiKey: '' }));
      }

      if (active) {
        if (finalAI) setAndroidAIKey(finalAI);
        if (finalTTS) setAndroidTTSKey(finalTTS);
        androidKeysHydratedRef.current = true;
      }
    })().catch(() => {
      if (active) {
        setSecretStorageError(true);
        androidKeysHydratedRef.current = true;
      }
    });
    return () => { active = false; };
  // Intentionally runs on mount to hydrate/migrate Keystore secrets on Android
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const aiConfig = useMemo(() => {
    const base = migrateAIConfig(storedAIConfig);
    if (isAndroidPlatform && androidAIKey && !base.apiKey) {
      return { ...base, apiKey: androidAIKey };
    }
    if (!isAndroidPlatform && webAIKey && !base.apiKey) {
      return { ...base, apiKey: webAIKey };
    }
    return base;
  }, [storedAIConfig, isAndroidPlatform, androidAIKey, webAIKey]);

  const updateAIConfig = useCallback((next: AIProviderConfig) => {
    const trimmedKey = next.apiKey.trim();
    if (isAndroidPlatform) {
      if (!trimmedKey && !androidKeysHydratedRef.current) {
        setAiConfig({ ...next, apiKey: '' });
        return;
      }
      setAndroidAIKey(trimmedKey);
      void (async () => {
        if (trimmedKey) {
          const ok = await setSecureSecret('ai_api_key', trimmedKey);
          setSecretStorageError(!ok);
        } else {
          await removeSecureSecret('ai_api_key');
          setSecretStorageError(false);
        }
        setAiConfig({ ...next, apiKey: '' });
      })().catch(() => {
        setSecretStorageError(true);
        setAiConfig({ ...next, apiKey: '' });
      });
    } else {
      setWebAIKey(trimmedKey);
      writeWebSecret('ai_api_key', trimmedKey, persistWebKeys);
      setAiConfig({ ...next, apiKey: '' });
    }
  }, [isAndroidPlatform, persistWebKeys, setAiConfig]);

  const applySyncedAIConfig = useCallback((next: Omit<AIProviderConfig, 'apiKey'>) => {
    setAiConfig({ ...next, apiKey: '' });
  }, [setAiConfig]);

  const ttsConfig = useMemo(() => {
    const base = migrateTTSConfig(storedTTSConfig);
    if (isAndroidPlatform && androidTTSKey && !base.apiKey) {
      return { ...base, apiKey: androidTTSKey };
    }
    if (!isAndroidPlatform && webTTSKey && !base.apiKey) {
      return { ...base, apiKey: webTTSKey };
    }
    return base;
  }, [storedTTSConfig, isAndroidPlatform, androidTTSKey, webTTSKey]);

  const updateTTSConfig = useCallback((next: TTSProviderConfig) => {
    const trimmedKey = next.apiKey.trim();
    if (isAndroidPlatform) {
      if (!trimmedKey && !androidKeysHydratedRef.current) {
        setStoredTTSConfig({ ...next, apiKey: '' });
        return;
      }
      setAndroidTTSKey(trimmedKey);
      void (async () => {
        if (trimmedKey) {
          const ok = await setSecureSecret('tts_api_key', trimmedKey);
          setSecretStorageError(!ok);
        } else {
          await removeSecureSecret('tts_api_key');
          setSecretStorageError(false);
        }
        setStoredTTSConfig({ ...next, apiKey: '' });
      })().catch(() => {
        setSecretStorageError(true);
        setStoredTTSConfig({ ...next, apiKey: '' });
      });
    } else {
      setWebTTSKey(trimmedKey);
      writeWebSecret('tts_api_key', trimmedKey, persistWebKeys);
      setStoredTTSConfig({ ...next, apiKey: '' });
    }
  }, [isAndroidPlatform, persistWebKeys, setStoredTTSConfig]);

  const applySyncedTTSConfig = useCallback((next: Omit<TTSProviderConfig, 'apiKey'>) => {
    setStoredTTSConfig({ ...next, apiKey: '' });
  }, [setStoredTTSConfig]);

  const togglePersistWebKeys = useCallback((persist: boolean) => {
    setPersistWebKeys(persist);
    setWebKeyPersistence(persist, { aiKey: webAIKey, ttsKey: webTTSKey });
    setAiConfig(prev => ({ ...prev, apiKey: '' }));
    setStoredTTSConfig(prev => ({ ...prev, apiKey: '' }));
  }, [webAIKey, webTTSKey, setAiConfig, setStoredTTSConfig]);

  return {
    aiConfig,
    ttsConfig,
    persistWebKeys,
    secretStorageError,
    updateAIConfig,
    updateTTSConfig,
    applySyncedAIConfig,
    applySyncedTTSConfig,
    togglePersistWebKeys,
  };
}
