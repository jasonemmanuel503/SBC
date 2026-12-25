import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import gsap from 'gsap';
import { LuArrowRight, LuBookOpen, LuCheck, LuSparkles, LuTrash2 } from 'react-icons/lu';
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
  const GENERATION_STAGES = useMemo(
    () => [
      { threshold: 0, text: 'Analyzing Cameroon CBA competency…' },
      { threshold: 18, text: 'Structuring 45-minute lesson stages…' },
      { threshold: 40, text: 'Drafting chalkboard & learner activities…' },
      { threshold: 62, text: 'Translating bilingual EN/FR key terms…' },
      { threshold: 82, text: 'Writing assessment & homework items…' },
      { threshold: 99, text: 'Finalizing lesson plan…' },
    ],
    []
  );

  const secondaryClasses = useMemo(
    () => classes.filter((c) => c.section === 'secondary'),
    [classes]
  );

  const { language, showToast } = useAppStore();
  // Primary and Nursery remain supported in backend/types for future activation.
  const section: 'secondary' = 'secondary';
  const [classId, setClassId] = useState(secondaryClasses[0]?.id || classes[0]?.id || 'cls-f4s');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || 'sub-csc');
  const [topic, setTopic] = useState('');
  const [durationPeriods, setDurationPeriods] = useState(2);
  const [planLang, setPlanLang] = useState<'en' | 'fr'>(language);
  const [competencyFocus, setCompetencyFocus] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stageIndex, setStageIndex] = useState(0);
  const [error, setError] = useState('');
  const [activePlan, setActivePlan] = useState<StoredLessonPlan | null>(null);
  const [savedPlans, setSavedPlans] = useState<StoredLessonPlan[]>([]);

  const genCardRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const ringOuterRef = useRef<HTMLDivElement | null>(null);
  const iconRef = useRef<HTMLDivElement | null>(null);
  const barFillRef = useRef<HTMLDivElement | null>(null);
  const statusTextRef = useRef<HTMLDivElement | null>(null);
  const planCardRef = useRef<HTMLDivElement | null>(null);
  const progressObjRef = useRef({ value: 0 });
  const progressTweenRef = useRef<gsap.core.Tween | null>(null);
  const finishTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  // GSAP orbital ring + smooth progress bar ramp while generating.
  useEffect(() => {
    if (!loading) return;
    const ctx = gsap.context(() => {
      if (ringRef.current) {
        gsap.to(ringRef.current, {
          rotation: 360,
          duration: 3.2,
          ease: 'none',
          repeat: -1,
        });
      }
      if (ringOuterRef.current) {
        gsap.fromTo(
          ringOuterRef.current,
          { scale: 0.92, opacity: 0.55 },
          { scale: 1.22, opacity: 0, duration: 1.8, ease: 'power2.out', repeat: -1 }
        );
      }
      if (iconRef.current) {
        gsap.to(iconRef.current, {
          scale: 1.08,
          duration: 0.9,
          yoyo: true,
          repeat: -1,
          ease: 'sine.inOut',
        });
      }

      progressObjRef.current.value = 0;
      setProgress(0);
      setStageIndex(0);
      if (barFillRef.current) {
        gsap.set(barFillRef.current, { scaleX: 0, transformOrigin: 'left center' });
      }

      progressTweenRef.current = gsap.to(progressObjRef.current, {
        value: 96,
        duration: 14,
        ease: 'power2.out',
        onUpdate: () => {
          const val = Math.round(progressObjRef.current.value);
          setProgress(val);
          if (barFillRef.current) {
            barFillRef.current.style.transform = `scaleX(${Math.min(1, progressObjRef.current.value / 100)})`;
          }
          let nextStage = 0;
          for (let i = GENERATION_STAGES.length - 1; i >= 0; i--) {
            if (val >= GENERATION_STAGES[i].threshold) {
              nextStage = i;
              break;
            }
          }
          setStageIndex((prev) => (prev === nextStage ? prev : nextStage));
        },
      });
    }, genCardRef);

    return () => {
      progressTweenRef.current?.kill();
      progressTweenRef.current = null;
      ctx.revert();
    };
  }, [loading, GENERATION_STAGES]);

  // Google AI Studio–style cross-fade + vertical slide when status phrase switches.
  useEffect(() => {
    if (!loading || !statusTextRef.current) return;
    const tween = gsap.fromTo(
      statusTextRef.current,
      { y: 8, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.35, ease: 'power2.out' }
    );
    return () => {
      tween.kill();
    };
  }, [stageIndex, loading]);

  // Clean reveal animation when a lesson plan finishes generating or is opened.
  useEffect(() => {
    if (!activePlan || !planCardRef.current) return;
    const tween = gsap.fromTo(
      planCardRef.current,
      { y: 14, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.45, ease: 'power2.out' }
    );
    return () => {
      tween.kill();
    };
  }, [activePlan?.id]);

  useEffect(() => {
    return () => {
      if (finishTimerRef.current) clearTimeout(finishTimerRef.current);
      progressTweenRef.current?.kill();
    };
  }, []);

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!topic.trim()) {
      setError('Enter the lesson topic first.');
      return;
    }
    const pool = secondaryClasses.length > 0 ? secondaryClasses : classes;
    const clsName = pool.find((c) => c.id === classId)?.name || 'Form 4 Science';
    const subName = subjects.find((s) => s.id === subjectId)?.name || 'Computer Science';

    setFinishing(false);
    setLoading(true);
    let succeeded = false;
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
      succeeded = true;

      // Tween smoothly to 100% before revealing the completed plan.
      progressTweenRef.current?.kill();
      setFinishing(true);
      setStageIndex(GENERATION_STAGES.length - 1);
      await new Promise<void>((resolve) => {
        gsap.to(progressObjRef.current, {
          value: 100,
          duration: 0.48,
          ease: 'power2.out',
          onUpdate: () => {
            setProgress(Math.round(progressObjRef.current.value));
            if (barFillRef.current) {
              barFillRef.current.style.transform = `scaleX(${Math.min(1, progressObjRef.current.value / 100)})`;
            }
          },
          onComplete: () => resolve(),
        });
      });

      setActivePlan(record);
      loadSaved();
      showToast('CBA lesson plan generated and saved offline on this device.');
    } catch {
      setError('Network error reaching the lesson prep service.');
    } finally {
      if (succeeded) {
        finishTimerRef.current = setTimeout(() => {
          setLoading(false);
          setFinishing(false);
        }, 280);
      } else {
        setLoading(false);
        setFinishing(false);
      }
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
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <OptionPicker
              label="Class (Secondary)"
              value={classId}
              onChange={setClassId}
              options={(secondaryClasses.length > 0 ? secondaryClasses : classes).map((c) => ({
                value: c.id,
                label: c.name,
              }))}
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
              {loading ? `Generating (${progress}%)…` : 'Generate CBA Lesson Plan'}
            </Button>
          </div>
        </form>
      </Card>

      {loading && (
        <div
          ref={genCardRef}
          className="rounded-[16px] border border-[var(--line)] bg-white p-5 sm:p-6 shadow-sm flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="relative w-12 h-12 flex items-center justify-center shrink-0">
                <div
                  ref={ringOuterRef}
                  className="absolute inset-0 rounded-full border-2 border-[var(--p)]/30"
                />
                <div
                  ref={ringRef}
                  className="absolute inset-0 rounded-full border-2 border-transparent border-t-[var(--p)] border-r-[var(--p)]/45"
                />
                <div
                  ref={iconRef}
                  className="w-8 h-8 rounded-full bg-[var(--tint)] text-[var(--p)] flex items-center justify-center"
                >
                  {finishing ? <LuCheck size={16} /> : <LuSparkles size={16} />}
                </div>
              </div>

              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wide text-[var(--p)]">
                  {finishing ? 'Plan complete' : 'Preparing your lesson'}
                </div>
                <div
                  ref={statusTextRef}
                  className="text-sm font-extrabold text-[var(--ink)] truncate"
                >
                  {GENERATION_STAGES[stageIndex]?.text}
                </div>
              </div>
            </div>

            <div className="text-2xl font-extrabold text-[var(--p)] tabular-nums shrink-0">
              {progress}%
            </div>
          </div>

          <div className="h-2.5 w-full rounded-full bg-[var(--tint)] overflow-hidden">
            <div
              ref={barFillRef}
              className="h-full w-full rounded-full bg-[var(--p)]"
              style={{ transform: `scaleX(${progress / 100})`, transformOrigin: 'left center' }}
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {GENERATION_STAGES.slice(0, -1).map((st, idx) => {
              const done = idx < stageIndex || finishing;
              const current = idx === stageIndex && !finishing;
              return (
                <span
                  key={st.threshold}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition-colors ${
                    done
                      ? 'bg-[var(--tint)] text-[var(--p)]'
                      : current
                      ? 'bg-[var(--p)] text-white'
                      : 'bg-[var(--bg)] text-[var(--mut)]'
                  }`}
                >
                  {done ? '✓ ' : ''}
                  {st.text.replace('…', '')}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {activePlan && !loading && (
        <div ref={planCardRef}>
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
        </div>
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
