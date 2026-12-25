import { useEffect, type ReactNode } from 'react';
import { resolveThemeTokens } from '@/lib/themeCatalog';
import { useAppStore } from '@/store/useAppStore';

export function ThemeProvider({ children }: { children: ReactNode }) {
  const palette = useAppStore((s) => s.palette);
  const surfaceTheme = useAppStore((s) => s.surfaceTheme);
  const iconTile = useAppStore((s) => s.iconTile);

  useEffect(() => {
    const tokens = resolveThemeTokens(surfaceTheme, palette, iconTile);
    const root = document.documentElement;
    root.dataset.theme = surfaceTheme;
    root.dataset.themeMode = tokens.mode;
    root.style.setProperty('--p', tokens.p);
    root.style.setProperty('--p2', tokens.p2);
    root.style.setProperty('--on-p', tokens.onPrimary);
    root.style.setProperty('--tint', tokens.tint);
    root.style.setProperty('--tint2', tokens.tint2);
    root.style.setProperty('--bg', tokens.bg);
    root.style.setProperty('--surface', tokens.surface);
    root.style.setProperty('--line', tokens.line);
    root.style.setProperty('--ink', tokens.ink);
    root.style.setProperty('--mut', tokens.mut);
    root.style.setProperty('--amb', tokens.amb);
    root.style.setProperty('--ambt', tokens.ambt);
    root.style.setProperty('--blu', tokens.blu);
    root.style.setProperty('--blut', tokens.blut);
    root.style.setProperty('--rose', tokens.rose);
    root.style.setProperty('--roset', tokens.roset);
    root.style.setProperty('--hero-bg', tokens.heroBg);
    root.style.setProperty('--sidebar-bg', tokens.sidebarBg);
    root.style.setProperty('--tile-from', tokens.tileFrom);
    root.style.setProperty('--tile-to', tokens.tileTo);
    root.style.setProperty('--tile-fg', tokens.tileFg);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', tokens.mode === 'dark' ? tokens.bg : tokens.p);
    }
  }, [palette, surfaceTheme, iconTile]);

  return <>{children}</>;
}
