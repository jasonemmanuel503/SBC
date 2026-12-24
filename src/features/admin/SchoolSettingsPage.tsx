import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuLock, LuUpload } from 'react-icons/lu';
import type { AcademicPolicyConfig, PaletteKey, School } from '@/types/domain';
import { PALETTE_PRESETS } from '@/lib/roleConfig';
import { uploadSchoolAsset } from '@/lib/imageUpload';
import { schoolService } from '@/services/schoolApi';
import { DEFAULT_ACADEMIC_POLICY, useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { OfficialHeader } from '@/components/layout/OfficialHeader';
import { Button, Card } from '@/components/ui/primitives';
import { OptionPicker } from '@/components/ui/Overlay';
import { Field, TextInput } from '@/components/ui/forms';

export function SchoolSettingsPage() {
  const { t } = useTranslation();
  const { school, setSchool, setPalette, showToast } = useAppStore();
  const [draft, setDraft] = useState<School>(() => ({
    ...structuredClone(school),
    policy: school.policy ? structuredClone(school.policy) : structuredClone(DEFAULT_ACADEMIC_POLICY),
  }));

  const policy: AcademicPolicyConfig = draft.policy ?? DEFAULT_ACADEMIC_POLICY;

  const updatePolicy = (patch: Partial<AcademicPolicyConfig>) => {
    setDraft((prev) => ({
      ...prev,
      policy: { ...(prev.policy ?? DEFAULT_ACADEMIC_POLICY), ...patch },
    }));
  };

  const updateHeader = (key: keyof School['header'], value: string) => {
    setDraft((prev) => ({ ...prev, header: { ...prev.header, [key]: value } }));
  };

  const handleLogoUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const uploaded = await uploadSchoolAsset({
        bucket: 'logos',
        schoolId: draft.id,
        file,
      });
      setDraft((prev) => ({ ...prev, logoDataUrl: uploaded.previewUrl }));
      showToast(uploaded.storedRemotely ? 'Logo uploaded to cloud storage.' : 'Logo resized and ready (local preview).');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not process logo image.');
    }
  };

  const handleSave = async () => {
    const saved = await schoolService.updateSchool(draft);
    setSchool(saved);
    showToast('School settings saved.');
  };

  return (
    <AppShell title={t('nav.settings')}>
      <div className="flex flex-col gap-5">
        {/* Identity & Palette */}
        <Card className="flex flex-col gap-4">
          <h2 className="text-base font-extrabold text-[var(--ink)]">School identity & branding</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <Field label="School name">
              <TextInput value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Field>
            <Field label="Abbreviation" locked>
              <TextInput value={draft.abbr} disabled icon={<LuLock size={14} />} />
            </Field>
            <Field label="Motto">
              <TextInput value={draft.motto} onChange={(e) => setDraft({ ...draft, motto: e.target.value })} />
            </Field>
            <Field label="Town">
              <TextInput value={draft.town} onChange={(e) => setDraft({ ...draft, town: e.target.value })} />
            </Field>
            <Field label="Academic year">
              <TextInput value={draft.academicYear} onChange={(e) => setDraft({ ...draft, academicYear: e.target.value })} />
            </Field>
            <Field label="Logo crest">
              <label className="h-11 px-3.5 rounded-[12px] border border-[var(--line)] bg-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer hover:bg-[var(--bg)]">
                <LuUpload size={14} /> Upload logo image
                <input type="file" accept="image/*" className="hidden" onChange={(e) => handleLogoUpload(e.target.files?.[0])} />
              </label>
            </Field>
          </div>

          <div>
            <span className="text-xs font-semibold text-[var(--ink)] block mb-2">Color palette</span>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(PALETTE_PRESETS) as PaletteKey[]).map((key) => {
                const preset = PALETTE_PRESETS[key];
                const active = draft.palette === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setDraft({ ...draft, palette: key });
                      setPalette(key);
                    }}
                    className={`h-10 px-3.5 rounded-[12px] border text-xs font-bold inline-flex items-center gap-2 cursor-pointer ${
                      active ? 'border-[var(--p)] bg-[var(--tint)] text-[var(--p)]' : 'border-[var(--line)] bg-white text-[var(--ink)]'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full" style={{ backgroundColor: preset.p }} />
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </Card>

        {/* Live Official Bilingual Header Preview */}
        <Card className="flex flex-col gap-4">
          <div>
            <h2 className="text-base font-extrabold text-[var(--ink)]">Official bilingual header</h2>
            <p className="text-xs text-[var(--mut)]">English block on the LEFT, French block on the RIGHT. Used on all mark sheets, report cards, and printable exports.</p>
          </div>

          <div className="border border-[var(--line)] rounded-[14px] p-4 bg-white overflow-x-auto">
            <div className="min-w-[680px]">
              <OfficialHeader school={draft} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <Field label="English Region"><TextInput value={draft.header.enRegion} onChange={(e) => updateHeader('enRegion', e.target.value)} /></Field>
            <Field label="French Region"><TextInput value={draft.header.frRegion} onChange={(e) => updateHeader('frRegion', e.target.value)} /></Field>
            <Field label="English Divisional Delegation"><TextInput value={draft.header.enDivisional} onChange={(e) => updateHeader('enDivisional', e.target.value)} /></Field>
            <Field label="French Divisional Delegation"><TextInput value={draft.header.frDivisional} onChange={(e) => updateHeader('frDivisional', e.target.value)} /></Field>
            <Field label="P.O. Box (EN / FR)"><TextInput value={draft.header.enPoBox} onChange={(e) => { updateHeader('enPoBox', e.target.value); updateHeader('frPoBox', e.target.value); }} /></Field>
            <Field label="Email"><TextInput value={draft.header.email} onChange={(e) => updateHeader('email', e.target.value)} /></Field>
            <Field label="Official Matricule"><TextInput value={draft.header.matricule} onChange={(e) => updateHeader('matricule', e.target.value)} /></Field>
          </div>
        </Card>

        {/* Marks & Payroll Rules */}
        <Card className="flex flex-col gap-4">
          <h2 className="text-base font-extrabold text-[var(--ink)]">Academic & payroll rules</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <Field label="Pass mark (/20)">
              <TextInput type="number" value={draft.passMark} onChange={(e) => setDraft({ ...draft, passMark: Number(e.target.value) })} />
            </Field>
            <Field label="Min exam mark (/20)">
              <TextInput type="number" value={draft.minExamMark} onChange={(e) => setDraft({ ...draft, minExamMark: Number(e.target.value) })} />
            </Field>
            <Field label="Scheduled hours / term">
              <TextInput type="number" value={draft.scheduledHoursPerTerm} onChange={(e) => setDraft({ ...draft, scheduledHoursPerTerm: Number(e.target.value) })} />
            </Field>
            <OptionPicker
              label="Extra-period rule"
              value={draft.extraPeriodRule}
              onChange={(v) => setDraft({ ...draft, extraPeriodRule: v as School['extraPeriodRule'] })}
              options={[
                { value: 'above_contract', label: 'Paid above contract' },
                { value: 'always', label: 'Paid per period' },
                { value: 'never', label: 'Fixed salary only' },
              ]}
            />
          </div>

          <div className="flex justify-end pt-2">
            <Button onClick={handleSave}>Save school settings</Button>
          </div>
        </Card>

        {/* Vice Principal Academic Policy Rules (Editable when confirmed) */}
        <Card className="flex flex-col gap-4">
          <div>
            <h2 className="text-base font-extrabold text-[var(--ink)]">Academic policy rules (VP confirmation)</h2>
            <p className="text-xs text-[var(--mut)]">
              Current defaults stay active until you confirm final wording and rules with the Vice Principal. Changes apply immediately and sync offline.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <Field label="Grade E wording (10–11.99)">
              <TextInput
                value={policy.gradeELabel}
                onChange={(e) => updatePolicy({ gradeELabel: e.target.value })}
              />
            </Field>
            <OptionPicker
              label="Exam absence (ABS) rule"
              value={policy.examAbsentDisplay}
              onChange={(v) => updatePolicy({ examAbsentDisplay: v as AcademicPolicyConfig['examAbsentDisplay'] })}
              options={[
                { value: 'excluded', label: 'Exclude ABS from average' },
                { value: 'zero', label: 'Count ABS as 0/20' },
              ]}
            />
            <OptionPicker
              label="Report card publish authority"
              value={policy.reportPublishRoles.includes('vp') ? 'principal_vp' : 'principal'}
              onChange={(v) => updatePolicy({ reportPublishRoles: v === 'principal_vp' ? ['principal', 'vp'] : ['principal'] })}
              options={[
                { value: 'principal_vp', label: 'Principal + Vice Principal' },
                { value: 'principal', label: 'Principal only' },
              ]}
            />
            <OptionPicker
              label="Treasury / Sponsor approval scope"
              value={policy.payRateApprovalScope}
              onChange={(v) => updatePolicy({ payRateApprovalScope: v as AcademicPolicyConfig['payRateApprovalScope'] })}
              options={[
                { value: 'payroll_only', label: 'Monthly payroll only' },
                { value: 'payroll_and_rates', label: 'Payroll + pay rate changes' },
              ]}
            />
            <Field label="Annual promotion average (/20)">
              <TextInput
                type="number"
                step="0.5"
                min={5}
                max={15}
                value={policy.annualPromotionThreshold}
                onChange={(e) => updatePolicy({ annualPromotionThreshold: Number(e.target.value) || 10 })}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Field label="CBA: 16–20">
              <TextInput value={policy.cbaLabels.excellent} onChange={(e) => updatePolicy({ cbaLabels: { ...policy.cbaLabels, excellent: e.target.value } })} />
            </Field>
            <Field label="CBA: 14–15.99">
              <TextInput value={policy.cbaLabels.acquired} onChange={(e) => updatePolicy({ cbaLabels: { ...policy.cbaLabels, acquired: e.target.value } })} />
            </Field>
            <Field label="CBA: 10–13.99">
              <TextInput value={policy.cbaLabels.nearlyAcquired} onChange={(e) => updatePolicy({ cbaLabels: { ...policy.cbaLabels, nearlyAcquired: e.target.value } })} />
            </Field>
            <Field label="CBA: Below 10">
              <TextInput value={policy.cbaLabels.notAcquired} onChange={(e) => updatePolicy({ cbaLabels: { ...policy.cbaLabels, notAcquired: e.target.value } })} />
            </Field>
          </div>

          <div className="pt-2 border-t border-[var(--line)]">
            <div className="text-xs font-extrabold text-[var(--ink)] mb-2">Scheduled hours per term by level</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
              {Object.entries(policy.scheduledHoursByLevel).map(([level, hrs]) => (
                <Field key={level} label={level}>
                  <TextInput
                    type="number"
                    value={hrs}
                    onChange={(e) =>
                      updatePolicy({
                        scheduledHoursByLevel: {
                          ...policy.scheduledHoursByLevel,
                          [level]: Number(e.target.value) || 672,
                        },
                      })
                    }
                  />
                </Field>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--line)] grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <Field label="Primary header — EN School Name">
              <TextInput
                value={policy.primaryHeader.enSchoolName}
                onChange={(e) => updatePolicy({ primaryHeader: { ...policy.primaryHeader, enSchoolName: e.target.value } })}
              />
            </Field>
            <Field label="Primary header — FR School Name">
              <TextInput
                value={policy.primaryHeader.frSchoolName}
                onChange={(e) => updatePolicy({ primaryHeader: { ...policy.primaryHeader, frSchoolName: e.target.value } })}
              />
            </Field>
            <Field label="Nursery header — EN School Name">
              <TextInput
                value={policy.nurseryHeader.enSchoolName}
                onChange={(e) => updatePolicy({ nurseryHeader: { ...policy.nurseryHeader, enSchoolName: e.target.value } })}
              />
            </Field>
            <Field label="Nursery header — FR School Name">
              <TextInput
                value={policy.nurseryHeader.frSchoolName}
                onChange={(e) => updatePolicy({ nurseryHeader: { ...policy.nurseryHeader, frSchoolName: e.target.value } })}
              />
            </Field>
          </div>

          <div className="flex justify-end pt-2">
            <Button onClick={handleSave}>Save policy rules</Button>
          </div>
        </Card>

        {/* Timetable read/edit summary */}
        <Card>
          <h2 className="text-base font-extrabold text-[var(--ink)] mb-3">School timetable (1P = 45 min · Mon–Fri)</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
            {draft.timetable.map((slot) => (
              <div
                key={slot.id}
                className={`rounded-[10px] border p-2.5 text-xs ${
                  slot.isBreak ? 'bg-[var(--ambt)]/50 border-[#fde68a]' : 'bg-[var(--bg)] border-[var(--line)]'
                }`}
              >
                <div className="font-extrabold text-[var(--ink)]">{slot.code}</div>
                <div className="text-[var(--mut)] mt-0.5 tabular-nums">{slot.start}–{slot.end}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
