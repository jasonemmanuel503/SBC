import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LuArrowRight,
  LuBookOpen,
  LuHouse,
  LuTrendingUp,
  LuWallet,
} from 'react-icons/lu';
import { PALETTE_PRESETS } from '@/lib/roleConfig';
import { useAppStore } from '@/store/useAppStore';
import { cn } from '@/lib/cn';

export function LandingPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { school, palette, setPalette, language, setLanguage } = useAppStore();

  const cards = [
    {
      title: t('landing.teachersTitle'),
      desc: t('landing.teachersDesc'),
      cta: t('landing.teachersCta'),
      icon: <LuBookOpen size={20} />,
      iconBg: 'bg-[var(--tint)] text-[var(--p)]',
      onClick: () => navigate('/login?entry=teacher'),
    },
    {
      title: t('landing.adminTitle'),
      desc: t('landing.adminDesc'),
      cta: t('landing.adminCta'),
      icon: <LuHouse size={20} />,
      iconBg: 'bg-[var(--blut)] text-[var(--blu)]',
      onClick: () => navigate('/login?entry=admin&section=secondary'),
    },
    {
      title: t('landing.parentsTitle'),
      desc: t('landing.parentsDesc'),
      cta: t('landing.parentsCta'),
      icon: <LuWallet size={20} />,
      iconBg: 'bg-[var(--ambt)] text-[var(--amb)]',
      onClick: () => navigate('/login?entry=parent'),
    },
    {
      title: t('landing.sponsorsTitle'),
      desc: t('landing.sponsorsDesc'),
      cta: t('landing.sponsorsCta'),
      icon: <LuTrendingUp size={20} />,
      iconBg: 'bg-[var(--roset)] text-[var(--rose)]',
      onClick: () => navigate('/login?entry=sponsor'),
    },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg)] flex flex-col">
      <div className="max-w-[1040px] w-full mx-auto px-4 sm:px-6 py-5 flex flex-col gap-5">
        {/* Top bar */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[12px] bg-[var(--p)] text-white flex items-center justify-center shadow-xs">
              <LuHouse size={20} />
            </div>
            <div>
              <div className="text-[15px] font-extrabold text-[var(--ink)] leading-tight">
                {school.shortName}
              </div>
              <div className="text-xs text-[var(--mut)] leading-tight">{school.subtitle}</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setLanguage(language === 'en' ? 'fr' : 'en')}
              className="h-8 px-2.5 rounded-[9px] border border-[var(--line)] bg-white text-[11px] font-bold text-[var(--ink)] cursor-pointer hover:bg-[var(--bg)]"
            >
              {language.toUpperCase()}
            </button>
            <div className="flex items-center gap-1.5">
              {(Object.keys(PALETTE_PRESETS) as Array<keyof typeof PALETTE_PRESETS>).map((key) => (
                <button
                  key={key}
                  type="button"
                  title={PALETTE_PRESETS[key].label}
                  onClick={() => setPalette(key)}
                  className={cn(
                    'w-4 h-4 rounded-full cursor-pointer transition-transform',
                    palette === key && 'ring-2 ring-offset-2 ring-[var(--p)]'
                  )}
                  style={{ backgroundColor: PALETTE_PRESETS[key].p }}
                />
              ))}
            </div>
          </div>
        </header>

        {/* Hero banner matching 01-landing.png */}
        <section className="rounded-[20px] bg-[var(--p2)] text-white px-6 sm:px-9 py-7 sm:py-8 shadow-sm">
          <h1 className="text-[26px] sm:text-[32px] font-extrabold tracking-tight leading-tight max-w-xl">
            {t('brand.heroTitle')}
          </h1>
          <p className="text-sm sm:text-[15px] text-white/85 mt-2.5 max-w-lg leading-relaxed">
            {t('brand.heroSub')}
          </p>
        </section>

        {/* 4 Entry Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {cards.map((card) => (
            <button
              key={card.title}
              type="button"
              onClick={card.onClick}
              className="bg-white border border-[var(--line)] rounded-[18px] p-5 text-left flex flex-col justify-between gap-6 hover:border-[var(--p)]/50 hover:shadow-sm transition-all cursor-pointer group"
            >
              <div>
                <div className={cn('w-11 h-11 rounded-[12px] flex items-center justify-center mb-4', card.iconBg)}>
                  {card.icon}
                </div>
                <h2 className="text-[16px] font-extrabold text-[var(--ink)]">{card.title}</h2>
                <p className="text-[13px] text-[var(--mut)] mt-1.5 leading-relaxed">{card.desc}</p>
              </div>
              <div className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[var(--p)] group-hover:translate-x-0.5 transition-transform">
                {card.cta} <LuArrowRight size={15} />
              </div>
            </button>
          ))}
        </section>

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={() => navigate('/login?entry=platform')}
            className="text-xs font-semibold text-[var(--mut)] hover:text-[var(--p)] cursor-pointer"
          >
            {t('landing.platformLink')} →
          </button>
        </div>
      </div>
    </div>
  );
}
