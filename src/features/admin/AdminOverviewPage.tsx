import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  LuBadgeCheck,
  LuFileText,
  LuGraduationCap,
  LuTrendingUp,
  LuUsers,
  LuUserX,
  LuWallet,
} from 'react-icons/lu';
import type { AbsenceEntry, PayrollLine, StaffMember, Student } from '@/types/domain';
import { directoryService } from '@/services/schoolApi';
import { attendanceService } from '@/services/academicApi';
import { financeService } from '@/services/financeApi';
import {
  ABSENCES_BY_CLASS_DATA,
  PASS_RATE_BY_CLASS_DATA,
  REVENUE_BY_SECTION_DATA,
} from '@/services/mock/seedAcademic';
import { formatFcfa, periodsToHours } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { Button, Card, KpiCard } from '@/components/ui/primitives';

export function AdminOverviewPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { session } = useAppStore();
  const [students, setStudents] = useState<Student[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [payroll, setPayroll] = useState<PayrollLine[]>([]);
  const [absences, setAbsences] = useState<AbsenceEntry[]>([]);

  useEffect(() => {
    void Promise.all([
      directoryService.listStudents(),
      directoryService.listStaff(),
      financeService.listPayroll('2026-12'),
      attendanceService.listAbsences(),
    ]).then(([st, sf, py, ab]) => {
      setStudents(st);
      setStaff(sf);
      setPayroll(py);
      setAbsences(ab);
    });
  }, []);

  const role = session?.activeRole ?? 'principal';
  const isSponsor = role === 'sponsor' || role === 'treasury';
  const isDm = role === 'dm' || role === 'adm';
  const isAccountant = role === 'accountant';
  const isVp = role === 'vp';

  const totalPayroll = payroll.reduce((sum, p) => sum + p.netPay, 0);
  const absentPeriods = absences.reduce((sum, a) => sum + a.periodsCount, 0);

  const collectionDonut = [
    { name: 'Collected', value: 74, color: 'var(--p)' },
    { name: 'Partial', value: 14, color: '#d97706' },
    { name: 'Outstanding', value: 12, color: '#be123c' },
  ];

  return (
    <AppShell title={t('nav.overview')}>
      <div className="flex flex-col gap-5">
        {/* KPI Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            icon={<LuGraduationCap size={18} />}
            value={students.length + 195}
            label="Total enrolled students"
            sub="Secondary section active"
            onClick={() => navigate('/app/students')}
          />
          {!isDm && (
            <KpiCard
              icon={<LuUsers size={18} />}
              iconTone="blue"
              value={staff.length}
              label="Active staff & teachers"
              onClick={() => !isSponsor && !isVp && navigate('/app/staff')}
            />
          )}
          {!isDm && !isVp && (
            <KpiCard
              icon={<LuWallet size={18} />}
              iconTone="amber"
              value={formatFcfa(45900000)}
              label="Fees collected (Term 1–2)"
              sub="74% of expected tuition"
              onClick={() => navigate(isSponsor ? '/app/revenue' : '/app/fees')}
            />
          )}
          {(isDm || isVp) && (
            <KpiCard
              icon={<LuUserX size={18} />}
              iconTone="rose"
              value={`${absentPeriods}P`}
              label="Recorded absences"
              sub={periodsToHours(absentPeriods)}
              onClick={() => navigate('/app/absences')}
            />
          )}
          {!isDm && !isVp && (
            <KpiCard
              icon={<LuBadgeCheck size={18} />}
              iconTone="rose"
              value={formatFcfa(totalPayroll)}
              label="December payroll"
              sub={`${payroll.filter((p) => p.status === 'Awaiting approval').length} awaiting approval`}
              onClick={() => navigate('/app/payroll')}
            />
          )}
          {(isDm || isVp) && (
            <KpiCard
              icon={<LuFileText size={18} />}
              iconTone="amber"
              value="1 / 2"
              label="Report card batches ready"
              sub="Form 4 Arts reviewed"
              onClick={() => navigate('/app/report-cards')}
            />
          )}
        </div>

        {/* Treasury quick CTA */}
        {role === 'treasury' && (
          <Card className="bg-[var(--p2)] text-white border-transparent flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-extrabold">Treasury President Approval Queue</div>
              <div className="text-xs text-white/80 mt-0.5">
                December 2026 staff payroll is ready for your sign-off ({formatFcfa(totalPayroll)}).
              </div>
            </div>
            <Button variant="secondary" onClick={() => navigate('/app/payroll')}>
              Review & approve payroll
            </Button>
          </Card>
        )}

        {/* Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {(!isDm && !isVp) && (
            <Card className="lg:col-span-2 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-extrabold text-[var(--ink)]">Revenue by section (FCFA)</h2>
                  <p className="text-xs text-[var(--mut)]">Secondary first · Primary & Nursery projected</p>
                </div>
                <LuTrendingUp size={18} className="text-[var(--p)]" />
              </div>
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={REVENUE_BY_SECTION_DATA}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e3ebe8" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#5b6b66' }} axisLine={false} tickLine={false} />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#5b6b66' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `${(Number(v) / 1000000).toFixed(0)}M`}
                    />
                    <Tooltip
                      formatter={(val) => formatFcfa(Number(val))}
                      contentStyle={{ borderRadius: 12, borderColor: '#e3ebe8', fontSize: 12 }}
                    />
                    <Bar dataKey="secondary" name="Secondary" stackId="a" fill="#065f46" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="primary" name="Primary" stackId="a" fill="#3b82f6" />
                    <Bar dataKey="nursery" name="Nursery" stackId="a" fill="#d97706" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}

          {(!isDm && !isVp) && (
            <Card className="flex flex-col gap-3">
              <div>
                <h2 className="text-sm font-extrabold text-[var(--ink)]">Fee collection rate</h2>
                <p className="text-xs text-[var(--mut)]">Current academic year</p>
              </div>
              <div className="h-[200px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={collectionDonut}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={56}
                      outerRadius={82}
                      paddingAngle={3}
                    >
                      {collectionDonut.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => `${v}%`} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex items-center justify-around text-xs">
                {collectionDonut.map((d) => (
                  <div key={d.name} className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                    <span className="text-[var(--mut)] font-medium">{d.name} {d.value}%</span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {!isAccountant && (
            <Card className="lg:col-span-2 flex flex-col gap-3">
              <div>
                <h2 className="text-sm font-extrabold text-[var(--ink)]">Pass rate by class (%)</h2>
                <p className="text-xs text-[var(--mut)]">Term 1 Evaluation averages ≥ 10/20</p>
              </div>
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={PASS_RATE_BY_CLASS_DATA}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e3ebe8" vertical={false} />
                    <XAxis dataKey="className" tick={{ fontSize: 11, fill: '#5b6b66' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#5b6b66' }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(v) => `${v}%`} />
                    <Bar dataKey="passRate" fill="#065f46" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}

          <Card className={isAccountant ? 'lg:col-span-3 flex flex-col gap-3' : 'flex flex-col gap-3'}>
            <div>
              <h2 className="text-sm font-extrabold text-[var(--ink)]">Absences by class (periods)</h2>
              <p className="text-xs text-[var(--mut)]">December 2026</p>
            </div>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ABSENCES_BY_CLASS_DATA}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e3ebe8" vertical={false} />
                  <XAxis dataKey="class" tick={{ fontSize: 10, fill: '#5b6b66' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#5b6b66' }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="periods" fill="#be123c" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
