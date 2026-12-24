import { useEffect, useState, type FormEvent } from 'react';
import { LuArrowRight, LuBookOpen, LuSparkles, LuTrash2 } from 'react-icons/lu';
import type { ClassRoom, Subject } from '@/types/domain';
import { apiFetch } from '@/lib/apiClient';
import { offlineDb, type StoredLessonPlan } from '@/lib/offlineDb';
import { useAppStore } from '@/store/useAppStore';
import { Badge, Button, Card } from '@/components/ui/primitives';
import { OptionPicker } from '@/components/ui/Overlay';
import { Field, TextArea, TextInput } from '@/components/ui/forms';

export function AiLessonPrepPanel({
  classes,
  subjects,
  onUseInLog,
}: {
  classes: ClassRoom[];
  subjects: Subject[];
  onUseInLog: (payload: {
    classId: string;
    subjectId: string;
    title: string;
    objectives: string;
    covered: Array<{ id: string; subtitle: string; notes: string }>;
  }) => void;
}) {
  const { language, showToast } = useAppStore();
  const [section, setSection] = useState<'secondary' | 'primary' | 'nursery'>('secondary');
  const [classId, setClassId] = useState(classes[0]?.id || 'cls-f4s');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || 'sub-csc');
  const [topic, setTopic] = useState('');
  const [durationPeriods, setDurationPeriods] = useState(2);
  const [planLang, setPlanLang] = useState<'en' | 'fr'>(language);
  const [competencyFocus, setCompetencyFocus] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activePlan, setActivePlan] = useState<StoredLessonPlan | null>(null);
  const [savedPlans, setSavedPlans] = useState<StoredLessonPlan[]>([]);

  const loadSaved = () => {
    void offlineDb.lessonPlans
      .orderBy('createdAt')
      .reverse()
      .limit(15)
      .toArray()
      .then(setSavedPlans)
      .catch(() => setSavedPlans([]));
  };

  useEffect(loadSaved, []);

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!topic.trim()) {
      setError('Enter the lesson topic first.');
      return;
    }
    const clsName = classes.find((c) => c.id === classId)?.name || 'Form 4 Science';
    const subName = subjects.find((s) => s.id === subjectId)?.name || 'Computer Science';

    setLoading(true);
    try {
      const res = await apiFetch('/api/ai/lesson-prep', {
        method: 'POST',
        body: JSON.stringify({
          section,
          className: clsName,
          subject: subName,
          topic: topic.trim(),
          durationPeriods,
          language: planLang,
          competencyFocus: competencyFocus.trim() || undefined,
          notes: notes.trim() || undefined,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        plan?: StoredLessonPlan['plan'];
        error?: string;
      } | null;

      if (!res.ok || !json?.plan) {
        setError(json?.error || `Could not generate lesson plan (HTTP ${res.status}).`);
        return;
      }

      const record: StoredLessonPlan = {
        id: `lp-${Date.now()}`,
        section,
        className: clsName,
        subject: subName,
        topic: topic.trim(),
        language: planLang,
        durationPeriods,
        plan: json.plan,
        createdAt: new Date().toISOString(),
      };
      await offlineDb.lessonPlans.put(record);
      setActivePlan(record);
      loadSaved();
      showToast('CBA lesson plan generated and saved offline on this device.');
    } catch {
      setError('Network error reaching the lesson prep service.');
    } finally {
      setLoading(false);
    }
  };

  const applyToLogForm = (record: StoredLessonPlan) => {
    const matchedClass = classes.find((c) => c.name === record.className)?.id || classId;
    const matchedSub = subjects.find((s) => s.name === record.subject)?.id || subjectId;
    onUseInLog({
      classId: matchedClass,
      subjectId: matchedSub,
      title: record.plan.title,
      objectives: record.plan.objectives.map((o) => `• ${o}`).join('\n'),
      covered: record.plan.stages.map((st, idx) => ({
        id: `ai-${Date.now()}-${idx}`,
        subtitle: `${st.phase} (${st.durationMinutes} min)`,
        notes: `Teacher: ${st.teacherActivity}\nLearners: ${st.learnerActivity}`,
      })),
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <div className="flex items-center gap-2 mb-3">
          <div className="w-9 h-9 rounded-[10px] bg-[var(--tint)] text-[var(--p)] flex items-center justify-center">
            <LuSparkles size={18} />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[var(--ink)]">CBA / APC Lesson Preparation</h2>
            <p className="text-xs text-[var(--mut)]">Generate bilingual Cameroon curriculum lesson plans and cache them offline.</p>
          </div>
        </div>

        <form onSubmit={handleGenerate} className="flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <OptionPicker
              label="Section"
              value={section}
              onChange={(v) => setSection(v as 'secondary' | 'primary' | 'nursery')}
              options={[
                { value: 'secondary', label: 'Secondary' },
                { value: 'primary', label: 'Primary' },
                { value: 'nursery', label: 'Nursery' },
              ]}
            />
            <OptionPicker
              label="Class"
              value={classId}
              onChange={setClassId}
              options={classes.map((c) => ({ value: c.id, label: c.name }))}
            />
            <OptionPicker
              label="Subject"
              value={subjectId}
              onChange={setSubjectId}
              options={subjects.map((s) => ({ value: s.id, label: s.name, badge: s.abbr }))}
            />
            <OptionPicker
              label="Language"
              value={planLang}
              onChange={(v) => setPlanLang(v as 'en' | 'fr')}
              options={[
                { value: 'en', label: 'English' },
                { value: 'fr', label: 'Français' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px] gap-3">
            <Field label="Lesson topic">
              <TextInput
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Binary Addition & Logic Gates"
              />
            </Field>
            <Field label="Periods (1P = 45m)">
              <TextInput
                type="number"
                min={1}
                max={6}
                value={durationPeriods}
                onChange={(e) => setDurationPeriods(Math.max(1, Math.min(6, Number(e.target.value) || 1)))}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Competency focus (optional)">
              <TextInput
                value={competencyFocus}
                onChange={(e) => setCompetencyFocus(e.target.value)}
                placeholder="e.g. Solve real-world digital representation tasks"
              />
            </Field>
            <Field label="Classroom notes (optional)">
              <TextArea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Chalkboard only, 35 learners, mixed ability…"
              />
            </Field>
          </div>

          {error && (
            <div className="rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-xs font-semibold text-[#b91c1c]">
              {error}
            </div>
          )}

          <div className="flex justify-end">
            <Button type="submit" disabled={loading} icon={<LuSparkles size={15} />}>
              {loading ? 'Generating plan…' : 'Generate CBA Lesson Plan'}
            </Button>
          </div>
        </form>
      </Card>

      {activePlan && (
        <Card className="flex flex-col gap-3">
          <div className="flex flex-wrap items-start justify-between gap-2 pb-2 border-b border-[var(--line)]">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-extrabold text-[var(--ink)]">{activePlan.plan.title}</h3>
                <Badge tone="primary">{activePlan.language.toUpperCase()}</Badge>
                <Badge tone="neutral">{activePlan.durationPeriods}P · {activePlan.durationPeriods * 45} min</Badge>
              </div>
              <p className="text-xs text-[var(--mut)] mt-0.5">
                {activePlan.className} · {activePlan.subject} · {activePlan.plan.competencyTargeted}
              </p>
            </div>
            <Button size="sm" icon={<LuArrowRight size={14} />} onClick={() => applyToLogForm(activePlan)}>
              Use in lesson log
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="rounded-[12px] bg-[var(--bg)] p-3">
              <div className="font-extrabold text-[var(--ink)] mb-1.5">Objectives</div>
              <ul className="list-disc pl-4 space-y-1">
                {activePlan.plan.objectives.map((obj, idx) => (
                  <li key={idx}>{obj}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-[12px] bg-[var(--bg)] p-3">
              <div className="font-extrabold text-[var(--ink)] mb-1.5">Materials</div>
              <ul className="list-disc pl-4 space-y-1">
                {activePlan.plan.materials.map((m, idx) => (
                  <li key={idx}>{m}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="text-xs font-extrabold text-[var(--ink)]">Lesson stages</div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#f4f7f6] border-b border-[var(--line)] text-[10px] font-bold uppercase text-[var(--mut)]">
                    <th className="py-2 px-3">Phase</th>
                    <th className="py-2 px-2 text-center">Min</th>
                    <th className="py-2 px-3">Teacher Activity</th>
                    <th className="py-2 px-3">Learner Activity</th>
                  </tr>
                </thead>
                <tbody>
                  {activePlan.plan.stages.map((st, idx) => (
                    <tr key={idx} className="border-b border-[var(--line)] last:border-b-0">
                      <td className="py-2 px-3 font-bold whitespace-nowrap">{st.phase}</td>
                      <td className="py-2 px-2 text-center tabular-nums">{st.durationMinutes}</td>
                      <td className="py-2 px-3">{st.teacherActivity}</td>
                      <td className="py-2 px-3">{st.learnerActivity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="rounded-[12px] border border-[var(--line)] p-3">
              <div className="font-extrabold mb-1.5">Assessment questions</div>
              <ol className="list-decimal pl-4 space-y-1">
                {activePlan.plan.assessmentQuestions.map((q, idx) => (
                  <li key={idx}>{q}</li>
                ))}
              </ol>
            </div>
            <div className="rounded-[12px] border border-[var(--line)] p-3">
              <div className="font-extrabold mb-1.5">Homework & Bilingual Terms</div>
              <p className="mb-2">{activePlan.plan.homework}</p>
              <div className="flex flex-wrap gap-1.5">
                {activePlan.plan.bilingualKeyTerms.map((term, idx) => (
                  <span key={idx} className="px-2 py-0.5 rounded-full bg-[var(--tint)] text-[var(--p)] text-[10px] font-semibold">
                    {term.en} / {term.fr}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </Card>
      )}

      {savedPlans.length > 0 && (
        <Card className="flex flex-col gap-2">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[var(--ink)]">
            <LuBookOpen size={16} /> Saved offline lesson plans ({savedPlans.length})
          </div>
          <div className="divide-y divide-[var(--line)]">
            {savedPlans.map((lp) => (
              <div key={lp.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold text-[var(--ink)]">{lp.plan.title}</div>
                  <div className="text-[var(--mut)]">{lp.className} · {lp.subject} · {lp.durationPeriods}P · {lp.language.toUpperCase()}</div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant="secondary" onClick={() => setActivePlan(lp)}>Open</Button>
                  <Button
                    size="sm"
                    variant="danger"
                    icon={<LuTrash2 size={12} />}
                    onClick={() => {
                      void offlineDb.lessonPlans.delete(lp.id).then(loadSaved);
                      if (activePlan?.id === lp.id) setActivePlan(null);
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
