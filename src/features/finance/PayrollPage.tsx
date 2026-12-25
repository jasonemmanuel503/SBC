import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuBadgeCheck, LuCheckCheck, LuDownload, LuLock, LuPrinter, LuRefreshCw } from 'react-icons/lu';
import type { PayrollLine, StaffMember } from '@/types/domain';
import { financeService } from '@/services/financeApi';
import { directoryService } from '@/services/schoolApi';
import { lessonService } from '@/services/academicApi';
import { afgBankExporter, triggerCsvDownload } from '@/lib/bankExporter';
import { formatFcfa, formatMonthLabel } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { PaperPreview } from '@/components/layout/PaperPreview';
import { Badge, Button, Card, KpiCard } from '@/components/ui/primitives';

export function PayrollPage() {
  const { t } = useTranslation();
  const { school, session, language, showToast } = useAppStore();
  const [month, setMonth] = useState('2026-12');
  const [lines, setLines] = useState<PayrollLine[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [printOpen, setPrintOpen] = useState(false);

  const load = () => {
    void Promise.all([
      financeService.listPayroll(month),
      directoryService.listStaff(),
    ]).then(([l, s]) => {
      setLines(l);
      setStaff(s);
    });
  };

  useEffect(load, [month]);

  const role = session?.activeRole ?? 'principal';
  const canApprove = role === 'principal' || role === 'treasury' || role === 'platform';
  const canMarkPaid = role === 'accountant' || role === 'treasury' || role === 'principal' || role === 'platform';
  const isLocked = financeService.isPayrollMonthLocked(month);

  const totalNet = lines.reduce((s, l) => s + l.netPay, 0);
  const awaiting = lines.filter(
    (l) => l.status === 'Draft' || l.status === 'Verified' || l.status === 'Awaiting approval'
  ).length;
  const paidCount = lines.filter((l) => l.status === 'Paid').length;

  const handleRecompute = async () => {
    const [allStaff, allLessons] = await Promise.all([
      directoryService.listStaff(),
      lessonService.listLessons(),
    ]);
    const res = await financeService.computeMonthlyPayroll({
      month,
      staff: allStaff,
      lessons: allLessons,
      extraPeriodRule: school.extraPeriodRule,
      defaultExtraRate: school.extraPeriodDefaultRate,
    });
    if (res.locked) {
      showToast('This payroll month is already approved and locked.');
      return;
    }
    setLines(res.lines);
    showToast(`Computed ${res.lines.length} payroll line(s) for ${formatMonthLabel(month, language)}.`);
  };

  const handleApproveAll = async () => {
    const count = await financeService.approveAllPayroll(month);
    showToast(`Approved ${count} payroll line(s). Month is now locked.`);
    load();
  };

  const advanceLine = async (line: PayrollLine) => {
    let next: PayrollLine['status'];
    if (line.status === 'Draft') next = 'Verified';
    else if (line.status === 'Verified' || line.status === 'Awaiting approval') {
      if (!canApprove) {
        showToast('Only the Principal or Treasury President can approve payroll.');
        return;
      }
      next = 'Approved';
    } else {
      if (!canMarkPaid) {
        showToast('Only the Accountant or Treasury President can mark payroll paid.');
        return;
      }
      next = 'Paid';
    }
    await financeService.updatePayrollStatus(line.id, next);
    showToast(`Updated payroll status to ${next}.`);
    load();
  };

  const handleBankExport = () => {
    const csv = afgBankExporter.exportCsv({ school, month, lines, staff });
    triggerCsvDownload(`${school.abbr.toLowerCase()}-payroll-afg-${month}.csv`, csv);
    showToast(`Exported ${afgBankExporter.label} (${lines.length} rows).`);
  };

  return (
    <AppShell title={role === 'treasury' ? t('nav.approvePayroll') : t('nav.payroll')}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <KpiCard icon={<LuBadgeCheck size={18} />} value={formatFcfa(totalNet)} label={`Net payroll · ${formatMonthLabel(month, language)}`} />
          <KpiCard icon={<LuBadgeCheck size={18} />} iconTone="amber" value={awaiting} label="Pending sign-off" />
          <KpiCard icon={<LuBadgeCheck size={18} />} iconTone="blue" value={`${paidCount} / ${lines.length}`} label="Marked paid" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="h-9 rounded-[10px] border border-[var(--line)] bg-white px-3 text-xs font-bold text-[var(--ink)]"
              aria-label="Payroll month"
            >
              <option value="2026-10">October 2026</option>
              <option value="2026-11">November 2026</option>
              <option value="2026-12">December 2026</option>
              <option value="2027-01">January 2027</option>
            </select>
            {isLocked && (
              <Badge tone="primary">
                <span className="inline-flex items-center gap-1">
                  <LuLock size={11} /> Locked
                </span>
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!isLocked && (
              <Button variant="secondary" size="sm" icon={<LuRefreshCw size={14} />} onClick={() => void handleRecompute()}>
                Compute from lessons
              </Button>
            )}
            <Button variant="secondary" size="sm" icon={<LuDownload size={14} />} onClick={handleBankExport}>
              AFG Bank CSV
            </Button>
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
                            {line.status === 'Draft'
                              ? 'Verify'
                              : line.status === 'Verified' || line.status === 'Awaiting approval'
                              ? 'Approve'
                              : 'Mark paid'}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {lines.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-xs text-[var(--mut)]">
                      No payroll run generated for {formatMonthLabel(month, language)} yet. Click “Compute from lessons”.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <PaperPreview
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        title={`Monthly Payroll Sheet — ${formatMonthLabel(month, language)}`}
        subtitle={`Net total: ${formatFcfa(totalNet)} · ${lines.length} staff member(s)`}
        orientation="landscape"
        onExportExcel={handleBankExport}
        signatureLeft="Accountant / Bursar"
        signatureRight="The Principal"
      >
        <table className="w-full text-xs border-collapse border border-black">
          <thead>
            <tr className="bg-[#eef3f1]">
              <th className="border border-black p-2 text-left">Staff</th>
              <th className="border border-black p-2 text-right">Base</th>
              <th className="border border-black p-2 text-center">Periods</th>
              <th className="border border-black p-2 text-right">Extra</th>
              <th className="border border-black p-2 text-right">Net Payable</th>
              <th className="border border-black p-2 text-center">Status</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line) => (
              <tr key={line.id}>
                <td className="border border-black p-1.5 font-semibold">{staff.find((s) => s.id === line.staffId)?.fullName}</td>
                <td className="border border-black p-1.5 text-right">{formatFcfa(line.baseSalary)}</td>
                <td className="border border-black p-1.5 text-center">{line.periodsTaught}P</td>
                <td className="border border-black p-1.5 text-right">{formatFcfa(line.extraPay)}</td>
                <td className="border border-black p-1.5 text-right font-bold">{formatFcfa(line.netPay)}</td>
                <td className="border border-black p-1.5 text-center">{line.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </PaperPreview>
    </AppShell>
  );
}
