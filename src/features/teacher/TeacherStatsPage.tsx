import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuSend, LuTrash2 } from 'react-icons/lu';
import type { ClassRoom, LessonLog, Subject } from '@/types/domain';
import { directoryService } from '@/services/schoolApi';
import { lessonService } from '@/services/academicApi';
import { formatDateShort, periodsToHours } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Card, KpiCard } from '@/components/ui/primitives';

export function TeacherStatsPage() {
  const { t } = useTranslation();
  const { showToast } = useAppStore();
  const [lessons, setLessons] = useState<LessonLog[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);

  const load = () => {
    void Promise.all([
      lessonService.listLessons('st-01'),
      directoryService.listClasses(),
      directoryService.listSubjects(),
    ]).then(([l, c, s]) => {
      setLessons(l);
      setClasses(c);
      setSubjects(s);
    });
  };

  useEffect(load, []);

  const totalP = lessons.reduce((sum, l) => sum + l.periodCodes.length, 0);
  const unsentCount = lessons.filter((l) => l.status === 'Saved').length;

  const handleSendAll = async () => {
    const count = await lessonService.sendAllSaved('st-01');
    showToast(count > 0 ? `Sent ${count} lesson record(s) to administration.` : 'All lessons are already sent.');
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
            <div className="text-xs text-[var(--mut)]">Review your lessons before forwarding to the Discipline Master and Principal.</div>
          </div>
          <Button icon={<LuSend size={14} />} disabled={unsentCount === 0} onClick={handleSendAll}>
            {t('teacher.sendToAdmin')} ({unsentCount})
          </Button>
        </Card>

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
                    <td className="py-3 px-4 font-semibold text-[var(--ink)]">{l.title}</td>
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
