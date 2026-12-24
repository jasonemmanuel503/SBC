import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuTriangleAlert, LuHistory, LuSend, LuX } from 'react-icons/lu';
import type { ClassRoom, MarkEntry, MarkSheet, MarkSheetVersion, Student, Subject } from '@/types/domain';
import { directoryService } from '@/services/schoolApi';
import { marksService } from '@/services/academicApi';
import { calcSheetStats } from '@/lib/marks';
import { dismissSyncConflict, listSyncConflicts, type SyncConflict } from '@/lib/offlineDb';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Card, FilterChip } from '@/components/ui/primitives';
import { OptionPicker } from '@/components/ui/Overlay';
import { SearchBox } from '@/components/ui/forms';
import { MarkBox, SaveIndicator } from '@/components/ui/inputsAcademic';

export function TeacherMarksPage() {
  const { t } = useTranslation();
  const isOnline = useOnlineStatus();
  const { session, saveState, triggerSaveIndicator, showToast, school } = useAppStore();
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [classId, setClassId] = useState('cls-f4a');
  const [subjectId, setSubjectId] = useState('sub-eng');
  const [evaluation, setEvaluation] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [sheet, setSheet] = useState<MarkSheet | null>(null);
  const [versions, setVersions] = useState<MarkSheetVersion[]>([]);
  const [conflicts, setConflicts] = useState<SyncConflict[]>([]);
  const [query, setQuery] = useState('');
  const pendingTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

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
    const timers = pendingTimers.current;
    return () => {
      timers.forEach((id) => clearTimeout(id));
      timers.clear();
    };
  }, []);

  useEffect(() => {
    void marksService
      .getOrCreateSheet(classId, subjectId, evaluation, session?.userId || 'st-01')
      .then((loaded) => {
        setSheet(loaded);
        void marksService.listSheetVersions(loaded.id).then(setVersions);
      });
  }, [classId, subjectId, evaluation, session?.userId]);

  useEffect(() => {
    const loadConflicts = () => {
      void listSyncConflicts().then((rows) => {
        setConflicts(rows.filter((r) => r.entityType === 'mark_entry'));
      });
    };
    loadConflicts();
    const timer = setInterval(loadConflicts, 5000);
    return () => clearInterval(timer);
  }, []);

  // Strictly alphabetical roster order
  const classStudents = useMemo(
    () =>
      students
        .filter((s) => s.classId === classId)
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [students, classId]
  );

  const visibleStudents = useMemo(() => {
    if (!query.trim()) return classStudents;
    const q = query.toLowerCase();
    return classStudents.filter(
      (s) => s.fullName.toLowerCase().includes(q) || s.matricule.toLowerCase().includes(q)
    );
  }, [classStudents, query]);

  const stats = useMemo(
    () => (sheet ? calcSheetStats(sheet, classStudents, school.passMark, school.minExamMark) : null),
    [sheet, classStudents, school.passMark, school.minExamMark]
  );

  const handleUpdate = (studentId: string, patch: Partial<MarkEntry>) => {
    if (!sheet) return;
    const current = sheet.entries.find((e) => e.studentId === studentId) ?? {
      studentId,
      ca: null,
      exam: null,
      examAbsent: false,
    };

    const nextEntry: MarkEntry = { ...current, ...patch };
    // Enforce 0..20 range and absent clearing exam mark
    if (nextEntry.ca !== null && (nextEntry.ca < 0 || nextEntry.ca > 20)) return;
    if (nextEntry.exam !== null && (nextEntry.exam < 0 || nextEntry.exam > 20)) return;
    if (nextEntry.examAbsent) nextEntry.exam = null;

    const nextEntries = sheet.entries.some((e) => e.studentId === studentId)
      ? sheet.entries.map((e) => (e.studentId === studentId ? nextEntry : e))
      : [...sheet.entries, nextEntry];

    // Optimistic UI update
    setSheet({ ...sheet, entries: nextEntries });
    triggerSaveIndicator();

    // Debounced auto-save upsert per student row
    const timerKey = `${sheet.id}:${studentId}`;
    const existingTimer = pendingTimers.current.get(timerKey);
    if (existingTimer) clearTimeout(existingTimer);
    const timerId = setTimeout(() => {
      pendingTimers.current.delete(timerKey);
      void marksService.updateEntry(sheet.id, nextEntry);
    }, 350);
    pendingTimers.current.set(timerKey, timerId);
  };

  const handleSend = async () => {
    if (!sheet) return;
    const result = await marksService.sendSheetSnapshot(
      sheet.id,
      session?.userId || 'st-01',
      session?.fullName || 'Teacher'
    );
    if (result) {
      setSheet(result.sheet);
      setVersions((prev) => [result.version, ...prev]);
      showToast(
        `Mark sheet v${result.version.version} frozen & sent to Vice Principal.`
      );
    }
  };

  const isLocked = sheet?.status === 'Sent to Principal' || sheet?.status === 'Locked';
  const currentVersion = versions[0]?.version ?? sheet?.version ?? 0;

  return (
    <AppShell title={t('nav.marks')}>
      <div className="flex flex-col gap-4">
        {conflicts.length > 0 && (
          <Card className="border-[#f59e0b]/40 bg-[var(--ambt)]/40 flex items-center justify-between gap-3 py-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#92400e]">
              <LuTriangleAlert size={15} className="shrink-0" />
              <span>
                {conflicts.length} newer edit(s) won on the server. Your local copy was preserved for review.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                void Promise.all(conflicts.map((c) => dismissSyncConflict(c.id))).then(() =>
                  setConflicts([])
                );
              }}
              className="text-[#92400e] hover:opacity-75 cursor-pointer"
              title="Dismiss conflict notice"
            >
              <LuX size={15} />
            </button>
          </Card>
        )}

        {/* Selectors */}
        <Card className="flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <OptionPicker
              label={t('common.class')}
              value={classId}
              onChange={setClassId}
              options={classes.map((c) => ({ value: c.id, label: c.name, sub: `${c.levelGroup}` }))}
            />
            <OptionPicker
              label={t('common.subject')}
              value={subjectId}
              onChange={setSubjectId}
              searchable
              options={subjects.map((s) => ({ value: s.id, label: s.name, badge: s.abbr }))}
            />
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--ink)]">Evaluation</span>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {([1, 2, 3, 4, 5, 6] as const).map((ev) => (
                  <FilterChip key={ev} active={evaluation === ev} onClick={() => setEvaluation(ev)}>
                    E{ev}
                  </FilterChip>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--line)]">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={sheet?.status === 'Draft' ? 'amber' : 'primary'}>
                {sheet?.status ?? 'Draft'}
              </Badge>
              {currentVersion > 0 && (
                <Badge tone="blue">
                  <span className="inline-flex items-center gap-1">
                    <LuHistory size={11} /> v{currentVersion}
                  </span>
                </Badge>
              )}
              <SaveIndicator state={saveState} offline={!isOnline} />
            </div>
            <Button
              size="sm"
              icon={<LuSend size={14} />}
              disabled={isLocked}
              onClick={handleSend}
            >
              {currentVersion > 0 ? `Send again (v${currentVersion + 1})` : 'Send to Vice Principal'}
            </Button>
          </div>
        </Card>

        {/* Class result summary card & legend (no individual average shown on teacher sheet) */}
        {stats && (
          <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-[var(--mut)]">
              <span className="font-bold text-[var(--ink)]">Registered: {stats.registered}</span>
              {' · '}Present: {stats.present}
              {stats.absentCount > 0 ? (
                <> · Absent: <span className="font-semibold text-[var(--rose)]">{stats.absentCount}</span> ({stats.absentNames.join(', ')})</>
              ) : (
                ' (all students sat the exam)'
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
              <span className="px-2 py-0.5 rounded-full bg-[var(--g-red-bg)] text-[var(--g-red-tx)]">&lt;10 Not acq.</span>
              <span className="px-2 py-0.5 rounded-full bg-[var(--g-org-bg)] text-[var(--g-org-tx)]">10–12.9 Nearly</span>
              <span className="px-2 py-0.5 rounded-full bg-[var(--g-gld-bg)] text-[var(--g-gld-tx)]">13–14.9 Acq.</span>
              <span className="px-2 py-0.5 rounded-full bg-[var(--g-grn-bg)] text-[var(--g-grn-tx)]">15+ Exc.</span>
            </div>
          </Card>
        )}

        {/* Sticky Search */}
        <div className="sticky top-[60px] z-20 bg-[var(--bg)] py-1">
          <SearchBox
            value={query}
            onChange={setQuery}
            placeholder="Find student by name or matricule…"
          />
        </div>

        {/* Marks Table — STRICT RULE: ONLY CA and EXAM columns (NO Average, NO Pass/Fail) */}
        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#f4f7f6] border-b border-[var(--line)] text-[11px] font-bold uppercase tracking-wider text-[var(--mut)]">
                  <th className="py-3 px-4">#</th>
                  <th className="py-3 px-4">{t('common.student')}</th>
                  <th className="py-3 px-3 text-center">CA (20%)</th>
                  <th className="py-3 px-3 text-center">Exam (80%)</th>
                  <th className="py-3 px-3 text-center">Abs</th>
                </tr>
              </thead>
              <tbody>
                {visibleStudents.map((st, idx) => {
                  const entry = sheet?.entries.find((e) => e.studentId === st.id) ?? {
                    studentId: st.id,
                    ca: null,
                    exam: null,
                    examAbsent: false,
                  };
                  return (
                    <tr key={st.id} className="border-b border-[var(--line)] last:border-b-0">
                      <td className="py-2.5 px-4 text-xs text-[var(--mut)] tabular-nums">{idx + 1}</td>
                      <td className="py-2.5 px-4">
                        <div className="text-sm font-semibold text-[var(--ink)]">{st.fullName}</div>
                        <div className="text-[11px] text-[var(--mut)] font-mono">{st.matricule}</div>
                      </td>
                      <td className="py-2 px-3">
                        <div className="flex justify-center">
                          <MarkBox
                            value={entry.ca}
                            disabled={isLocked}
                            onChange={(v) => handleUpdate(st.id, { ca: v })}
                          />
                        </div>
                      </td>
                      <td className="py-2 px-3">
                        <div className="flex justify-center">
                          <MarkBox
                            value={entry.exam}
                            absent={entry.examAbsent}
                            disabled={isLocked}
                            onChange={(v) => handleUpdate(st.id, { exam: v })}
                          />
                        </div>
                      </td>
                      <td className="py-2 px-3 text-center">
                        <button
                          type="button"
                          disabled={isLocked}
                          onClick={() => handleUpdate(st.id, { examAbsent: !entry.examAbsent })}
                          className={`w-9 h-9 rounded-[10px] border text-xs font-extrabold cursor-pointer transition-colors disabled:opacity-40 ${
                            entry.examAbsent
                              ? 'bg-[var(--absent)] border-[var(--absent)] text-white'
                              : 'bg-white border-[var(--line)] text-[var(--mut)] hover:border-[var(--rose)]'
                          }`}
                          title="Mark exam absent"
                        >
                          A
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
