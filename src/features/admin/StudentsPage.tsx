import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { LuCircleCheck, LuPlus, LuTriangleAlert } from 'react-icons/lu';
import type { ClassRoom, ParentAccount, Student } from '@/types/domain';
import { directoryService } from '@/services/schoolApi';
import { formatDateShort, normalizeCmPhone, todayIso } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Card, FilterChip, SegmentedTabs } from '@/components/ui/primitives';
import { OptionPicker, Overlay } from '@/components/ui/Overlay';
import { Field, SearchBox, TextInput } from '@/components/ui/forms';

export function StudentsPage() {
  const { t } = useTranslation();
  const { showToast } = useAppStore();
  const [tab, setTab] = useState<'students' | 'parents'>('students');
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [parents, setParents] = useState<ParentAccount[]>([]);
  const [classFilter, setClassFilter] = useState('all');
  const [query, setQuery] = useState('');

  // Registration modal
  const [regOpen, setRegOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<{ student: Student; parent: ParentAccount; isNewParent: boolean } | null>(null);
  const [managing, setManaging] = useState<Student | null>(null);
  const [editClassId, setEditClassId] = useState('');
  const [editStatus, setEditStatus] = useState<Student['status']>('Active');
  const [fullName, setFullName] = useState('');
  const [dob, setDob] = useState('2012-05-14');
  const [pob, setPob] = useState('Ngaoundéré');
  const [gender, setGender] = useState<'M' | 'F'>('F');
  const [classId, setClassId] = useState('cls-f4a');
  const [registeredOn, setRegisteredOn] = useState(todayIso());
  const [govMatricule, setGovMatricule] = useState('');
  const [previousSchool, setPreviousSchool] = useState('');
  const [previousAverage, setPreviousAverage] = useState('');
  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('+237 6 ');
  const [address, setAddress] = useState('Dang, Ngaoundéré');

  const load = () => {
    void Promise.all([
      directoryService.listClasses(),
      directoryService.listStudents(),
      directoryService.listParents(),
    ]).then(([c, s, p]) => {
      setClasses(c);
      setStudents(s);
      setParents(p);
    });
  };

  useEffect(load, []);

  const phoneMatch = useMemo(() => directoryService.findParentByPhone(parentPhone), [parentPhone, parents]);

  const filteredStudents = students.filter((st) => {
    const matchCls = classFilter === 'all' || st.classId === classFilter;
    const q = query.toLowerCase();
    const matchQ =
      !q ||
      st.fullName.toLowerCase().includes(q) ||
      st.matricule.toLowerCase().includes(q);
    return matchCls && matchQ;
  });

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !parentPhone.trim()) {
      showToast('Student name and parent phone are required.');
      return;
    }
    const res = await directoryService.registerStudent({
      fullName,
      dob,
      pob,
      gender,
      classId,
      registeredOn,
      govMatricule,
      previousSchool,
      previousAverage: previousAverage ? Number(previousAverage) : null,
      parentName: parentName.trim() || phoneMatch?.parent.fullName || 'Parent',
      parentPhone,
      address,
    });
    setConfirmation(res);
    setRegOpen(false);
    setFullName('');
    setGovMatricule('');
    setPreviousSchool('');
    setPreviousAverage('');
    setParentName('');
    setParentPhone('+237 6 ');
    load();
  };

  const parentMap = new Map(parents.map((p) => [p.id, p]));
  const classMap = new Map(classes.map((c) => [c.id, c.name]));

  return (
    <AppShell title={t('nav.students')}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SegmentedTabs
            value={tab}
            onChange={setTab}
            options={[
              { value: 'students', label: `Students (${students.length})` },
              { value: 'parents', label: `Parent accounts (${parents.length})` },
            ]}
          />
          <Button icon={<LuPlus size={16} />} onClick={() => setRegOpen(true)}>
            Register student
          </Button>
        </div>

        {tab === 'students' ? (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <SearchBox value={query} onChange={setQuery} placeholder="Search by name or matricule…" className="sm:w-80" />
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <FilterChip active={classFilter === 'all'} onClick={() => setClassFilter('all')}>All</FilterChip>
                {classes.map((c) => (
                  <FilterChip key={c.id} active={classFilter === c.id} onClick={() => setClassFilter(c.id)}>
                    {c.name}
                  </FilterChip>
                ))}
              </div>
            </div>

            <Card className="p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#f4f7f6] border-b border-[var(--line)] text-[11px] font-bold uppercase tracking-wider text-[var(--mut)]">
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">Matricule</th>
                      <th className="py-3 px-4">Class</th>
                      <th className="py-3 px-4">DOB / Place</th>
                      <th className="py-3 px-4">Parent / Guardian</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.map((st) => {
                      const pr = parentMap.get(st.parentId);
                      return (
                        <tr
                          key={st.id}
                          onClick={() => {
                            setManaging(st);
                            setEditClassId(st.classId);
                            setEditStatus(st.status);
                          }}
                          className="border-b border-[var(--line)] last:border-b-0 text-sm hover:bg-[var(--bg)]/60 cursor-pointer"
                        >
                          <td className="py-3 px-4 font-bold text-[var(--ink)]">{st.fullName}</td>
                          <td className="py-3 px-4 text-xs font-mono text-[var(--mut)]">{st.matricule}</td>
                          <td className="py-3 px-4 text-xs font-semibold">{classMap.get(st.classId)}</td>
                          <td className="py-3 px-4 text-xs text-[var(--mut)]">
                            {formatDateShort(st.dob)} · {st.pob}
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-xs font-semibold text-[var(--ink)]">{pr?.fullName}</div>
                            <div className="text-[11px] text-[var(--mut)]">{pr?.phone}</div>
                          </td>
                          <td className="py-3 px-4"><Badge tone="primary">{st.status}</Badge></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        ) : (
          <Card className="p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#f4f7f6] border-b border-[var(--line)] text-[11px] font-bold uppercase tracking-wider text-[var(--mut)]">
                    <th className="py-3 px-4">Parent</th>
                    <th className="py-3 px-4">Account ID</th>
                    <th className="py-3 px-4">Phone</th>
                    <th className="py-3 px-4">Address</th>
                    <th className="py-3 px-4">Children</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {parents.map((p) => {
                    const count = students.filter((s) => s.parentId === p.id).length;
                    return (
                      <tr key={p.id} className="border-b border-[var(--line)] last:border-b-0 text-sm">
                        <td className="py-3 px-4 font-bold text-[var(--ink)]">{p.fullName}</td>
                        <td className="py-3 px-4 text-xs font-mono text-[var(--mut)]">{p.code}</td>
                        <td className="py-3 px-4 text-xs">{p.phone}</td>
                        <td className="py-3 px-4 text-xs text-[var(--mut)]">{p.address}</td>
                        <td className="py-3 px-4 text-xs font-bold">{count}</td>
                        <td className="py-3 px-4">
                          <Badge tone={p.activated ? 'primary' : 'amber'}>{p.status}</Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>

      {/* Register Student Overlay — matching 14-student-register.png with automatic parent phone linking */}
      <Overlay
        open={regOpen}
        onClose={() => setRegOpen(false)}
        title="Register student"
        subtitle="Automatically links to an existing parent account by phone number."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleRegister} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Field label="Student full name" className="sm:col-span-2">
            <TextInput value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="e.g.Lawal Nadia" />
          </Field>
          <Field label="Date of birth">
            <TextInput type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
          </Field>
          <Field label="Place of birth">
            <TextInput value={pob} onChange={(e) => setPob(e.target.value)} placeholder="e.g. Ngaoundéré" />
          </Field>
          <OptionPicker
            label="Gender"
            value={gender}
            onChange={(v) => setGender(v as 'M' | 'F')}
            options={[{ value: 'F', label: 'Female' }, { value: 'M', label: 'Male' }]}
          />
          <OptionPicker
            label="Class"
            value={classId}
            onChange={setClassId}
            options={classes.map((c) => ({ value: c.id, label: c.name }))}
          />
          <Field label="Registered on">
            <TextInput type="date" value={registeredOn} onChange={(e) => setRegisteredOn(e.target.value)} />
          </Field>
          <Field label="Government matricule (optional)">
            <TextInput value={govMatricule} onChange={(e) => setGovMatricule(e.target.value)} placeholder="e.g. CM26-4A-129" />
          </Field>
          <Field label="Previous school">
            <TextInput value={previousSchool} onChange={(e) => setPreviousSchool(e.target.value)} placeholder="e.g. GBS Ngaoundéré" />
          </Field>
          <Field label="Previous average (/20)">
            <TextInput type="number" min={0} max={20} step="0.01" value={previousAverage} onChange={(e) => setPreviousAverage(e.target.value)} placeholder="e.g. 13.50" />
          </Field>

          <div className="sm:col-span-2 border-t border-[var(--line)] pt-3 mt-1 text-xs font-extrabold uppercase tracking-wider text-[var(--mut)]">
            Parent / Guardian linking
          </div>

          <Field
            label="Parent contact (+237)"
            className="sm:col-span-2"
            hint={
              phoneMatch ? (
                <div className="mt-1 rounded-[10px] border border-[var(--tint2)] bg-[var(--tint)] px-3 py-2 text-[var(--p)] flex flex-col gap-0.5">
                  <span className="font-bold">
                    Existing parent found: {phoneMatch.parent.fullName} ({phoneMatch.childCount} child{phoneMatch.childCount === 1 ? '' : 'ren'})
                  </span>
                  {parentName.trim() && parentName.trim().toLowerCase() !== phoneMatch.parent.fullName.toLowerCase() && (
                    <span className="inline-flex items-center gap-1 text-[var(--amb)] font-semibold">
                      <LuTriangleAlert size={12} /> Typed name differs from existing record ({phoneMatch.parent.fullName}).
                    </span>
                  )}
                </div>
              ) : parentPhone.replace(/\D/g, '').length >= 9 ? (
                <div className="mt-1 rounded-[10px] border border-[#fde68a] bg-[var(--ambt)] px-3 py-2 text-[var(--amb)] font-semibold">
                  New parent account will be created (Invitation pending).
                </div>
              ) : (
                'Try +237 6 75 88 99 00 to preview existing parent detection.'
              )
            }
          >
            <TextInput
              value={parentPhone}
              onChange={(e) => setParentPhone(e.target.value)}
              onBlur={() => setParentPhone(normalizeCmPhone(parentPhone) || parentPhone)}
              placeholder="+237 6 XX XX XX XX"
            />
          </Field>

          <Field label="Parent full name">
            <TextInput
              value={parentName}
              onChange={(e) => setParentName(e.target.value)}
              placeholder={phoneMatch ? phoneMatch.parent.fullName : 'e.g. Mme. Lawan Fatima'}
            />
          </Field>
          <Field label="Address (locality)">
            <TextInput value={address} onChange={(e) => setAddress(e.target.value)} placeholder="e.g. Dang, Ngaoundéré" />
          </Field>

          <div className="sm:col-span-2 flex justify-end gap-2 pt-3 border-t border-[var(--line)]">
            <Button variant="secondary" onClick={() => setRegOpen(false)}>{t('common.cancel')}</Button>
            <Button type="submit">Register student</Button>
          </div>
        </form>
      </Overlay>

      {/* Confirmation card */}
      <Overlay
        open={Boolean(confirmation)}
        onClose={() => setConfirmation(null)}
        title="Student registered"
        maxWidth="max-w-sm"
      >
        {confirmation && (
          <div className="flex flex-col items-center text-center gap-3">
            <div className="w-12 h-12 rounded-full bg-[var(--tint)] text-[var(--p)] flex items-center justify-center">
              <LuCircleCheck size={26} />
            </div>
            <div className="text-lg font-extrabold text-[var(--ink)]">{confirmation.student.fullName}</div>
            <div className="font-mono text-sm font-bold px-3 py-1 rounded-full bg-[var(--tint)] text-[var(--p)]">
              {confirmation.student.matricule}
            </div>
            <div className="text-xs text-[var(--mut)] leading-relaxed">
              {confirmation.isNewParent
                ? `Created new parent account ${confirmation.parent.code} (${confirmation.parent.phone}) with status Invitation pending.`
                : `Automatically linked to existing parent ${confirmation.parent.fullName} (${confirmation.parent.code}).`}
            </div>
            <Button fullWidth onClick={() => setConfirmation(null)}>Done</Button>
          </div>
        )}
      </Overlay>
      {/* Manage student (class transfer / deactivate) */}
      <Overlay
        open={Boolean(managing)}
        onClose={() => setManaging(null)}
        title={managing?.fullName}
        subtitle={managing?.matricule}
        maxWidth="max-w-sm"
      >
        {managing && (
          <div className="flex flex-col gap-3">
            <OptionPicker
              label="Assigned class"
              value={editClassId}
              onChange={setEditClassId}
              options={classes.map((c) => ({ value: c.id, label: c.name }))}
            />
            <OptionPicker
              label="Enrollment status"
              value={editStatus}
              onChange={(v) => setEditStatus(v as Student['status'])}
              options={[
                { value: 'Active', label: 'Active' },
                { value: 'Transferred', label: 'Transferred' },
                { value: 'Graduated', label: 'Graduated' },
              ]}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setManaging(null)}>{t('common.cancel')}</Button>
              <Button
                onClick={async () => {
                  await directoryService.updateStudent(managing.id, {
                    classId: editClassId,
                    status: editStatus,
                  });
                  setManaging(null);
                  load();
                  showToast('Student record updated.');
                }}
              >
                Save changes
              </Button>
            </div>
          </div>
        )}
      </Overlay>
    </AppShell>
  );
}
