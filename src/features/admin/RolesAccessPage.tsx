import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuCheck, LuPlus } from 'react-icons/lu';
import type { RoleDefinition } from '@/types/domain';
import { directoryService } from '@/services/schoolApi';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Card } from '@/components/ui/primitives';
import { Overlay } from '@/components/ui/Overlay';
import { Field, TextInput } from '@/components/ui/forms';

const MODULES: Array<{ key: keyof RoleDefinition['permissions']; label: string }> = [
  { key: 'marks', label: 'Marks' },
  { key: 'attendance', label: 'Attendance' },
  { key: 'lessons', label: 'Lessons' },
  { key: 'reportCards', label: 'Report cards' },
  { key: 'students', label: 'Students' },
  { key: 'staff', label: 'Staff' },
  { key: 'fees', label: 'Fees' },
  { key: 'payroll', label: 'Payroll' },
  { key: 'settings', label: 'Settings' },
];

export function RolesAccessPage() {
  const { t } = useTranslation();
  const { showToast, triggerSaveIndicator } = useAppStore();
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [selectedId, setSelectedId] = useState('rol-vp');
  const [newOpen, setNewOpen] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newDesc, setNewDesc] = useState('');

  useEffect(() => {
    void directoryService.listRoles().then(setRoles);
  }, []);

  const selected = roles.find((r) => r.id === selectedId) ?? roles[0];

  const togglePerm = async (
    mod: keyof RoleDefinition['permissions'],
    action: 'view' | 'edit' | 'approve'
  ) => {
    if (!selected) return;
    const nextPerms = {
      ...selected.permissions,
      [mod]: {
        ...selected.permissions[mod],
        [action]: !selected.permissions[mod][action],
      },
    };
    triggerSaveIndicator();
    const updated = await directoryService.updateRole(selected.id, { permissions: nextPerms });
    setRoles(updated);
  };

  const handleAddRole = async () => {
    if (!newLabel.trim()) return;
    const updated = await directoryService.createCustomRole(newLabel.trim(), newDesc.trim() || 'Custom school role');
    setRoles(updated);
    setSelectedId(updated[updated.length - 1].id);
    setNewLabel('');
    setNewDesc('');
    setNewOpen(false);
    showToast('Custom role created.');
  };

  return (
    <AppShell title={t('nav.roles')}>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-sm font-extrabold text-[var(--ink)]">Roles</h2>
            <Button size="sm" variant="soft" icon={<LuPlus size={14} />} onClick={() => setNewOpen(true)}>
              New role
            </Button>
          </div>
          {roles.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelectedId(r.id)}
              className={`p-3 rounded-[12px] border text-left transition-colors cursor-pointer ${
                selected?.id === r.id
                  ? 'bg-[var(--tint)] border-[var(--p)]'
                  : 'bg-white border-[var(--line)] hover:bg-[var(--bg)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-[var(--ink)]">{r.label}</span>
                {r.isCustom && <Badge tone="blue">Custom</Badge>}
              </div>
              <div className="text-xs text-[var(--mut)] mt-0.5">{r.description}</div>
            </button>
          ))}
        </Card>

        {selected && (
          <Card className="lg:col-span-2 p-0 overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--line)]">
              <div className="text-base font-extrabold text-[var(--ink)]">{selected.label} — Permissions</div>
              <div className="text-xs text-[var(--mut)]">Changes auto-save for this role.</div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#f4f7f6] border-b border-[var(--line)] text-[11px] font-bold uppercase tracking-wider text-[var(--mut)]">
                    <th className="py-3 px-5">Module</th>
                    <th className="py-3 px-4 text-center">View</th>
                    <th className="py-3 px-4 text-center">Edit</th>
                    <th className="py-3 px-4 text-center">Approve</th>
                  </tr>
                </thead>
                <tbody>
                  {MODULES.map((mod) => (
                    <tr key={mod.key} className="border-b border-[var(--line)] last:border-b-0 text-sm">
                      <td className="py-3 px-5 font-semibold text-[var(--ink)]">{mod.label}</td>
                      {(['view', 'edit', 'approve'] as const).map((action) => {
                        const on = selected.permissions[mod.key][action];
                        return (
                          <td key={action} className="py-3 px-4 text-center">
                            <button
                              type="button"
                              onClick={() => void togglePerm(mod.key, action)}
                              className={`w-8 h-8 rounded-[9px] border inline-flex items-center justify-center cursor-pointer transition-colors ${
                                on
                                  ? 'bg-[var(--p)] border-[var(--p)] text-white'
                                  : 'bg-white border-[var(--line)] text-transparent hover:border-[var(--p)]/50'
                              }`}
                            >
                              <LuCheck size={15} strokeWidth={3} />
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>

      <Overlay open={newOpen} onClose={() => setNewOpen(false)} title="Create custom role" maxWidth="max-w-sm">
        <div className="flex flex-col gap-3">
          <Field label="Role name">
            <TextInput value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder="e.g. Exam Coordinator" />
          </Field>
          <Field label="Description">
            <TextInput value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Short responsibility summary" />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setNewOpen(false)}>{t('common.cancel')}</Button>
            <Button onClick={handleAddRole}>Create role</Button>
          </div>
        </div>
      </Overlay>
    </AppShell>
  );
}
