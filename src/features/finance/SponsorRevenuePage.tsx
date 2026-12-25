import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LuGraduationCap, LuTrendingUp, LuWallet } from 'react-icons/lu';
import type { FeeInstallment, Student } from '@/types/domain';
import { directoryService } from '@/services/schoolApi';
import { financeService } from '@/services/financeApi';
import { REVENUE_BY_SECTION_DATA } from '@/services/mock/seedAcademic';
import { formatFcfa } from '@/lib/format';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Card, KpiCard } from '@/components/ui/primitives';

export function SponsorRevenuePage() {
  const { t } = useTranslation();
  const [installments, setInstallments] = useState<FeeInstallment[]>([]);
  const [students, setStudents] = useState<Student[]>([]);

  useEffect(() => {
    void Promise.all([
      financeService.listInstallments(),
      directoryService.listStudents(),
    ]).then(([ins, st]) => {
      setInstallments(ins);
      setStudents(st);
    });
  }, []);

  const totalDue = installments.reduce((sum, i) => sum + i.amount, 0);
  const totalPaid = installments.reduce((sum, i) => sum + i.paidAmount, 0);
  const rate = totalDue > 0 ? Math.round((totalPaid / totalDue) * 100) : 0;

  const monthly = REVENUE_BY_SECTION_DATA.map((d) => ({
    month: d.month,
    total: d.secondary + d.primary + d.nursery,
    secondary: d.secondary,
  }));

  return (
    <AppShell title={t('nav.revenue')}>
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <KpiCard icon={<LuWallet size={18} />} value={formatFcfa(totalDue)} label="Total billed tuition" />
          <KpiCard
            icon={<LuTrendingUp size={18} />}
            iconTone="blue"
            value={formatFcfa(totalPaid)}
            label="Collected to date"
            sub={`${rate}% collection rate`}
          />
          <KpiCard
            icon={<LuGraduationCap size={18} />}
            iconTone="amber"
            value={students.length}
            label="Active enrolled students"
            sub="Secondary live ledger"
          />
        </div>

        <Card className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-extrabold text-[var(--ink)]">Cumulative collection trend (FCFA)</h2>
              <p className="text-xs text-[var(--mut)]">Read-only executive view for sponsors</p>
            </div>
            <Badge tone="primary">Read-only</Badge>
          </div>
          <div className="h-[280px] w-full" aria-label="Cumulative collection trend area chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthly}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e3ebe8" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#5b6b66' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#5b6b66' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${(Number(v) / 1000000).toFixed(0)}M`}
                />
                <Tooltip formatter={(val) => formatFcfa(Number(val))} />
                <Area type="monotone" dataKey="total" name="All sections" stroke="#065f46" fill="#d1fae5" strokeWidth={2.5} />
                <Area type="monotone" dataKey="secondary" name="Secondary" stroke="#1e3a8a" fill="#e0e7ff" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
