import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuSend } from 'react-icons/lu';
import type { ClassRoom, MarkEntry, MarkSheet, Student, Subject } from '@/types/domain';
import { directoryService } from '@/services/schoolApi';
import { marksService } from '@/services/academicApi';
import { calcSheetStats } from '@/lib/marks';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Card, FilterChip } from '@/components/ui/primitives';
import { OptionPicker } from '@/components/ui/Overlay';
import { SearchBox } from '@/components/ui/forms';
import { MarkBox, SaveIndicator } from '@/components/ui/inputsAcademic';

export function TeacherMarksPage() {
  const { t } = useTranslation();
  const { session, saveState, triggerSaveIndicator, showToast, school } = useAppStore();
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [classId, setClassId] = useState('cls-f4a');
  const [subjectId, setSubjectId] = useState('sub-eng');
  const [evaluation, setEvaluation] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [sheet, setSheet] = useState<MarkSheet | null>(null);
  const [query, setQuery] = useState('');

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
    void marksService
      .getOrCreateSheet(classId, subjectId, evaluation, session?.userId || 'st-01')
      .then(setSheet);
  }, [classId, subjectId, evaluation, session?.userId]);

  const classStudents = useMemo(
    () => students.filter((s) => s.classId === classId),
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
    if (nextEntry.examAbsent) nextEntry.exam = null;

    const nextEntries = sheet.entries.some((e) => e.studentId === studentId)
      ? sheet.entries.map((e) => (e.studentId === studentId ? nextEntry : e))
      : [...sheet.entries, nextEntry];

    setSheet({ ...sheet, entries: nextEntries });
    triggerSaveIndicator();
    void marksService.updateEntry(sheet.id, nextEntry);
  };

  const handleSend = async () => {
    if (!sheet) return;
    const updated = await marksService.updateSheetStatus(sheet.id, 'Sent to VP');
    if (updated) setSheet(updated);
    showToast('Mark sheet sent to Vice Principal.');
  };

  const isLocked = sheet?.status === 'Sent to Principal' || sheet?.status === 'Locked';

  return (
    <AppShell title={t('nav.marks')}>
      <div className="flex flex-col gap-4">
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
            <div className="flex items-center gap-2.5">
              <Badge tone={sheet?.status === 'Draft' ? 'amber' : 'primary'}>
                {sheet?.status ?? 'Draft'}
              </Badge>
              <SaveIndicator state={saveState} />
            </div>
            <Button
              size="sm"
              icon={<LuSend size={14} />}
              disabled={isLocked}
              onClick={handleSend}
            >
              {sheet?.status === 'Sent to VP' ? 'Resend to VP' : t('teacher.sendToVp')}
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
