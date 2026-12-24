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
  updatePayrollStatus(id: string, status: PayrollLine['status']): Promise<PayrollLine | undefined> {
    const line = db.payroll.find((p) => p.id === id);
    if (!line) return delay(undefined);
    line.status = status;
    return delay(structuredClone(line), 100);
  },
  approveAllPayroll(month = '2026-12'): Promise<number> {
    let count = 0;
    db.payroll.forEach((p) => {
      if (p.month === month && (p.status === 'Draft' || p.status === 'Awaiting approval')) {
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
