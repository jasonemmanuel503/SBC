import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuArrowLeft, LuPrinter, LuSend } from 'react-icons/lu';
import type { ClassRoom, MarkSheet, StaffMember, Student, Subject } from '@/types/domain';
import { directoryService } from '@/services/schoolApi';
import { marksService } from '@/services/academicApi';
import { calcEvalAvg, calcSheetStats, getGradeInfo } from '@/lib/marks';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { PaperPreview } from '@/components/layout/PaperPreview';
import { Badge, Button, Card, FilterChip } from '@/components/ui/primitives';
import { MarkBox } from '@/components/ui/inputsAcademic';

export function MarkSheetsPage() {
  const { t } = useTranslation();
  const { school, showToast } = useAppStore();
  const [sheets, setSheets] = useState<MarkSheet[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [printOpen, setPrintOpen] = useState(false);

  const load = () => {
    void Promise.all([
      marksService.listSheets(),
      directoryService.listClasses(),
      directoryService.listSubjects(),
      directoryService.listStaff(),
      directoryService.listStudents(),
    ]).then(([ms, c, s, st, stu]) => {
      setSheets(ms);
      setClasses(c);
      setSubjects(s);
      setStaff(st);
      setStudents(stu);
    });
  };

  useEffect(load, []);

  const selected = sheets.find((s) => s.id === selectedId) ?? null;
  const classStudents = useMemo(
    () => (selected ? students.filter((st) => st.classId === selected.classId) : []),
    [selected, students]
  );
  const detailStats = useMemo(
    () => (selected ? calcSheetStats(selected, classStudents, school.passMark, school.minExamMark) : null),
    [selected, classStudents, school.passMark, school.minExamMark]
  );

  const filtered = sheets.filter((s) => statusFilter === 'all' || s.status === statusFilter);
  const getClassName = (id: string) => classes.find((c) => c.id === id)?.name ?? id;
  const getSubjName = (id: string) => subjects.find((s) => s.id === id)?.name ?? id;
  const getTeacherName = (id: string) => staff.find((s) => s.id === id)?.fullName ?? id;

  const forwardToPrincipal = async (sheet: MarkSheet) => {
    await marksService.updateSheetStatus(sheet.id, 'Sent to Principal');
    showToast('Mark sheet forwarded to Principal.');
    load();
  };

  if (selected && detailStats) {
    return (
      <AppShell title="Mark sheet detail">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--mut)] hover:text-[var(--ink)] cursor-pointer"
            >
              <LuArrowLeft size={15} /> Back to mark sheets
            </button>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" icon={<LuPrinter size={14} />} onClick={() => setPrintOpen(true)}>
                {t('common.printPreview')}
              </Button>
              {selected.status !== 'Sent to Principal' && (
                <Button size="sm" icon={<LuSend size={14} />} onClick={() => void forwardToPrincipal(selected)}>
                  Send to Principal
                </Button>
              )}
            </div>
          </div>

          <Card className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-[var(--ink)]">
                  {getClassName(selected.classId)} · {getSubjName(selected.subjectId)} (EVA {selected.evaluation})
                </h2>
                <div className="text-xs text-[var(--mut)]">
                  Teacher: {getTeacherName(selected.teacherId)} · Term {selected.term}
                </div>
              </div>
              <Badge tone={selected.status === 'Sent to Principal' ? 'primary' : 'amber'}>{selected.status}</Badge>
            </div>
            <div className="text-xs text-[var(--mut)] pt-2 border-t border-[var(--line)]">
              <span className="font-bold text-[var(--ink)]">Registered: {detailStats.registered}</span> · Present: {detailStats.present}
              {detailStats.absentCount > 0
                ? ` · Absent: ${detailStats.absentCount} (${detailStats.absentNames.join(', ')})`
                : ' (all students sat the exam)'}
              {' · '}Class avg: <span className="font-bold text-[var(--ink)]">{detailStats.classAvg}/20</span>
              {' · '}Pass rate: <span className="font-bold text-[var(--p)]">{detailStats.passRate}%</span>
            </div>
          </Card>

          {/* VP/Principal view SHOWS Average and Pass/Fail columns */}
          <Card className="p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#f4f7f6] border-b border-[var(--line)] text-[11px] font-bold uppercase tracking-wider text-[var(--mut)]">
                    <th className="py-3 px-4">#</th>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-3 text-center">CA /20</th>
                    <th className="py-3 px-3 text-center">Exam /20</th>
                    <th className="py-3 px-3 text-center">Average /20</th>
                    <th className="py-3 px-3 text-center">Grade</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {classStudents.map((st, idx) => {
                    const row = selected.entries.find((e) => e.studentId === st.id);
                    const avg = row
                      ? calcEvalAvg(row.ca, row.exam, row.examAbsent, school.caWeight, school.examWeight)
                      : null;
                    const g = avg !== null ? getGradeInfo(avg) : null;
                    const passed = avg !== null && avg >= school.passMark && (row?.exam ?? 0) >= school.minExamMark;
                    return (
                      <tr key={st.id} className="border-b border-[var(--line)] last:border-b-0 text-sm">
                        <td className="py-2.5 px-4 text-xs text-[var(--mut)]">{idx + 1}</td>
                        <td className="py-2.5 px-4 font-semibold">{st.fullName}</td>
                        <td className="py-2 px-3"><div className="flex justify-center"><MarkBox value={row?.ca ?? null} readOnly /></div></td>
                        <td className="py-2 px-3"><div className="flex justify-center"><MarkBox value={row?.exam ?? null} absent={row?.examAbsent} readOnly /></div></td>
                        <td className="py-2.5 px-3 text-center font-extrabold tabular-nums">
                          {row?.examAbsent ? 'ABS' : avg !== null ? avg.toFixed(2) : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold">{g?.letter ?? '—'}</td>
                        <td className="py-2.5 px-4">
                          {row?.examAbsent ? (
                            <Badge tone="rose">Exam absent</Badge>
                          ) : avg !== null ? (
                            <Badge tone={passed ? 'primary' : 'rose'}>{passed ? 'Pass' : 'Fail'}</Badge>
                          ) : (
                            <Badge tone="neutral">Pending</Badge>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <PaperPreview
            open={printOpen}
            onClose={() => setPrintOpen(false)}
            title={`Mark Sheet — ${getClassName(selected.classId)} · ${getSubjName(selected.subjectId)}`}
            subtitle={`Evaluation ${selected.evaluation} · Teacher: ${getTeacherName(selected.teacherId)} · Class Avg: ${detailStats.classAvg}/20 · Pass rate: ${detailStats.passRate}%`}
          >
            <table className="w-full text-xs border-collapse border border-[#ccc]">
              <thead>
                <tr className="bg-[#eef3f1]">
                  <th className="border border-[#ccc] p-2 text-left">#</th>
                  <th className="border border-[#ccc] p-2 text-left">Student Name</th>
                  <th className="border border-[#ccc] p-2 text-center">CA /20</th>
                  <th className="border border-[#ccc] p-2 text-center">Exam /20</th>
                  <th className="border border-[#ccc] p-2 text-center">Avg /20</th>
                  <th className="border border-[#ccc] p-2 text-center">Remark</th>
                </tr>
              </thead>
              <tbody>
                {classStudents.map((st, idx) => {
                  const row = selected.entries.find((e) => e.studentId === st.id);
                  const avg = row ? calcEvalAvg(row.ca, row.exam, row.examAbsent, school.caWeight, school.examWeight) : null;
                  const g = avg !== null ? getGradeInfo(avg) : null;
                  return (
                    <tr key={st.id}>
                      <td className="border border-[#ccc] p-1.5">{idx + 1}</td>
                      <td className="border border-[#ccc] p-1.5 font-semibold">{st.fullName}</td>
                      <td className="border border-[#ccc] p-1.5 text-center">{row?.ca ?? '—'}</td>
                      <td className="border border-[#ccc] p-1.5 text-center">{row?.examAbsent ? 'ABS' : row?.exam ?? '—'}</td>
                      <td className="border border-[#ccc] p-1.5 text-center font-bold">{avg !== null ? avg.toFixed(2) : '—'}</td>
                      <td className="border border-[#ccc] p-1.5 text-center">{row?.examAbsent ? 'Absent' : g?.remark ?? '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </PaperPreview>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell title={t('nav.markSheets')}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-1.5">
          {['all', 'Sent to Principal', 'Sent to VP', 'Draft'].map((st) => (
            <FilterChip key={st} active={statusFilter === st} onClick={() => setStatusFilter(st)}>
              {st === 'all' ? `All (${sheets.length})` : st}
            </FilterChip>
          ))}
        </div>

        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#f4f7f6] border-b border-[var(--line)] text-[11px] font-bold uppercase tracking-wider text-[var(--mut)]">
                  <th className="py-3 px-4">Class & Subject</th>
                  <th className="py-3 px-4">Eval</th>
                  <th className="py-3 px-4">Teacher</th>
                  <th className="py-3 px-4 text-center">Class Avg</th>
                  <th className="py-3 px-4 text-center">Pass Rate</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((ms) => {
                  const cs = students.filter((s) => s.classId === ms.classId);
                  const st = calcSheetStats(ms, cs, school.passMark, school.minExamMark);
                  return (
                    <tr
                      key={ms.id}
                      onClick={() => setSelectedId(ms.id)}
                      className="border-b border-[var(--line)] last:border-b-0 hover:bg-[var(--bg)]/60 cursor-pointer text-sm"
                    >
                      <td className="py-3 px-4">
                        <div className="font-bold text-[var(--ink)]">{getSubjName(ms.subjectId)}</div>
                        <div className="text-[11px] text-[var(--mut)]">{getClassName(ms.classId)}</div>
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold">EVA {ms.evaluation}</td>
                      <td className="py-3 px-4 text-xs">{getTeacherName(ms.teacherId)}</td>
                      <td className="py-3 px-4 text-center font-bold tabular-nums">{st.classAvg}/20</td>
                      <td className="py-3 px-4 text-center font-bold text-[var(--p)] tabular-nums">{st.passRate}%</td>
                      <td className="py-3 px-4">
                        <Badge tone={ms.status === 'Sent to Principal' ? 'primary' : ms.status === 'Sent to VP' ? 'blue' : 'amber'}>
                          {ms.status}
                        </Badge>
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
