import type { FeeInstallment, ParentPreferences, PaymentRecord, PayrollLine, RateCard } from '@/types/domain';
import { db, delay } from '@/services/mock/db';
import { publishSchoolEvent } from '@/lib/realtimeBus';
import { formatFcfa } from '@/lib/format';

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
const parentPrefsStore = new Map<string, ParentPreferences>();

function applyPaymentToInstallments(studentId: string, amount: number, installmentId?: string) {
  let remaining = amount;
  const targets = installmentId
    ? [
        ...db.installments.filter((i) => i.id === installmentId),
        ...db.installments.filter((i) => i.studentId === studentId && i.id !== installmentId),
      ]
    : db.installments.filter((i) => i.studentId === studentId);

  for (const ins of targets) {
    if (remaining <= 0) break;
    const owed = Math.max(0, ins.amount - ins.paidAmount);
    if (owed <= 0) continue;
    const apply = Math.min(owed, remaining);
    ins.paidAmount += apply;
    remaining -= apply;
    ins.status = ins.paidAmount >= ins.amount ? 'Paid' : 'Partial';
  }
}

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
  listPendingPayments(): Promise<PaymentRecord[]> {
    return delay(
      structuredClone(
        db.payments.filter((p) => p.status === 'Pending').sort((a, b) => b.date.localeCompare(a.date))
      )
    );
  },
  getDailyCollections(dateIso?: string): Promise<number> {
    const target = dateIso || new Date().toISOString().slice(0, 10);
    const total = db.payments
      .filter((p) => p.status === 'Confirmed' && p.date.slice(0, 10) === target)
      .reduce((sum, p) => sum + p.amount, 0);
    return delay(total, 40);
  },
  getOverdueInstallments(): Promise<FeeInstallment[]> {
    return delay(
      structuredClone(
        db.installments.filter((i) => i.status === 'Overdue' && i.paidAmount < i.amount)
      )
    );
  },
  recordPendingPayment(input: {
    studentId: string;
    parentId: string;
    amount: number;
    method: PaymentRecord['method'];
    reference: string;
  }): Promise<PaymentRecord> {
    const existing = db.payments.find((p) => p.reference === input.reference);
    if (existing) return delay(structuredClone(existing), 40);
    const payment: PaymentRecord = {
      id: `pmt-pend-${Date.now()}`,
      schoolId: db.schools[0].id,
      receiptNo: 'PENDING',
      studentId: input.studentId,
      parentId: input.parentId,
      amount: input.amount,
      method: input.method,
      reference: input.reference,
      date: new Date().toISOString().slice(0, 10),
      status: 'Pending',
    };
    db.payments.unshift(payment);
    return delay(structuredClone(payment), 80);
  },
  reconcilePayment(
    paymentId: string,
    targetStatus: 'Confirmed' | 'Failed',
    actorName?: string
  ): Promise<PaymentRecord | undefined> {
    const p = db.payments.find((x) => x.id === paymentId);
    if (!p || p.status !== 'Pending') return delay(undefined, 60);
    p.status = targetStatus;
    p.recordedBy = actorName;
    if (targetStatus === 'Confirmed') {
      p.receiptNo = `${db.schools[0].abbr}-RCP-${2600 + db.payments.filter((x) => x.status === 'Confirmed').length}`;
      applyPaymentToInstallments(p.studentId, p.amount);
      publishSchoolEvent({
        schoolId: p.schoolId,
        targetRole: 'parent',
        kind: 'payment_received',
        title: `Payment confirmed · ${p.receiptNo}`,
        message: `${formatFcfa(p.amount)} received via ${p.method}.`,
        payload: { paymentId: p.id, receiptNo: p.receiptNo, studentId: p.studentId, amount: p.amount },
      });
    }
    return delay(structuredClone(p), 100);
  },
  getParentPreferences(parentId: string): Promise<ParentPreferences> {
    const saved = parentPrefsStore.get(parentId);
    if (saved) return delay(structuredClone(saved), 40);
    try {
      const raw = localStorage.getItem(`sbc_parent_prefs_${parentId}`);
      if (raw) {
        const parsed = JSON.parse(raw) as ParentPreferences;
        parentPrefsStore.set(parentId, parsed);
        return delay(structuredClone(parsed), 40);
      }
    } catch {
      // ignore storage errors
    }
    return delay(
      {
        parentId,
        language: 'en',
        whatsappOptOut: false,
        updatedAt: new Date().toISOString(),
      },
      40
    );
  },
  saveParentPreferences(patch: {
    parentId: string;
    language: 'en' | 'fr';
    whatsappOptOut: boolean;
  }): Promise<ParentPreferences> {
    const next: ParentPreferences = {
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    parentPrefsStore.set(patch.parentId, next);
    try {
      localStorage.setItem(`sbc_parent_prefs_${patch.parentId}`, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    return delay(structuredClone(next), 60);
  },
  recordPayment(input: {
    studentId: string;
    parentId: string;
    installmentId?: string;
    amount: number;
    method: PaymentRecord['method'];
    reference?: string;
    proofRef?: string;
    recordedBy?: string;
  }): Promise<PaymentRecord> {
    const receiptNo = `${db.schools[0].abbr}-RCP-${2600 + db.payments.filter((p) => p.status === 'Confirmed').length + 1}`;
    const payment: PaymentRecord = {
      id: `pmt-${Date.now()}`,
      schoolId: db.schools[0].id,
      receiptNo,
      studentId: input.studentId,
      parentId: input.parentId,
      amount: input.amount,
      method: input.method,
      reference:
        input.reference ||
        `${input.method === 'Orange Money' ? 'OM' : input.method === 'Futura Pay' ? 'FP' : input.method === 'Cash' ? 'CASH' : 'MOMO'}-${Math.floor(1000000 + Math.random() * 8999999)}`,
      proofRef: input.proofRef,
      date: new Date().toISOString().slice(0, 10),
      status: 'Confirmed',
      recordedBy: input.recordedBy,
    };
    db.payments.unshift(payment);
    applyPaymentToInstallments(input.studentId, input.amount, input.installmentId);

    publishSchoolEvent({
      schoolId: payment.schoolId,
      targetRole: 'parent',
      kind: 'payment_received',
      title: `Payment receipt · ${receiptNo}`,
      message: `${formatFcfa(input.amount)} recorded via ${input.method}.`,
      payload: { paymentId: payment.id, receiptNo, studentId: input.studentId, amount: input.amount },
    });

    return delay(structuredClone(payment), 140);
  },
};
