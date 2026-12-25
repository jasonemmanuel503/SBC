import { useState, type ReactNode } from 'react';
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
  onExportExcel,
  signatureLeft = 'Head of Department / Reviewer',
  signatureRight = 'The Principal',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  orientation?: 'portrait' | 'landscape';
  subtitle?: string;
  onExportExcel?: () => void;
  signatureLeft?: string;
  signatureRight?: string;
  children: ReactNode;
}) {
  const { school } = useAppStore();
  const [paperSize, setPaperSize] = useState<'a4' | 'a5'>('a4');

  if (!open) return null;

  const isLandscape = orientation === 'landscape';
  const printClass = isLandscape
    ? paperSize === 'a5'
      ? 'w-[794px] min-h-[540px] p-6 print-a5-landscape'
      : 'w-[1040px] min-h-[700px] p-8 print-landscape'
    : 'w-[794px] min-h-[1123px] p-10';

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#0b1f1a]/55 backdrop-blur-[5px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="h-14 bg-white border-b border-[var(--line)] px-4 flex items-center justify-between gap-3 shrink-0 no-print">
        <div className="min-w-0">
          <div className="text-sm font-bold text-[var(--ink)] truncate">{title}</div>
          <div className="text-[11px] text-[var(--mut)]">
            {isLandscape
              ? `${paperSize.toUpperCase()} Landscape Print Preview`
              : 'A4 Portrait Print Preview'}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isLandscape && (
            <div className="inline-flex rounded-[9px] border border-[var(--line)] overflow-hidden text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setPaperSize('a4')}
                className={`px-2.5 h-8 cursor-pointer ${paperSize === 'a4' ? 'bg-[var(--p)] text-white' : 'bg-white text-[var(--mut)]'}`}
              >
                A4
              </button>
              <button
                type="button"
                onClick={() => setPaperSize('a5')}
                className={`px-2.5 h-8 cursor-pointer ${paperSize === 'a5' ? 'bg-[var(--p)] text-white' : 'bg-white text-[var(--mut)]'}`}
              >
                A5
              </button>
            </div>
          )}
          {onExportExcel && (
            <Button
              variant="secondary"
              size="sm"
              icon={<LuDownload size={14} />}
              onClick={onExportExcel}
            >
              Excel
            </Button>
          )}
          <Button
            size="sm"
            icon={<LuPrinter size={14} />}
            onClick={() => window.print()}
          >
            Print / PDF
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
        <div className={`bg-white shadow-2xl border border-[#222] print-only-root ${printClass}`}>
          <OfficialHeader school={school} />
          <div className="mt-5 mb-4 text-center border-t border-b border-black py-2">
            <h2 className="text-base font-extrabold uppercase tracking-wide text-black">
              {title}
            </h2>
            {subtitle && <p className="text-xs text-[#222] mt-0.5">{subtitle}</p>}
          </div>
          {children}
          <div className="mt-10 pt-3 border-t border-black grid grid-cols-2 gap-8 text-[11px] text-black">
            <div>
              <div className="font-bold">{signatureLeft}</div>
              <div className="mt-8 border-b border-dotted border-black w-48" />
            </div>
            <div className="text-right flex flex-col items-end">
              <div className="font-bold">{signatureRight}</div>
              <div className="mt-8 border-b border-dotted border-black w-48" />
            </div>
          </div>
          <div className="mt-4 flex justify-between text-[10px] text-[#444]">
            <span>{school.name} · {school.town}</span>
            <span>Printed: {new Date().toLocaleDateString('en-GB')}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
