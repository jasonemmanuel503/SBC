import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuCheckCheck, LuClock } from 'react-icons/lu';
import type { AttendanceSession, ClassRoom, Student, Subject } from '@/types/domain';
import { directoryService } from '@/services/schoolApi';
import { attendanceService } from '@/services/academicApi';
import { TEACHING_PERIODS } from '@/services/mock/seed';
import { getCurrentDoualaPeriod, getDoualaDateIso, isDoualaWeekday } from '@/lib/tz';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Card, FilterChip } from '@/components/ui/primitives';
import { OptionPicker } from '@/components/ui/Overlay';
import { Field, TextInput } from '@/components/ui/forms';
import { AttendanceBox, SaveIndicator } from '@/components/ui/inputsAcademic';

export function TeacherAttendancePage() {
  const { t } = useTranslation();
  const { school, session: appSession, saveState, triggerSaveIndicator, showToast } = useAppStore();
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [classId, setClassId] = useState('cls-f4s');
  const [subjectId, setSubjectId] = useState('sub-csc');
  const [date, setDate] = useState(getDoualaDateIso());
  const [periodCodes, setPeriodCodes] = useState<string[]>([getCurrentDoualaPeriod(school.timetable)]);
  const [attSession, setAttSession] = useState<AttendanceSession | null>(null);

  const weekdayOk = isDoualaWeekday(date);

  useEffect(() => {
    void Promise.all([
      directoryService.listClasses(),
      directoryService.listSubjects(),
      directoryService.listStudents(),
    ]).then(([c, s, st]) => {
      setClasses(c);
      setSubjects(s);
      setStudents(st);
    });
  }, []);

  useEffect(() => {
    if (!weekdayOk || periodCodes.length === 0) return;
    void attendanceService
      .getSession(classId, subjectId, date, periodCodes, appSession?.userId || 'st-01')
      .then(setAttSession);
  }, [classId, subjectId, date, periodCodes, weekdayOk, appSession?.userId]);

  const classStudents = students.filter((s) => s.classId === classId);
  const togglePeriod = (code: string) => {
    setPeriodCodes((prev) =>
      prev.includes(code)
        ? prev.length > 1
          ? prev.filter((p) => p !== code)
          : prev
        : [...prev, code]
    );
  };

  const toggleStudent = (studentId: string) => {
    if (!attSession) return;
    const nextRecords = attSession.records.map((r) =>
      r.studentId === studentId ? { ...r, present: !r.present } : r
    );
    setAttSession({ ...attSession, records: nextRecords });
    triggerSaveIndicator();
    void attendanceService.saveSessionRecords(attSession.id, nextRecords);
  };

  const markAllPresent = () => {
    if (!attSession) return;
    const nextRecords = classStudents.map((s) => ({ studentId: s.id, present: true }));
    setAttSession({ ...attSession, records: nextRecords });
    triggerSaveIndicator();
    void attendanceService.saveSessionRecords(attSession.id, nextRecords);
    showToast('All students marked present.');
  };

  const presentCount = attSession ? attSession.records.filter((r) => r.present).length : 0;
  const absentCount = classStudents.length - presentCount;

  return (
    <AppShell title={t('nav.attendance')}>
      <div className="flex flex-col gap-4">
        <Card className="flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <OptionPicker
              label={t('common.class')}
              value={classId}
              onChange={setClassId}
              options={classes.map((c) => ({ value: c.id, label: c.name }))}
            />
            <OptionPicker
              label={t('common.subject')}
              value={subjectId}
              onChange={setSubjectId}
              options={subjects.map((s) => ({ value: s.id, label: s.name, badge: s.abbr }))}
            />
            <Field label={t('common.date')}>
              <TextInput
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </Field>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[var(--ink)]">{t('common.periods')} (1P = 45 min)</span>
            <div className="flex flex-wrap gap-1.5">
              {TEACHING_PERIODS.map((p) => (
                <FilterChip
                  key={p.code}
                  active={periodCodes.includes(p.code)}
                  onClick={() => togglePeriod(p.code)}
                >
                  {p.code} · {p.start}
                </FilterChip>
              ))}
            </div>
          </div>
        </Card>

        {!weekdayOk ? (
          <Card className="border-[#f5c2cd] bg-[var(--roset)]/40 text-sm font-semibold text-[var(--rose)]">
            {t('common.weekendBlocked')}
          </Card>
        ) : (
          <>
            <Card className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="primary">Present: {presentCount}</Badge>
                <Badge tone={absentCount > 0 ? 'rose' : 'neutral'}>Absent: {absentCount}</Badge>
                <span className="inline-flex items-center gap-1 text-xs text-[var(--mut)]">
                  <LuClock size={12} /> Marked {attSession?.markedAt ?? '08:00'}
                </span>
                <SaveIndicator state={saveState} />
              </div>
              <Button variant="soft" size="sm" icon={<LuCheckCheck size={15} />} onClick={markAllPresent}>
                {t('teacher.allPresent')}
              </Button>
            </Card>

            <Card className="p-0 overflow-hidden">
              <div className="divide-y divide-[var(--line)]">
                {classStudents.map((st, idx) => {
                  const rec = attSession?.records.find((r) => r.studentId === st.id);
                  const present = rec ? rec.present : true;
                  return (
                    <div
                      key={st.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--bg)]/50"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-xs text-[var(--mut)] w-5 tabular-nums">{idx + 1}</span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[var(--ink)] truncate">{st.fullName}</div>
                          <div className="text-[11px] text-[var(--mut)] font-mono">{st.matricule}</div>
                        </div>
                      </div>
                      <AttendanceBox present={present} onToggle={() => toggleStudent(st.id)} />
                    </div>
                  );
                })}
              </div>
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}
