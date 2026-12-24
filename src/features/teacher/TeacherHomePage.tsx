import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LuArrowRight,
  LuChartColumn,
  LuBookOpen,
  LuSquareCheck,
  LuClock,
  LuPhone,
} from 'react-icons/lu';
import type { ClassRoom, LessonLog, StaffMember, Subject } from '@/types/domain';
import { directoryService } from '@/services/schoolApi';
import { lessonService } from '@/services/academicApi';
import { formatFcfa } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Card, KpiCard } from '@/components/ui/primitives';

export function TeacherHomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { session } = useAppStore();
  const [teacher, setTeacher] = useState<StaffMember | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [lessons, setLessons] = useState<LessonLog[]>([]);

  useEffect(() => {
    const uid = session?.userId === 'st-01' ? 'st-01' : 'st-01';
    void Promise.all([
      directoryService.getStaff(uid),
      directoryService.listSubjects(),
      directoryService.listClasses(),
      lessonService.listLessons(uid),
    ]).then(([st, subs, cls, les]) => {
      setTeacher(st ?? null);
      setSubjects(subs);
      setClasses(cls);
      setLessons(les);
    });
  }, [session?.userId]);

  const taughtPeriods = lessons.reduce((sum, l) => sum + l.periodCodes.length, 0);
  const contractPeriods = teacher?.monthlyContractPeriods ?? 36;
  const teacherSubjects = subjects.filter((s) => teacher?.subjectIds.includes(s.id));
  const assignedClassesCount = teacher?.assignments.length ?? classes.length;

  const actions = [
    {
      title: t('teacher.enterMarks'),
      desc: t('teacher.enterMarksDesc'),
      icon: <LuBookOpen size={20} />,
      path: '/app/teacher/marks',
    },
    {
      title: t('nav.lessons'),
      desc: t('teacher.lessonsDesc'),
      icon: <LuClock size={20} />,
      path: '/app/teacher/lessons',
    },
    {
      title: t('nav.statistics'),
      desc: t('teacher.statisticsDesc'),
      icon: <LuChartColumn size={20} />,
      path: '/app/teacher/statistics',
    },
    {
      title: t('nav.attendance'),
      desc: t('teacher.attendanceDesc'),
      icon: <LuSquareCheck size={20} />,
      path: '/app/teacher/attendance',
    },
  ];

  return (
    <AppShell title={t('nav.home')}>
      <div className="flex flex-col gap-4">
        {/* Profile card matching 04-teacher-home.png */}
        <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-full bg-[var(--tint)] text-[var(--p)] font-extrabold text-base flex items-center justify-center shrink-0">
              {session?.initials ?? 'TM'}
            </div>
            <div>
              <div className="text-base font-extrabold text-[var(--ink)]">
                {teacher?.fullName ?? session?.fullName}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-[var(--mut)] mt-0.5">
                <LuPhone size={12} /> {teacher?.phone ?? session?.phone}
              </div>
              <div className="text-xs text-[var(--mut)] mt-0.5">
                {teacher?.qualification ?? 'MSc Computer Science'} · {teacher?.contractType ?? 'Permanent'} teacher
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(teacherSubjects.length ? teacherSubjects : subjects.slice(0, 2)).slice(0, 4).map((sub) => (
              <Badge key={sub.id} tone="primary">
                {sub.name}
              </Badge>
            ))}
          </div>
        </Card>

        {/* Pending payment hero card */}
        <button
          type="button"
          onClick={() => navigate('/app/teacher/pay')}
          className="w-full text-left rounded-[18px] bg-[var(--p2)] text-white p-5 sm:p-6 flex flex-col gap-2 hover:opacity-95 transition-opacity cursor-pointer shadow-xs"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-white/80 font-medium">
              {t('teacher.pendingPayment')} · December 2026
            </span>
            <span className="px-3 py-1 rounded-full bg-[var(--ambt)] text-[var(--amb)] text-[11px] font-bold whitespace-nowrap">
              {t('teacher.awaitingApproval')}
            </span>
          </div>
          <div className="text-[28px] sm:text-[32px] font-extrabold tracking-tight tabular-nums leading-tight">
            {formatFcfa(190000)}
          </div>
          <div className="text-xs text-white/80">
            180,000 base + 4 extra periods × 2,500
          </div>
        </button>

        {/* 2 KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <KpiCard
            icon={<LuClock size={18} />}
            value={`${taughtPeriods} / ${contractPeriods}P`}
            label={t('teacher.periodsTaughtMonth')}
            onClick={() => navigate('/app/teacher/statistics')}
          />
          <KpiCard
            icon={<LuBookOpen size={18} />}
            iconTone="blue"
            value={assignedClassesCount}
            label={t('teacher.classesAssigned')}
            onClick={() => navigate('/app/teacher/marks')}
          />
        </div>

        {/* 4 Action Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {actions.map((act) => (
            <button
              key={act.title}
              type="button"
              onClick={() => navigate(act.path)}
              className="bg-white border border-[var(--line)] rounded-[16px] p-5 text-left flex flex-col justify-between gap-5 hover:border-[var(--p)]/50 transition-colors cursor-pointer group"
            >
              <div>
                <div className="w-10 h-10 rounded-[11px] bg-[var(--tint)] text-[var(--p)] flex items-center justify-center mb-3.5">
                  {act.icon}
                </div>
                <div className="text-[15px] font-extrabold text-[var(--ink)]">{act.title}</div>
                <div className="text-xs text-[var(--mut)] mt-1 leading-relaxed">{act.desc}</div>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--p)] group-hover:translate-x-0.5 transition-transform">
                {t('common.open')} <LuArrowRight size={14} />
              </div>
            </button>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
