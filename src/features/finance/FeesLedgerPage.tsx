import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  LuTriangleAlert,
  LuCalendarCheck,
  LuCheck,
  LuDownload,
  LuPlus,
  LuPrinter,
  LuWallet,
  LuX,
} from 'react-icons/lu';
import type { ClassRoom, FeeInstallment, PaymentRecord, School, Student } from '@/types/domain';
import { directoryService, schoolService } from '@/services/schoolApi';
import { financeService } from '@/services/financeApi';
import { formatDateShort, formatFcfa } from '@/lib/format';
import { apiFetch } from '@/lib/apiClient';
import { downloadPaymentReceiptPdf } from '@/lib/receiptPdf';
import { subscribeSchoolEvents } from '@/lib/realtimeBus';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { PaperPreview } from '@/components/layout/PaperPreview';
import { Badge, Button, Card, KpiCard, ProgressBar, SegmentedTabs } from '@/components/ui/primitives';
import { OptionPicker, Overlay } from '@/components/ui/Overlay';
import { Field, SearchBox, TextInput } from '@/components/ui/forms';

export function FeesLedgerPage() {
  const { t } = useTranslation();
  const { session, showToast } = useAppStore();
  const [tab, setTab] = useState<'ledger' | 'overdue' | 'reconcile' | 'payments'>('ledger');
  const [school, setSchool] = useState<School | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [installments, setInstallments] = useState<FeeInstallment[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [dailyTotal, setDailyTotal] = useState(0);
  const [query, setQuery] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Cleared' | 'Overdue' | 'In progress'>('all');
  const [detailStudentId, setDetailStudentId] = useState<string | null>(null);
  const [recordOpen, setRecordOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [reconcilingId, setReconcilingId] = useState<string | null>(null);

  const [payStudentId, setPayStudentId] = useState('stu-f4a-1');
  const [payAmount, setPayAmount] = useState('50000');
  const [payMethod, setPayMethod] = useState<PaymentRecord['method']>('Cash');
  const [payRef, setPayRef] = useState('');
  const [payProof, setPayProof] = useState('');

  const canRecord =
    session?.activeRole === 'accountant' ||
    session?.activeRole === 'principal' ||
    session?.activeRole === 'secretary';
  const canReconcile =
    session?.activeRole === 'accountant' ||
    session?.activeRole === 'principal' ||
    session?.activeRole === 'treasury';

  const load = () => {
    void Promise.all([
      schoolService.getActiveSchool(),
      directoryService.listStudents(),
      directoryService.listClasses(),
      financeService.listInstallments(),
      financeService.listPayments(),
      financeService.getDailyCollections(),
    ]).then(([sc, st, cl, ins, pm, daily]) => {
      setSchool(sc);
      setStudents(st);
      setClasses(cl);
      setInstallments(ins);
      setPayments(pm);
      setDailyTotal(daily);
    });
  };

  useEffect(load, []);

  useEffect(() => {
    return subscribeSchoolEvents(session?.schoolId || 'sch-sbc', (ev) => {
      if (ev.kind === 'payment_received') {
        load();
      }
    });
  }, [session?.schoolId]);

  const totalDue = installments.reduce((s, i) => s + i.amount, 0);
  const totalPaid = installments.reduce((s, i) => s + i.paidAmount, 0);
  const outstanding = Math.max(0, totalDue - totalPaid);
  const overdueInstallments = installments.filter((i) => i.status === 'Overdue' && i.paidAmount < i.amount);
  const pendingPayments = payments.filter((p) => p.status === 'Pending');
  const confirmedOrFailed = payments.filter((p) => p.status !== 'Pending');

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
      proofRef: payProof.trim() || undefined,
      recordedBy: session?.fullName,
    });
    setRecordOpen(false);
    setPayRef('');
    setPayProof('');
    showToast(`Recorded ${formatFcfa(amt)} payment for ${st.fullName}.`);
    load();
  };

  const handleReconcile = async (payment: PaymentRecord, target: 'Confirmed' | 'Failed') => {
    setReconcilingId(payment.id);
    try {
      await apiFetch('/api/payments/reconcile', {
        method: 'POST',
        body: JSON.stringify({
          reference: payment.reference,
          status: target === 'Confirmed' ? 'confirmed' : 'failed',
        }),
      }).catch(() => null);

      const updated = await financeService.reconcilePayment(payment.id, target, session?.fullName);
      if (updated) {
        showToast(
          target === 'Confirmed'
            ? `Confirmed ${payment.reference} · Receipt ${updated.receiptNo}.`
            : `Marked ${payment.reference} as Failed.`
        );
      }
      load();
    } finally {
      setReconcilingId(null);
    }
  };

  const handleDownloadPdf = async (p: PaymentRecord) => {
    if (!school || p.status !== 'Confirmed') return;
    setDownloadingId(p.id);
    const st = students.find((s) => s.id === p.studentId);
    const clsName = classes.find((c) => c.id === st?.classId)?.name ?? '';
    const stIns = installments.filter((i) => i.studentId === p.studentId);
    const balanceAfter = Math.max(
      0,
      stIns.reduce((s, i) => s + i.amount - i.paidAmount, 0)
    );
    const result = await downloadPaymentReceiptPdf({
      school,
      payment: p,
      student: st,
      className: clsName,
      balanceAfter,
    });
    setDownloadingId(null);
    if (!result.ok) showToast(result.error || 'Unable to generate PDF receipt.');
  };

  const studentSummaries = students
    .filter((s) => installments.some((i) => i.studentId === s.id))
    .filter((s) => classFilter === 'all' || s.classId === classFilter)
    .filter((s) => !query.trim() || s.fullName.toLowerCase().includes(query.toLowerCase()))
    .map((st) => {
      const rows = installments.filter((i) => i.studentId === st.id);
      const due = rows.reduce((s, r) => s + r.amount, 0);
      const paid = rows.reduce((s, r) => s + r.paidAmount, 0);
      const overdue = rows.some((r) => r.status === 'Overdue' && r.paidAmount < r.amount);
      const balance = Math.max(0, due - paid);
      const statusLabel: 'Cleared' | 'Overdue' | 'In progress' =
        balance === 0 ? 'Cleared' : overdue ? 'Overdue' : 'In progress';
      return { student: st, due, paid, balance, overdue, statusLabel };
    })
    .filter((row) => statusFilter === 'all' || row.statusLabel === statusFilter);

  const detailStudent = detailStudentId ? students.find((s) => s.id === detailStudentId) : null;
  const detailInstallments = detailStudent ? installments.filter((i) => i.studentId === detailStudent.id) : [];
  const detailPayments = detailStudent ? payments.filter((p) => p.studentId === detailStudent.id) : [];

  return (
    <AppShell title={t('nav.fees')}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard icon={<LuWallet size={18} />} value={formatFcfa(totalPaid)} label="Total collected" />
          <KpiCard icon={<LuCalendarCheck size={18} />} iconTone="blue" value={formatFcfa(dailyTotal)} label="Collected today" />
          <KpiCard icon={<LuTriangleAlert size={18} />} iconTone="rose" value={formatFcfa(outstanding)} label={`Outstanding (${overdueInstallments.length} overdue)`} />
          <KpiCard icon={<LuWallet size={18} />} value={`${totalDue > 0 ? Math.round((totalPaid / totalDue) * 100) : 0}%`} label="Collection rate" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <SegmentedTabs
            value={tab}
            onChange={setTab}
            options={[
              { value: 'ledger', label: `Balances (${studentSummaries.length})` },
              { value: 'overdue', label: `Overdue (${overdueInstallments.length})` },
              { value: 'reconcile', label: `Pending (${pendingPayments.length})` },
              { value: 'payments', label: `Receipts (${confirmedOrFailed.length})` },
            ]}
          />
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" icon={<LuPrinter size={14} />} onClick={() => setPrintOpen(true)}>
              {t('common.printPreview')}
            </Button>
            {canRecord && (
              <Button size="sm" icon={<LuPlus size={14} />} onClick={() => setRecordOpen(true)}>
                Record payment
              </Button>
            )}
          </div>
        </div>

        {tab === 'ledger' && (
          <>
            <div className="flex flex-wrap items-center gap-2.5">
              <SearchBox value={query} onChange={setQuery} placeholder="Search student…" className="sm:w-64" />
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="h-9 rounded-[10px] border border-[var(--line)] bg-white px-3 text-xs font-semibold text-[var(--ink)]"
              >
                <option value="all">All classes</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                className="h-9 rounded-[10px] border border-[var(--line)] bg-white px-3 text-xs font-semibold text-[var(--ink)]"
              >
                <option value="all">All statuses</option>
                <option value="Cleared">Cleared</option>
                <option value="Overdue">Overdue</option>
                <option value="In progress">In progress</option>
              </select>
            </div>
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
                      <tr
                        key={row.student.id}
                        onClick={() => setDetailStudentId(row.student.id)}
                        className="border-b border-[var(--line)] last:border-b-0 hover:bg-[var(--bg)] cursor-pointer"
                      >
                        <td className="py-3 px-4 font-bold text-[var(--ink)]">{row.student.fullName}</td>
                        <td className="py-3 px-4 text-xs">{classes.find((c) => c.id === row.student.classId)?.name}</td>
                        <td className="py-3 px-4 text-right text-xs tabular-nums">{formatFcfa(row.due)}</td>
                        <td className="py-3 px-4 text-right text-xs font-bold text-[var(--p)] tabular-nums">{formatFcfa(row.paid)}</td>
                        <td className="py-3 px-4 text-right text-xs font-bold tabular-nums">{formatFcfa(row.balance)}</td>
                        <td className="py-3 px-4">
                          <Badge tone={row.balance === 0 ? 'primary' : row.overdue ? 'rose' : 'amber'}>
                            {row.statusLabel}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                    {studentSummaries.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-xs text-[var(--mut)]">
                          No students match the current filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )}

        {tab === 'overdue' && (
          <Card className="p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#f4f7f6] border-b border-[var(--line)] text-[11px] font-bold uppercase tracking-wider text-[var(--mut)]">
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Class</th>
                    <th className="py-3 px-4">Installment</th>
                    <th className="py-3 px-4">Due date</th>
                    <th className="py-3 px-4 text-right">Amount owed</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {overdueInstallments.map((ins) => {
                    const st = students.find((s) => s.id === ins.studentId);
                    const owed = Math.max(0, ins.amount - ins.paidAmount);
                    return (
                      <tr key={ins.id} className="border-b border-[var(--line)] last:border-b-0">
                        <td className="py-3 px-4 font-bold text-[var(--ink)]">{st?.fullName}</td>
                        <td className="py-3 px-4 text-xs">{classes.find((c) => c.id === st?.classId)?.name}</td>
                        <td className="py-3 px-4 text-xs">{ins.label}</td>
                        <td className="py-3 px-4 text-xs text-[#b91c1c] font-semibold">{formatDateShort(ins.dueDate)}</td>
                        <td className="py-3 px-4 text-right text-xs font-extrabold text-[#b91c1c] tabular-nums">{formatFcfa(owed)}</td>
                        <td className="py-3 px-4 text-right">
                          {canRecord && st && (
                            <Button
                              size="sm"
                              onClick={() => {
                                setPayStudentId(st.id);
                                setPayAmount(String(owed));
                                setRecordOpen(true);
                              }}
                            >
                              Collect
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {overdueInstallments.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-xs text-[var(--mut)]">
                        No overdue installments right now.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {tab === 'reconcile' && (
          <Card className="p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#f4f7f6] border-b border-[var(--line)] text-[11px] font-bold uppercase tracking-wider text-[var(--mut)]">
                    <th className="py-3 px-4">Reference</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4 text-right">Reconcile</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingPayments.map((p) => (
                    <tr key={p.id} className="border-b border-[var(--line)] last:border-b-0">
                      <td className="py-3 px-4 text-xs font-mono font-bold">{p.reference}</td>
                      <td className="py-3 px-4 text-xs text-[var(--mut)]">{formatDateShort(p.date)}</td>
                      <td className="py-3 px-4 font-semibold">{students.find((s) => s.id === p.studentId)?.fullName}</td>
                      <td className="py-3 px-4"><Badge tone="amber">{p.method}</Badge></td>
                      <td className="py-3 px-4 text-right font-extrabold tabular-nums">{formatFcfa(p.amount)}</td>
                      <td className="py-3 px-4 text-right">
                        {canReconcile ? (
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              size="sm"
                              icon={<LuCheck size={13} />}
                              disabled={reconcilingId === p.id}
                              onClick={() => void handleReconcile(p, 'Confirmed')}
                            >
                              Confirm
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              icon={<LuX size={13} />}
                              disabled={reconcilingId === p.id}
                              onClick={() => void handleReconcile(p, 'Failed')}
                            >
                              Fail
                            </Button>
                          </div>
                        ) : (
                          <Badge tone="amber">Awaiting Accountant</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                  {pendingPayments.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-xs text-[var(--mut)]">
                        No pending payments awaiting reconciliation.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {tab === 'payments' && (
          <Card className="p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#f4f7f6] border-b border-[var(--line)] text-[11px] font-bold uppercase tracking-wider text-[var(--mut)]">
                    <th className="py-3 px-4">Receipt</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4">Reference / Proof</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4 text-right">PDF</th>
                  </tr>
                </thead>
                <tbody>
                  {confirmedOrFailed.map((p) => (
                    <tr key={p.id} className="border-b border-[var(--line)] last:border-b-0">
                      <td className="py-3 px-4 text-xs font-mono font-bold">{p.receiptNo}</td>
                      <td className="py-3 px-4 text-xs text-[var(--mut)]">{formatDateShort(p.date)}</td>
                      <td className="py-3 px-4 font-semibold">{students.find((s) => s.id === p.studentId)?.fullName}</td>
                      <td className="py-3 px-4">
                        <Badge tone={p.status === 'Failed' ? 'rose' : 'blue'}>{p.method}</Badge>
                      </td>
                      <td className="py-3 px-4 text-xs font-mono text-[var(--mut)]">
                        {p.reference}
                        {p.proofRef ? ` · ${p.proofRef}` : ''}
                      </td>
                      <td className="py-3 px-4 text-right font-extrabold text-[var(--p)] tabular-nums">{formatFcfa(p.amount)}</td>
                      <td className="py-3 px-4 text-right">
                        {p.status === 'Confirmed' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={<LuDownload size={13} />}
                            disabled={downloadingId === p.id}
                            onClick={() => void handleDownloadPdf(p)}
                          >
                            {downloadingId === p.id ? '…' : 'PDF'}
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>

      {/* Student Fee Detail Drawer / Overlay */}
      <Overlay
        open={Boolean(detailStudent)}
        onClose={() => setDetailStudentId(null)}
        title={detailStudent?.fullName || 'Fee Account'}
        subtitle={
          detailStudent
            ? `${classes.find((c) => c.id === detailStudent.classId)?.name || ''} · ${detailStudent.matricule}`
            : ''
        }
        maxWidth="max-w-lg"
      >
        {detailStudent && (() => {
          const due = detailInstallments.reduce((s, i) => s + i.amount, 0);
          const paid = detailInstallments.reduce((s, i) => s + i.paidAmount, 0);
          const bal = Math.max(0, due - paid);
          return (
            <div className="flex flex-col gap-4">
              <div className="rounded-[12px] bg-[var(--bg)] border border-[var(--line)] p-3.5 flex flex-col gap-2">
                <div className="flex justify-between text-xs font-bold">
                  <span>Paid {formatFcfa(paid)}</span>
                  <span className={bal > 0 ? 'text-[#b91c1c]' : 'text-[var(--p)]'}>
                    Balance {formatFcfa(bal)}
                  </span>
                </div>
                <ProgressBar value={paid} max={due} />
              </div>

              <div className="flex flex-col gap-2">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--mut)]">Installments</div>
                {detailInstallments.map((ins) => (
                  <div key={ins.id} className="rounded-[10px] border border-[var(--line)] p-3 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[var(--ink)]">{ins.label}</div>
                      <div className="text-[11px] text-[var(--mut)]">
                        Due {formatDateShort(ins.dueDate)} · {formatFcfa(ins.paidAmount)} / {formatFcfa(ins.amount)}
                      </div>
                    </div>
                    <Badge tone={ins.status === 'Paid' ? 'primary' : ins.status === 'Overdue' ? 'rose' : 'amber'}>
                      {ins.status}
                    </Badge>
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-2">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--mut)]">Payment history</div>
                {detailPayments.length === 0 ? (
                  <div className="text-xs text-[var(--mut)]">No payments recorded yet.</div>
                ) : (
                  detailPayments.map((p) => (
                    <div key={p.id} className="rounded-[10px] border border-[var(--line)] p-3 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold font-mono">{p.receiptNo}</div>
                        <div className="text-[11px] text-[var(--mut)]">{formatDateShort(p.date)} · {p.method}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold text-[var(--p)] tabular-nums">{formatFcfa(p.amount)}</span>
                        <Badge tone={p.status === 'Confirmed' ? 'primary' : p.status === 'Failed' ? 'rose' : 'amber'}>
                          {p.status}
                        </Badge>
                        {p.status === 'Confirmed' && (
                          <Button size="sm" variant="secondary" icon={<LuDownload size={12} />} onClick={() => void handleDownloadPdf(p)}>
                            PDF
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {canRecord && bal > 0 && (
                <Button
                  fullWidth
                  onClick={() => {
                    setPayStudentId(detailStudent.id);
                    setPayAmount(String(bal));
                    setDetailStudentId(null);
                    setRecordOpen(true);
                  }}
                >
                  Record manual payment
                </Button>
              )}
            </div>
          );
        })()}
      </Overlay>

      {/* Record Manual Cash / Bank Payment */}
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
              { value: 'Futura Pay', label: 'Futura Pay' },
              { value: 'MTN MoMo', label: 'MTN MoMo' },
              { value: 'Orange Money', label: 'Orange Money' },
            ]}
          />
          <Field label="Receipt / reference (optional)">
            <TextInput value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="e.g. AFG-229104" />
          </Field>
          <Field label="Deposit slip / proof ref (optional)">
            <TextInput value={payProof} onChange={(e) => setPayProof(e.target.value)} placeholder="e.g. SLIP-2026-12-19" />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setRecordOpen(false)}>{t('common.cancel')}</Button>
            <Button onClick={() => void handleRecord()}>Save payment</Button>
          </div>
        </div>
      </Overlay>

      <PaperPreview open={printOpen} onClose={() => setPrintOpen(false)} title="Fee Collection Ledger" orientation="landscape">
        <table className="w-full text-xs border-collapse border border-black">
          <thead>
            <tr className="bg-[#eef3f1]">
              <th className="border border-black p-2 text-left">Receipt</th>
              <th className="border border-black p-2 text-left">Date</th>
              <th className="border border-black p-2 text-left">Student</th>
              <th className="border border-black p-2 text-left">Method</th>
              <th className="border border-black p-2 text-left">Status</th>
              <th className="border border-black p-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.id}>
                <td className="border border-black p-1.5 font-mono">{p.receiptNo}</td>
                <td className="border border-black p-1.5">{formatDateShort(p.date)}</td>
                <td className="border border-black p-1.5 font-semibold">{students.find((s) => s.id === p.studentId)?.fullName}</td>
                <td className="border border-black p-1.5">{p.method}</td>
                <td className="border border-black p-1.5">{p.status}</td>
                <td className="border border-black p-1.5 text-right font-bold">{formatFcfa(p.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </PaperPreview>
    </AppShell>
  );
}
