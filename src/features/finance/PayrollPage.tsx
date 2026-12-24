import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuBadgeCheck, LuCheckCheck, LuPrinter } from 'react-icons/lu';
import type { PayrollLine, StaffMember } from '@/types/domain';
import { financeService } from '@/services/financeApi';
import { directoryService } from '@/services/schoolApi';
import { formatFcfa, formatMonthLabel } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { PaperPreview } from '@/components/layout/PaperPreview';
import { Badge, Button, Card, KpiCard } from '@/components/ui/primitives';

export function PayrollPage() {
  const { t } = useTranslation();
  const { session, language, showToast } = useAppStore();
  const [lines, setLines] = useState<PayrollLine[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [printOpen, setPrintOpen] = useState(false);

  const load = () => {
    void Promise.all([financeService.listPayroll('2026-12'), directoryService.listStaff()]).then(([l, s]) => {
      setLines(l);
      setStaff(s);
    });
  };

  useEffect(load, []);

  const canApprove = session?.activeRole === 'principal' || session?.activeRole === 'treasury';
  const totalNet = lines.reduce((s, l) => s + l.netPay, 0);
  const awaiting = lines.filter((l) => l.status === 'Awaiting approval' || l.status === 'Draft').length;
  const paidCount = lines.filter((l) => l.status === 'Paid').length;

  const handleApproveAll = async () => {
    const count = await financeService.approveAllPayroll('2026-12');
    showToast(`Approved ${count} payroll line(s).`);
    load();
  };

  const advanceLine = async (line: PayrollLine) => {
    const next: PayrollLine['status'] =
      line.status === 'Draft'
        ? 'Awaiting approval'
        : line.status === 'Awaiting approval'
        ? 'Approved'
        : 'Paid';
    await financeService.updatePayrollStatus(line.id, next);
    showToast(`Updated payroll status to ${next}.`);
    load();
  };

  return (
    <AppShell title={session?.activeRole === 'treasury' ? t('nav.approvePayroll') : t('nav.payroll')}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <KpiCard icon={<LuBadgeCheck size={18} />} value={formatFcfa(totalNet)} label={`Net payroll · ${formatMonthLabel('2026-12', language)}`} />
          <KpiCard icon={<LuBadgeCheck size={18} />} iconTone="amber" value={awaiting} label="Awaiting approval" />
          <KpiCard icon={<LuBadgeCheck size={18} />} iconTone="blue" value={`${paidCount} / ${lines.length}`} label="Marked paid" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-extrabold text-[var(--ink)]">
            {formatMonthLabel('2026-12', language)} — Staff payroll
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" icon={<LuPrinter size={14} />} onClick={() => setPrintOpen(true)}>
              {t('common.printPreview')}
            </Button>
            {canApprove && awaiting > 0 && (
              <Button size="sm" icon={<LuCheckCheck size={14} />} onClick={handleApproveAll}>
                Approve all ({awaiting})
              </Button>
            )}
          </div>
        </div>

        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#f4f7f6] border-b border-[var(--line)] text-[11px] font-bold uppercase tracking-wider text-[var(--mut)]">
                  <th className="py-3 px-4">Staff member</th>
                  <th className="py-3 px-3 text-right">Base</th>
                  <th className="py-3 px-3 text-center">Periods</th>
                  <th className="py-3 px-3 text-right">Extra pay</th>
                  <th className="py-3 px-3 text-right">Net Pay</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line) => {
                  const person = staff.find((s) => s.id === line.staffId);
                  return (
                    <tr key={line.id} className="border-b border-[var(--line)] last:border-b-0">
                      <td className="py-3 px-4">
                        <div className="font-bold text-[var(--ink)]">{person?.fullName ?? line.staffId}</div>
                        <div className="text-[11px] text-[var(--mut)]">{person?.contractType}</div>
                      </td>
                      <td className="py-3 px-3 text-right text-xs tabular-nums">{formatFcfa(line.baseSalary)}</td>
                      <td className="py-3 px-3 text-center text-xs tabular-nums">
                        {line.periodsTaught}P {line.extraPeriods > 0 && <span className="text-[var(--p)] font-bold">(+{line.extraPeriods})</span>}
                      </td>
                      <td className="py-3 px-3 text-right text-xs font-semibold text-[var(--p)] tabular-nums">{formatFcfa(line.extraPay)}</td>
                      <td className="py-3 px-3 text-right font-extrabold tabular-nums">{formatFcfa(line.netPay)}</td>
                      <td className="py-3 px-4">
                        <Badge tone={line.status === 'Paid' ? 'primary' : line.status === 'Approved' ? 'blue' : 'amber'}>
                          {line.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {line.status !== 'Paid' && (
                          <Button size="sm" variant="soft" onClick={() => void advanceLine(line)}>
                            {line.status === 'Draft' ? 'Submit' : line.status === 'Awaiting approval' ? 'Approve' : 'Mark paid'}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <PaperPreview open={printOpen} onClose={() => setPrintOpen(false)} title="Monthly Payroll Sheet — December 2026" orientation="landscape">
        <table className="w-full text-xs border-collapse border border-[#ccc]">
          <thead>
            <tr className="bg-[#eef3f1]">
              <th className="border border-[#ccc] p-2 text-left">Staff</th>
              <th className="border border-[#ccc] p-2 text-right">Base</th>
              <th className="border border-[#ccc] p-2 text-center">Periods</th>
              <th className="border border-[#ccc] p-2 text-right">Extra</th>
              <th className="border border-[#ccc] p-2 text-right">Net Payable</th>
              <th className="border border-[#ccc] p-2 text-center">Status</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line) => (
              <tr key={line.id}>
                <td className="border border-[#ccc] p-1.5 font-semibold">{staff.find((s) => s.id === line.staffId)?.fullName}</td>
                <td className="border border-[#ccc] p-1.5 text-right">{formatFcfa(line.baseSalary)}</td>
                <td className="border border-[#ccc] p-1.5 text-center">{line.periodsTaught}P</td>
                <td className="border border-[#ccc] p-1.5 text-right">{formatFcfa(line.extraPay)}</td>
                <td className="border border-[#ccc] p-1.5 text-right font-bold">{formatFcfa(line.netPay)}</td>
                <td className="border border-[#ccc] p-1.5 text-center">{line.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </PaperPreview>
    </AppShell>
  );
}
