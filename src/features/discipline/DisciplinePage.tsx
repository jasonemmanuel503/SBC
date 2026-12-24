import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuPlus } from 'react-icons/lu';
import type { ClassRoom, DisciplineRemark, Student } from '@/types/domain';
import { directoryService } from '@/services/schoolApi';
import { attendanceService } from '@/services/academicApi';
import { formatDateShort, todayIso } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Card } from '@/components/ui/primitives';
import { OptionPicker, Overlay } from '@/components/ui/Overlay';
import { Field, TextArea } from '@/components/ui/forms';

export function DisciplinePage() {
  const { t } = useTranslation();
  const { session, showToast } = useAppStore();
  const [remarks, setRemarks] = useState<DisciplineRemark[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [open, setOpen] = useState(false);
  const [studentId, setStudentId] = useState('stu-f4a-1');
  const [category, setCategory] = useState<DisciplineRemark['category']>('Warning');
  const [note, setNote] = useState('');

  const load = () => {
    void Promise.all([
      attendanceService.listDiscipline(),
      directoryService.listStudents(),
      directoryService.listClasses(),
    ]).then(([r, s, c]) => {
      setRemarks(r);
      setStudents(s);
      setClasses(c);
    });
  };

  useEffect(load, []);

  const handleSave = async () => {
    const st = students.find((s) => s.id === studentId);
    if (!st || !note.trim()) return;
    await attendanceService.addDisciplineRemark({
      studentId: st.id,
      classId: st.classId,
      date: todayIso(),
      category,
      note: note.trim(),
      recordedBy: session?.fullName ?? 'Discipline Master',
    });
    setOpen(false);
    setNote('');
    showToast('Discipline remark recorded.');
    load();
  };

  return (
    <AppShell title={t('nav.discipline')}>
      <div className="flex flex-col gap-4">
        <div className="flex justify-end">
          <Button icon={<LuPlus size={15} />} onClick={() => setOpen(true)}>Add remark</Button>
        </div>

        <div className="flex flex-col gap-3">
          {remarks.map((r) => {
            const st = students.find((s) => s.id === r.studentId);
            const cls = classes.find((c) => c.id === r.classId);
            const tone = r.category === 'Merit' ? 'primary' : r.category === 'Warning' ? 'rose' : 'amber';
            return (
              <Card key={r.id} className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-[var(--ink)]">{st?.fullName}</span>
                    <Badge tone="neutral">{cls?.name}</Badge>
                    <Badge tone={tone}>{r.category}</Badge>
                  </div>
                  <span className="text-xs text-[var(--mut)]">{formatDateShort(r.date)}</span>
                </div>
                <p className="text-sm text-[var(--ink)]/90">{r.note}</p>
                <div className="text-[11px] text-[var(--mut)]">Recorded by {r.recordedBy}</div>
              </Card>
            );
          })}
        </div>
      </div>

      <Overlay open={open} onClose={() => setOpen(false)} title="Record discipline remark" maxWidth="max-w-md">
        <div className="flex flex-col gap-3">
          <OptionPicker
            label="Student"
            value={studentId}
            onChange={setStudentId}
            searchable
            options={students.map((s) => ({
              value: s.id,
              label: s.fullName,
              sub: classes.find((c) => c.id === s.classId)?.name,
            }))}
          />
          <OptionPicker
            label="Category"
            value={category}
            onChange={(v) => setCategory(v as DisciplineRemark['category'])}
            options={[
              { value: 'Warning', label: 'Warning' },
              { value: 'Merit', label: 'Merit' },
              { value: 'Conduct', label: 'Conduct note' },
              { value: 'Parent call', label: 'Parent call' },
            ]}
          />
          <Field label="Note">
            <TextArea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Describe the observation clearly…" />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>{t('common.cancel')}</Button>
            <Button onClick={handleSave}>Save remark</Button>
          </div>
        </div>
      </Overlay>
    </AppShell>
  );
}
