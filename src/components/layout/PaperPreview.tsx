import type { ReactNode } from 'react';
import { LuDownload, LuPrinter, LuX } from 'react-icons/lu';
import { useAppStore } from '@/store/useAppStore';
import { OfficialHeader } from '@/components/layout/OfficialHeader';
import { Button } from '@/components/ui/primitives';

export function PaperPreview({
  open,
  onClose,
  title,
  orientation = 'portrait',
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  orientation?: 'portrait' | 'landscape';
  subtitle?: string;
  children: ReactNode;
}) {
  const { school, showToast } = useAppStore();

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#0b1f1a]/55 backdrop-blur-[5px] no-print"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="h-14 bg-white border-b border-[var(--line)] px-4 flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <div className="text-sm font-bold text-[var(--ink)] truncate">{title}</div>
          <div className="text-[11px] text-[var(--mut)]">
            {orientation === 'landscape' ? 'A4 Landscape Print Preview' : 'A4 Portrait Print Preview'}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="secondary"
            size="sm"
            icon={<LuDownload size={14} />}
            onClick={() => showToast('Excel/PDF file export is enabled in Phase 5 / 5B.')}
          >
            Export
          </Button>
          <Button
            size="sm"
            icon={<LuPrinter size={14} />}
            onClick={() => window.print()}
          >
            Print
          </Button>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-[10px] flex items-center justify-center text-[var(--mut)] hover:bg-[var(--bg)] cursor-pointer"
            aria-label="Close preview"
          >
            <LuX size={18} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4 sm:p-8 flex justify-center items-start">
        <div
          className={`bg-white shadow-2xl border border-[#cfd8d4] print-only-root ${
            orientation === 'landscape' ? 'w-[1040px] min-h-[700px] p-8 print-landscape' : 'w-[794px] min-h-[1123px] p-10'
          }`}
        >
          <OfficialHeader school={school} />
          <div className="mt-5 mb-4 text-center border-t border-b border-[#d9e2de] py-2">
            <h2 className="text-base font-extrabold uppercase tracking-wide text-[#1f2d4d]">
              {title}
            </h2>
            {subtitle && <p className="text-xs text-[#4b5c57] mt-0.5">{subtitle}</p>}
          </div>
          {children}
          <div className="mt-8 pt-3 border-t border-[#d9e2de] flex justify-between text-[11px] text-[#555]">
            <span>{school.name} · {school.town}</span>
            <span>Generated: 17/12/2026</span>
          </div>
        </div>
      </div>
    </div>
  );
}
