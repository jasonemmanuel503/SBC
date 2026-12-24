import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuFileSpreadsheet, LuPrinter } from 'react-icons/lu';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { PaperPreview } from '@/components/layout/PaperPreview';
import { Badge, Button, Card } from '@/components/ui/primitives';

const SHEETS = [
  { id: 'marks', title: 'Class Mark Sheet (A4)', orientation: 'portrait' as const, desc: 'Student CA, Exam, Average, Grade & Pass/Fail summary.' },
  { id: 'master', title: 'Master Evaluation Sheet (Landscape)', orientation: 'landscape' as const, desc: 'All subjects across a class with ranks and combined averages.' },
  { id: 'absences', title: 'Student Absences Report', orientation: 'portrait' as const, desc: 'Monthly absences in periods and hours with justified split.' },
  { id: 'periods', title: 'Teacher Periods Log', orientation: 'portrait' as const, desc: 'Verified teaching periods and lessons submitted per teacher.' },
  { id: 'payroll', title: 'Monthly Payroll Sheet (Landscape)', orientation: 'landscape' as const, desc: 'Base salary, extra periods, deductions, and net payable.' },
  { id: 'fees', title: 'Fee Collection Ledger', orientation: 'landscape' as const, desc: 'Installment payments, MTN MoMo / Orange Money references, balances.' },
];

export function ReportsHubPage() {
  const { t } = useTranslation();
  const { showToast } = useAppStore();
  const [previewSheet, setPreviewSheet] = useState<(typeof SHEETS)[number] | null>(null);

  return (
    <AppShell title={t('nav.reports')}>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {SHEETS.map((sheet) => (
          <Card key={sheet.id} className="flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-[11px] bg-[var(--tint)] text-[var(--p)] flex items-center justify-center">
                  <LuFileSpreadsheet size={19} />
                </div>
                <Badge tone="neutral">{sheet.orientation === 'landscape' ? 'Landscape' : 'Portrait'}</Badge>
              </div>
              <div className="text-sm font-extrabold text-[var(--ink)]">{sheet.title}</div>
              <p className="text-xs text-[var(--mut)] mt-1 leading-relaxed">{sheet.desc}</p>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" icon={<LuPrinter size={13} />} onClick={() => setPreviewSheet(sheet)}>
                Preview
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => showToast('Excel export (.xlsx) is wired in Phase 5.')}
              >
                Excel
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <PaperPreview
        open={Boolean(previewSheet)}
        onClose={() => setPreviewSheet(null)}
        title={previewSheet?.title ?? ''}
        orientation={previewSheet?.orientation}
        subtitle="Sample Phase 1 print preview · December 2026"
      >
        <div className="text-xs text-[#333] leading-relaxed">
          <p className="mb-3">Official print layout uses the bilingual Cameroon header above (English on the left, French on the right).</p>
          <table className="w-full border-collapse border border-[#ccc] text-xs">
            <thead>
              <tr className="bg-[#eef3f1]">
                <th className="border border-[#ccc] p-2 text-left">Ref</th>
                <th className="border border-[#ccc] p-2 text-left">Item</th>
                <th className="border border-[#ccc] p-2 text-left">Detail</th>
                <th className="border border-[#ccc] p-2 text-right">Value</th>
              </tr>
            </thead>
            <tbody>
              <tr><td className="border border-[#ccc] p-2">01</td><td className="border border-[#ccc] p-2 font-semibold">Form 4 Arts</td><td className="border border-[#ccc] p-2">15 students · Term 1</td><td className="border border-[#ccc] p-2 text-right">13.51/20</td></tr>
              <tr><td className="border border-[#ccc] p-2">02</td><td className="border border-[#ccc] p-2 font-semibold">Form 4 Science</td><td className="border border-[#ccc] p-2">28 students · Term 1</td><td className="border border-[#ccc] p-2 text-right">14.08/20</td></tr>
              <tr><td className="border border-[#ccc] p-2">03</td><td className="border border-[#ccc] p-2 font-semibold">December Payroll</td><td className="border border-[#ccc] p-2">10 staff lines</td><td className="border border-[#ccc] p-2 text-right">1,494,100 FCFA</td></tr>
            </tbody>
          </table>
        </div>
      </PaperPreview>
    </AppShell>
  );
}
