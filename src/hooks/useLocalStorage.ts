import { useCallback, useEffect, useRef, useState } from 'react';
import { safeStorageGet, safeStorageSet } from '../lib/storage/storage';

export function useLocalStorage<T>(key: string, initialValue: T): [T, (value: T | ((prev: T) => T)) => void] {
  const initialRef = useRef(initialValue);
  initialRef.current = initialValue;

  const [storedValue, setStoredValue] = useState<T>(() => {
    if (typeof window === 'undefined') return initialValue;
    return safeStorageGet<T>(key, initialValue);
  });

  const latestRef = useRef<T>(storedValue);
  latestRef.current = storedValue;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onStorage = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage || event.key !== key) return;
      if (event.newValue === null) {
        latestRef.current = initialRef.current;
        setStoredValue(initialRef.current);
        return;
      }
      try {
        const parsed = JSON.parse(event.newValue) as T;
        latestRef.current = parsed;
        setStoredValue(parsed);
      } catch {
        // Ignore malformed external updates
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key]);

  const setValue = useCallback(
    (value: T | ((prev: T) => T)) => {
      const prev = latestRef.current;
      const next = value instanceof Function ? value(prev) : value;
      if (Object.is(prev, next)) return;
      latestRef.current = next;
      safeStorageSet(key, next);
      setStoredValue(next);
    },
    [key],
  );

  return [storedValue, setValue];
}
