import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { useEffect, useState } from 'react';
import type { ThemeMode } from '../types/news';

export function useThemeAndMotion({
  theme,
  motionPreference,
}: {
  theme: ThemeMode;
  motionPreference: 'system' | 'reduced';
}) {
  const [osReducedMotion, setOsReducedMotion] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setOsReducedMotion(event.matches);
    setOsReducedMotion(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  // Theme-Klasse und SystemBars synchron halten, inkl. prefers-color-scheme bei 'system'
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const resolvedDark = theme === 'system' ? media.matches : theme === 'dark';
      if (resolvedDark) {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
      if (Capacitor.isNativePlatform()) {
        void SystemBars.setStyle({ style: resolvedDark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
      }
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute('content', resolvedDark ? '#0f1013' : '#f5f3ee');
      }
    };

    applyTheme();
    if (theme === 'system') {
      media.addEventListener('change', applyTheme);
      return () => media.removeEventListener('change', applyTheme);
    }
  }, [theme]);

  const reducedMotion = motionPreference === 'reduced' || osReducedMotion;

  return { osReducedMotion, reducedMotion };
}
