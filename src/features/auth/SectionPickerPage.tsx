import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LuArrowLeft, LuArrowRight, LuGraduationCap, LuHouse, LuLock } from 'react-icons/lu';
import { SECTION_ORDER } from '@/lib/roleConfig';
import { useAppStore } from '@/store/useAppStore';
import { Badge, Card } from '@/components/ui/primitives';

export function SectionPickerPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { school, showToast } = useAppStore();

  return (
    <div className="min-h-screen bg-[var(--bg)] flex flex-col">
      <div className="max-w-[920px] w-full mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[11px] bg-[var(--p)] text-white flex items-center justify-center">
              <LuHouse size={18} />
            </div>
            <div>
              <div className="text-sm font-extrabold text-[var(--ink)]">{school.shortName}</div>
              <div className="text-[11px] text-[var(--mut)]">{school.subtitle}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--mut)] hover:text-[var(--ink)] cursor-pointer"
          >
            <LuArrowLeft size={14} /> {t('common.back')}
          </button>
        </div>

        <div>
          <h1 className="text-2xl font-extrabold text-[var(--ink)]">{t('sections.title')}</h1>
          <p className="text-sm text-[var(--mut)] mt-1">{t('sections.subtitle')}</p>
        </div>

        {/* Strict order: Secondary, Primary, Nursery */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {SECTION_ORDER.map((sec) => (
            <Card
              key={sec.key}
              onClick={() => {
                if (sec.ready) {
                  navigate('/login?entry=admin&section=secondary');
                } else {
                  showToast(`${t(sec.labelKey)} section is scheduled for Phase 8.`);
                }
              }}
              className={`flex flex-col justify-between gap-6 ${!sec.ready ? 'opacity-75' : ''}`}
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-11 h-11 rounded-[12px] bg-[var(--tint)] text-[var(--p)] flex items-center justify-center">
                    {sec.ready ? <LuGraduationCap size={20} /> : <LuLock size={18} />}
                  </div>
                  <Badge tone={sec.ready ? 'primary' : 'neutral'}>
                    {sec.ready ? t('common.active') : t('common.comingSoon')}
                  </Badge>
                </div>
                <h2 className="text-lg font-extrabold text-[var(--ink)]">{t(sec.labelKey)}</h2>
                <p className="text-xs text-[var(--mut)] mt-1.5 leading-relaxed">
                  {t(sec.subtitleKey)}
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--p)]">
                {sec.ready ? (
                  <>
                    {t('common.open')} <LuArrowRight size={14} />
                  </>
                ) : (
                  <span className="text-[var(--mut)]">{t('common.comingSoon')}</span>
                )}
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
