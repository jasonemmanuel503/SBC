import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LuArrowLeft, LuCheck, LuGraduationCap, LuHouse, LuPlus } from 'react-icons/lu';
import { offlineDb, queueSyncMutation, type PrimaryNurseryRecord } from '@/lib/offlineDb';
import { useAppStore } from '@/store/useAppStore';
import { Badge, Button, Card, FilterChip } from '@/components/ui/primitives';
import { Field, TextArea, TextInput } from '@/components/ui/forms';

const LEVELS: Record<'primary' | 'nursery', string[]> = {
  primary: ['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6'],
  nursery: ['Pre-Nursery', 'Nursery 1', 'Nursery 2'],
};

const COMPETENCIES: Record<'primary' | 'nursery', string[]> = {
  primary: ['English Language', 'French Language', 'Mathematics', 'Science & Tech', 'Social Studies', 'Citizenship'],
  nursery: ['Language & Story', 'Numbers & Play', 'Motor Skills', 'Drawing & Arts', 'Social Habits', 'Hygiene'],
};

const RATINGS: Array<PrimaryNurseryRecord['competencies'][string]> = [
  'Excellent',
  'Acquired',
  'Nearly acquired',
  'Not acquired',
];

const SEED_PUPILS: Record<'primary' | 'nursery', string[]> = {
  primary: ['Nfor Chloe', 'Mbarga Lucas', 'Abubakar Aisha'],
  nursery: ['Tchinda Mia', 'Enow Noah'],
};

