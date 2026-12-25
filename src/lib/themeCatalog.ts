import type { PaletteKey } from '@/types/domain';
import { PALETTE_PRESETS } from '@/lib/roleConfig';

export type SurfaceThemeId = 'light' | 'midnight' | 'indigo_dusk' | 'ocean' | 'graphite';

export type IconTileId = 'blue' | 'amber' | 'rose' | 'charcoal' | 'silver' | 'emerald';

export interface SurfaceThemeSpec {
  id: SurfaceThemeId;
  label: string;
  mode: 'light' | 'dark';
  bg: string;
  surface: string;
  line: string;
  ink: string;
  mut: string;
  p: string;
  p2: string;
  onPrimary: string;
  tint: string;
  tint2: string;
  amb: string;
  ambt: string;
  blu: string;
  blut: string;
  rose: string;
  roset: string;
  swatches: string[];
  defaultTile: IconTileId;
}

export interface IconTileSpec {
  id: IconTileId;
  label: string;
  from: string;
  to: string;
  fg: string;
}

export const SURFACE_THEMES: Record<SurfaceThemeId, SurfaceThemeSpec> = {
  light: {
    id: 'light',
    label: 'Light',
    mode: 'light',
    bg: '#f5f8f7',
    surface: '#ffffff',
    line: '#e3ebe8',
    ink: '#0b1f1a',
    mut: '#5b6b66',
    p: '#065f46',
    p2: '#064e3b',
    onPrimary: '#ffffff',
    tint: '#ecfdf5',
    tint2: '#d1fae5',
    amb: '#b45309',
    ambt: '#fef3c7',
    blu: '#1e3a8a',
    blut: '#e0e7ff',
    rose: '#9f1239',
    roset: '#ffe4e6',
    swatches: ['#065F46', '#ECFDF5', '#B45309', '#9F1239', '#1E3A8A', '#5B6B66'],
    defaultTile: 'emerald',
  },
  midnight: {
    id: 'midnight',
    label: 'Midnight',
    mode: 'dark',
    bg: '#000410',
    surface: '#111622',
    line: '#232a3c',
    ink: '#f1f5f9',
    mut: '#9aa4b8',
    p: '#84dfa1',
    p2: '#6bc988',
    onPrimary: '#000410',
    tint: '#132820',
    tint2: '#1b3a2e',
    amb: '#e8837a',
    ambt: '#351f23',
    blu: '#2a9cf6',
    blut: '#122940',
    rose: '#e8837a',
    roset: '#381e24',
    swatches: ['#000410', '#111622', '#84DFA1', '#2A9CF6', '#E8837A', '#9AA4B8'],
    defaultTile: 'emerald',
  },
  indigo_dusk: {
    id: 'indigo_dusk',
    label: 'Indigo Dusk',
    mode: 'dark',
    bg: '#1f1b4d',
    surface: '#2a2561',
    line: '#3e387a',
    ink: '#f4f2ff',
    mut: '#c3bde3',
    p: '#f26a1e',
    p2: '#d95812',
    onPrimary: '#160b29',
    tint: '#3b2833',
    tint2: '#4d3033',
    amb: '#ff8a80',
    ambt: '#462638',
    blu: '#8ab4ff',
    blut: '#25316c',
    rose: '#ff8a80',
    roset: '#462638',
    swatches: ['#1F1B4D', '#2A2561', '#F26A1E', '#8AB4FF', '#FF8A80', '#C3BDE3'],
    defaultTile: 'amber',
  },
  ocean: {
    id: 'ocean',
    label: 'Ocean',
    mode: 'dark',
    bg: '#070b1a',
    surface: '#0f1530',
    line: '#1f294a',
    ink: '#eef4ff',
    mut: '#95a6ca',
    p: '#1465ee',
    p2: '#1059de',
    onPrimary: '#ffffff',
    tint: '#12244a',
    tint2: '#1a3263',
    amb: '#feab31',
    ambt: '#362712',
    blu: '#5491fb',
    blut: '#16284f',
    rose: '#e9455e',
    roset: '#3a1a28',
    swatches: ['#070B1A', '#0F1530', '#1465EE', '#5491FB', '#FEAB31', '#E9455E'],
    defaultTile: 'blue',
  },
  graphite: {
    id: 'graphite',
    label: 'Graphite',
    mode: 'dark',
    bg: '#121311',
    surface: '#232523',
    line: '#343734',
    ink: '#f1f3f1',
    mut: '#b0b1ac',
    p: '#4fd1a5',
    p2: '#39b88d',
    onPrimary: '#0e1714',
    tint: '#1b2c26',
    tint2: '#233b33',
    amb: '#f0766e',
    ambt: '#37201e',
    blu: '#7cb0ff',
    blut: '#1d2b3e',
    rose: '#f0766e',
    roset: '#37201e',
    swatches: ['#121311', '#232523', '#4FD1A5', '#7CB0FF', '#F0766E', '#B0B1AC'],
    defaultTile: 'emerald',
  },
};

