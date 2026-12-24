import { useEffect, useState, type FormEvent } from 'react';
import { LuBuilding2, LuKeyRound, LuPlus } from 'react-icons/lu';
import type { School } from '@/types/domain';
import { schoolService } from '@/services/schoolApi';
import { normalizeCmPhone } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Card } from '@/components/ui/primitives';
import { Overlay } from '@/components/ui/Overlay';
import { Field, TextInput } from '@/components/ui/forms';

export function PlatformSchoolsPage() {
  const { showToast } = useAppStore();
  const [schools, setSchools] = useState<School[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [abbr, setAbbr] = useState('');
  const [town, setTown] = useState('');
  const [region, setRegion] = useState('');
  const [principalName, setPrincipalName] = useState('');
  const [principalPhone, setPrincipalPhone] = useState('+237 6 ');
  const [sponsorName, setSponsorName] = useState('');
  const [sponsorPhone, setSponsorPhone] = useState('+237 6 ');

  const load = () => {
    void schoolService.listSchools().then(setSchools);
  };

  useEffect(load, []);

  const abbrClean = abbr.trim().toUpperCase();
  const abbrValidLen = abbrClean.length >= 2 && abbrClean.length <= 6;
  const abbrFree = abbrValidLen && schoolService.isAbbrAvailable(abbrClean);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !abbrFree) {
      showToast('Enter a school name and a unique 2–6 letter abbreviation.');
      return;
    }
    const created = await schoolService.createSchool({
      name,
      abbr: abbrClean,
      town: town || 'Yaoundé',
      region: region || 'Centre',
      principalName: principalName || 'Principal',
      principalPhone,
      sponsors: sponsorName.trim()
        ? [{ name: sponsorName.trim(), phone: normalizeCmPhone(sponsorPhone) || sponsorPhone }]
        : undefined,
    });
    setOpen(false);
    setName('');
    setAbbr('');
    setTown('');
    setRegion('');
    setPrincipalName('');
    setPrincipalPhone('+237 6 ');
    setSponsorName('');
    setSponsorPhone('+237 6 ');
    showToast(`Created ${created.name} (${created.abbr}) · Setup code: ${created.setupCode}`);
    load();
  };

  const handleReset = async (s: School) => {
    const code = await schoolService.resetPrincipalPin(s.id);
    showToast(`New setup code for ${s.abbr}: ${code}`);
    load();
  };

  return (
    <AppShell title="Platform — Tenant Schools">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-[var(--ink)]">Schools on platform ({schools.length})</h2>
            <p className="text-xs text-[var(--mut)]">Each school abbreviation is unique across the platform and locked permanently after creation.</p>
          </div>
          <Button icon={<LuPlus size={15} />} onClick={() => setOpen(true)}>Create school</Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {schools.map((s) => (
            <Card key={s.id} className="flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="w-10 h-10 rounded-[12px] bg-[var(--tint)] text-[var(--p)] flex items-center justify-center font-extrabold text-xs">
                    <LuBuilding2 size={19} />
                  </div>
                  <Badge tone={s.status === 'active' ? 'primary' : 'amber'}>{s.status}</Badge>
                </div>
                <div className="text-base font-extrabold text-[var(--ink)]">{s.name}</div>
                <div className="text-xs text-[var(--mut)] mt-0.5">{s.town}, {s.region} · <span className="font-mono font-bold text-[var(--ink)]">{s.abbr}</span></div>
                <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-[var(--line)] text-xs">
                  <div><div className="text-[var(--mut)]">Principal</div><div className="font-semibold">{s.principalName}</div></div>
                  <div><div className="text-[var(--mut)]">Enrollment</div><div className="font-semibold">{s.studentCount ?? 0} students</div></div>
                </div>
                {s.setupCode && (
                  <div className="mt-2 px-2.5 py-1.5 rounded-[8px] bg-[var(--ambt)] text-[var(--amb)] text-[11px] font-mono font-bold">
                    Setup code: {s.setupCode}
                  </div>
                )}
              </div>
              <Button variant="secondary" size="sm" icon={<LuKeyRound size={13} />} onClick={() => void handleReset(s)}>
                Reset Principal PIN
              </Button>
            </Card>
          ))}
        </div>
      </div>

      <Overlay open={open} onClose={() => setOpen(false)} title="Create new school tenant" maxWidth="max-w-md">
        <form onSubmit={handleCreate} className="flex flex-col gap-3">
          <Field label="School full name">
            <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Emerald Bilingual High School" />
          </Field>
          <Field
            label="Unique abbreviation (2–6 letters, locked forever)"
            hint={
              abbrClean ? (
                <span className={abbrFree ? 'text-[var(--p)] font-bold' : 'text-[var(--rose)] font-bold'}>
                  {!abbrValidLen
                    ? 'Must be 2 to 6 letters.'
                    : abbrFree
                    ? `✓ ${abbrClean} is available.`
                    : `✕ ${abbrClean} is already taken.`}
                </span>
              ) : (
                'Example: EBHS'
              )
            }
          >
            <TextInput
              value={abbr}
              maxLength={6}
              onChange={(e) => setAbbr(e.target.value.replace(/[^a-zA-Z]/g, '').toUpperCase())}
              placeholder="EBHS"
            />
          </Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Town"><TextInput value={town} onChange={(e) => setTown(e.target.value)} placeholder="Douala" /></Field>
            <Field label="Region"><TextInput value={region} onChange={(e) => setRegion(e.target.value)} placeholder="Littoral" /></Field>
          </div>
          <Field label="Principal full name">
            <TextInput value={principalName} onChange={(e) => setPrincipalName(e.target.value)} placeholder="e.g. Dr. Kamga Joel" />
          </Field>
          <Field label="Principal phone (+237)">
            <TextInput
              value={principalPhone}
              onChange={(e) => setPrincipalPhone(e.target.value)}
              onBlur={() => setPrincipalPhone(normalizeCmPhone(principalPhone) || principalPhone)}
            />
          </Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Sponsor name (optional)">
              <TextInput value={sponsorName} onChange={(e) => setSponsorName(e.target.value)} placeholder="e.g. Mme. Amina" />
            </Field>
            <Field label="Sponsor phone (optional)">
              <TextInput
                value={sponsorPhone}
                onChange={(e) => setSponsorPhone(e.target.value)}
                onBlur={() => setSponsorPhone(normalizeCmPhone(sponsorPhone) || sponsorPhone)}
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={!abbrFree}>Create school</Button>
          </div>
        </form>
      </Overlay>
    </AppShell>
  );
}
