import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PayrollLine } from '@/types/domain';
import { financeService } from '@/services/financeApi';
import { formatFcfa, formatMonthLabel } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Card } from '@/components/ui/primitives';

export function TeacherPayPage() {
  const { t } = useTranslation();
  const { language } = useAppStore();
  const [line, setLine] = useState<PayrollLine | null>(null);

  useEffect(() => {
    void financeService.listPayroll('2026-12').then((rows) => {
      setLine(rows.find((r) => r.staffId === 'st-01') ?? rows[0] ?? null);
    });
  }, []);

  return (
    <AppShell title={t('nav.myPay')}>
      <div className="flex flex-col gap-4 max-w-2xl">
        {line && (
          <Card className="bg-[var(--p2)] text-white border-transparent p-6">
            <div className="flex items-center justify-between">
              <span className="text-xs text-white/80">{formatMonthLabel(line.month, language)}</span>
              <Badge tone="amber">{line.status}</Badge>
            </div>
            <div className="text-3xl font-extrabold mt-2 tabular-nums">{formatFcfa(line.netPay)}</div>
            <div className="text-xs text-white/80 mt-1">
              {formatFcfa(line.baseSalary)} base + {line.extraPeriods} extra periods × {formatFcfa(line.extraPeriodRate)}
            </div>
          </Card>
        )}

        <Card>
          <h2 className="text-sm font-extrabold text-[var(--ink)] mb-3">Period calculation breakdown</h2>
          {line && (
            <div className="divide-y divide-[var(--line)] text-sm">
              <div className="py-2.5 flex justify-between">
                <span className="text-[var(--mut)]">Base salary</span>
                <span className="font-bold tabular-nums">{formatFcfa(line.baseSalary)}</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[var(--mut)]">Contract periods</span>
                <span className="font-bold tabular-nums">{line.contractPeriods}P</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[var(--mut)]">Verified periods taught</span>
                <span className="font-bold tabular-nums">{line.periodsTaught}P</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[var(--mut)]">Extra periods ({line.extraPeriods}P × {formatFcfa(line.extraPeriodRate)})</span>
                <span className="font-bold text-[var(--p)] tabular-nums">{formatFcfa(line.extraPay)}</span>
              </div>
              <div className="py-3 flex justify-between text-base">
                <span className="font-extrabold">Net payable</span>
                <span className="font-extrabold tabular-nums">{formatFcfa(line.netPay)}</span>
              </div>
            </div>
          )}
        </Card>

        <Card>
          <h2 className="text-sm font-extrabold text-[var(--ink)] mb-3">Previous payslips</h2>
          <div className="divide-y divide-[var(--line)] text-sm">
            {[
              { month: 'November 2026', net: 185000, status: 'Paid' },
              { month: 'October 2026', net: 180000, status: 'Paid' },
            ].map((row) => (
              <div key={row.month} className="py-2.5 flex items-center justify-between">
                <span className="font-semibold text-[var(--ink)]">{row.month}</span>
                <div className="flex items-center gap-3">
                  <span className="font-bold tabular-nums">{formatFcfa(row.net)}</span>
                  <Badge tone="primary">{row.status}</Badge>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