export function PrimaryNurseryPage({ section }: { section: 'primary' | 'nursery' }) {
  const navigate = useNavigate();
  const { school, showToast } = useAppStore();
  const [className, setClassName] = useState(LEVELS[section][0]);
  const [term, setTerm] = useState<1 | 2 | 3>(1);
  const [records, setRecords] = useState<PrimaryNurseryRecord[]>([]);
  const [newPupil, setNewPupil] = useState('');

  const sectionHeader =
    section === 'primary' ? school.policy?.primaryHeader : school.policy?.nurseryHeader;

  const loadRecords = async () => {
    const existing = await offlineDb.primaryNurseryRecords
      .where('section')
      .equals(section)
      .toArray()
      .catch(() => []);
    if (existing.length === 0) {
      const seeded: PrimaryNurseryRecord[] = SEED_PUPILS[section].map((name, idx) => ({
        id: `${section}-${idx + 1}`,
        section,
        className: LEVELS[section][0],
        pupilName: name,
        term: 1,
        competencies: Object.fromEntries(
          COMPETENCIES[section].map((c, i) => [c, RATINGS[(i + idx) % 3]])
        ),
        observation: section === 'nursery' ? 'Participates happily in group songs and games.' : 'Steady classroom progress.',
        updatedAt: new Date().toISOString(),
      }));
      for (const r of seeded) {
        await offlineDb.primaryNurseryRecords.put(r).catch(() => {});
      }
      setRecords(seeded);
      return;
    }
    setRecords(existing);
  };

  useEffect(() => {
    setClassName(LEVELS[section][0]);
    void loadRecords();
  }, [section]);

  const visibleRecords = records.filter((r) => r.className === className && r.term === term);

  const updateRating = async (record: PrimaryNurseryRecord, comp: string, rating: PrimaryNurseryRecord['competencies'][string]) => {
    const updated: PrimaryNurseryRecord = {
      ...record,
      competencies: { ...record.competencies, [comp]: rating },
      updatedAt: new Date().toISOString(),
    };
    setRecords((prev) => prev.map((r) => (r.id === record.id ? updated : r)));
    await offlineDb.primaryNurseryRecords.put(updated).catch(() => {});
    await queueSyncMutation(`${section}_record`, updated.id, 'upsert', updated);
  };

  const updateObservation = async (record: PrimaryNurseryRecord, observation: string) => {
    const updated: PrimaryNurseryRecord = {
      ...record,
      observation,
      updatedAt: new Date().toISOString(),
    };
    setRecords((prev) => prev.map((r) => (r.id === record.id ? updated : r)));
    await offlineDb.primaryNurseryRecords.put(updated).catch(() => {});
    await queueSyncMutation(`${section}_record`, updated.id, 'upsert', updated);
  };

  const addPupil = async () => {
    if (!newPupil.trim()) return;
    const item: PrimaryNurseryRecord = {
      id: `${section}-${Date.now()}`,
      section,
      className,
      pupilName: newPupil.trim(),
      term,
      competencies: Object.fromEntries(COMPETENCIES[section].map((c) => [c, 'Acquired'])),
      observation: '',
      updatedAt: new Date().toISOString(),
    };
    await offlineDb.primaryNurseryRecords.put(item).catch(() => {});
    await queueSyncMutation(`${section}_record`, item.id, 'upsert', item);
    setRecords((prev) => [...prev, item]);
    setNewPupil('');
    showToast(`Added ${item.pupilName} to ${className}.`);
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-6 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[12px] bg-[var(--p)] text-white flex items-center justify-center">
              <LuGraduationCap size={20} />
            </div>
            <div>
              <h1 className="text-xl font-extrabold capitalize">{section} Section Workspace</h1>
              <p className="text-xs text-[var(--mut)]">
                Competency-based evaluation & observation cards · placeholder header editable in School Settings.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" icon={<LuArrowLeft size={14} />} onClick={() => navigate('/sections')}>
              All sections
            </Button>
            <Button size="sm" icon={<LuHouse size={14} />} onClick={() => navigate('/login?entry=admin&section=secondary')}>
              Admin sign in
            </Button>
          </div>
        </div>

        {/* Section Bilingual Header Preview */}
        <Card className="bg-white">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[11px] leading-relaxed">
            <div className="text-center border-r-0 md:border-r border-[var(--line)] md:pr-4">
              <div className="font-bold">{school.header.enCountry}</div>
              <div>{school.header.enMotto}</div>
              <div className="font-bold text-[var(--p)] mt-1">
                {sectionHeader?.enDelegation || 'DELEGATION OF BASIC EDUCATION'}
              </div>
              <div className="font-extrabold">
                {sectionHeader?.enSchoolName || school.header.enSchoolName}
              </div>
            </div>
            <div className="text-center md:pl-4">
              <div className="font-bold">{school.header.frCountry}</div>
              <div>{school.header.frMotto}</div>
              <div className="font-bold text-[var(--p)] mt-1">
                {sectionHeader?.frDelegation || 'DÉLÉGATION DE L’ÉDUCATION DE BASE'}
              </div>
              <div className="font-extrabold">
                {sectionHeader?.frSchoolName || school.header.frSchoolName}
              </div>
            </div>
          </div>
        </Card>

        {/* Class & Term filters + Quick add pupil */}
        <Card className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {LEVELS[section].map((lv) => (
                <FilterChip key={lv} active={className === lv} onClick={() => setClassName(lv)}>
                  {lv}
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

          <div className="flex flex-wrap items-end gap-2 pt-3 border-t border-[var(--line)]">
            <div className="flex-1 min-w-[220px]">
              <Field label={`Add pupil to ${className}`}>
                <TextInput
                  value={newPupil}
                  onChange={(e) => setNewPupil(e.target.value)}
                  placeholder="Full name"
                />
              </Field>
            </div>
            <Button icon={<LuPlus size={14} />} onClick={() => void addPupil()}>
              Add pupil
            </Button>
          </div>
        </Card>

        {/* Competency cards */}
        {visibleRecords.length === 0 ? (
          <Card className="text-center py-8 text-xs text-[var(--mut)]">
            No competency records saved for {className} (Term {term}) yet. Add a pupil above to start.
          </Card>
        ) : (
          <div className="flex flex-col gap-3">
            {visibleRecords.map((rec) => (
              <Card key={rec.id} className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-extrabold">{rec.pupilName}</div>
                    <div className="text-[11px] text-[var(--mut)]">{rec.className} · Term {rec.term}</div>
                  </div>
                  <Badge tone="primary"><LuCheck size={12} className="inline mr-1" /> Saved offline</Badge>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {COMPETENCIES[section].map((comp) => (
                    <div key={comp} className="rounded-[10px] border border-[var(--line)] p-2.5 bg-[var(--bg)]">
                      <div className="text-[11px] font-bold mb-1.5">{comp}</div>
                      <div className="flex flex-wrap gap-1">
                        {RATINGS.map((rt) => (
                          <button
                            key={rt}
                            type="button"
                            onClick={() => void updateRating(rec, comp, rt)}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border cursor-pointer ${
                              rec.competencies[comp] === rt
                                ? 'bg-[var(--p)] text-white border-[var(--p)]'
                                : 'bg-white text-[var(--mut)] border-[var(--line)]'
                            }`}
                          >
                            {rt}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <Field label="Teacher observation">
                  <TextArea
                    rows={2}
                    value={rec.observation}
                    onChange={(e) => void updateObservation(rec, e.target.value)}
                    placeholder="Comment on growth, participation, and next steps…"
                  />
                </Field>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
