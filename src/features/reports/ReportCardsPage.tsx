import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  LuArrowLeft,
  LuChevronLeft,
  LuChevronRight,
  LuDownload,
  LuEye,
  LuPrinter,
  LuTriangleAlert,
} from 'react-icons/lu';
import type {
  ClassRoom,
  CompiledReportCard,
  MarkSheet,
  ReportCardCustomization,
  ReportClassBatch,
  ReportWorkflowStatus,
  StaffMember,
  Subject,
} from '@/types/domain';
import { directoryService } from '@/services/schoolApi';
import { marksService, reportCardService } from '@/services/academicApi';
import { DEFAULT_REPORT_CUSTOMIZATION } from '@/lib/reportTemplates';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { ReportCardSheet } from '@/features/reports/ReportCardSheet';
import { Badge, Button, Card, FilterChip } from '@/components/ui/primitives';
import { Overlay } from '@/components/ui/Overlay';
import { Field, TextArea } from '@/components/ui/forms';

const WORKFLOW_STEPS: ReportWorkflowStatus[] = [
  'Generated',
  'Reviewed by administration',
  'With class master',
  'Approved',
  'Printed',
];

export function ReportCardsPage() {
  const { t } = useTranslation();
  const { school, showToast } = useAppStore();
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [sheets, setSheets] = useState<MarkSheet[]>([]);
  const [batches, setBatches] = useState<ReportClassBatch[]>([]);
  const [customization, setCustomization] = useState<ReportCardCustomization>(DEFAULT_REPORT_CUSTOMIZATION);

  const [classId, setClassId] = useState('cls-f4a');
  const [term, setTerm] = useState<1 | 2 | 3>(1);
  const [cards, setCards] = useState<CompiledReportCard[]>([]);
  const [viewingIdx, setViewingIdx] = useState<number | null>(null);
  const [zoomMode, setZoomMode] = useState<'fit' | '100'>('fit');
  const [missingModalOpen, setMissingModalOpen] = useState(false);

  const [cmObs, setCmObs] = useState('');
  const [prObs, setPrObs] = useState('');

  const loadMeta = () => {
    void Promise.all([
      directoryService.listClasses(),
      directoryService.listSubjects(),
      directoryService.listStaff(),
      marksService.listSheets(),
      reportCardService.listBatches(),
      reportCardService.getCustomization(),
    ]).then(([c, s, st, ms, bt, cu]) => {
      setClasses(c);
      setSubjects(s);
      setStaff(st);
      setSheets(ms);
      setBatches(bt);
      setCustomization(cu);
    });
  };

  useEffect(loadMeta, []);

  useEffect(() => {
    void reportCardService.compileClass(classId, term).then(setCards);
  }, [classId, term, sheets, batches]);

  const cls = classes.find((c) => c.id === classId);
  const eval1 = (term - 1) * 2 + 1;
  const eval2 = eval1 + 1;

  const checklist = useMemo(() => {
    if (!cls) return [];
    return Object.keys(cls.subjectCoefs).map((subId) => {
      const sub = subjects.find((s) => s.id === subId);
      const s1 = sheets.find((m) => m.classId === cls.id && m.subjectId === subId && m.evaluation === eval1);
      const s2 = sheets.find((m) => m.classId === cls.id && m.subjectId === subId && m.evaluation === eval2);
      const tName = staff.find((st) => st.subjectIds.includes(subId) && st.roles.includes('teacher'))?.fullName ?? 'Staff';
      return {
        subjectId: subId,
        subjectName: sub?.name ?? subId,
        abbr: sub?.abbr ?? '',
        coef: cls.subjectCoefs[subId],
        teacherName: tName,
        e1Status: s1?.status ?? 'Missing',
        e2Status: s2?.status ?? 'Missing',
      };
    });
  }, [cls, subjects, sheets, staff, eval1, eval2]);

  const missingItems = checklist.filter((item) => item.e1Status === 'Missing' || item.e2Status === 'Missing');
  const currentBatch = batches.find((b) => b.classId === classId && b.term === term);
  const batchStatus: ReportWorkflowStatus = currentBatch?.status ?? 'Not generated';

  const handleGenerate = async () => {
    if (missingItems.length > 0) {
      setMissingModalOpen(true);
      return;
    }
    await reportCardService.setBatchStatus(classId, term, 'Generated');
    loadMeta();
    showToast(`Report cards generated for ${cls?.name} (Term ${term}).`);
  };

  const handleSimulateAndGenerate = async () => {
    await marksService.simulateMissingForClass(classId, term);
    await reportCardService.setBatchStatus(classId, term, 'Generated');
    setMissingModalOpen(false);
    loadMeta();
    showToast(`Simulated missing sheets and generated ${cls?.name} report cards.`);
  };

  const advanceWorkflow = async (next: ReportWorkflowStatus) => {
    await reportCardService.setBatchStatus(classId, term, next);
    loadMeta();
    showToast(`Status updated to: ${next}`);
  };

  const openCard = (idx: number) => {
    setViewingIdx(idx);
    const c = cards[idx];
    setCmObs(c?.classMasterObservation ?? '');
    setPrObs(c?.principalObservation ?? '');
  };

  const saveObs = async () => {
    if (viewingIdx === null || !cards[viewingIdx]) return;
    const c = cards[viewingIdx];
    await reportCardService.saveObservation(c.studentId, term, cmObs, prObs);
    setCards((prev) =>
      prev.map((item, i) =>
        i === viewingIdx ? { ...item, classMasterObservation: cmObs, principalObservation: prObs } : item
      )
    );
    showToast('Observations saved to report card.');
  };

  // Full A4 Report Card Viewer
  if (viewingIdx !== null && cards[viewingIdx]) {
    const activeCard = cards[viewingIdx];
    const scale = zoomMode === 'fit' ? 0.85 : 1;

    return (
      <AppShell title={`${activeCard.studentName} — Report Card`}>
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2 no-print">
            <button
              type="button"
              onClick={() => setViewingIdx(null)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--mut)] hover:text-[var(--ink)] cursor-pointer"
            >
              <LuArrowLeft size={15} /> Back to {cls?.name} list
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-[10px] border border-[var(--line)] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setZoomMode('fit')}
                  className={`h-9 px-3 text-xs font-semibold cursor-pointer ${zoomMode === 'fit' ? 'bg-[var(--p)] text-white' : 'bg-white text-[var(--mut)]'}`}
                >
                  {t('reports.fitWidth')}
                </button>
                <button
                  type="button"
                  onClick={() => setZoomMode('100')}
                  className={`h-9 px-3 text-xs font-semibold cursor-pointer ${zoomMode === '100' ? 'bg-[var(--p)] text-white' : 'bg-white text-[var(--mut)]'}`}
                >
                  {t('reports.zoom100')}
                </button>
              </div>
              <Button
                variant="secondary"
                size="sm"
                icon={<LuChevronLeft size={14} />}
                disabled={viewingIdx === 0}
                onClick={() => openCard(viewingIdx - 1)}
              >
                {t('common.previous')}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<LuChevronRight size={14} />}
                disabled={viewingIdx >= cards.length - 1}
                onClick={() => openCard(viewingIdx + 1)}
              >
                {t('common.next')}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<LuDownload size={14} />}
                onClick={() => showToast('Server-side PDF download is delivered in Phase 5B.')}
              >
                PDF
              </Button>
              <Button size="sm" icon={<LuPrinter size={14} />} onClick={() => window.print()}>
                {t('common.print')}
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-4 items-start">
            <div className="overflow-auto pb-4 flex justify-center">
              <div
                className="rxs print-only-root"
                style={{ width: 794 * scale, height: 1123 * scale }}
              >
                <div className="rxi" style={{ transform: `scale(${scale})` }}>
                  <ReportCardSheet
                    card={{
                      ...activeCard,
                      classMasterObservation: cmObs,
                      principalObservation: prObs,
                    }}
                    school={school}
                    customization={customization}
                  />
                </div>
              </div>
            </div>

            <Card className="flex flex-col gap-3 no-print sticky top-[76px]">
              <div className="text-sm font-extrabold text-[var(--ink)]">Observations</div>
              <Field label="Class master's observation">
                <TextArea rows={3} value={cmObs} onChange={(e) => setCmObs(e.target.value)} placeholder="Write encouraging feedback…" />
              </Field>
              <Field label="Principal's observation">
                <TextArea rows={3} value={prObs} onChange={(e) => setPrObs(e.target.value)} placeholder="Official term remark…" />
              </Field>
              <Button onClick={saveObs}>Save observations</Button>
            </Card>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell title={t('nav.reportCards')}>
      <div className="flex flex-col gap-4">
        {/* Class & Term chips */}
        <Card className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {classes.slice(3, 5).concat(classes.filter((c) => c.id !== 'cls-f4a' && c.id !== 'cls-f4s')).map((c) => (
                <FilterChip key={c.id} active={classId === c.id} onClick={() => setClassId(c.id)}>
                  {c.name}
                </FilterChip>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              {([1, 2, 3] as const).map((tm) => (
                <FilterChip key={tm} active={term === tm} onClick={() => setTerm(tm)}>
                  Term {tm}
                </FilterChip>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--line)]">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={batchStatus === 'Not generated' ? 'amber' : 'primary'}>{batchStatus}</Badge>
              <span className="text-xs text-[var(--mut)]">
                {checklist.length - missingItems.length} / {checklist.length} subjects ready
              </span>
            </div>
            <Button onClick={handleGenerate}>{t('reports.generateCards')}</Button>
          </div>

          {/* Workflow stepper */}
          {batchStatus !== 'Not generated' && (
            <div className="flex flex-wrap gap-1.5 pt-2">
              {WORKFLOW_STEPS.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => void advanceWorkflow(st)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold border cursor-pointer ${
                    batchStatus === st
                      ? 'bg-[var(--p)] text-white border-[var(--p)]'
                      : 'bg-white text-[var(--mut)] border-[var(--line)] hover:border-[var(--p)]/50'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          )}
        </Card>

        {/* Compile checklist */}
        <Card className="p-0 overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--line)] flex items-center justify-between">
            <span className="text-sm font-extrabold text-[var(--ink)]">
              Source mark sheets checklist — {cls?.name} (Term {term})
            </span>
            {missingItems.length > 0 && <Badge tone="rose">{missingItems.length} missing</Badge>}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#f4f7f6] border-b border-[var(--line)] uppercase tracking-wider text-[10px] font-bold text-[var(--mut)]">
                  <th className="py-2.5 px-4">Subject</th>
                  <th className="py-2.5 px-3 text-center">Coef</th>
                  <th className="py-2.5 px-4">Teacher</th>
                  <th className="py-2.5 px-3">EVA {eval1}</th>
                  <th className="py-2.5 px-3">EVA {eval2}</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {checklist.map((item) => {
                  const hasMissing = item.e1Status === 'Missing' || item.e2Status === 'Missing';
                  return (
                    <tr key={item.subjectId} className="border-b border-[var(--line)] last:border-b-0">
                      <td className="py-2.5 px-4 font-bold text-[var(--ink)]">{item.subjectName}</td>
                      <td className="py-2.5 px-3 text-center tabular-nums">{item.coef}</td>
                      <td className="py-2.5 px-4 text-[var(--mut)]">{item.teacherName}</td>
                      <td className="py-2.5 px-3">
                        <Badge tone={item.e1Status === 'Missing' ? 'rose' : 'primary'}>{item.e1Status}</Badge>
                      </td>
                      <td className="py-2.5 px-3">
                        <Badge tone={item.e2Status === 'Missing' ? 'rose' : 'primary'}>{item.e2Status}</Badge>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {hasMissing && (
                          <Button
                            size="sm"
                            variant="soft"
                            onClick={() => showToast(`WhatsApp reminder queued for ${item.teacherName}.`)}
                          >
                            {t('reports.remindTeacher')}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Compiled Students List */}
        <Card className="p-0 overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--line)] text-sm font-extrabold text-[var(--ink)]">
            Compiled student report cards ({cards.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#f4f7f6] border-b border-[var(--line)] text-[11px] font-bold uppercase tracking-wider text-[var(--mut)]">
                  <th className="py-2.5 px-4">Student</th>
                  <th className="py-2.5 px-4">Matricule</th>
                  <th className="py-2.5 px-3 text-center">Term Avg</th>
                  <th className="py-2.5 px-3 text-center">Grade</th>
                  <th className="py-2.5 px-3 text-center">Combined Rank</th>
                  <th className="py-2.5 px-4 text-right">View</th>
                </tr>
              </thead>
              <tbody>
                {cards.map((c, idx) => (
                  <tr key={c.id} className="border-b border-[var(--line)] last:border-b-0">
                    <td className="py-2.5 px-4 font-bold text-[var(--ink)]">{c.studentName}</td>
                    <td className="py-2.5 px-4 text-xs font-mono text-[var(--mut)]">{c.studentMatricule}</td>
                    <td className={`py-2.5 px-3 text-center font-extrabold tabular-nums ${c.termAvg < 10 ? 'text-[var(--rose)]' : ''}`}>
                      {c.termAvg.toFixed(2)}/20
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold">{c.overallGrade}</td>
                    <td className="py-2.5 px-3 text-center font-semibold tabular-nums">
                      {c.combinedRank} / {c.combinedTotal}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <Button size="sm" variant="secondary" icon={<LuEye size={13} />} onClick={() => openCard(idx)}>
                        Open card
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Missing sheets overlay */}
      <Overlay
        open={missingModalOpen}
        onClose={() => setMissingModalOpen(false)}
        title={t('reports.missingSheetsTitle')}
        maxWidth="max-w-md"
      >
        <div className="flex flex-col gap-3">
          <div className="rounded-[12px] bg-[var(--ambt)]/60 border border-[#fde68a] p-3 flex items-start gap-2.5 text-xs text-[var(--amb)]">
            <LuTriangleAlert size={16} className="shrink-0 mt-0.5" />
            <span>The following teacher sheets are missing for {cls?.name} (Term {term}):</span>
          </div>
          <div className="flex flex-col gap-1.5">
            {missingItems.map((m) => (
              <div key={m.subjectId} className="px-3 py-2 rounded-[10px] border border-[var(--line)] text-xs flex justify-between">
                <span className="font-bold">{m.subjectName}</span>
                <span className="text-[var(--rose)] font-semibold">{m.teacherName}</span>
              </div>
            ))}
          </div>
          <div className="flex flex-col sm:flex-row justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setMissingModalOpen(false)}>Close</Button>
            <Button onClick={handleSimulateAndGenerate}>{t('reports.simulateAndGenerate')}</Button>
          </div>
        </div>
      </Overlay>
    </AppShell>
  );
}
