import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuPlus, LuPrinter, LuWallet } from 'react-icons/lu';
import type { ClassRoom, FeeInstallment, PaymentRecord, Student } from '@/types/domain';
import { directoryService } from '@/services/schoolApi';
import { financeService } from '@/services/financeApi';
import { formatDateShort, formatFcfa } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { PaperPreview } from '@/components/layout/PaperPreview';
import { Badge, Button, Card, KpiCard, SegmentedTabs } from '@/components/ui/primitives';
import { OptionPicker, Overlay } from '@/components/ui/Overlay';
import { Field, SearchBox, TextInput } from '@/components/ui/forms';

export function FeesLedgerPage() {
  const { t } = useTranslation();
  const { session, showToast } = useAppStore();
  const [tab, setTab] = useState<'ledger' | 'payments'>('ledger');
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [installments, setInstallments] = useState<FeeInstallment[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [query, setQuery] = useState('');
  const [recordOpen, setRecordOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);

  const [payStudentId, setPayStudentId] = useState('stu-f4a-1');
  const [payAmount, setPayAmount] = useState('50000');
  const [payMethod, setPayMethod] = useState<PaymentRecord['method']>('Cash');
  const [payRef, setPayRef] = useState('');

  const load = () => {
    void Promise.all([
      directoryService.listStudents(),
      directoryService.listClasses(),
      financeService.listInstallments(),
      financeService.listPayments(),
    ]).then(([st, cl, ins, pm]) => {
      setStudents(st);
      setClasses(cl);
      setInstallments(ins);
      setPayments(pm);
    });
  };

  useEffect(load, []);

  const totalDue = installments.reduce((s, i) => s + i.amount, 0);
  const totalPaid = installments.reduce((s, i) => s + i.paidAmount, 0);
  const outstanding = Math.max(0, totalDue - totalPaid);

  const handleRecord = async () => {
    const st = students.find((s) => s.id === payStudentId);
    const amt = Number(payAmount);
    if (!st || !amt || amt <= 0) return;
    await financeService.recordPayment({
      studentId: st.id,
      parentId: st.parentId,
      amount: amt,
      method: payMethod,
      reference: payRef.trim() || undefined,
      recordedBy: session?.fullName,
    });
    setRecordOpen(false);
    setPayRef('');
    showToast(`Recorded ${formatFcfa(amt)} payment for ${st.fullName}.`);
    load();
  };

  const studentSummaries = students
    .filter((s) => installments.some((i) => i.studentId === s.id))
    .filter((s) => !query.trim() || s.fullName.toLowerCase().includes(query.toLowerCase()))
    .map((st) => {
      const rows = installments.filter((i) => i.studentId === st.id);
      const due = rows.reduce((s, r) => s + r.amount, 0);
      const paid = rows.reduce((s, r) => s + r.paidAmount, 0);
      const overdue = rows.some((r) => r.status === 'Overdue');
      return { student: st, due, paid, balance: Math.max(0, due - paid), overdue };
    });

  return (
    <AppShell title={t('nav.fees')}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <KpiCard icon={<LuWallet size={18} />} value={formatFcfa(totalPaid)} label="Total collected" />
          <KpiCard icon={<LuWallet size={18} />} iconTone="rose" value={formatFcfa(outstanding)} label="Outstanding balance" />
          <KpiCard icon={<LuWallet size={18} />} iconTone="blue" value={`${totalDue > 0 ? Math.round((totalPaid / totalDue) * 100) : 0}%`} label="Collection rate" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <SegmentedTabs
            value={tab}
            onChange={setTab}
            options={[
              { value: 'ledger', label: `Student balances (${studentSummaries.length})` },
              { value: 'payments', label: `Receipts (${payments.length})` },
            ]}
          />
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" icon={<LuPrinter size={14} />} onClick={() => setPrintOpen(true)}>
              {t('common.printPreview')}
            </Button>
            <Button size="sm" icon={<LuPlus size={14} />} onClick={() => setRecordOpen(true)}>
              Record payment
            </Button>
          </div>
        </div>

        {tab === 'ledger' ? (
          <>
            <SearchBox value={query} onChange={setQuery} placeholder="Search student…" className="sm:w-72" />
            <Card className="p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#f4f7f6] border-b border-[var(--line)] text-[11px] font-bold uppercase tracking-wider text-[var(--mut)]">
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">Class</th>
                      <th className="py-3 px-4 text-right">Annual Fee</th>
                      <th className="py-3 px-4 text-right">Paid</th>
                      <th className="py-3 px-4 text-right">Balance</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {studentSummaries.map((row) => (
                      <tr key={row.student.id} className="border-b border-[var(--line)] last:border-b-0">
                        <td className="py-3 px-4 font-bold text-[var(--ink)]">{row.student.fullName}</td>
                        <td className="py-3 px-4 text-xs">{classes.find((c) => c.id === row.student.classId)?.name}</td>
                        <td className="py-3 px-4 text-right text-xs tabular-nums">{formatFcfa(row.due)}</td>
                        <td className="py-3 px-4 text-right text-xs font-bold text-[var(--p)] tabular-nums">{formatFcfa(row.paid)}</td>
                        <td className="py-3 px-4 text-right text-xs font-bold tabular-nums">{formatFcfa(row.balance)}</td>
                        <td className="py-3 px-4">
                          <Badge tone={row.balance === 0 ? 'primary' : row.overdue ? 'rose' : 'amber'}>
                            {row.balance === 0 ? 'Cleared' : row.overdue ? 'Overdue' : 'In progress'}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        ) : (
          <Card className="p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#f4f7f6] border-b border-[var(--line)] text-[11px] font-bold uppercase tracking-wider text-[var(--mut)]">
                    <th className="py-3 px-4">Receipt</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4">Reference</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id} className="border-b border-[var(--line)] last:border-b-0">
                      <td className="py-3 px-4 text-xs font-mono font-bold">{p.receiptNo}</td>
                      <td className="py-3 px-4 text-xs text-[var(--mut)]">{formatDateShort(p.date)}</td>
                      <td className="py-3 px-4 font-semibold">{students.find((s) => s.id === p.studentId)?.fullName}</td>
                      <td className="py-3 px-4"><Badge tone="blue">{p.method}</Badge></td>
                      <td className="py-3 px-4 text-xs font-mono text-[var(--mut)]">{p.reference}</td>
                      <td className="py-3 px-4 text-right font-extrabold text-[var(--p)] tabular-nums">{formatFcfa(p.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>

      <Overlay open={recordOpen} onClose={() => setRecordOpen(false)} title="Record fee payment" maxWidth="max-w-sm">
        <div className="flex flex-col gap-3">
          <OptionPicker
            label="Student"
            value={payStudentId}
            onChange={setPayStudentId}
            searchable
            options={students.map((s) => ({
              value: s.id,
              label: s.fullName,
              sub: classes.find((c) => c.id === s.classId)?.name,
            }))}
          />
          <Field label="Amount (FCFA)">
            <TextInput type="number" min={1000} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
          </Field>
          <OptionPicker
            label="Payment method"
            value={payMethod}
            onChange={(v) => setPayMethod(v as PaymentRecord['method'])}
            options={[
              { value: 'Cash', label: 'Cash' },
              { value: 'Bank Transfer', label: 'Bank Transfer (AFG Bank)' },
              { value: 'MTN MoMo', label: 'MTN MoMo' },
              { value: 'Orange Money', label: 'Orange Money' },
            ]}
          />
          <Field label="Receipt / reference (optional)">
            <TextInput value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="e.g. AFG-229104" />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setRecordOpen(false)}>{t('common.cancel')}</Button>
            <Button onClick={handleRecord}>Save payment</Button>
          </div>
        </div>
      </Overlay>

      <PaperPreview open={printOpen} onClose={() => setPrintOpen(false)} title="Fee Collection Ledger" orientation="landscape">
        <table className="w-full text-xs border-collapse border border-[#ccc]">
          <thead>
            <tr className="bg-[#eef3f1]">
              <th className="border border-[#ccc] p-2 text-left">Receipt</th>
              <th className="border border-[#ccc] p-2 text-left">Date</th>
              <th className="border border-[#ccc] p-2 text-left">Student</th>
              <th className="border border-[#ccc] p-2 text-left">Method</th>
              <th className="border border-[#ccc] p-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.id}>
                <td className="border border-[#ccc] p-1.5 font-mono">{p.receiptNo}</td>
                <td className="border border-[#ccc] p-1.5">{formatDateShort(p.date)}</td>
                <td className="border border-[#ccc] p-1.5 font-semibold">{students.find((s) => s.id === p.studentId)?.fullName}</td>
                <td className="border border-[#ccc] p-1.5">{p.method}</td>
                <td className="border border-[#ccc] p-1.5 text-right font-bold">{formatFcfa(p.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </PaperPreview>
    </AppShell>
  );
}
