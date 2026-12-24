import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuSend, LuTrash2 } from 'react-icons/lu';
import type { ClassRoom, LessonLog, LessonSubmission, StaffMember, Subject } from '@/types/domain';
import { directoryService } from '@/services/schoolApi';
import { lessonService } from '@/services/academicApi';
import { formatDateShort, periodsToHours } from '@/lib/format';
import { getDoualaDateIso } from '@/lib/tz';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Card, KpiCard } from '@/components/ui/primitives';

export function TeacherStatsPage() {
  const { t } = useTranslation();
  const { session, showToast } = useAppStore();
  const [teacher, setTeacher] = useState<StaffMember | null>(null);
  const [lessons, setLessons] = useState<LessonLog[]>([]);
  const [submissions, setSubmissions] = useState<LessonSubmission[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);

  const teacherId = session?.userId || 'st-01';

  const load = () => {
    void Promise.all([
      directoryService.getStaff(teacherId),
      directoryService.listClasses(),
      directoryService.listSubjects(),
    ]).then(([st, c, s]) => {
      const effectiveId = st ? st.id : 'st-01';
      setTeacher(st ?? null);
      setClasses(c);
      setSubjects(s);
      void Promise.all([
        lessonService.listLessons(effectiveId),
        lessonService.listSubmissions(effectiveId),
      ]).then(([l, subs]) => {
        setLessons(l);
        setSubmissions(subs);
      });
    });
  };

  useEffect(load, [teacherId]);

  const totalP = lessons.reduce((sum, l) => sum + l.periodCodes.length, 0);
  const unsentCount = lessons.filter((l) => l.status === 'Saved').length;

  const handleSendAll = async () => {
    const effectiveId = teacher?.id ?? 'st-01';
    const result = await lessonService.sendAllSaved(effectiveId, {
      fullName: teacher?.fullName ?? session?.fullName ?? 'Teacher',
      qualification: teacher?.qualification ?? '',
      periodMonth: getDoualaDateIso().slice(0, 7),
    });
    showToast(
      result.count > 0
        ? `Sent ${result.count} lesson(s) to VP & Principal with your credentials attached.`
        : 'All lessons are already sent.'
    );
    load();
  };

  return (
    <AppShell title={t('nav.statistics')}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <KpiCard icon={<LuSend size={18} />} value={`${totalP}P`} label="Logged periods" sub={periodsToHours(totalP)} />
          <KpiCard icon={<LuSend size={18} />} iconTone="blue" value={lessons.length} label="Lesson records" />
          <KpiCard icon={<LuSend size={18} />} iconTone="amber" value={unsentCount} label="Saved (not sent)" />
        </div>

        <Card className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-extrabold text-[var(--ink)]">Read-only period record</div>
            <div className="text-xs text-[var(--mut)]">
              Attaches {teacher?.fullName ?? session?.fullName ?? 'your name'}
              {teacher?.qualification ? ` (${teacher.qualification})` : ''} and sends to the Vice Principal and Principal.
            </div>
          </div>
          <Button icon={<LuSend size={14} />} disabled={unsentCount === 0} onClick={handleSendAll}>
            {t('teacher.sendToAdmin')} ({unsentCount})
          </Button>
        </Card>

        {submissions.length > 0 && (
          <Card>
            <h2 className="text-sm font-extrabold text-[var(--ink)] mb-2">Recent submissions</h2>
            <div className="divide-y divide-[var(--line)] text-xs">
              {submissions.slice(0, 5).map((sub) => (
                <div key={sub.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-[var(--ink)]">{sub.teacherName}</span>
                    {sub.qualification && <span className="text-[var(--mut)]"> · {sub.qualification}</span>}
                    <div className="text-[var(--mut)]">
                      {sub.periodMonth} · {sub.lessonCount} lesson(s) · {sub.totalPeriods}P
                    </div>
                  </div>
                  <Badge tone="primary">Sent</Badge>
                </div>
              ))}
            </div>
          </Card>
        )}

        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#f4f7f6] border-b border-[var(--line)] text-[11px] font-bold uppercase tracking-wider text-[var(--mut)]">
                  <th className="py-3 px-4">{t('common.date')}</th>
                  <th className="py-3 px-4">Lesson</th>
                  <th className="py-3 px-4">{t('common.class')}</th>
                  <th className="py-3 px-4">{t('common.subject')}</th>
                  <th className="py-3 px-4">{t('common.periods')}</th>
                  <th className="py-3 px-4">{t('common.status')}</th>
                  <th className="py-3 px-4"></th>
                </tr>
              </thead>
              <tbody>
                {lessons.map((l) => (
                  <tr key={l.id} className="border-b border-[var(--line)] last:border-b-0 text-sm">
                    <td className="py-3 px-4 text-xs text-[var(--mut)] tabular-nums">{formatDateShort(l.date)}</td>
                    <td className="py-3 px-4 font-semibold text-[var(--ink)]">
                      {l.title}
                      {l.edited && <span className="ml-1.5 text-[10px] font-semibold text-[var(--mut)]">(edited)</span>}
                    </td>
                    <td className="py-3 px-4 text-xs">{classes.find((c) => c.id === l.classId)?.name}</td>
                    <td className="py-3 px-4 text-xs">{subjects.find((s) => s.id === l.subjectId)?.abbr}</td>
                    <td className="py-3 px-4 text-xs font-bold tabular-nums">{l.periodCodes.length}P</td>
                    <td className="py-3 px-4">
                      <Badge tone={l.status === 'Sent' ? 'primary' : 'amber'}>{l.status}</Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {l.status === 'Saved' && (
                        <button
                          type="button"
                          onClick={() => void lessonService.deleteLesson(l.id).then(load)}
                          className="text-[var(--rose)] hover:opacity-75 cursor-pointer"
                          title="Delete unsent"
                        >
                          <LuTrash2 size={15} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
