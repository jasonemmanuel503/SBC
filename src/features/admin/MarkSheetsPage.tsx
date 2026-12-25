import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuArrowLeft, LuHistory, LuLock, LuPrinter, LuSend } from 'react-icons/lu';
import type { ClassRoom, MarkSheet, StaffMember, Student, Subject } from '@/types/domain';
import { directoryService } from '@/services/schoolApi';
import { marksService } from '@/services/academicApi';
import { calcEvalAvg, calcSheetStats, getGradeInfo } from '@/lib/marks';
import { subscribeSchoolEvents } from '@/lib/realtimeBus';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { PaperPreview } from '@/components/layout/PaperPreview';
import { Badge, Button, Card, FilterChip } from '@/components/ui/primitives';
import { ConfirmOverlay } from '@/components/ui/Overlay';
import { MarkBox } from '@/components/ui/inputsAcademic';

export function MarkSheetsPage() {
  const { t } = useTranslation();
  const { school, session, showToast } = useAppStore();
  const [sheets, setSheets] = useState<MarkSheet[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [printOpen, setPrintOpen] = useState(false);
  const [publishConfirm, setPublishConfirm] = useState<{ mode: 'eval' | 'term' } | null>(null);

  const isPrincipalOnly = session?.activeRole === 'principal';
  const publishRoles = school.policy?.reportPublishRoles ?? ['principal', 'vp'];
  const canPublish =
    session?.activeRole === 'platform' ||
    (session?.activeRole ? publishRoles.includes(session.activeRole as 'principal' | 'vp') : false);

  const load = () => {
    void Promise.all([
      marksService.listSheets(),
      directoryService.listClasses(),
      directoryService.listSubjects(),
      directoryService.listStaff(),
      directoryService.listStudents(),
    ]).then(([ms, c, s, st, stu]) => {
      // Principal sees ONLY forwarded/published sheets
      setSheets(
        isPrincipalOnly
          ? ms.filter((m) => m.status === 'Sent to Principal' || m.status === 'Locked')
          : ms
      );
      setClasses(c);
      setSubjects(s);
      setStaff(st);
      setStudents(stu);
    });
  };

  useEffect(() => {
    load();
    return subscribeSchoolEvents(school.id, (evt) => {
      if (
        evt.kind === 'mark_sheet_sent' ||
        evt.kind === 'mark_sheet_forwarded' ||
        evt.kind === 'results_published'
      ) {
        load();
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [school.id, isPrincipalOnly]);

  const selected = sheets.find((s) => s.id === selectedId) ?? null;
  const classStudents = useMemo(
    () =>
      selected
        ? students
            .filter((st) => st.classId === selected.classId)
            .sort((a, b) => a.fullName.localeCompare(b.fullName))
        : [],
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
    await marksService.forwardSheetToPrincipal(sheet.id, session?.fullName ?? 'Vice Principal');
    showToast(`Frozen snapshot v${sheet.version ?? 1} forwarded to Principal.`);
    load();
  };

  const handlePublish = async (mode: 'eval' | 'term') => {
    if (!selected || !session) return;
    try {
      const count = await marksService.publishResults({
        classId: selected.classId,
        evaluation: mode === 'eval' ? selected.evaluation : undefined,
        term: mode === 'term' ? selected.term : undefined,
        actorRole: session.activeRole,
        actorName: session.fullName,
        allowedRoles: publishRoles,
      });
      showToast(
        count > 0
          ? `Published ${count} sheet(s) to parents (${mode === 'eval' ? `EVA ${selected.evaluation}` : `Term ${selected.term}`}).`
          : 'No forwarded sheets ready to publish for this selection.'
      );
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to publish results.');
    }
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
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" icon={<LuPrinter size={14} />} onClick={() => setPrintOpen(true)}>
                {t('common.printPreview')}
              </Button>
              {!isPrincipalOnly && selected.status === 'Sent to VP' && (
                <Button size="sm" icon={<LuSend size={14} />} onClick={() => void forwardToPrincipal(selected)}>
                  Send to Principal
                </Button>
              )}
              {canPublish && (selected.status === 'Sent to Principal' || selected.status === 'Locked') && (
                <>
                  <Button
                    size="sm"
                    variant="soft"
                    icon={<LuLock size={14} />}
                    onClick={() => setPublishConfirm({ mode: 'eval' })}
                  >
                    Publish EVA {selected.evaluation}
                  </Button>
                  <Button
                    size="sm"
                    icon={<LuLock size={14} />}
                    onClick={() => setPublishConfirm({ mode: 'term' })}
                  >
                    Publish Term {selected.term}
                  </Button>
                </>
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
                  {selected.publishedAt ? ` · Published by ${selected.publishedBy ?? 'Admin'}` : ''}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {(selected.version ?? 0) > 0 && (
                  <Badge tone="blue">
                    <span className="inline-flex items-center gap-1">
                      <LuHistory size={11} /> v{selected.version}
                    </span>
                  </Badge>
                )}
                <Badge
                  tone={
                    selected.status === 'Locked'
                      ? 'primary'
                      : selected.status === 'Sent to Principal'
                      ? 'blue'
                      : 'amber'
                  }
                >
                  {selected.status === 'Locked' ? 'Published' : selected.status}
                </Badge>
              </div>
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
            orientation="landscape"
            title={`Mark Sheet — ${getClassName(selected.classId)} · ${getSubjName(selected.subjectId)}`}
            subtitle={`Evaluation ${selected.evaluation} · Teacher: ${getTeacherName(selected.teacherId)} · Registered: ${detailStats.registered}, Present: ${detailStats.present}, Absent: ${detailStats.absentCount} · Class Avg: ${detailStats.classAvg}/20 · Pass rate: ${detailStats.passRate}%`}
            signatureLeft={`Teacher: ${getTeacherName(selected.teacherId)}`}
            signatureRight="Vice Principal / Principal"
          >
            <table className="w-full text-xs border-collapse border border-black">
              <thead>
                <tr className="bg-[#eef3f1]">
                  <th className="border border-black p-2 text-left">#</th>
                  <th className="border border-black p-2 text-left">Student Name</th>
                  <th className="border border-black p-2 text-center">CA /20</th>
                  <th className="border border-black p-2 text-center">Exam /20</th>
                  <th className="border border-black p-2 text-center">Avg /20</th>
                  <th className="border border-black p-2 text-center">Grade</th>
                  <th className="border border-black p-2 text-center">Remark</th>
                </tr>
              </thead>
              <tbody>
                {classStudents.map((st, idx) => {
                  const row = selected.entries.find((e) => e.studentId === st.id);
                  const avg = row ? calcEvalAvg(row.ca, row.exam, row.examAbsent, school.caWeight, school.examWeight) : null;
                  const g = avg !== null ? getGradeInfo(avg) : null;
                  return (
                    <tr key={st.id}>
                      <td className="border border-black p-1.5">{idx + 1}</td>
                      <td className="border border-black p-1.5 font-semibold">{st.fullName}</td>
                      <td className="border border-black p-1.5 text-center">{row?.ca ?? '—'}</td>
                      <td className="border border-black p-1.5 text-center">{row?.examAbsent ? 'ABS' : row?.exam ?? '—'}</td>
                      <td className="border border-black p-1.5 text-center font-bold">{avg !== null ? avg.toFixed(2) : '—'}</td>
                      <td className="border border-black p-1.5 text-center">{g?.letter ?? '—'}</td>
                      <td className="border border-black p-1.5 text-center">{row?.examAbsent ? 'Absent' : g?.remark ?? '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </PaperPreview>

          <ConfirmOverlay
            open={Boolean(publishConfirm)}
            title={
              publishConfirm?.mode === 'term'
                ? `Publish Term ${selected.term} results to parents?`
                : `Publish EVA ${selected.evaluation} results to parents?`
            }
            message="Once published, forwarded mark sheets for this class become visible to parents and locked against further edits."
            confirmLabel="Publish results"
            onClose={() => setPublishConfirm(null)}
            onConfirm={() => {
              if (!publishConfirm) return;
              void handlePublish(publishConfirm.mode);
            }}
          />
        </div>
      </AppShell>
    );
  }

  const filterChips = isPrincipalOnly
    ? ['all', 'Sent to Principal', 'Locked']
    : ['all', 'Sent to VP', 'Sent to Principal', 'Locked', 'Draft'];

  return (
    <AppShell title={t('nav.markSheets')}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {filterChips.map((st) => (
              <FilterChip key={st} active={statusFilter === st} onClick={() => setStatusFilter(st)}>
                {st === 'all' ? `All (${sheets.length})` : st === 'Locked' ? 'Published' : st}
              </FilterChip>
            ))}
          </div>
          {isPrincipalOnly && (
            <Badge tone="blue">Showing forwarded sheets only</Badge>
          )}
        </div>

        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#f4f7f6] border-b border-[var(--line)] text-[11px] font-bold uppercase tracking-wider text-[var(--mut)]">
                  <th className="py-3 px-4">Class & Subject</th>
                  <th className="py-3 px-4">Eval / Ver</th>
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
                      <td className="py-3 px-4 text-xs font-semibold">
                        EVA {ms.evaluation}
                        {(ms.version ?? 0) > 0 && <span className="ml-1.5 text-[var(--blu)]">v{ms.version}</span>}
                      </td>
                      <td className="py-3 px-4 text-xs">{getTeacherName(ms.teacherId)}</td>
                      <td className="py-3 px-4 text-center font-bold tabular-nums">{st.classAvg}/20</td>
                      <td className="py-3 px-4 text-center font-bold text-[var(--p)] tabular-nums">{st.passRate}%</td>
                      <td className="py-3 px-4">
                        <Badge tone={ms.status === 'Locked' ? 'primary' : ms.status === 'Sent to Principal' ? 'blue' : 'amber'}>
                          {ms.status === 'Locked' ? 'Published' : ms.status}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-xs text-[var(--mut)]">
                      No mark sheets match this filter yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
