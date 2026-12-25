import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { LuLock, LuPencil, LuSparkles, LuTrash2 } from 'react-icons/lu';
import type { ClassRoom, CoveredSection, LessonLog, Subject } from '@/types/domain';
import { directoryService } from '@/services/schoolApi';
import { lessonService } from '@/services/academicApi';
import { TEACHING_PERIODS } from '@/services/mock/seed';
import { formatDateShort, periodsToHours } from '@/lib/format';
import { getDoualaDateIso, isDoualaWeekday } from '@/lib/tz';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { AiLessonPrepPanel } from '@/features/teacher/AiLessonPrepPanel';
import { Badge, Button, Card, FilterChip } from '@/components/ui/primitives';
import { ConfirmOverlay, OptionPicker, Overlay } from '@/components/ui/Overlay';
import { BulletTextarea, Field, SectionNotes, TextInput } from '@/components/ui/forms';

export function TeacherLessonsPage({ initialTab = 'log' }: { initialTab?: 'log' | 'ai' }) {
  const { t } = useTranslation();
  const { session, showToast } = useAppStore();
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [lessons, setLessons] = useState<LessonLog[]>([]);

  const [tab, setTab] = useState<'log' | 'ai'>(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);
  const [classId, setClassId] = useState('cls-f4s');
  const [subjectId, setSubjectId] = useState('sub-csc');
  const [date, setDate] = useState(getDoualaDateIso());
  const [periodCodes, setPeriodCodes] = useState<string[]>(['P1', 'P2']);
  const [title, setTitle] = useState('');
  const [objectives, setObjectives] = useState('');
  const [covered, setCovered] = useState<CoveredSection[]>([
    { id: 'new-1', subtitle: '', notes: '' },
  ]);

  const [editing, setEditing] = useState<LessonLog | null>(null);
  const [editObj, setEditObj] = useState('');
  const [editCov, setEditCov] = useState<CoveredSection[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<LessonLog | null>(null);

  const teacherId = session?.userId || 'st-01';
  const currentMonth = getDoualaDateIso().slice(0, 7);

  const load = () => {
    void Promise.all([
      directoryService.listClasses(),
      directoryService.listSubjects(),
      directoryService.getStaff(teacherId),
    ]).then(([c, s, st]) => {
      setClasses(c);
      setSubjects(s);
      const effectiveId = st ? st.id : 'st-01';
      void lessonService.listLessons(effectiveId).then(setLessons);
    });
  };

  useEffect(load, [teacherId]);

  const togglePeriod = (code: string) => {
    setPeriodCodes((prev) =>
      prev.includes(code)
        ? prev.length > 1
          ? prev.filter((p) => p !== code)
          : prev
        : [...prev, code]
    );
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!isDoualaWeekday(date)) {
      showToast(t('common.weekendBlocked'));
      return;
    }
    if (!title.trim()) {
      showToast('Please enter a lesson title.');
      return;
    }
    const staff = await directoryService.getStaff(teacherId);
    await lessonService.createLesson({
      teacherId: staff ? staff.id : 'st-01',
      classId,
      subjectId,
      date,
      periodCodes,
      title: title.trim(),
      objectives: objectives.trim(),
      covered: covered.filter((c) => c.subtitle.trim() || c.notes.trim()),
    });
    setTitle('');
    setObjectives('');
    setCovered([{ id: `new-${Date.now()}`, subtitle: '', notes: '' }]);
    showToast('Lesson saved. Title, class, subject, date & periods are now locked.');
    load();
  };

  const openEdit = (l: LessonLog) => {
    setEditing(l);
    setEditObj(l.objectives);
    setEditCov(l.covered.length ? structuredClone(l.covered) : [{ id: `e-${Date.now()}`, subtitle: '', notes: '' }]);
  };

  const handleSaveEdit = async () => {
    if (!editing) return;
    await lessonService.updateLessonEditableFields(editing.id, editObj, editCov);
    setEditing(null);
    showToast('Lesson notes updated (marked edited).');
    load();
  };

  const className = (id: string) => classes.find((c) => c.id === id)?.name ?? id;
  const subj = (id: string) => subjects.find((s) => s.id === id);

  // Taught periods summed per class & month
  const monthlyClassSummary = useMemo(() => {
    const map = new Map<string, { label: string; periods: number }>();
    for (const l of lessons) {
      if (l.date.slice(0, 7) !== currentMonth) continue;
      const cls = classes.find((c) => c.id === l.classId)?.name ?? l.classId;
      const ab = subjects.find((s) => s.id === l.subjectId)?.abbr ?? l.subjectId;
      const key = `${l.classId}:${l.subjectId}`;
      const existing = map.get(key) ?? { label: `${cls} · ${ab}`, periods: 0 };
      existing.periods += l.periodCodes.length;
      map.set(key, existing);
    }
    return Array.from(map.values());
  }, [lessons, classes, subjects, currentMonth]);

  return (
    <AppShell
      title={tab === 'ai' ? t('nav.aiLessonPrep') : t('nav.lessons')}
      onBack={initialTab === 'log' && tab === 'ai' ? () => setTab('log') : undefined}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {monthlyClassSummary.length > 0 ? (
              monthlyClassSummary.map((row) => (
                <Badge key={row.label} tone="primary">
                  {row.label}: {row.periods}P ({periodsToHours(row.periods)})
                </Badge>
              ))
            ) : (
              <Badge tone="neutral">No lessons logged for {currentMonth}</Badge>
            )}
          </div>
          <div className="inline-flex rounded-[10px] border border-[var(--line)] overflow-hidden bg-white">
            <button
              type="button"
              onClick={() => setTab('log')}
              className={`h-9 px-3.5 text-xs font-bold cursor-pointer ${tab === 'log' ? 'bg-[var(--p)] text-white' : 'text-[var(--mut)]'}`}
            >
              {t('teacher.logLesson')}
            </button>
            <button
              type="button"
              onClick={() => setTab('ai')}
              className={`h-9 px-3.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${tab === 'ai' ? 'bg-[var(--p)] text-white' : 'text-[var(--mut)]'}`}
            >
              <LuSparkles size={13} /> AI Lesson Prep
            </button>
          </div>
        </div>

        {tab === 'ai' ? (
          <AiLessonPrepPanel
            classes={classes}
            subjects={subjects}
            onUseInLog={(payload) => {
              setClassId(payload.classId);
              setSubjectId(payload.subjectId);
              setTitle(payload.title);
              setObjectives(payload.objectives);
              setCovered(payload.covered);
              setTab('log');
              showToast('Lesson plan copied into your log form. Review and save.');
            }}
          />
        ) : (
        <>
        {/* Log lesson form */}
        <Card>
          <h2 className="text-base font-extrabold text-[var(--ink)] mb-4">{t('teacher.logLesson')}</h2>
          <form onSubmit={handleCreate} className="flex flex-col gap-3.5">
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
                <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </Field>
            </div>

            <Field label={`${t('common.periods')} (${periodCodes.length}P = ${periodsToHours(periodCodes.length)})`}>
              <div className="flex flex-wrap gap-1.5">
                {TEACHING_PERIODS.map((p) => (
                  <FilterChip key={p.code} active={periodCodes.includes(p.code)} onClick={() => togglePeriod(p.code)}>
                    {p.code}
                  </FilterChip>
                ))}
              </div>
            </Field>

            <Field label="Lesson title" hint="Title, class, subject, date & periods lock permanently after saving.">
              <TextInput
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Introduction to Binary Arithmetic"
              />
            </Field>

            <Field label="Objectives">
              <BulletTextarea value={objectives} onChange={setObjectives} />
            </Field>

            <Field label="Content covered">
              <SectionNotes sections={covered} onChange={setCovered} addLabel={t('teacher.addSubtitle')} />
            </Field>

            <div className="flex justify-end">
              <Button type="submit">{t('teacher.logLesson')}</Button>
            </div>
          </form>
        </Card>

        {/* Recent lessons */}
        <div className="flex flex-col gap-3">
          <h3 className="text-sm font-extrabold text-[var(--ink)]">{t('teacher.recentLessons')}</h3>
          {lessons.map((l) => (
            <Card key={l.id} className="flex flex-col gap-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-[var(--ink)]">{l.title}</span>
                    <Badge tone={l.status === 'Sent' ? 'primary' : 'amber'}>{l.status}</Badge>
                    {l.edited && <Badge tone="neutral">edited</Badge>}
                  </div>
                  <div className="text-xs text-[var(--mut)] mt-0.5">
                    {className(l.classId)} · {subj(l.subjectId)?.name} ({subj(l.subjectId)?.abbr}) · {formatDateShort(l.date)} · {l.periodCodes.join(', ')} ({l.periodCodes.length}P)
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button variant="secondary" size="sm" icon={<LuPencil size={13} />} onClick={() => openEdit(l)}>
                    {t('common.edit')}
                  </Button>
                  {l.status === 'Saved' && (
                    <Button variant="danger" size="sm" icon={<LuTrash2 size={13} />} onClick={() => setDeleteTarget(l)}>
                      {t('common.delete')}
                    </Button>
                  )}
                </div>
              </div>
              {l.objectives && (
                <div className="text-xs text-[var(--ink)]/85 whitespace-pre-line bg-[var(--bg)] rounded-[10px] p-2.5">
                  {l.objectives}
                </div>
              )}
            </Card>
          ))}
        </div>
        </>
        )}
      </div>

      {/* Edit overlay — locked fields clearly marked */}
      <Overlay
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Edit lesson"
        subtitle={t('teacher.lockedAfterSave')}
      >
        {editing && (
          <div className="flex flex-col gap-3.5">
            <div className="rounded-[12px] border border-[var(--line)] bg-[var(--bg)] p-3 flex flex-col gap-1.5 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-[var(--ink)]">
                <LuLock size={13} className="text-[var(--mut)]" /> {editing.title}
              </div>
              <div className="text-[var(--mut)]">
                {className(editing.classId)} · {subj(editing.subjectId)?.name} · {formatDateShort(editing.date)} · {editing.periodCodes.join(', ')}
              </div>
            </div>
            <Field label="Objectives">
              <BulletTextarea value={editObj} onChange={setEditObj} />
            </Field>
            <Field label="Content covered">
              <SectionNotes sections={editCov} onChange={setEditCov} addLabel={t('teacher.addSubtitle')} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setEditing(null)}>{t('common.cancel')}</Button>
              <Button onClick={handleSaveEdit}>{t('common.save')}</Button>
            </div>
          </div>
        )}
      </Overlay>

      <ConfirmOverlay
        open={Boolean(deleteTarget)}
        title="Delete unsent lesson?"
        message="This lesson has not been sent to the administration yet and will be permanently removed."
        confirmLabel={t('common.delete')}
        danger
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          void lessonService.deleteLesson(deleteTarget.id).then(() => {
            showToast('Lesson deleted.');
            load();
          });
        }}
      />
    </AppShell>
  );
}
