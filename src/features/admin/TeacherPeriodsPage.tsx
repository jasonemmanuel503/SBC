import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuCheck, LuChevronDown, LuChevronUp, LuFlag, LuPrinter } from 'react-icons/lu';
import type { ClassRoom, LessonLog, LessonVerification, StaffMember, Subject } from '@/types/domain';
import { directoryService } from '@/services/schoolApi';
import { lessonService } from '@/services/academicApi';
import { formatDateShort, periodsToHours } from '@/lib/format';
import { subscribeSchoolEvents } from '@/lib/realtimeBus';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { PaperPreview } from '@/components/layout/PaperPreview';
import { Badge, Button, Card, ProgressBar } from '@/components/ui/primitives';
import { Overlay } from '@/components/ui/Overlay';
import { Field, TextArea } from '@/components/ui/forms';

export function TeacherPeriodsPage() {
  const { t } = useTranslation();
  const { school, session, showToast } = useAppStore();
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [lessons, setLessons] = useState<LessonLog[]>([]);
  const [verifications, setVerifications] = useState<LessonVerification[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [expanded, setExpanded] = useState<string | null>('st-01');
  const [flagTarget, setFlagTarget] = useState<LessonLog | null>(null);
  const [flagNote, setFlagNote] = useState('');
  const [printOpen, setPrintOpen] = useState(false);

  const canVerify =
    session?.activeRole === 'dm' ||
    session?.activeRole === 'vp' ||
    session?.activeRole === 'principal' ||
    session?.activeRole === 'platform';

  const load = () => {
    void Promise.all([
      directoryService.listStaff(),
      lessonService.listLessons(),
      lessonService.listVerifications(),
      directoryService.listClasses(),
      directoryService.listSubjects(),
    ]).then(([sf, l, v, c, s]) => {
      setStaff(sf.filter((m) => m.roles.includes('teacher')));
      setLessons(l);
      setVerifications(v);
      setClasses(c);
      setSubjects(s);
    });
  };

  useEffect(() => {
    load();
    return subscribeSchoolEvents(school.id, (evt) => {
      if (evt.kind === 'lesson_submission' || evt.kind === 'lesson_verified') {
        load();
      }
    });
  }, [school.id]);

  const getVer = (lessonId: string) => verifications.find((v) => v.lessonId === lessonId);

  const handleVerify = async (lesson: LessonLog) => {
    await lessonService.verifyLesson(
      lesson.id,
      'Verified',
      '',
      session?.fullName ?? 'Reviewer'
    );
    showToast(`Verified "${lesson.title}".`);
    load();
  };

  const handleConfirmFlag = async () => {
    if (!flagTarget) return;
    await lessonService.verifyLesson(
      flagTarget.id,
      'Flagged',
      flagNote.trim() || 'Needs review',
      session?.fullName ?? 'Reviewer'
    );
    setFlagTarget(null);
    setFlagNote('');
    showToast('Issue flagged and teacher notified.');
    load();
  };

  return (
    <AppShell title={t('nav.teacherPeriods')}>
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div className="text-xs text-[var(--mut)]">
            {verifications.filter((v) => v.status === 'Verified').length} verified ·{' '}
            {verifications.filter((v) => v.status === 'Flagged').length} flagged
          </div>
          <Button variant="secondary" size="sm" icon={<LuPrinter size={14} />} onClick={() => setPrintOpen(true)}>
            {t('common.printPreview')}
          </Button>
        </div>

        {staff.map((teacher) => {
          const tLessons = lessons.filter((l) => l.teacherId === teacher.id);
          const taughtP = tLessons.reduce((sum, l) => sum + l.periodCodes.length, 0);
          const verifiedP = tLessons
            .filter((l) => getVer(l.id)?.status === 'Verified')
            .reduce((sum, l) => sum + l.periodCodes.length, 0);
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
                    {taughtP} / {targetP}P logged · {verifiedP}P verified · {periodsToHours(taughtP)} · {tLessons.length} lesson(s)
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
                    tLessons.map((l) => {
                      const ver = getVer(l.id);
                      return (
                        <div key={l.id} className="bg-white border border-[var(--line)] rounded-[12px] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div>
                            <div className="font-bold text-[var(--ink)]">{l.title}</div>
                            <div className="text-[var(--mut)]">
                              {classes.find((c) => c.id === l.classId)?.name} · {subjects.find((s) => s.id === l.subjectId)?.abbr} · {formatDateShort(l.date)} · {l.periodCodes.join(', ')}
                            </div>
                            {ver?.status === 'Flagged' && ver.note && (
                              <div className="text-[var(--rose)] font-semibold mt-1">Flag note: {ver.note}</div>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge tone="blue">{l.periodCodes.length}P</Badge>
                            <Badge tone={l.status === 'Sent' ? 'primary' : 'amber'}>{l.status}</Badge>
                            {ver && (
                              <Badge tone={ver.status === 'Verified' ? 'primary' : 'rose'}>
                                {ver.status}
                              </Badge>
                            )}
                            {l.edited && <Badge tone="neutral">edited</Badge>}
                            {canVerify && (
                              <>
                                {ver?.status !== 'Verified' && (
                                  <Button
                                    size="sm"
                                    variant="soft"
                                    icon={<LuCheck size={12} />}
                                    onClick={() => void handleVerify(l)}
                                  >
                                    Verify
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  icon={<LuFlag size={12} />}
                                  onClick={() => {
                                    setFlagTarget(l);
                                    setFlagNote(ver?.note ?? '');
                                  }}
                                >
                                  Flag
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      <Overlay
        open={Boolean(flagTarget)}
        onClose={() => setFlagTarget(null)}
        title="Flag lesson issue"
        maxWidth="max-w-sm"
      >
        <div className="flex flex-col gap-3">
          <p className="text-xs text-[var(--mut)]">
            Explain what needs attention for <span className="font-bold text-[var(--ink)]">{flagTarget?.title}</span>.
          </p>
          <Field label="Review note">
            <TextArea
              rows={3}
              value={flagNote}
              onChange={(e) => setFlagNote(e.target.value)}
              placeholder="e.g. Missing period P2 sign-off or incomplete objectives"
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setFlagTarget(null)}>{t('common.cancel')}</Button>
            <Button variant="danger" onClick={() => void handleConfirmFlag()}>Flag issue</Button>
          </div>
        </div>
      </Overlay>

      <PaperPreview
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        orientation="landscape"
        title="Teacher Periods Verification Sheet"
        subtitle={`Academic Year ${school.academicYear}`}
        signatureLeft="Discipline Master / VP"
        signatureRight="The Principal"
      >
        <table className="w-full text-xs border-collapse border border-black">
          <thead>
            <tr className="bg-[#eef3f1]">
              <th className="border border-black p-2 text-left">Teacher</th>
              <th className="border border-black p-2 text-center">Contract</th>
              <th className="border border-black p-2 text-center">Logged</th>
              <th className="border border-black p-2 text-center">Verified</th>
              <th className="border border-black p-2 text-center">Target</th>
            </tr>
          </thead>
          <tbody>
            {staff.map((teacher) => {
              const tLessons = lessons.filter((l) => l.teacherId === teacher.id);
              const taughtP = tLessons.reduce((sum, l) => sum + l.periodCodes.length, 0);
              const verifiedP = tLessons
                .filter((l) => getVer(l.id)?.status === 'Verified')
                .reduce((sum, l) => sum + l.periodCodes.length, 0);
              return (
                <tr key={teacher.id}>
                  <td className="border border-black p-1.5 font-semibold">{teacher.fullName}</td>
                  <td className="border border-black p-1.5 text-center">{teacher.contractType}</td>
                  <td className="border border-black p-1.5 text-center">{taughtP}P</td>
                  <td className="border border-black p-1.5 text-center">{verifiedP}P</td>
                  <td className="border border-black p-1.5 text-center">{teacher.monthlyContractPeriods || 24}P</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </PaperPreview>
    </AppShell>
  );
}
