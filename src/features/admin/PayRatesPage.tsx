import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuPencil, LuPlus } from 'react-icons/lu';
import type { RateCard, StaffMember } from '@/types/domain';
import { financeService } from '@/services/financeApi';
import { directoryService } from '@/services/schoolApi';
import { formatFcfa, todayIso } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Card } from '@/components/ui/primitives';
import { OptionPicker, Overlay } from '@/components/ui/Overlay';
import { Field, TextInput } from '@/components/ui/forms';

export function PayRatesPage() {
  const { t } = useTranslation();
  const { showToast } = useAppStore();
  const [cards, setCards] = useState<RateCard[]>([]);
  const [teachers, setTeachers] = useState<StaffMember[]>([]);
  const [editing, setEditing] = useState<RateCard | null>(null);
  const [baseSalary, setBaseSalary] = useState('');
  const [extraRate, setExtraRate] = useState('');
  const [contractPeriods, setContractPeriods] = useState('');
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<RateCard['contractType']>('Permanent');
  const [assigningTeacher, setAssigningTeacher] = useState<StaffMember | null>(null);
  const [assignCardId, setAssignCardId] = useState('');
  const [overrideBase, setOverrideBase] = useState('');
  const [overrideExtra, setOverrideExtra] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState(todayIso());

  const load = () => {
    void Promise.all([financeService.listRateCards(), directoryService.listStaff()]).then(([rc, sf]) => {
      setCards(rc);
      setTeachers(sf.filter((s) => s.roles.includes('teacher')));
    });
  };

  useEffect(load, []);

  const openEdit = (rc: RateCard) => {
    setEditing(rc);
    setBaseSalary(String(rc.baseSalary));
    setExtraRate(String(rc.extraPeriodRate));
    setContractPeriods(String(rc.contractPeriodsPerMonth));
  };

  const handleSave = async () => {
    if (!editing) return;
    await financeService.updateRateCard(editing.id, {
      baseSalary: Number(baseSalary) || 0,
      extraPeriodRate: Number(extraRate) || 0,
      periodRate: editing.contractType === 'Part-time' ? Number(extraRate) || 0 : editing.periodRate,
      contractPeriodsPerMonth: Number(contractPeriods) || 0,
    });
    setEditing(null);
    showToast('Pay rate updated.');
    load();
  };

  return (
    <AppShell title={t('nav.payRates')}>
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <p className="text-xs text-[var(--mut)]">
            Past payroll never changes. Assigning a new rate creates a timestamped history entry.
          </p>
          <Button
            size="sm"
            icon={<LuPlus size={14} />}
            onClick={() => {
              setNewName('');
              setNewType('Permanent');
              setBaseSalary('180000');
              setExtraRate('2500');
              setContractPeriods('64');
              setCreating(true);
            }}
          >
            New rate card
          </Button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {cards.map((rc) => (
            <Card key={rc.id} className="flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-base font-extrabold text-[var(--ink)]">{rc.name}</div>
                    <p className="text-xs text-[var(--mut)] mt-0.5">{rc.description}</p>
                  </div>
                  <Badge tone={rc.contractType === 'Permanent' ? 'primary' : 'blue'}>{rc.contractType}</Badge>
                </div>
                <div className="grid grid-cols-3 gap-3 mt-4 pt-3 border-t border-[var(--line)] text-xs">
                  <div>
                    <div className="text-[var(--mut)]">Base salary</div>
                    <div className="font-extrabold text-[var(--ink)] mt-0.5 tabular-nums">{formatFcfa(rc.baseSalary)}</div>
                  </div>
                  <div>
                    <div className="text-[var(--mut)]">Extra / period</div>
                    <div className="font-extrabold text-[var(--p)] mt-0.5 tabular-nums">{formatFcfa(rc.extraPeriodRate)}</div>
                  </div>
                  <div>
                    <div className="text-[var(--mut)]">Contract</div>
                    <div className="font-extrabold text-[var(--ink)] mt-0.5 tabular-nums">{rc.contractPeriodsPerMonth}P/mo</div>
                  </div>
                </div>
              </div>
              <div className="flex justify-end">
                <Button variant="secondary" size="sm" icon={<LuPencil size={13} />} onClick={() => openEdit(rc)}>
                  Edit rate card
                </Button>
              </div>
            </Card>
          ))}
        </div>

        <Card className="p-0 overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--line)] text-sm font-extrabold text-[var(--ink)]">
            Teacher rate assignments
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#f4f7f6] border-b border-[var(--line)] text-[11px] font-bold uppercase tracking-wider text-[var(--mut)]">
                  <th className="py-2.5 px-4">Teacher</th>
                  <th className="py-2.5 px-4">Contract</th>
                  <th className="py-2.5 px-4">Assigned Rate Card</th>
                  <th className="py-2.5 px-4 text-right">Base</th>
                  <th className="py-2.5 px-4 text-right">Extra / P</th>
                </tr>
              </thead>
              <tbody>
                {teachers.map((tr) => {
                  const rc = cards.find((c) => c.id === tr.rateCardId);
                  return (
                    <tr
                      key={tr.id}
                      onClick={() => {
                        setAssigningTeacher(tr);
                        setAssignCardId(tr.rateCardId || cards[0]?.id || '');
                        setOverrideBase(tr.overrideBaseSalary !== undefined ? String(tr.overrideBaseSalary) : '');
                        setOverrideExtra(tr.overrideExtraRate !== undefined ? String(tr.overrideExtraRate) : '');
                        setEffectiveFrom(todayIso());
                      }}
                      className="border-b border-[var(--line)] last:border-b-0 text-xs hover:bg-[var(--bg)]/60 cursor-pointer"
                    >
                      <td className="py-3 px-4 font-bold text-[var(--ink)]">{tr.fullName}</td>
                      <td className="py-3 px-4">{tr.contractType}</td>
                      <td className="py-3 px-4 text-[var(--mut)]">{rc?.name ?? 'Default'}</td>
                      <td className="py-3 px-4 text-right font-semibold tabular-nums">{formatFcfa(tr.overrideBaseSalary ?? rc?.baseSalary ?? 0)}</td>
                      <td className="py-3 px-4 text-right font-semibold text-[var(--p)] tabular-nums">{formatFcfa(tr.overrideExtraRate ?? rc?.extraPeriodRate ?? 2500)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Overlay open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.name} maxWidth="max-w-sm">
        <div className="flex flex-col gap-3">
          <Field label="Monthly base salary (FCFA)">
            <TextInput type="number" value={baseSalary} onChange={(e) => setBaseSalary(e.target.value)} />
          </Field>
          <Field label="Rate per period / extra period (FCFA)">
            <TextInput type="number" value={extraRate} onChange={(e) => setExtraRate(e.target.value)} />
          </Field>
          <Field label="Contract periods per month">
            <TextInput type="number" value={contractPeriods} onChange={(e) => setContractPeriods(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setEditing(null)}>{t('common.cancel')}</Button>
            <Button onClick={handleSave}>{t('common.save')}</Button>
          </div>
        </div>
      </Overlay>

      <Overlay open={creating} onClose={() => setCreating(false)} title="Create pay rate card" maxWidth="max-w-sm">
        <div className="flex flex-col gap-3">
          <Field label="Card name">
            <TextInput value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Permanent — Master's" />
          </Field>
          <OptionPicker
            label="Contract type"
            value={newType}
            onChange={(v) => setNewType(v as RateCard['contractType'])}
            options={[
              { value: 'Permanent', label: 'Permanent' },
              { value: 'Part-time', label: 'Part-time' },
            ]}
          />
          <Field label="Monthly base salary (FCFA)">
            <TextInput type="number" value={baseSalary} onChange={(e) => setBaseSalary(e.target.value)} />
          </Field>
          <Field label="Rate per period / extra period (FCFA)">
            <TextInput type="number" value={extraRate} onChange={(e) => setExtraRate(e.target.value)} />
          </Field>
          <Field label="Contract periods per month">
            <TextInput type="number" value={contractPeriods} onChange={(e) => setContractPeriods(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreating(false)}>{t('common.cancel')}</Button>
            <Button
              onClick={async () => {
                if (!newName.trim()) {
                  showToast('Enter a card name.');
                  return;
                }
                await financeService.createRateCard({
                  name: newName.trim(),
                  description: `${newType} teacher pay schedule`,
                  contractType: newType,
                  baseSalary: Number(baseSalary) || 0,
                  periodRate: newType === 'Part-time' ? Number(extraRate) || 0 : 0,
                  extraPeriodRate: Number(extraRate) || 0,
                  contractPeriodsPerMonth: Number(contractPeriods) || 0,
                });
                setCreating(false);
                load();
                showToast('Rate card created.');
              }}
            >
              Create card
            </Button>
          </div>
        </div>
      </Overlay>

      <Overlay
        open={Boolean(assigningTeacher)}
        onClose={() => setAssigningTeacher(null)}
        title={`Assign rate — ${assigningTeacher?.fullName ?? ''}`}
        maxWidth="max-w-sm"
      >
        {assigningTeacher && (
          <div className="flex flex-col gap-3">
            <OptionPicker
              label="Rate card"
              value={assignCardId}
              onChange={setAssignCardId}
              options={cards.map((c) => ({ value: c.id, label: c.name }))}
            />
            <Field label="Base salary override (optional)">
              <TextInput type="number" value={overrideBase} onChange={(e) => setOverrideBase(e.target.value)} placeholder="Leave blank to use card" />
            </Field>
            <Field label="Extra / period rate override (optional)">
              <TextInput type="number" value={overrideExtra} onChange={(e) => setOverrideExtra(e.target.value)} placeholder="Leave blank to use card" />
            </Field>
            <Field label="Effective from">
              <TextInput type="date" value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} />
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setAssigningTeacher(null)}>{t('common.cancel')}</Button>
              <Button
                onClick={async () => {
                  await financeService.assignTeacherRate({
                    teacherId: assigningTeacher.id,
                    rateCardId: assignCardId,
                    overrideBaseSalary: overrideBase.trim() ? Number(overrideBase) : undefined,
                    overrideExtraRate: overrideExtra.trim() ? Number(overrideExtra) : undefined,
                    effectiveFrom,
                  });
                  setAssigningTeacher(null);
                  load();
                  showToast('Rate assigned and recorded in history.');
                }}
              >
                Assign rate
              </Button>
            </div>
          </div>
        )}
      </Overlay>
    </AppShell>
  );
}
