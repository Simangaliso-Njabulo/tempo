import { useEffect } from 'react';
import type { Settings } from '../../domain/entities/settings';

const THEME_COLOR = { dark: '#05070c', light: '#f5f6fa' } as const;

export function useTheme(settings: Settings | undefined) {
  const theme = settings?.theme;
  useEffect(() => {
    if (!theme) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && media.matches);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
        meta.setAttribute('content', dark ? THEME_COLOR.dark : THEME_COLOR.light);
      });
    };
    apply();
    if (theme !== 'system') return;
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme]);
}
