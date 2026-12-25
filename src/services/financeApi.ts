import type { FeeInstallment, PaymentRecord, PayrollLine, RateCard } from '@/types/domain';
import { db, delay } from '@/services/mock/db';

export interface TeacherRateHistoryEntry {
  id: string;
  teacherId: string;
  rateCardId: string;
  overrideBaseSalary?: number;
  overrideExtraRate?: number;
  effectiveFrom: string;
  createdAt: string;
}

const rateHistory: TeacherRateHistoryEntry[] = [];

export const financeService = {
  listRateCards(): Promise<RateCard[]> {
    return delay(structuredClone(db.rateCards));
  },
  createRateCard(input: Omit<RateCard, 'id' | 'schoolId'>): Promise<RateCard> {
    const card: RateCard = {
      ...input,
      id: `rc-${Date.now()}`,
      schoolId: db.schools[0].id,
    };
    db.rateCards.push(card);
    return delay(structuredClone(card), 90);
  },
  updateRateCard(id: string, patch: Partial<RateCard>): Promise<RateCard | undefined> {
    const idx = db.rateCards.findIndex((r) => r.id === id);
    if (idx === -1) return delay(undefined);
    db.rateCards[idx] = { ...db.rateCards[idx], ...patch };
    return delay(structuredClone(db.rateCards[idx]), 100);
  },
  assignTeacherRate(input: {
    teacherId: string;
    rateCardId: string;
    overrideBaseSalary?: number;
    overrideExtraRate?: number;
    effectiveFrom: string;
  }): Promise<TeacherRateHistoryEntry> {
    const staff = db.staff.find((s) => s.id === input.teacherId);
    if (staff) {
      staff.rateCardId = input.rateCardId;
      staff.overrideBaseSalary = input.overrideBaseSalary;
      staff.overrideExtraRate = input.overrideExtraRate;
    }
    const entry: TeacherRateHistoryEntry = {
      id: `trh-${Date.now()}`,
      ...input,
      createdAt: new Date().toISOString(),
    };
    rateHistory.unshift(entry);
    return delay(structuredClone(entry), 100);
  },
  listTeacherRateHistory(teacherId?: string): Promise<TeacherRateHistoryEntry[]> {
    const items = teacherId ? rateHistory.filter((h) => h.teacherId === teacherId) : rateHistory;
    return delay(structuredClone(items));
  },
  listPayroll(month = '2026-12'): Promise<PayrollLine[]> {
    return delay(structuredClone(db.payroll.filter((p) => p.month === month)));
  },
  isPayrollMonthLocked(month = '2026-12'): boolean {
    const rows = db.payroll.filter((p) => p.month === month);
    return rows.length > 0 && rows.every((r) => r.status === 'Approved' || r.status === 'Paid');
  },
  computeMonthlyPayroll(params: {
    month: string;
    staff: Array<{
      id: string;
      contractType: 'Permanent' | 'Part-time' | 'Admin' | 'Sponsor';
      rateCardId?: string;
      overrideBaseSalary?: number | null;
      overridePeriodRate?: number | null;
      overrideExtraRate?: number | null;
      monthlyContractPeriods?: number;
    }>;
    lessons: Array<{ teacherId: string; date: string; periodCodes: string[] }>;
    extraPeriodRule: 'above_contract' | 'always' | 'never';
    defaultExtraRate: number;
  }): Promise<{ lines: PayrollLine[]; locked: boolean }> {
    if (this.isPayrollMonthLocked(params.month)) {
      return delay({
        lines: structuredClone(db.payroll.filter((p) => p.month === params.month)),
        locked: true,
      }, 60);
    }

    const teachingStaff = params.staff.filter((s) => s.contractType !== 'Sponsor');
    const nextLines: PayrollLine[] = teachingStaff.map((person) => {
      const card =
        db.rateCards.find((rc) => rc.id === person.rateCardId) ??
        db.rateCards.find(
          (rc) => rc.contractType === (person.contractType === 'Part-time' ? 'Part-time' : 'Permanent')
        ) ??
        db.rateCards[0];

      const monthLessons = params.lessons.filter(
        (l) => l.teacherId === person.id && l.date.slice(0, 7) === params.month
      );
      const periodsTaught = monthLessons.reduce((sum, l) => sum + l.periodCodes.length, 0);

      const existing = db.payroll.find((p) => p.month === params.month && p.staffId === person.id);
      if (person.contractType === 'Part-time') {
        const periodRate = person.overridePeriodRate ?? card?.periodRate ?? params.defaultExtraRate;
        const grossTotal = periodsTaught * periodRate;
        return {
          id: existing?.id ?? `pay-${params.month}-${person.id}`,
          schoolId: db.schools[0].id,
          staffId: person.id,
          month: params.month,
          baseSalary: 0,
          periodsTaught,
          contractPeriods: 0,
          extraPeriods: 0,
          extraPeriodRate: periodRate,
          extraPay: 0,
          grossTotal,
          deductions: existing?.deductions ?? 0,
          netPay: grossTotal - (existing?.deductions ?? 0),
          status: existing?.status === 'Verified' ? 'Verified' : 'Draft',
        };
      }

      const baseSalary = person.overrideBaseSalary ?? card?.baseSalary ?? 180000;
      const contractPeriods = person.monthlyContractPeriods ?? card?.contractPeriodsPerMonth ?? 36;
      const extraPeriodRate = person.overrideExtraRate ?? card?.extraPeriodRate ?? params.defaultExtraRate;
      const extraPeriods =
        params.extraPeriodRule === 'never'
          ? 0
          : params.extraPeriodRule === 'always'
          ? periodsTaught
          : Math.max(0, periodsTaught - contractPeriods);
      const extraPay = extraPeriods * extraPeriodRate;
      const grossTotal = baseSalary + extraPay;

      return {
        id: existing?.id ?? `pay-${params.month}-${person.id}`,
        schoolId: db.schools[0].id,
        staffId: person.id,
        month: params.month,
        baseSalary,
        periodsTaught,
        contractPeriods,
        extraPeriods,
        extraPeriodRate,
        extraPay,
        grossTotal,
        deductions: existing?.deductions ?? 0,
        netPay: grossTotal - (existing?.deductions ?? 0),
        status: existing?.status === 'Verified' ? 'Verified' : 'Draft',
      };
    });

    db.payroll = [
      ...db.payroll.filter((p) => p.month !== params.month),
      ...nextLines,
    ];
    return delay({ lines: structuredClone(nextLines), locked: false }, 100);
  },
  updatePayrollStatus(id: string, status: PayrollLine['status']): Promise<PayrollLine | undefined> {
    const line = db.payroll.find((p) => p.id === id);
    if (!line) return delay(undefined);
    if ((line.status === 'Approved' || line.status === 'Paid') && status !== 'Paid') {
      return delay(undefined);
    }
    line.status = status;
    return delay(structuredClone(line), 100);
  },
  approveAllPayroll(month = '2026-12'): Promise<number> {
    let count = 0;
    db.payroll.forEach((p) => {
      if (
        p.month === month &&
        (p.status === 'Draft' || p.status === 'Verified' || p.status === 'Awaiting approval')
      ) {
        p.status = 'Approved';
        count += 1;
      }
    });
    return delay(count, 130);
  },
  listInstallments(studentId?: string): Promise<FeeInstallment[]> {
    const items = studentId ? db.installments.filter((i) => i.studentId === studentId) : db.installments;
    return delay(structuredClone(items));
  },
  listPayments(parentId?: string): Promise<PaymentRecord[]> {
    const items = parentId ? db.payments.filter((p) => p.parentId === parentId) : db.payments;
    return delay(structuredClone([...items].sort((a, b) => b.date.localeCompare(a.date))));
  },
  recordPayment(input: {
    studentId: string;
    parentId: string;
    installmentId?: string;
    amount: number;
    method: PaymentRecord['method'];
    reference?: string;
    recordedBy?: string;
  }): Promise<PaymentRecord> {
    const receiptNo = `${db.schools[0].abbr}-RCP-${2600 + db.payments.length + 1}`;
    const payment: PaymentRecord = {
      id: `pmt-${Date.now()}`,
      schoolId: db.schools[0].id,
      receiptNo,
      studentId: input.studentId,
      parentId: input.parentId,
      amount: input.amount,
      method: input.method,
      reference: input.reference || `${input.method === 'Orange Money' ? 'OM' : 'MOMO'}-${Math.floor(1000000 + Math.random() * 8999999)}`,
      date: '2026-12-17',
      status: 'Confirmed',
      recordedBy: input.recordedBy,
    };
    db.payments.unshift(payment);

    // Apply payment to target installment or oldest unpaid installments
    let remaining = input.amount;
    const targets = input.installmentId
      ? [
          ...db.installments.filter((i) => i.id === input.installmentId),
          ...db.installments.filter((i) => i.studentId === input.studentId && i.id !== input.installmentId),
        ]
      : db.installments.filter((i) => i.studentId === input.studentId);

    for (const ins of targets) {
      if (remaining <= 0) break;
      const owed = Math.max(0, ins.amount - ins.paidAmount);
      if (owed <= 0) continue;
      const apply = Math.min(owed, remaining);
      ins.paidAmount += apply;
      remaining -= apply;
      ins.status = ins.paidAmount >= ins.amount ? 'Paid' : 'Partial';
    }

    return delay(structuredClone(payment), 140);
  },
};
