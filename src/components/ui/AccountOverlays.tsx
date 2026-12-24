import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { LuLogOut, LuRefreshCw, LuGlobe } from 'react-icons/lu';
import type { RoleKey, School } from '@/types/domain';
import { ROLE_LABELS } from '@/lib/roleConfig';
import { useAppStore } from '@/store/useAppStore';
import { Overlay } from '@/components/ui/Overlay';
import { Badge, Button } from '@/components/ui/primitives';

export function WelcomeCard() {
  const { t } = useTranslation();
  const { session, school, welcomeOpen, setWelcomeOpen, language } = useAppStore();

  useEffect(() => {
    if (!welcomeOpen) return;
    const timer = setTimeout(() => setWelcomeOpen(false), 3000);
    return () => clearTimeout(timer);
  }, [welcomeOpen, setWelcomeOpen]);

  if (!welcomeOpen || !session) return null;
  const roleLabel = ROLE_LABELS[session.activeRole]?.[language] ?? session.activeRole;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#0b1f1a]/35 backdrop-blur-[5px] no-print"
      onClick={() => setWelcomeOpen(false)}
    >
      <div className="bg-white border border-[var(--line)] rounded-[22px] p-8 shadow-2xl max-w-xs w-full text-center flex flex-col items-center gap-3">
        <div className="w-16 h-16 rounded-full bg-[var(--tint)] text-[var(--p)] flex items-center justify-center text-2xl font-extrabold">
          {session.initials}
        </div>
        <div className="text-xs font-semibold uppercase tracking-wider text-[var(--p)]">
          {t('common.welcome')}
        </div>
        <div className="text-xl font-extrabold text-[var(--ink)]">{session.fullName}</div>
        <Badge tone="primary">
          {roleLabel} - {session.activeRole === 'platform' ? 'PLT' : school.abbr}
        </Badge>
        <div className="text-xs text-[var(--mut)] font-mono">{session.code}</div>
      </div>
    </div>
  );
}

export function AccountOverlay({ onLogout, onRoleChange }: { onLogout: () => void; onRoleChange: (r: RoleKey) => void }) {
  const { t } = useTranslation();
  const {
    session,
    school,
    accountOverlayOpen,
    setAccountOverlayOpen,
    language,
    setLanguage,
  } = useAppStore();

  if (!session) return null;
  const roleLabel = ROLE_LABELS[session.activeRole]?.[language] ?? session.activeRole;

  return (
    <Overlay
      open={accountOverlayOpen}
      onClose={() => setAccountOverlayOpen(false)}
      title={t('common.account')}
      maxWidth="max-w-sm"
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3.5 pb-4 border-b border-[var(--line)]">
          <div className="w-12 h-12 rounded-full bg-[var(--tint)] text-[var(--p)] flex items-center justify-center font-extrabold text-base shrink-0">
            {session.initials}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-[var(--ink)] truncate">{session.fullName}</div>
            <div className="text-xs text-[var(--mut)] truncate">{session.phone}</div>
            <div className="flex items-center gap-1.5 mt-1">
              <Badge tone="primary">{roleLabel} - {session.activeRole === 'platform' ? 'PLT' : school.abbr}</Badge>
              <span className="text-[11px] text-[var(--mut)] font-mono">{session.code}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
            <LuGlobe size={15} className="text-[var(--mut)]" /> {t('common.language')}
          </span>
          <div className="inline-flex rounded-[10px] border border-[var(--line)] overflow-hidden">
            {(['en', 'fr'] as const).map((lng) => (
              <button
                key={lng}
                type="button"
                onClick={() => setLanguage(lng)}
                className={`h-8 px-3 text-xs font-bold cursor-pointer ${
                  language === lng ? 'bg-[var(--p)] text-white' : 'bg-white text-[var(--mut)]'
                }`}
              >
                {lng.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {session.roles.length > 1 && (
          <div className="flex flex-col gap-1.5 pt-2 border-t border-[var(--line)]">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--mut)]">
              <LuRefreshCw size={13} /> {t('common.switchRole')}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {session.roles.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => onRoleChange(r)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                    session.activeRole === r
                      ? 'bg-[var(--p)] text-white border-[var(--p)]'
                      : 'bg-white text-[var(--ink)] border-[var(--line)] hover:bg-[var(--bg)]'
                  }`}
                >
                  {ROLE_LABELS[r][language]}
                </button>
              ))}
            </div>
          </div>
        )}

        <Button
          variant="danger"
          fullWidth
          icon={<LuLogOut size={16} />}
          onClick={onLogout}
        >
          {t('common.logout')}
        </Button>
      </div>
    </Overlay>
  );
}

export function SchoolCrest({ school, size = 72 }: { school: School; size?: number }) {
  if (school.logoDataUrl) {
    return (
      <img
        src={school.logoDataUrl}
        alt={school.name}
        style={{ maxWidth: 92, maxHeight: size }}
        className="object-contain mx-auto"
      />
    );
  }
  return (
    <svg viewBox="0 0 92 72" width={92} height={size}>
      <circle cx="46" cy="30" r="26" fill="#3b6fa8" />
      <circle cx="46" cy="30" r="20" fill="#fff" opacity="0.88" />
      <text
        x="46"
        y="35"
        fontSize="13"
        fontWeight="700"
        textAnchor="middle"
        fill="#3b6fa8"
        fontFamily="Verdana, sans-serif"
      >
        {school.abbr}
      </text>
      <path d="M10 52 Q46 66 82 52 L78 64 Q46 72 14 64 Z" fill="#c24a55" />
    </svg>
  );
}
