import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuChevronDown, LuChevronUp } from 'react-icons/lu';
import type { ClassRoom, LessonLog, StaffMember, Subject } from '@/types/domain';
import { directoryService } from '@/services/schoolApi';
import { lessonService } from '@/services/academicApi';
import { formatDateShort, periodsToHours } from '@/lib/format';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Card, ProgressBar } from '@/components/ui/primitives';

export function TeacherPeriodsPage() {
  const { t } = useTranslation();
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [lessons, setLessons] = useState<LessonLog[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [expanded, setExpanded] = useState<string | null>('st-01');

  useEffect(() => {
    void Promise.all([
      directoryService.listStaff(),
      lessonService.listLessons(),
      directoryService.listClasses(),
      directoryService.listSubjects(),
    ]).then(([sf, l, c, s]) => {
      setStaff(sf.filter((m) => m.roles.includes('teacher')));
      setLessons(l);
      setClasses(c);
      setSubjects(s);
    });
  }, []);

  return (
    <AppShell title={t('nav.teacherPeriods')}>
      <div className="flex flex-col gap-3">
        {staff.map((teacher) => {
          const tLessons = lessons.filter((l) => l.teacherId === teacher.id);
          const taughtP = tLessons.reduce((sum, l) => sum + l.periodCodes.length, 0);
          const targetP = teacher.monthlyContractPeriods || 24;
          const isOpen = expanded === teacher.id;

          return (
            <Card key={teacher.id} className="p-0 overflow-hidden">
              <button
                type="button"
                onClick={() => setExpanded(isOpen ? null : teacher.id)}
                className="w-full p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left cursor-pointer hover:bg-[var(--bg)]/40"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-[var(--ink)]">{teacher.fullName}</span>
                    <Badge tone="neutral">{teacher.contractType}</Badge>
                  </div>
                  <div className="text-xs text-[var(--mut)] mt-0.5">
                    {taughtP} / {targetP}P logged · {periodsToHours(taughtP)} · {tLessons.length} submissions
                  </div>
                </div>
                <div className="flex items-center gap-3 sm:w-56 shrink-0">
                  <ProgressBar value={taughtP} max={targetP} />
                  {isOpen ? <LuChevronUp size={16} className="text-[var(--mut)]" /> : <LuChevronDown size={16} className="text-[var(--mut)]" />}
                </div>
              </button>

              {isOpen && (
                <div className="border-t border-[var(--line)] bg-[var(--bg)]/50 px-4 py-3 flex flex-col gap-2">
                  {tLessons.length === 0 ? (
                    <div className="text-xs text-[var(--mut)] py-2">No lessons logged yet this month.</div>
                  ) : (
                    tLessons.map((l) => (
                      <div key={l.id} className="bg-white border border-[var(--line)] rounded-[12px] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="font-bold text-[var(--ink)]">{l.title}</div>
                          <div className="text-[var(--mut)]">
                            {classes.find((c) => c.id === l.classId)?.name} · {subjects.find((s) => s.id === l.subjectId)?.abbr} · {formatDateShort(l.date)} · {l.periodCodes.join(', ')}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge tone="blue">{l.periodCodes.length}P</Badge>
                          <Badge tone={l.status === 'Sent' ? 'primary' : 'amber'}>{l.status}</Badge>
                          {l.edited && <Badge tone="neutral">edited</Badge>}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </AppShell>
  );
}
