import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuCheckCheck, LuClock } from 'react-icons/lu';
import type { AttendanceSession, ClassRoom, Student, Subject } from '@/types/domain';
import { directoryService } from '@/services/schoolApi';
import { attendanceService } from '@/services/academicApi';
import { TEACHING_PERIODS } from '@/services/mock/seed';
import { getCurrentDoualaPeriod, getDoualaDateIso } from '@/lib/tz';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Card, FilterChip } from '@/components/ui/primitives';
import { OptionPicker } from '@/components/ui/Overlay';
import { Field, TextInput } from '@/components/ui/forms';
import { AttendanceBox, SaveIndicator } from '@/components/ui/inputsAcademic';

export function TeacherAttendancePage() {
  const { t } = useTranslation();
  const isOnline = useOnlineStatus();
  const { school, session: appSession, saveState, triggerSaveIndicator, showToast } = useAppStore();
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [classId, setClassId] = useState('cls-f4s');
  const [subjectId, setSubjectId] = useState('sub-csc');
  const [date, setDate] = useState(getDoualaDateIso());
  const [periodCodes, setPeriodCodes] = useState<string[]>([getCurrentDoualaPeriod(school.timetable)]);
  const [attSession, setAttSession] = useState<AttendanceSession | null>(null);

  const windowDays = school.backdatingWindowDays ?? 2;
  const isAdmin =
    appSession?.activeRole === 'dm' ||
    appSession?.activeRole === 'vp' ||
    appSession?.activeRole === 'principal';

  const dateCheck = useMemo(
    () => attendanceService.checkBackdatingAllowed(date, windowDays, isAdmin),
    [date, windowDays, isAdmin]
  );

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
    if (!dateCheck.allowed || periodCodes.length === 0) return;
    void attendanceService
      .getSession(classId, subjectId, date, periodCodes, appSession?.userId || 'st-01')
      .then(setAttSession);
  }, [classId, subjectId, date, periodCodes, dateCheck.allowed, appSession?.userId]);

  const classStudents = useMemo(
    () =>
      students
        .filter((s) => s.classId === classId)
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [students, classId]
  );

  const togglePeriod = (code: string) => {
    setPeriodCodes((prev) =>
      prev.includes(code)
        ? prev.length > 1
          ? prev.filter((p) => p !== code)
          : prev
        : [...prev, code]
    );
  };

  const setStudentPresence = (studentId: string, present: boolean) => {
    if (!attSession || !dateCheck.allowed) return;
    const exists = attSession.records.some((r) => r.studentId === studentId);
    const nextRecords = exists
      ? attSession.records.map((r) => (r.studentId === studentId ? { ...r, present } : r))
      : [...attSession.records, { studentId, present }];

    setAttSession({ ...attSession, records: nextRecords });
    triggerSaveIndicator();
    void attendanceService
      .saveSessionRecords(attSession.id, nextRecords, {
        teacherName: appSession?.fullName ?? 'Teacher',
        windowDays,
        isAdmin,
      })
      .then((saved) => {
        if (saved) setAttSession(saved);
      });
  };

  const markAllPresent = () => {
    if (!attSession || !dateCheck.allowed) return;
    // Fill ONLY unmarked students so already-tapped Absent marks are preserved
    const alreadyMarked = new Set(attSession.records.map((r) => r.studentId));
    const additions = classStudents
      .filter((s) => !alreadyMarked.has(s.id))
      .map((s) => ({ studentId: s.id, present: true }));
    if (additions.length === 0) {
      showToast('All students are already marked.');
      return;
    }
    const nextRecords = [...attSession.records, ...additions];
    setAttSession({ ...attSession, records: nextRecords });
    triggerSaveIndicator();
    void attendanceService
      .saveSessionRecords(attSession.id, nextRecords, {
        teacherName: appSession?.fullName ?? 'Teacher',
        windowDays,
        isAdmin,
      })
      .then((saved) => {
        if (saved) setAttSession(saved);
      });
    showToast(`Marked ${additions.length} unmarked student(s) present.`);
  };

  const presentCount = attSession ? attSession.records.filter((r) => r.present).length : 0;
  const absentCount = attSession ? attSession.records.filter((r) => !r.present).length : 0;
  const unmarkedCount = Math.max(0, classStudents.length - presentCount - absentCount);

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
            <Field label={t('common.date')} hint={`Backdating limit: ${windowDays} school day(s)`}>
              <TextInput
                type="date"
                max={getDoualaDateIso()}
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

        {!dateCheck.allowed ? (
          <Card className="border-[#f5c2cd] bg-[var(--roset)]/40 text-sm font-semibold text-[var(--rose)]">
            {dateCheck.reason ?? t('common.weekendBlocked')}
          </Card>
        ) : (
          <>
            {dateCheck.backdated && (
              <Card className="border-[#f59e0b]/40 bg-[var(--ambt)]/40 text-xs font-semibold text-[#92400e] py-2.5">
                Backdated session ({dateCheck.schoolDaysBack} school day(s) ago) — this entry is audited.
              </Card>
            )}

            <Card className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="primary">Present: {presentCount}</Badge>
                <Badge tone={absentCount > 0 ? 'rose' : 'neutral'}>Absent: {absentCount}</Badge>
                {unmarkedCount > 0 && <Badge tone="amber">Unmarked: {unmarkedCount}</Badge>}
                {attSession?.markedAt && (
                  <span className="inline-flex items-center gap-1 text-xs text-[var(--mut)]">
                    <LuClock size={12} /> Marked {attSession.markedAt}
                  </span>
                )}
                <SaveIndicator state={saveState} offline={!isOnline} />
              </div>
              <Button variant="soft" size="sm" icon={<LuCheckCheck size={15} />} onClick={markAllPresent}>
                {t('teacher.allPresent')}
              </Button>
            </Card>

            <Card className="p-0 overflow-hidden">
              <div className="divide-y divide-[var(--line)]">
                {classStudents.map((st, idx) => {
                  const rec = attSession?.records.find((r) => r.studentId === st.id);
                  const presentVal = rec ? rec.present : null;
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
                      <AttendanceBox
                        present={presentVal}
                        onSelect={(val) => setStudentPresence(st.id, val)}
                      />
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
