import { useEffect, useMemo, useState } from 'react';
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
import type {
  AbsenceEntry,
  ClassRoom,
  FeeInstallment,
  LessonLog,
  MarkSheet,
  PayrollLine,
  StaffMember,
  Student,
} from '@/types/domain';
import { directoryService } from '@/services/schoolApi';
import { attendanceService, lessonService, marksService } from '@/services/academicApi';
import { financeService } from '@/services/financeApi';
import { calcSheetStats } from '@/lib/marks';
import { subscribeSchoolEvents } from '@/lib/realtimeBus';
import { REVENUE_BY_SECTION_DATA } from '@/services/mock/seedAcademic';
import { formatFcfa, periodsToHours } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { Button, Card, KpiCard } from '@/components/ui/primitives';

export function AdminOverviewPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { session, school } = useAppStore();
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [payroll, setPayroll] = useState<PayrollLine[]>([]);
  const [absences, setAbsences] = useState<AbsenceEntry[]>([]);
  const [lessons, setLessons] = useState<LessonLog[]>([]);
  const [sheets, setSheets] = useState<MarkSheet[]>([]);
  const [installments, setInstallments] = useState<FeeInstallment[]>([]);

  const load = () => {
    void Promise.all([
      directoryService.listStudents(),
      directoryService.listClasses(),
      directoryService.listStaff(),
      financeService.listPayroll('2026-12'),
      attendanceService.listAbsences(),
      lessonService.listLessons(),
      marksService.listSheets(),
      financeService.listInstallments(),
    ]).then(([st, cl, sf, py, ab, ls, ms, ins]) => {
      setStudents(st);
      setClasses(cl);
      setStaff(sf);
      setPayroll(py);
      setAbsences(ab);
      setLessons(ls);
      setSheets(ms);
      setInstallments(ins);
    });
  };

  useEffect(() => {
    load();
    return subscribeSchoolEvents(school.id, () => load());
  }, [school.id]);

  const role = session?.activeRole ?? 'principal';
  const isSponsor = role === 'sponsor' || role === 'treasury';
  const isDm = role === 'dm' || role === 'adm';
  const isAccountant = role === 'accountant';
  const isVp = role === 'vp';

  const totalPayroll = payroll.reduce((sum, p) => sum + p.netPay, 0);
  const absentPeriods = absences.reduce((sum, a) => sum + a.periodsCount, 0);

  // Live fee collection totals computed from installments ledger
  const totalFeeDue = installments.reduce((sum, i) => sum + i.amount, 0);
  const totalFeePaid = installments.reduce((sum, i) => sum + i.paidAmount, 0);
  const paidPct = totalFeeDue > 0 ? Math.round((totalFeePaid / totalFeeDue) * 100) : 0;
  const partialPct =
    totalFeeDue > 0
      ? Math.round(
          (installments
            .filter((i) => i.status === 'Partial')
            .reduce((s, i) => s + Math.max(0, i.amount - i.paidAmount), 0) /
            totalFeeDue) *
            100
        )
      : 0;
  const overduePct = Math.max(0, 100 - paidPct - partialPct);

  const collectionDonut = [
    { name: 'Collected', value: paidPct, color: 'var(--p)' },
    { name: 'Partial', value: partialPct, color: '#d97706' },
    { name: 'Outstanding', value: overduePct, color: '#be123c' },
  ];

  // Live pass rate by class computed from mark sheets
  const passRateChart = useMemo(() => {
    return classes
      .map((cls) => {
        const clsSheets = sheets.filter((s) => s.classId === cls.id);
        const clsStudents = students.filter((st) => st.classId === cls.id);
        if (clsSheets.length === 0 || clsStudents.length === 0) return null;
        const avgRate =
          clsSheets.reduce(
            (sum, sh) => sum + calcSheetStats(sh, clsStudents, school.passMark, school.minExamMark).passRate,
            0
          ) / clsSheets.length;
        return { className: cls.name.replace('Form ', 'F'), passRate: Math.round(avgRate) };
      })
      .filter((x): x is { className: string; passRate: number } => Boolean(x));
  }, [classes, sheets, students, school.passMark, school.minExamMark]);

  // Live absences by class computed from absences records
  const absencesChart = useMemo(() => {
    const map = new Map<string, number>();
    for (const ab of absences) {
      map.set(ab.classId, (map.get(ab.classId) ?? 0) + ab.periodsCount);
    }
    return classes
      .map((cls) => ({
        className: cls.name.replace('Form ', 'F'),
        periods: map.get(cls.id) ?? 0,
      }))
      .filter((x) => x.periods > 0);
  }, [absences, classes]);

  // Live enrollment per class
  const enrollmentChart = useMemo(() => {
    return classes.map((cls) => ({
      className: cls.name.replace('Form ', 'F'),
      students: students.filter((s) => s.classId === cls.id).length,
      capacity: cls.capacity,
    }));
  }, [classes, students]);

  // Live teacher periods vs allocation
  const periodsChart = useMemo(() => {
    return staff
      .filter((m) => m.roles.includes('teacher'))
      .slice(0, 6)
      .map((teacher) => ({
        teacher: teacher.fullName.split(' ').slice(-1)[0],
        taught: lessons
          .filter((l) => l.teacherId === teacher.id)
          .reduce((sum, l) => sum + l.periodCodes.length, 0),
        target: teacher.monthlyContractPeriods || 24,
      }));
  }, [staff, lessons]);

  return (
    <AppShell title={t('nav.overview')}>
      <div className="flex flex-col gap-5">
        {/* KPI Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            icon={<LuGraduationCap size={18} />}
            value={students.length}
            label="Active enrolled students"
            sub={`${classes.length} class(es) configured`}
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
              value={formatFcfa(totalFeePaid)}
              label="Fees collected"
              sub={`${paidPct}% of ${formatFcfa(totalFeeDue)}`}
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
              sub={`${payroll.filter((p) => p.status === 'Draft' || p.status === 'Verified' || p.status === 'Awaiting approval').length} awaiting approval`}
              onClick={() => navigate('/app/payroll')}
            />
          )}
          {(isDm || isVp) && (
            <KpiCard
              icon={<LuFileText size={18} />}
              iconTone="amber"
              value={sheets.filter((s) => s.status === 'Sent to VP' || s.status === 'Sent to Principal').length}
              label="Mark sheets in review"
              sub={`${sheets.filter((s) => s.status === 'Locked').length} published`}
              onClick={() => navigate('/app/mark-sheets')}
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
          {!isDm && !isVp && (
            <Card className="lg:col-span-2 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-extrabold text-[var(--ink)]">Revenue by section (FCFA)</h2>
                  <p className="text-xs text-[var(--mut)]">Monthly collections across sections</p>
                </div>
                <LuTrendingUp size={18} className="text-[var(--p)]" />
              </div>
              <div className="h-[250px] w-full" aria-label="Revenue by section bar chart">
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
                    <Bar dataKey="secondary" name="Secondary" stackId="a" fill="#065f46" />
                    <Bar dataKey="primary" name="Primary" stackId="a" fill="#3b82f6" />
                    <Bar dataKey="nursery" name="Nursery" stackId="a" fill="#d97706" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}

          {!isDm && !isVp && (
            <Card className="flex flex-col gap-3">
              <div>
                <h2 className="text-sm font-extrabold text-[var(--ink)]">Fee collection rate</h2>
                <p className="text-xs text-[var(--mut)]">Computed from ledger installments</p>
              </div>
              <div className="h-[200px] w-full" aria-label="Fee collection rate donut chart">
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
                <p className="text-xs text-[var(--mut)]">Computed from mark sheets (≥ {school.passMark}/20)</p>
              </div>
              <div className="h-[220px] w-full" aria-label="Pass rate by class chart">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={passRateChart}>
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
              <p className="text-xs text-[var(--mut)]">Live recorded totals</p>
            </div>
            <div className="h-[220px] w-full" aria-label="Absences by class chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={absencesChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e3ebe8" vertical={false} />
                  <XAxis dataKey="className" tick={{ fontSize: 10, fill: '#5b6b66' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#5b6b66' }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="periods" fill="#be123c" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="lg:col-span-2 flex flex-col gap-3">
            <div>
              <h2 className="text-sm font-extrabold text-[var(--ink)]">Enrollment per class</h2>
              <p className="text-xs text-[var(--mut)]">Students enrolled vs room capacity</p>
            </div>
            <div className="h-[220px] w-full" aria-label="Enrollment per class chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={enrollmentChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e3ebe8" vertical={false} />
                  <XAxis dataKey="className" tick={{ fontSize: 10, fill: '#5b6b66' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#5b6b66' }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="students" name="Enrolled" fill="#065f46" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="capacity" name="Capacity" fill="#d1fae5" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="flex flex-col gap-3">
            <div>
              <h2 className="text-sm font-extrabold text-[var(--ink)]">Teacher periods vs allocation</h2>
              <p className="text-xs text-[var(--mut)]">Logged lessons against contract target</p>
            </div>
            <div className="h-[220px] w-full" aria-label="Teacher periods chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={periodsChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e3ebe8" vertical={false} />
                  <XAxis dataKey="teacher" tick={{ fontSize: 10, fill: '#5b6b66' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#5b6b66' }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="taught" name="Logged" fill="#1e3a8a" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="target" name="Target" fill="#e0e7ff" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