export const SURFACE_THEME_LIST: SurfaceThemeSpec[] = [
  SURFACE_THEMES.light,
  SURFACE_THEMES.midnight,
  SURFACE_THEMES.indigo_dusk,
  SURFACE_THEMES.ocean,
  SURFACE_THEMES.graphite,
];

export const ICON_TILES: Record<IconTileId, IconTileSpec> = {
  blue: { id: 'blue', label: 'Azure', from: '#5491FB', to: '#1059DE', fg: '#ffffff' },
  amber: { id: 'amber', label: 'Amber', from: '#FEAB31', to: '#F58A0B', fg: '#ffffff' },
  rose: { id: 'rose', label: 'Crimson', from: '#E9455E', to: '#C8283F', fg: '#ffffff' },
  charcoal: { id: 'charcoal', label: 'Charcoal', from: '#4D4D4F', to: '#1C1C1E', fg: '#ffffff' },
  silver: { id: 'silver', label: 'Silver', from: '#F1F3F7', to: '#D5DAE3', fg: '#111827' },
  emerald: { id: 'emerald', label: 'Emerald', from: '#34D399', to: '#047857', fg: '#ffffff' },
};

export const ICON_TILE_LIST: IconTileSpec[] = [
  ICON_TILES.blue,
  ICON_TILES.amber,
  ICON_TILES.rose,
  ICON_TILES.charcoal,
  ICON_TILES.silver,
  ICON_TILES.emerald,
];

const APPEARANCE_STORAGE_KEY = 'sbc:appearance_theme';

export interface StoredAppearance {
  surfaceTheme: SurfaceThemeId;
  iconTile: IconTileId;
  palette?: PaletteKey;
}

export function loadAppearancePrefs(): StoredAppearance | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(APPEARANCE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAppearance>;
    if (parsed.surfaceTheme && parsed.surfaceTheme in SURFACE_THEMES) {
      const tile: IconTileId =
        parsed.iconTile && parsed.iconTile in ICON_TILES
          ? parsed.iconTile
          : SURFACE_THEMES[parsed.surfaceTheme].defaultTile;
      const palette: PaletteKey | undefined =
        parsed.palette && parsed.palette in PALETTE_PRESETS ? parsed.palette : undefined;
      return { surfaceTheme: parsed.surfaceTheme, iconTile: tile, palette };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveAppearancePrefs(prefs: StoredAppearance): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }
}

export function resolveThemeTokens(
  surfaceTheme: SurfaceThemeId,
  brandPalette: PaletteKey,
  iconTile: IconTileId
): {
  mode: 'light' | 'dark';
  p: string;
  p2: string;
  onPrimary: string;
  tint: string;
  tint2: string;
  bg: string;
  surface: string;
  line: string;
  ink: string;
  mut: string;
  amb: string;
  ambt: string;
  blu: string;
  blut: string;
  rose: string;
  roset: string;
  heroBg: string;
  sidebarBg: string;
  tileFrom: string;
  tileTo: string;
  tileFg: string;
} {
  const base = SURFACE_THEMES[surfaceTheme] ?? SURFACE_THEMES.light;
  const tile = ICON_TILES[iconTile] ?? ICON_TILES[base.defaultTile];

  if (base.mode === 'light') {
    const brand = PALETTE_PRESETS[brandPalette] ?? PALETTE_PRESETS.emerald;
    return {
      mode: 'light',
      p: brand.p,
      p2: brand.p2,
      onPrimary: '#ffffff',
      tint: brand.tint,
      tint2: brand.tint2,
      bg: base.bg,
      surface: base.surface,
      line: base.line,
      ink: base.ink,
      mut: base.mut,
      amb: base.amb,
      ambt: base.ambt,
      blu: base.blu,
      blut: base.blut,
      rose: base.rose,
      roset: base.roset,
      heroBg: brand.p2,
      sidebarBg: brand.p2,
      tileFrom: tile.from,
      tileTo: tile.to,
      tileFg: tile.fg,
    };
  }

  return {
    mode: 'dark',
    p: base.p,
    p2: base.p2,
    onPrimary: base.onPrimary,
    tint: base.tint,
    tint2: base.tint2,
    bg: base.bg,
    surface: base.surface,
    line: base.line,
    ink: base.ink,
    mut: base.mut,
    amb: base.amb,
    ambt: base.ambt,
    blu: base.blu,
    blut: base.blut,
    rose: base.rose,
    roset: base.roset,
    heroBg: base.surface,
    sidebarBg: base.surface,
    tileFrom: tile.from,
    tileTo: tile.to,
    tileFg: tile.fg,
  };
}
