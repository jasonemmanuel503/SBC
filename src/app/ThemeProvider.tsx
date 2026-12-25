import { useEffect, type ReactNode } from 'react';
import { PALETTE_PRESETS } from '@/lib/roleConfig';
import { useAppStore } from '@/store/useAppStore';

export function ThemeProvider({ children }: { children: ReactNode }) {
  const palette = useAppStore((s) => s.palette);

  useEffect(() => {
    const preset = PALETTE_PRESETS[palette] ?? PALETTE_PRESETS.emerald;
    const root = document.documentElement;
    root.style.setProperty('--p', preset.p);
    root.style.setProperty('--p2', preset.p2);
    root.style.setProperty('--tint', preset.tint);
    root.style.setProperty('--tint2', preset.tint2);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', preset.p);
    }
  }, [palette]);

  return <>{children}</>;
}
