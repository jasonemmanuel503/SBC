import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuCheck } from 'react-icons/lu';
import type { CompiledReportCard, ReportCardCustomization, RowHeightKey } from '@/types/domain';
import {
  DEFAULT_REPORT_CUSTOMIZATION,
  REPORT_ACCENT_SWATCHES,
  REPORT_TEMPLATES,
} from '@/lib/reportTemplates';
import { reportCardService } from '@/services/academicApi';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { ReportCardSheet } from '@/features/reports/ReportCardSheet';
import { Card, SegmentedTabs } from '@/components/ui/primitives';

export function ReportCardDesignPage() {
  const { t } = useTranslation();
  const { school, triggerSaveIndicator } = useAppStore();
  const [config, setConfig] = useState<ReportCardCustomization>(DEFAULT_REPORT_CUSTOMIZATION);
  const [sampleCard, setSampleCard] = useState<CompiledReportCard | null>(null);

  useEffect(() => {
    void Promise.all([
      reportCardService.getCustomization(),
      reportCardService.compileClass('cls-f4a', 1),
    ]).then(([cu, cards]) => {
      setConfig(cu);
      setSampleCard(cards[0] ?? null);
    });
  }, []);

  const update = (patch: Partial<ReportCardCustomization>) => {
    const next = { ...config, ...patch };
    setConfig(next);
    triggerSaveIndicator();
    void reportCardService.updateCustomization(patch);
  };

  const toggles: Array<{ key: keyof ReportCardCustomization; label: string }> = [
    { key: 'showEvaluationSummary', label: t('reports.evalSummary') },
    { key: 'showAttendance', label: t('nav.attendance') },
    { key: 'showObservations', label: t('reports.observations') },
    { key: 'showQr', label: t('reports.qrCode') },
    { key: 'showTeacherColumn', label: t('reports.teacherCol') },
    { key: 'showRemarkColumn', label: t('reports.remarkCol') },
  ];

  return (
    <AppShell title={t('reports.designTitle')}>
      <div className="flex flex-col gap-5">
        {/* 5 Live Thumbnail Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {REPORT_TEMPLATES.map((tpl) => {
            const active = config.templateId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => update({ templateId: tpl.id, accentOverride: null })}
                className={`bg-white rounded-[16px] border p-2.5 text-left transition-all cursor-pointer flex flex-col gap-2 ${
                  active ? 'border-[var(--p)] ring-2 ring-[var(--p)]/20' : 'border-[var(--line)] hover:border-[var(--p)]/40'
                }`}
              >
                <div className="w-full h-[180px] overflow-hidden rounded-[10px] border border-[var(--line)] bg-white relative">
                  {sampleCard && (
                    <div
                      className="origin-top-left pointer-events-none"
                      style={{ width: 794, transform: 'scale(0.215)' }}
                    >
                      <ReportCardSheet
                        card={sampleCard}
                        school={school}
                        customization={{ ...config, templateId: tpl.id, accentOverride: null }}
                      />
                    </div>
                  )}
                  {active && (
                    <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[var(--p)] text-white flex items-center justify-center shadow">
                      <LuCheck size={14} strokeWidth={3} />
                    </div>
                  )}
                </div>
                <div>
                  <div className="text-xs font-extrabold text-[var(--ink)]">{tpl.name}</div>
                  <div className="text-[10px] text-[var(--mut)] leading-snug">{tpl.description}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Controls + Large Live Preview */}
        <div className="grid grid-cols-1 xl:grid-cols-[310px_1fr] gap-5 items-start">
          <Card className="flex flex-col gap-4 xl:sticky xl:top-[76px]">
            <div>
              <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--mut)] mb-2">
                Accent color
              </div>
              <div className="flex flex-wrap gap-2">
                {REPORT_ACCENT_SWATCHES.map((sw) => {
                  const active = config.accentOverride === sw.value;
                  return (
                    <button
                      key={sw.label}
                      type="button"
                      title={sw.label}
                      onClick={() => update({ accentOverride: sw.value })}
                      className={`w-8 h-8 rounded-full border cursor-pointer flex items-center justify-center ${
                        active ? 'ring-2 ring-offset-2 ring-[var(--p)] border-white' : 'border-[var(--line)]'
                      }`}
                      style={{ background: sw.preview }}
                    >
                      {active && <LuCheck size={13} className="text-white" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--mut)] mb-2">
                {t('reports.rowHeight')}
              </div>
              <SegmentedTabs<RowHeightKey>
                value={config.rowHeight}
                onChange={(v) => update({ rowHeight: v })}
                options={[
                  { value: 'compact', label: t('reports.compact') },
                  { value: 'normal', label: t('reports.normal') },
                  { value: 'relaxed', label: t('reports.relaxed') },
                ]}
              />
            </div>

            <div>
              <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--mut)] mb-2">
                {t('reports.visibleBlocks')}
              </div>
              <div className="flex flex-col gap-1.5">
                {toggles.map((tg) => {
                  const on = Boolean(config[tg.key]);
                  return (
                    <button
                      key={tg.key}
                      type="button"
                      onClick={() => update({ [tg.key]: !on })}
                      className="flex items-center justify-between px-3 py-2.5 rounded-[10px] border border-[var(--line)] bg-white hover:bg-[var(--bg)] text-xs font-semibold cursor-pointer"
                    >
                      <span>{tg.label}</span>
                      <span
                        className={`w-9 h-5 rounded-full p-0.5 transition-colors flex ${
                          on ? 'bg-[var(--p)] justify-end' : 'bg-[#d0dad6] justify-start'
                        }`}
                      >
                        <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </Card>

          <div className="overflow-auto flex justify-center pb-4">
            {sampleCard && (
              <div className="rxs" style={{ width: 794 * 0.82, height: 1123 * 0.82 }}>
                <div className="rxi" style={{ transform: 'scale(0.82)' }}>
                  <ReportCardSheet card={sampleCard} school={school} customization={config} />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
