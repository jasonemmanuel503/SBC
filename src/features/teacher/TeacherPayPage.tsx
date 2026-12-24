import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { LessonLog, PayrollLine, RateCard, StaffMember } from '@/types/domain';
import { directoryService } from '@/services/schoolApi';
import { lessonService } from '@/services/academicApi';
import { financeService } from '@/services/financeApi';
import { formatFcfa, formatMonthLabel } from '@/lib/format';
import { computeTeacherPayEstimate } from '@/lib/teacherPay';
import { getDoualaDateIso } from '@/lib/tz';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Card } from '@/components/ui/primitives';

export function TeacherPayPage() {
  const { t } = useTranslation();
  const { session, school, language } = useAppStore();
  const [teacher, setTeacher] = useState<StaffMember | null>(null);
  const [lessons, setLessons] = useState<LessonLog[]>([]);
  const [rateCards, setRateCards] = useState<RateCard[]>([]);
  const [line, setLine] = useState<PayrollLine | null>(null);

  const currentMonth = getDoualaDateIso().slice(0, 7);

  useEffect(() => {
    const uid = session?.userId || 'st-01';
    void Promise.all([
      directoryService.getStaff(uid),
      directoryService.getStaff('st-01'),
      financeService.listRateCards(),
      financeService.listPayroll('2026-12'),
    ]).then(([matched, fallback, cards, rows]) => {
      const effectiveTeacher = matched ?? fallback ?? null;
      setTeacher(effectiveTeacher);
      setRateCards(cards);
      if (effectiveTeacher) {
        setLine(rows.find((r) => r.staffId === effectiveTeacher.id) ?? null);
        void lessonService.listLessons(effectiveTeacher.id).then(setLessons);
      }
    });
  }, [session?.userId]);

  const monthLessons = useMemo(
    () => lessons.filter((l) => l.date.slice(0, 7) === currentMonth),
    [lessons, currentMonth]
  );
  const activeLessons = monthLessons.length > 0 ? monthLessons : lessons;
  const taughtPeriods = activeLessons.reduce((sum, l) => sum + l.periodCodes.length, 0);

  const breakdown = useMemo(
    () =>
      computeTeacherPayEstimate({
        teacher,
        rateCards,
        taughtPeriods,
        extraPeriodRule: school.extraPeriodRule,
        defaultExtraRate: school.extraPeriodDefaultRate,
      }),
    [teacher, rateCards, taughtPeriods, school.extraPeriodRule, school.extraPeriodDefaultRate]
  );

  const isPartTime = breakdown.contractType === 'Part-time';

  return (
    <AppShell title={t('nav.myPay')}>
      <div className="flex flex-col gap-4 max-w-2xl">
        <Card className="bg-[var(--p2)] text-white border-transparent p-6">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-white/80">
              {formatMonthLabel(currentMonth, language)} · {breakdown.rateCardName}
              {breakdown.isOverride ? ' (override)' : ''}
            </span>
            <Badge tone="amber">{line?.status ?? 'Awaiting approval'}</Badge>
          </div>
          <div className="text-3xl font-extrabold mt-2 tabular-nums">
            {formatFcfa(breakdown.netPay)}
          </div>
          <div className="text-xs text-white/80 mt-1">{breakdown.formulaLabel}</div>
        </Card>

        <Card>
          <h2 className="text-sm font-extrabold text-[var(--ink)] mb-3">Period calculation breakdown</h2>
          <div className="divide-y divide-[var(--line)] text-sm">
            {isPartTime ? (
              <>
                <div className="py-2.5 flex justify-between">
                  <span className="text-[var(--mut)]">Contract type</span>
                  <span className="font-bold">Part-time (per period)</span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-[var(--mut)]">Verified / logged periods taught</span>
                  <span className="font-bold tabular-nums">{breakdown.taughtPeriods}P</span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-[var(--mut)]">Rate per period</span>
                  <span className="font-bold tabular-nums">{formatFcfa(breakdown.periodRate)}</span>
                </div>
              </>
            ) : (
              <>
                <div className="py-2.5 flex justify-between">
                  <span className="text-[var(--mut)]">Base salary</span>
                  <span className="font-bold tabular-nums">{formatFcfa(breakdown.baseSalary)}</span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-[var(--mut)]">Contract periods</span>
                  <span className="font-bold tabular-nums">{breakdown.contractPeriods}P</span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-[var(--mut)]">Verified / logged periods taught</span>
                  <span className="font-bold tabular-nums">{breakdown.taughtPeriods}P</span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-[var(--mut)]">
                    Extra periods ({breakdown.extraPeriods}P × {formatFcfa(breakdown.extraPeriodRate)})
                  </span>
                  <span className="font-bold text-[var(--p)] tabular-nums">
                    {formatFcfa(breakdown.extraPay)}
                  </span>
                </div>
              </>
            )}
            <div className="py-3 flex justify-between text-base">
              <span className="font-extrabold">Net payable</span>
              <span className="font-extrabold tabular-nums">{formatFcfa(breakdown.netPay)}</span>
            </div>
          </div>
        </Card>

        <Card>
          <h2 className="text-sm font-extrabold text-[var(--ink)] mb-3">Previous payslips</h2>
          <div className="divide-y divide-[var(--line)] text-sm">
            {[
              { month: 'November 2026', net: breakdown.baseSalary || breakdown.netPay, status: 'Paid' },
              { month: 'October 2026', net: breakdown.baseSalary || breakdown.netPay, status: 'Paid' },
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
