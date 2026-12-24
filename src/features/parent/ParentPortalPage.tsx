import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LuArrowLeft, LuCircleCheck, LuGraduationCap, LuHistory, LuSmartphone, LuWallet } from 'react-icons/lu';
import type {
  AbsenceEntry,
  ClassRoom,
  CompiledReportCard,
  FeeInstallment,
  PaymentRecord,
  Student,
} from '@/types/domain';
import { directoryService } from '@/services/schoolApi';
import { attendanceService, reportCardService } from '@/services/academicApi';
import { financeService } from '@/services/financeApi';
import { formatDateShort, formatFcfa, periodsToHours } from '@/lib/format';
import { getMarkTintStyle } from '@/lib/marks';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Card, KpiCard, ProgressBar } from '@/components/ui/primitives';
import { Overlay } from '@/components/ui/Overlay';
import { Field, TextInput } from '@/components/ui/forms';

export function ParentPortalPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast } = useAppStore();

  const view: 'fees' | 'children' | 'history' = location.pathname.includes('/children')
    ? 'children'
    : location.pathname.includes('/history')
    ? 'history'
    : 'fees';

  const parentId = 'pa-01'; // Mme. Lawan Fatima (Lawan Laure + Lawan Boris)
  const [children, setChildren] = useState<Student[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [installments, setInstallments] = useState<FeeInstallment[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [absences, setAbsences] = useState<AbsenceEntry[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);
  const [childCard, setChildCard] = useState<CompiledReportCard | null>(null);

  // Payment overlay
  const [payModal, setPayModal] = useState<{ student: Student; installment?: FeeInstallment } | null>(null);
  const [payAmount, setPayAmount] = useState('25000');
  const [payMethod, setPayMethod] = useState<'MTN MoMo' | 'Orange Money'>('MTN MoMo');
  const [payPhone, setPayPhone] = useState('+237 6 75 88 99 00');

  const load = () => {
    void Promise.all([
      directoryService.listStudents(),
      directoryService.listClasses(),
      financeService.listInstallments(),
      financeService.listPayments(parentId),
      attendanceService.listAbsences(),
    ]).then(([st, cl, ins, pm, ab]) => {
      setChildren(st.filter((s) => s.parentId === parentId));
      setClasses(cl);
      setInstallments(ins);
      setPayments(pm);
      setAbsences(ab);
    });
  };

  useEffect(load, []);

  useEffect(() => {
    if (!selectedChildId) return;
    const ch = children.find((c) => c.id === selectedChildId);
    if (!ch) return;
    void reportCardService.compileClass(ch.classId, 1).then((cards) => {
      setChildCard(cards.find((c) => c.studentId === ch.id) ?? null);
    });
  }, [selectedChildId, children]);

  const childIds = new Set(children.map((c) => c.id));
  const familyIns = installments.filter((i) => childIds.has(i.studentId));
  const familyDue = familyIns.reduce((s, i) => s + i.amount, 0);
  const familyPaid = familyIns.reduce((s, i) => s + i.paidAmount, 0);
  const familyBal = Math.max(0, familyDue - familyPaid);

  const openPay = (student: Student, installment?: FeeInstallment) => {
    const owed = installment ? Math.max(0, installment.amount - installment.paidAmount) : 50000;
    setPayAmount(String(Math.min(owed || 25000, 50000)));
    setPayModal({ student, installment });
  };

  const handlePay = async () => {
    if (!payModal) return;
    const amt = Number(payAmount);
    if (!amt || amt <= 0) return;
    await financeService.recordPayment({
      studentId: payModal.student.id,
      parentId,
      installmentId: payModal.installment?.id,
      amount: amt,
      method: payMethod,
    });
    setPayModal(null);
    showToast(`Payment of ${formatFcfa(amt)} via ${payMethod} confirmed (Phase 1 demo).`);
    load();
  };

  // Child Profile sub-view
  const selectedChild = selectedChildId ? children.find((c) => c.id === selectedChildId) : null;
  if (view === 'children' && selectedChild) {
    const chIns = installments.filter((i) => i.studentId === selectedChild.id);
    const chAbs = absences.filter((a) => a.studentId === selectedChild.id);
    const chAbsP = chAbs.reduce((s, a) => s + a.periodsCount, 0);
    const clsName = classes.find((c) => c.id === selectedChild.classId)?.name ?? '';

    return (
      <AppShell title={selectedChild.fullName}>
        <div className="flex flex-col gap-4">
          <button
            type="button"
            onClick={() => setSelectedChildId(null)}
            className="self-start inline-flex items-center gap-1.5 text-xs font-bold text-[var(--mut)] hover:text-[var(--ink)] cursor-pointer"
          >
            <LuArrowLeft size={15} /> Back to children
          </button>

          <Card className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-full bg-[var(--tint)] text-[var(--p)] font-extrabold flex items-center justify-center">
                {selectedChild.fullName.split(' ').map((n) => n[0]).slice(0, 2).join('')}
              </div>
              <div>
                <div className="text-lg font-extrabold text-[var(--ink)]">{selectedChild.fullName}</div>
                <div className="text-xs text-[var(--mut)]">{clsName} · {selectedChild.matricule}</div>
              </div>
            </div>
            <Badge tone="primary">Absences: {chAbsP}P ({periodsToHours(chAbsP)})</Badge>
          </Card>

          {/* Installments */}
          <Card className="flex flex-col gap-3">
            <h2 className="text-sm font-extrabold text-[var(--ink)]">School fee installments</h2>
            {chIns.map((ins) => {
              const owed = Math.max(0, ins.amount - ins.paidAmount);
              return (
                <div key={ins.id} className="rounded-[12px] border border-[var(--line)] p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-[var(--ink)]">{ins.label}</div>
                    <div className="text-xs text-[var(--mut)]">Due {formatDateShort(ins.dueDate)} · Paid {formatFcfa(ins.paidAmount)} / {formatFcfa(ins.amount)}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={ins.status === 'Paid' ? 'primary' : ins.status === 'Overdue' ? 'rose' : 'amber'}>
                      {ins.status}
                    </Badge>
                    {owed > 0 && (
                      <Button size="sm" onClick={() => openPay(selectedChild, ins)}>
                        Pay {formatFcfa(owed)}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </Card>

          {/* Latest published results with grade-tinted boxes */}
          {childCard && (
            <Card className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-extrabold text-[var(--ink)]">Latest published results — Term 1</h2>
                  <div className="text-xs text-[var(--mut)]">
                    Term Avg: <b className="text-[var(--ink)]">{childCard.termAvg.toFixed(2)}/20</b> · Rank: <b>{childCard.combinedRank}/{childCard.combinedTotal}</b>
                  </div>
                </div>
                <Badge tone="primary">{childCard.overallRemark}</Badge>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {childCard.groups.flatMap((g) => g.lines).map((line) => {
                  const tint = getMarkTintStyle(line.avg);
                  return (
                    <div
                      key={line.subjectId}
                      className="rounded-[12px] border px-3 py-2.5 flex items-center justify-between gap-2"
                      style={tint ? { backgroundColor: tint.bg, borderColor: tint.border, color: tint.text } : undefined}
                    >
                      <span className="text-xs font-bold truncate">{line.subjectName}</span>
                      <span className="text-sm font-extrabold tabular-nums">{line.avg.toFixed(2)}/20</span>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell title={view === 'children' ? t('nav.children') : view === 'history' ? t('nav.history') : t('nav.fees')}>
      <div className="flex flex-col gap-4">
        {view === 'fees' && (
          <>
            <Card className="bg-[var(--p2)] text-white border-transparent p-6">
              <div className="text-xs text-white/80 font-semibold">{t('parent.familySummary')}</div>
              <div className="text-3xl font-extrabold mt-1 tabular-nums">{formatFcfa(familyBal)}</div>
              <div className="text-xs text-white/80 mt-1">
                Remaining across {children.length} children · Paid {formatFcfa(familyPaid)} of {formatFcfa(familyDue)}
              </div>
              <div className="mt-4 bg-white/20 h-2 rounded-full overflow-hidden">
                <div className="h-full bg-white rounded-full" style={{ width: `${familyDue > 0 ? (familyPaid / familyDue) * 100 : 0}%` }} />
              </div>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {children.map((ch) => {
                const chIns = installments.filter((i) => i.studentId === ch.id);
                const due = chIns.reduce((s, i) => s + i.amount, 0);
                const paid = chIns.reduce((s, i) => s + i.paidAmount, 0);
                const bal = Math.max(0, due - paid);
                const nextIns = chIns.find((i) => i.status !== 'Paid');
                return (
                  <Card key={ch.id} className="flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-base font-extrabold text-[var(--ink)]">{ch.fullName}</div>
                          <div className="text-xs text-[var(--mut)]">{classes.find((c) => c.id === ch.classId)?.name} · {ch.matricule}</div>
                        </div>
                        <Badge tone={nextIns?.status === 'Overdue' ? 'rose' : 'primary'}>
                          {bal === 0 ? 'Cleared' : nextIns?.status ?? 'Active'}
                        </Badge>
                      </div>
                      <div className="mt-4 flex flex-col gap-1.5">
                        <div className="flex justify-between text-xs font-semibold">
                          <span className="text-[var(--mut)]">Paid {formatFcfa(paid)}</span>
                          <span className="text-[var(--ink)]">Balance {formatFcfa(bal)}</span>
                        </div>
                        <ProgressBar value={paid} max={due} />
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {bal > 0 && (
                        <Button size="sm" icon={<LuWallet size={14} />} onClick={() => openPay(ch, nextIns)}>
                          {t('parent.payInstallment')}
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setSelectedChildId(ch.id);
                          navigate('/app/parent/children');
                        }}
                      >
                        View profile
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          </>
        )}

        {view === 'children' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {children.map((ch) => (
              <Card key={ch.id} onClick={() => setSelectedChildId(ch.id)} className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-full bg-[var(--tint)] text-[var(--p)] flex items-center justify-center">
                    <LuGraduationCap size={22} />
                  </div>
                  <div>
                    <div className="text-base font-extrabold text-[var(--ink)]">{ch.fullName}</div>
                    <div className="text-xs text-[var(--mut)]">{classes.find((c) => c.id === ch.classId)?.name} · {ch.matricule}</div>
                  </div>
                </div>
                <Badge tone="primary">Open profile →</Badge>
              </Card>
            ))}
          </div>
        )}

        {view === 'history' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <KpiCard icon={<LuHistory size={18} />} value={payments.length} label="Confirmed payments" />
              <KpiCard icon={<LuCircleCheck size={18} />} iconTone="blue" value={formatFcfa(payments.reduce((s, p) => s + p.amount, 0))} label="Total paid to date" />
            </div>
            <Card className="p-0 overflow-hidden">
              <div className="divide-y divide-[var(--line)]">
                {payments.map((p) => (
                  <div key={p.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold text-[var(--ink)]">
                        {children.find((c) => c.id === p.studentId)?.fullName}
                      </div>
                      <div className="text-xs text-[var(--mut)]">
                        {formatDateShort(p.date)} · {p.method} · <span className="font-mono">{p.receiptNo}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-extrabold text-[var(--p)] tabular-nums">{formatFcfa(p.amount)}</div>
                      <Badge tone="primary">{p.status}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </>
        )}
      </div>

      {/* Pay Installment Modal — 25k / 50k / Full + MTN MoMo / Orange Money */}
      <Overlay
        open={Boolean(payModal)}
        onClose={() => setPayModal(null)}
        title={t('parent.payByMomo')}
        subtitle={payModal ? `${payModal.student.fullName} · ${payModal.installment?.label ?? 'Tuition installment'}` : ''}
        maxWidth="max-w-sm"
      >
        {payModal && (
          <div className="flex flex-col gap-3.5">
            <div className="flex gap-2">
              {[25000, 50000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setPayAmount(String(preset))}
                  className="flex-1 h-9 rounded-[10px] border border-[var(--line)] bg-[var(--bg)] text-xs font-bold hover:border-[var(--p)] cursor-pointer"
                >
                  {formatFcfa(preset)}
                </button>
              ))}
              {payModal.installment && (
                <button
                  type="button"
                  onClick={() =>
                    setPayAmount(String(Math.max(0, payModal.installment!.amount - payModal.installment!.paidAmount)))
                  }
                  className="flex-1 h-9 rounded-[10px] border border-[var(--line)] bg-[var(--bg)] text-xs font-bold hover:border-[var(--p)] cursor-pointer"
                >
                  Full
                </button>
              )}
            </div>

            <Field label="Amount (FCFA)">
              <TextInput type="number" min={1000} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
            </Field>

            <div className="grid grid-cols-2 gap-2">
              {(['MTN MoMo', 'Orange Money'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPayMethod(m)}
                  className={`h-12 rounded-[12px] border text-xs font-extrabold cursor-pointer flex items-center justify-center gap-1.5 ${
                    payMethod === m
                      ? m === 'MTN MoMo'
                        ? 'bg-[#fef3c7] border-[#d97706] text-[#92400e]'
                        : 'bg-[#ffedd5] border-[#ea580c] text-[#9a3412]'
                      : 'bg-white border-[var(--line)] text-[var(--mut)]'
                  }`}
                >
                  <LuSmartphone size={15} /> {m}
                </button>
              ))}
            </div>

            <Field label="Mobile money number">
              <TextInput value={payPhone} onChange={(e) => setPayPhone(e.target.value)} />
            </Field>

            <Button fullWidth onClick={handlePay}>
              {t('parent.confirmPayment')} · {formatFcfa(Number(payAmount) || 0)}
            </Button>
          </div>
        )}
      </Overlay>
    </AppShell>
  );
}
