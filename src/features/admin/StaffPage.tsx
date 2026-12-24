import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuFileText, LuKeyRound, LuPlus, LuUpload } from 'react-icons/lu';
import type { RoleKey, StaffDocument, StaffMember, Subject } from '@/types/domain';
import { directoryService } from '@/services/schoolApi';
import { ROLE_LABELS } from '@/lib/roleConfig';
import { normalizeCmPhone } from '@/lib/format';
import { uploadSchoolAsset } from '@/lib/imageUpload';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Card, FilterChip } from '@/components/ui/primitives';
import { OptionPicker, Overlay } from '@/components/ui/Overlay';
import { Field, SearchBox, TextInput } from '@/components/ui/forms';

const ROLE_OPTIONS: RoleKey[] = ['teacher', 'vp', 'dm', 'adm', 'secretary', 'accountant', 'principal', 'sponsor', 'treasury'];

export function StaffPage() {
  const { t } = useTranslation();
  const { language, showToast } = useAppStore();
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'missing_docs'>('all');
  const [selected, setSelected] = useState<StaffMember | null>(null);
  const [resetCodeInfo, setResetCodeInfo] = useState<{ code: string; source: string } | null>(null);

  // 3-step Add Staff Wizard
  const [wizardOpen, setWizardOpen] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('+237 6 ');
  const [email, setEmail] = useState('');
  const [qualification, setQualification] = useState('DIPES II');
  const [contractType, setContractType] = useState<StaffMember['contractType']>('Permanent');
  const [roles, setRoles] = useState<RoleKey[]>(['teacher']);
  const [subjectIds, setSubjectIds] = useState<string[]>([]);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>();
  const [docs, setDocs] = useState<StaffDocument[]>([]);

  const load = () => {
    void Promise.all([directoryService.listStaff(), directoryService.listSubjects()]).then(([sf, sub]) => {
      setStaff(sf);
      setSubjects(sub);
    });
  };

  useEffect(load, []);

  const filtered = staff.filter((m) => {
    const matchesQ =
      !query.trim() ||
      m.fullName.toLowerCase().includes(query.toLowerCase()) ||
      m.code.toLowerCase().includes(query.toLowerCase()) ||
      m.phone.includes(query);
    const matchesRole = roleFilter === 'all' || m.roles.includes(roleFilter as RoleKey);
    const matchesStatus =
      statusFilter === 'all'
        ? true
        : statusFilter === 'pending'
        ? !m.activated
        : m.documents.length === 0;
    return matchesQ && matchesRole && matchesStatus;
  });

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const uploaded = await uploadSchoolAsset({
        bucket: 'staff-photos',
        schoolId: staff[0]?.schoolId || 'sch-sbc',
        file,
      });
      setPhotoDataUrl(uploaded.previewUrl);
      showToast(uploaded.storedRemotely ? 'Photo uploaded.' : 'Photo resized under 1 MB.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Photo must be smaller than 1 MB.');
    }
  };

  const handleAddDoc = (file: File | undefined) => {
    if (!file) return;
    setDocs((prev) => [
      ...prev,
      {
        id: `doc-${Date.now()}`,
        name: file.name,
        type: 'Certificate',
        uploadedAt: '2026-12-17',
        sizeLabel: `${Math.max(1, Math.round(file.size / 1024))} KB`,
      },
    ]);
  };

  const handleCreate = async () => {
    if (!fullName.trim()) {
      showToast('Full name is required.');
      setStep(1);
      return;
    }
    const created = await directoryService.createStaff({
      fullName: fullName.trim(),
      phone: normalizeCmPhone(phone) || phone,
      email: email.trim(),
      roles: roles.length ? roles : ['teacher'],
      contractType,
      qualification: qualification.trim(),
      subjectIds,
      assignments: [],
      photoDataUrl,
      documents: docs,
    });
    setWizardOpen(false);
    setStep(1);
    setFullName('');
    setPhone('+237 6 ');
    setEmail('');
    setRoles(['teacher']);
    setSubjectIds([]);
    setPhotoDataUrl(undefined);
    setDocs([]);
    showToast(`Created staff account ${created.code} (activation pending).`);
    load();
  };

  return (
    <AppShell title={t('nav.staff')}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <SearchBox value={query} onChange={setQuery} placeholder="Search staff by name, ID, or phone…" className="sm:w-80" />
          <Button icon={<LuPlus size={16} />} onClick={() => { setStep(1); setWizardOpen(true); }}>
            Add staff member
          </Button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <FilterChip active={roleFilter === 'all'} onClick={() => setRoleFilter('all')}>
            All ({staff.length})
          </FilterChip>
          {(['teacher', 'vp', 'dm', 'secretary', 'accountant', 'sponsor'] as RoleKey[]).map((r) => (
            <FilterChip key={r} active={roleFilter === r} onClick={() => setRoleFilter(r)}>
              {ROLE_LABELS[r][language]}
            </FilterChip>
          ))}
          <FilterChip active={statusFilter === 'pending'} onClick={() => setStatusFilter(statusFilter === 'pending' ? 'all' : 'pending')}>
            Pending activation
          </FilterChip>
          <FilterChip active={statusFilter === 'missing_docs'} onClick={() => setStatusFilter(statusFilter === 'missing_docs' ? 'all' : 'missing_docs')}>
            Missing docs
          </FilterChip>
        </div>

        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#f4f7f6] border-b border-[var(--line)] text-[11px] font-bold uppercase tracking-wider text-[var(--mut)]">
                  <th className="py-3 px-4">Staff member</th>
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Roles</th>
                  <th className="py-3 px-4">Contract</th>
                  <th className="py-3 px-4">Phone</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((m) => (
                  <tr
                    key={m.id}
                    onClick={() => { setResetCodeInfo(null); setSelected(m); }}
                    className="border-b border-[var(--line)] last:border-b-0 hover:bg-[var(--bg)]/60 cursor-pointer"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        {m.photoDataUrl ? (
                          <img src={m.photoDataUrl} alt="" className="w-9 h-9 rounded-full object-cover" />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-[var(--tint)] text-[var(--p)] text-xs font-extrabold flex items-center justify-center shrink-0">
                            {m.fullName.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                          </div>
                        )}
                        <div>
                          <div className="text-sm font-bold text-[var(--ink)]">{m.fullName}</div>
                          <div className="text-[11px] text-[var(--mut)]">{m.qualification}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs font-mono text-[var(--mut)]">{m.code}</td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1">
                        {m.roles.map((r) => (
                          <Badge key={r} tone="blue">{ROLE_LABELS[r][language]}</Badge>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs font-medium">{m.contractType}</td>
                    <td className="py-3 px-4 text-xs text-[var(--mut)]">{m.phone}</td>
                    <td className="py-3 px-4">
                      <Badge tone={m.activated ? 'primary' : 'amber'}>
                        {m.activated ? 'Activated' : 'Activation pending'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Staff Profile Overlay */}
      <Overlay
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.fullName}
        subtitle={`${selected?.code ?? ''} · ${selected?.phone ?? ''}`}
      >
        {selected && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-1.5">
              {selected.roles.map((r) => (
                <Badge key={r} tone="primary">{ROLE_LABELS[r][language]}</Badge>
              ))}
              <Badge tone="neutral">{selected.contractType}</Badge>
            </div>
            <div className="text-xs text-[var(--mut)] grid grid-cols-2 gap-3 bg-[var(--bg)] p-3 rounded-[12px]">
              <div><div className="font-semibold text-[var(--ink)]">Qualification</div>{selected.qualification}</div>
              <div><div className="font-semibold text-[var(--ink)]">Email</div>{selected.email || '—'}</div>
              <div><div className="font-semibold text-[var(--ink)]">Joined</div>{selected.joinedOn}</div>
              <div><div className="font-semibold text-[var(--ink)]">Subjects</div>{selected.subjectIds.length}</div>
            </div>
            <div>
              <div className="text-xs font-bold text-[var(--ink)] mb-2">Uploaded documents</div>
              {selected.documents.length === 0 ? (
                <div className="text-xs text-[var(--mut)]">No documents uploaded yet.</div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {selected.documents.map((d) => (
                    <div key={d.id} className="flex items-center justify-between px-3 py-2 rounded-[10px] border border-[var(--line)] text-xs">
                      <span className="inline-flex items-center gap-2 font-semibold"><LuFileText size={14} className="text-[var(--p)]" /> {d.name}</span>
                      <span className="text-[var(--mut)]">{d.sizeLabel}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {resetCodeInfo && (
              <div className="rounded-[12px] border border-[#fde68a] bg-[var(--ambt)] px-3.5 py-2.5 text-xs text-[var(--amb)]">
                One-time reset code: <span className="font-mono font-extrabold text-sm">{resetCodeInfo.code}</span>
                <div className="text-[11px] opacity-80 mt-0.5">
                  {resetCodeInfo.source === 'preview' ? 'Preview mode — share with staff only when testing locally.' : 'Expires in 24 hours. Audited.'}
                </div>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                icon={<LuKeyRound size={15} />}
                onClick={async () => {
                  const res = await directoryService.resetStaffPin(selected);
                  setResetCodeInfo(res);
                  showToast(`One-time PIN reset code generated for ${selected.fullName}.`);
                }}
              >
                Reset PIN (one-time code)
              </Button>
              <Button
                variant={selected.status === 'Active' ? 'danger' : 'primary'}
                onClick={async () => {
                  const nextStatus = selected.status === 'Active' ? 'On leave' : 'Active';
                  const updated = await directoryService.updateStaff(selected.id, { status: nextStatus });
                  if (updated) {
                    setSelected(updated);
                    load();
                    showToast(`${selected.fullName} marked ${nextStatus}.`);
                  }
                }}
              >
                {selected.status === 'Active' ? 'Disable / Pause' : 'Reactivate account'}
              </Button>
            </div>
          </div>
        )}
      </Overlay>

      {/* 3-Step Add Staff Wizard */}
      <Overlay
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        title="Add staff member"
        subtitle={`Step ${step} of 3`}
        maxWidth="max-w-xl"
      >
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-3 gap-2">
            {[
              { n: 1, label: 'Identity' },
              { n: 2, label: 'Roles & subjects' },
              { n: 3, label: 'Documents' },
            ].map((s) => (
              <div
                key={s.n}
                className={`py-2 px-3 rounded-[10px] text-xs font-bold text-center border ${
                  step === s.n
                    ? 'bg-[var(--tint)] border-[var(--p)] text-[var(--p)]'
                    : step > s.n
                    ? 'bg-[#eef3f1] border-transparent text-[var(--ink)]'
                    : 'bg-white border-[var(--line)] text-[var(--mut)]'
                }`}
              >
                {s.n}. {s.label}
              </div>
            ))}
          </div>

          {step === 1 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Full name" className="sm:col-span-2">
                <TextInput value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="e.g. Mr. Ndi Thomas" />
              </Field>
              <Field label="Phone (+237)">
                <TextInput value={phone} onChange={(e) => setPhone(e.target.value)} onBlur={() => setPhone(normalizeCmPhone(phone) || phone)} />
              </Field>
              <Field label="Email (optional)">
                <TextInput value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@sbc.cm" />
              </Field>
              <Field label="Qualification">
                <TextInput value={qualification} onChange={(e) => setQualification(e.target.value)} />
              </Field>
              <OptionPicker
                label="Contract type"
                value={contractType}
                onChange={(v) => setContractType(v as StaffMember['contractType'])}
                options={[
                  { value: 'Permanent', label: 'Permanent' },
                  { value: 'Part-time', label: 'Part-time' },
                  { value: 'Admin', label: 'Administration' },
                  { value: 'Sponsor', label: 'Sponsor' },
                ]}
              />
              <Field label="Photo (optional, max 1 MB)" className="sm:col-span-2">
                <div className="flex items-center gap-3">
                  {photoDataUrl && <img src={photoDataUrl} alt="" className="w-12 h-12 rounded-full object-cover border border-[var(--line)]" />}
                  <label className="h-10 px-3.5 rounded-[10px] border border-[var(--line)] bg-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer hover:bg-[var(--bg)]">
                    <LuUpload size={14} /> Choose photo
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handlePhotoUpload(e.target.files?.[0])} />
                  </label>
                </div>
              </Field>
            </div>
          )}

          {step === 2 && (
            <div className="flex flex-col gap-4">
              <div>
                <div className="text-xs font-bold text-[var(--ink)] mb-2">Assign roles (multi-select allowed)</div>
                <div className="flex flex-wrap gap-1.5">
                  {ROLE_OPTIONS.map((r) => {
                    const active = roles.includes(r);
                    return (
                      <FilterChip
                        key={r}
                        active={active}
                        onClick={() =>
                          setRoles((prev) =>
                            active ? prev.filter((x) => x !== r) : [...prev, r]
                          )
                        }
                      >
                        {ROLE_LABELS[r][language]}
                      </FilterChip>
                    );
                  })}
                </div>
              </div>
              <div>
                <div className="text-xs font-bold text-[var(--ink)] mb-2">Subjects taught</div>
                <div className="flex flex-wrap gap-1.5">
                  {subjects.map((sub) => {
                    const active = subjectIds.includes(sub.id);
                    return (
                      <FilterChip
                        key={sub.id}
                        active={active}
                        onClick={() =>
                          setSubjectIds((prev) =>
                            active ? prev.filter((x) => x !== sub.id) : [...prev, sub.id]
                          )
                        }
                      >
                        {sub.abbr} · {sub.name}
                      </FilterChip>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="flex flex-col gap-3">
              <label className="rounded-[14px] border-2 border-dashed border-[var(--line)] bg-[var(--bg)]/60 p-6 flex flex-col items-center gap-2 text-center cursor-pointer hover:border-[var(--p)]/50">
                <LuUpload size={20} className="text-[var(--p)]" />
                <span className="text-xs font-bold text-[var(--ink)]">Upload ID card, CV, certificate, or contract</span>
                <span className="text-[11px] text-[var(--mut)]">Local preview only in Phase 1</span>
                <input type="file" className="hidden" onChange={(e) => handleAddDoc(e.target.files?.[0])} />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {docs.map((d) => (
                  <div key={d.id} className="px-3 py-2.5 rounded-[10px] border border-[var(--line)] flex items-center gap-2 text-xs">
                    <LuFileText size={15} className="text-[var(--p)] shrink-0" />
                    <span className="truncate font-semibold flex-1">{d.name}</span>
                    <span className="text-[var(--mut)]">{d.sizeLabel}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-[var(--line)]">
            <Button
              variant="secondary"
              onClick={() => (step === 1 ? setWizardOpen(false) : setStep((s) => (s - 1) as 1 | 2 | 3))}
            >
              {step === 1 ? t('common.cancel') : t('common.back')}
            </Button>
            {step < 3 ? (
              <Button onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3)}>{t('common.next')}</Button>
            ) : (
              <Button onClick={handleCreate}>Create staff</Button>
            )}
          </div>
        </div>
      </Overlay>
    </AppShell>
  );
}
