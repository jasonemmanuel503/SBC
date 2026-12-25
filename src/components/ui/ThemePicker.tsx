import { useState } from 'react';
import { LuCheck, LuPalette, LuRotateCcw } from 'react-icons/lu';
import type { PaletteKey } from '@/types/domain';
import { PALETTE_PRESETS } from '@/lib/roleConfig';
import {
  ICON_TILE_LIST,
  ICON_TILES,
  resolveThemeTokens,
  SURFACE_THEME_LIST,
  type IconTileId,
  type SurfaceThemeId,
} from '@/lib/themeCatalog';
import { useAppStore } from '@/store/useAppStore';
import { Overlay } from '@/components/ui/Overlay';
import { Button } from '@/components/ui/primitives';
import { cn } from '@/lib/cn';

function ThemeMiniPreview({
  surfaceTheme,
  palette,
  iconTile,
}: {
  surfaceTheme: SurfaceThemeId;
  palette: PaletteKey;
  iconTile: IconTileId;
}) {
  const tk = resolveThemeTokens(surfaceTheme, palette, iconTile);
  const rows = [
    { label: 'Pass rate', value: '72%', accent: true },
    { label: 'Class average', value: '13.51', accent: false },
    { label: 'Absent periods', value: '12P', accent: true },
  ];

  return (
    <div
      className="rounded-[16px] p-4 border transition-colors"
      style={{ backgroundColor: tk.bg, borderColor: tk.line }}
    >
      <div
        className="rounded-[14px] p-4 border flex flex-col gap-3"
        style={{ backgroundColor: tk.surface, borderColor: tk.line }}
      >
        <div className="text-xs font-extrabold" style={{ color: tk.ink }}>
          Class result - Form 4 Arts
        </div>
        <div className="divide-y" style={{ borderColor: tk.line }}>
          {rows.map((r) => (
            <div
              key={r.label}
              className="py-2 flex items-center gap-3"
              style={{ borderColor: tk.line }}
            >
              <div
                className="w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0"
                style={{
                  background: `linear-gradient(145deg, ${tk.tileFrom}, ${tk.tileTo})`,
                  color: tk.tileFg,
                }}
              >
                <span
                  className="w-4 h-4 rounded-full border-2"
                  style={{ borderColor: tk.tileFg }}
                />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-medium" style={{ color: tk.mut }}>
                  {r.label}
                </div>
                <div
                  className="text-sm font-extrabold tabular-nums leading-tight"
                  style={{ color: r.accent ? tk.p : tk.ink }}
                >
                  {r.value}
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-2 pt-1">
          <span
            className="h-9 px-4 rounded-[10px] text-xs font-bold inline-flex items-center justify-center"
            style={{ backgroundColor: tk.p, color: tk.onPrimary }}
          >
            Generate
          </span>
          <span
            className="h-9 px-4 rounded-[10px] text-xs font-bold inline-flex items-center justify-center border"
            style={{
              backgroundColor: tk.surface,
              borderColor: tk.line,
              color: tk.ink,
            }}
          >
            Preview
          </span>
        </div>
      </div>
    </div>
  );
}

export function ThemeStudioPanel({ compact = false }: { compact?: boolean }) {
  const {
    surfaceTheme,
    palette,
    iconTile,
    setSurfaceTheme,
    setPalette,
    setIconTile,
    resetAppearance,
  } = useAppStore();

  return (
    <div className="flex flex-col gap-5">
      <div className={cn('grid gap-4', compact ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-[290px_1fr]')}>
        <ThemeMiniPreview surfaceTheme={surfaceTheme} palette={palette} iconTile={iconTile} />

        <div className="flex flex-col gap-4">
          {/* 5 Surface themes from reference image */}
          <div>
            <div className="text-xs font-extrabold text-[var(--ink)] mb-2">
              Theme palettes
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {SURFACE_THEME_LIST.map((theme) => {
                const active = surfaceTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => setSurfaceTheme(theme.id)}
                    className={cn(
                      'rounded-[12px] border p-3 text-left transition-all cursor-pointer flex flex-col gap-2',
                      active
                        ? 'border-[var(--p)] bg-[var(--tint)]'
                        : 'border-[var(--line)] bg-[var(--surface)] hover:border-[var(--p)]/40'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[var(--ink)]">
                        {theme.label}
                      </span>
                      {active ? (
                        <span className="w-5 h-5 rounded-full bg-[var(--p)] text-[var(--on-p)] flex items-center justify-center">
                          <LuCheck size={12} />
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold uppercase text-[var(--mut)]">
                          {theme.mode}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {theme.swatches.map((hex) => (
                        <span
                          key={hex}
                          className="h-4 flex-1 rounded-[5px] border border-black/10"
                          style={{ backgroundColor: hex }}
                          title={hex}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Existing 4 school brand palettes */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-extrabold text-[var(--ink)]">
                School brand accents (Light mode)
              </span>
              {surfaceTheme !== 'light' && (
                <span className="text-[10px] font-semibold text-[var(--mut)]">
                  Switches to Light
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(PALETTE_PRESETS) as PaletteKey[]).map((key) => {
                const preset = PALETTE_PRESETS[key];
                const active = surfaceTheme === 'light' && palette === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPalette(key)}
                    className={cn(
                      'h-9 px-3 rounded-[10px] border text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors',
                      active
                        ? 'border-[var(--p)] bg-[var(--tint)] text-[var(--p)]'
                        : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--p)]/40'
                    )}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/10"
                      style={{ backgroundColor: preset.p }}
                    />
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 6 Icon tile gradients from the reference image */}
      <div className="pt-3 border-t border-[var(--line)]">
        <div className="text-xs font-extrabold text-[var(--ink)] mb-2.5">
          Icon tile gradients
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
          {ICON_TILE_LIST.map((tile) => {
            const active = iconTile === tile.id;
            return (
              <button
                key={tile.id}
                type="button"
                onClick={() => setIconTile(tile.id)}
                className={cn(
                  'rounded-[12px] border p-2 flex flex-col items-center gap-1.5 cursor-pointer transition-all',
                  active
                    ? 'border-[var(--p)] bg-[var(--tint)]'
                    : 'border-[var(--line)] bg-[var(--surface)] hover:border-[var(--p)]/40'
                )}
              >
                <span
                  className="w-10 h-10 rounded-[12px] flex items-center justify-center shadow-xs"
                  style={{
                    background: `linear-gradient(145deg, ${tile.from}, ${tile.to})`,
                    color: tile.fg,
                  }}
                >
                  {active ? (
                    <LuCheck size={16} />
                  ) : (
                    <span
                      className="w-4 h-4 rounded-full border-2"
                      style={{ borderColor: tile.fg }}
                    />
                  )}
                </span>
                <span className="text-[11px] font-bold text-[var(--ink)]">{tile.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--line)]">
        <span className="text-[11px] text-[var(--mut)]">
          Saved on this device. Printed report cards always stay crisp paper-white.
        </span>
        <Button size="sm" variant="secondary" icon={<LuRotateCcw size={13} />} onClick={resetAppearance}>
          Reset default
        </Button>
      </div>
    </div>
  );
}

export function ThemePickerButton({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const { surfaceTheme, palette, iconTile } = useAppStore();
  const tokens = resolveThemeTokens(surfaceTheme, palette, iconTile);
  const tile = ICON_TILES[iconTile];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          'h-9 px-2.5 rounded-[10px] border border-[var(--line)] bg-[var(--surface)] inline-flex items-center gap-1.5 text-xs font-bold text-[var(--ink)] hover:bg-[var(--bg)] cursor-pointer shrink-0',
          className
        )}
        aria-label="Theme & appearance"
        title="Theme & appearance"
      >
        <span
          className="w-4 h-4 rounded-full border border-black/15 shrink-0"
          style={{
            background:
              surfaceTheme === 'light'
                ? tokens.p
                : `linear-gradient(135deg, ${tile.from}, ${tokens.p})`,
          }}
        />
        <LuPalette size={14} className="text-[var(--mut)] hidden sm:inline" />
      </button>

      <Overlay
        open={open}
        onClose={() => setOpen(false)}
        title="Theme & appearance"
        subtitle="Switch between light, dark, school brand accents, and icon tile gradients."
        maxWidth="max-w-3xl"
      >
        <ThemeStudioPanel />
      </Overlay>
    </>
  );
}
