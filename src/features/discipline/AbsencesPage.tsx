import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuChevronDown, LuChevronUp, LuClock, LuPlus, LuPrinter, LuUserX } from 'react-icons/lu';
import type { AbsenceEntry, ClassRoom, LateArrival, Student } from '@/types/domain';
import { directoryService } from '@/services/schoolApi';
import { attendanceService } from '@/services/academicApi';
import { formatDateShort, periodsToHours, todayIso } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { PaperPreview } from '@/components/layout/PaperPreview';
import { Badge, Button, Card, KpiCard, SegmentedTabs } from '@/components/ui/primitives';
import { OptionPicker, Overlay } from '@/components/ui/Overlay';
import { Field, TextInput } from '@/components/ui/forms';

export function AbsencesPage() {
  const { t } = useTranslation();
  const { showToast } = useAppStore();
  const [tab, setTab] = useState<'absences' | 'late'>('absences');
  const [absences, setAbsences] = useState<AbsenceEntry[]>([]);
  const [lateArrivals, setLateArrivals] = useState<LateArrival[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [expandedStudent, setExpandedStudent] = useState<string | null>('stu-f4a-1');
  const [printOpen, setPrintOpen] = useState(false);

  // Log late modal
  const [lateOpen, setLateOpen] = useState(false);
  const [lateStudentId, setLateStudentId] = useState('stu-f4a-1');
  const [lateDate, setLateDate] = useState(todayIso());
  const [lateMinutes, setLateMinutes] = useState('15');
  const [lateReason, setLateReason] = useState('');

  const load = () => {
    void Promise.all([
      attendanceService.listAbsences(),
      attendanceService.listLateArrivals(),
      directoryService.listStudents(),
      directoryService.listClasses(),
    ]).then(([ab, lt, st, cl]) => {
      setAbsences(ab);
      setLateArrivals(lt);
      setStudents(st);
      setClasses(cl);
    });
  };

  useEffect(load, []);

  const totalPeriods = absences.reduce((s, a) => s + a.periodsCount, 0);
  const justifiedPeriods = absences.filter((a) => a.justified).reduce((s, a) => s + a.periodsCount, 0);
  const totalLateMins = lateArrivals.reduce((s, l) => s + l.minutes, 0);

  // Group absences by student
  const grouped = Object.entries(
    absences.reduce<Record<string, AbsenceEntry[]>>((acc, item) => {
      (acc[item.studentId] ||= []).push(item);
      return acc;
    }, {})
  );

  const handleToggleJustify = async (id: string) => {
    await attendanceService.toggleJustify(id);
    showToast('Absence justification updated.');
    load();
  };

  const handleLogLate = async () => {
    const st = students.find((s) => s.id === lateStudentId);
    if (!st) return;
    await attendanceService.logLateArrival({
      studentId: st.id,
      classId: st.classId,
      date: lateDate,
      minutes: Number(lateMinutes) || 10,
      reason: lateReason.trim(),
    });
    setLateOpen(false);
    setLateReason('');
    showToast(`Late arrival logged for ${st.fullName}.`);
    load();
  };

  return (
    <AppShell title={t('nav.absences')}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <KpiCard icon={<LuUserX size={18} />} iconTone="rose" value={`${totalPeriods}P`} label="Total absences" sub={periodsToHours(totalPeriods)} />
          <KpiCard icon={<LuUserX size={18} />} value={`${justifiedPeriods}P`} label="Justified absences" sub={periodsToHours(justifiedPeriods)} />
          <KpiCard icon={<LuClock size={18} />} iconTone="amber" value={`${lateArrivals.length} (${totalLateMins} min)`} label="Late arrivals" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <SegmentedTabs
            value={tab}
            onChange={setTab}
            options={[
              { value: 'absences', label: `Absences (${absences.length})` },
              { value: 'late', label: `Late arrivals (${lateArrivals.length})` },
            ]}
          />
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" icon={<LuPrinter size={14} />} onClick={() => setPrintOpen(true)}>
              {t('common.printPreview')}
            </Button>
            <Button size="sm" icon={<LuPlus size={14} />} onClick={() => setLateOpen(true)}>
              Log late
            </Button>
          </div>
        </div>

        {tab === 'absences' ? (
          <div className="flex flex-col gap-3">
            {grouped.map(([stuId, entries]) => {
              const st = students.find((s) => s.id === stuId);
              const cls = classes.find((c) => c.id === st?.classId);
              const pSum = entries.reduce((s, e) => s + e.periodsCount, 0);
              const isOpen = expandedStudent === stuId;
              return (
                <Card key={stuId} className="p-0 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setExpandedStudent(isOpen ? null : stuId)}
                    className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[var(--bg)]/40"
                  >
                    <div>
                      <div className="text-sm font-extrabold text-[var(--ink)]">{st?.fullName ?? stuId}</div>
                      <div className="text-xs text-[var(--mut)]">{cls?.name} · {entries.length} session(s)</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge tone="rose">{pSum}P ({periodsToHours(pSum)})</Badge>
                      {isOpen ? <LuChevronUp size={16} /> : <LuChevronDown size={16} />}
                    </div>
                  </button>
                  {isOpen && (
                    <div className="border-t border-[var(--line)] bg-[var(--bg)]/50 px-4 py-3 flex flex-col gap-2">
                      {entries.map((entry) => (
                        <div key={entry.id} className="bg-white border border-[var(--line)] rounded-[12px] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div>
                            <div className="font-bold text-[var(--ink)]">
                              {formatDateShort(entry.date)} · {entry.periodCodes.join(', ')} ({periodsToHours(entry.periodsCount)})
                            </div>
                            {entry.reason && <div className="text-[var(--mut)]">{entry.reason}</div>}
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge tone={entry.justified ? 'primary' : 'rose'}>
                              {entry.justified ? 'Justified' : 'Unjustified'}
                            </Badge>
                            <Button
                              size="sm"
                              variant={entry.justified ? 'secondary' : 'soft'}
                              onClick={() => void handleToggleJustify(entry.id)}
                            >
                              {entry.justified ? 'Unjustify' : 'Justify'}
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        ) : (
          <Card className="p-0 overflow-hidden">
            <div className="divide-y divide-[var(--line)]">
              {lateArrivals.map((l) => {
                const st = students.find((s) => s.id === l.studentId);
                const cls = classes.find((c) => c.id === l.classId);
                return (
                  <div key={l.id} className="p-4 flex items-center justify-between gap-3 text-sm">
                    <div>
                      <div className="font-bold text-[var(--ink)]">{st?.fullName}</div>
                      <div className="text-xs text-[var(--mut)]">
                        {cls?.name} · {formatDateShort(l.date)} {l.reason ? `· ${l.reason}` : ''}
                      </div>
                    </div>
                    <Badge tone="amber">{l.minutes} min</Badge>
                  </div>
                );
              })}
            </div>
          </Card>
        )}
      </div>

      <Overlay open={lateOpen} onClose={() => setLateOpen(false)} title="Log late arrival" maxWidth="max-w-sm">
        <div className="flex flex-col gap-3">
          <OptionPicker
            label="Student"
            value={lateStudentId}
            onChange={setLateStudentId}
            searchable
            options={students.map((s) => ({
              value: s.id,
              label: s.fullName,
              sub: classes.find((c) => c.id === s.classId)?.name,
            }))}
          />
          <Field label="Date">
            <TextInput type="date" value={lateDate} onChange={(e) => setLateDate(e.target.value)} />
          </Field>
          <Field label="Minutes late">
            <TextInput type="number" min={1} value={lateMinutes} onChange={(e) => setLateMinutes(e.target.value)} />
          </Field>
          <Field label="Reason (optional)">
            <TextInput value={lateReason} onChange={(e) => setLateReason(e.target.value)} placeholder="e.g. Heavy rain" />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setLateOpen(false)}>{t('common.cancel')}</Button>
            <Button onClick={handleLogLate}>Save late arrival</Button>
          </div>
        </div>
      </Overlay>

      <PaperPreview open={printOpen} onClose={() => setPrintOpen(false)} title="Student Absences Report — December 2026">
        <table className="w-full text-xs border-collapse border border-[#ccc]">
          <thead>
            <tr className="bg-[#eef3f1]">
              <th className="border border-[#ccc] p-2 text-left">Student</th>
              <th className="border border-[#ccc] p-2 text-left">Date</th>
              <th className="border border-[#ccc] p-2 text-center">Periods / Hours</th>
              <th className="border border-[#ccc] p-2 text-center">Status</th>
            </tr>
          </thead>
          <tbody>
            {absences.map((a) => (
              <tr key={a.id}>
                <td className="border border-[#ccc] p-1.5 font-semibold">{students.find((s) => s.id === a.studentId)?.fullName}</td>
                <td className="border border-[#ccc] p-1.5">{formatDateShort(a.date)}</td>
                <td className="border border-[#ccc] p-1.5 text-center">{a.periodsCount}P ({periodsToHours(a.periodsCount)})</td>
                <td className="border border-[#ccc] p-1.5 text-center">{a.justified ? 'Justified' : 'Unjustified'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </PaperPreview>
    </AppShell>
  );
}
