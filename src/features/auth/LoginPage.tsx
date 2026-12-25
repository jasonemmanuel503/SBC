import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LuArrowLeft, LuArrowRight, LuHouse, LuLock, LuPhone } from 'react-icons/lu';
import type { DemoAccount, RoleKey } from '@/types/domain';
import {
  DEMO_ACCOUNTS,
  getDefaultPortalForRole,
  getDemoAccountsForPortal,
  getPortalHomePath,
  isRoleAllowedInPortal,
  normalizePortalKey,
  PORTAL_LABELS,
} from '@/lib/roleConfig';
import { normalizeCmPhone, phoneDigits } from '@/lib/format';
import { authService } from '@/services/authService';
import { useAppStore } from '@/store/useAppStore';
import { CampusBackdropSlider } from '@/components/ui/CampusBackdropSlider';
import { Button } from '@/components/ui/primitives';
import { Field, TextInput } from '@/components/ui/forms';

const DEMO_ENABLED = import.meta.env.VITE_DEMO !== 'false';

export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const portal = normalizePortalKey(params.get('entry'));
  const { school, language, login } = useAppStore();

  const portalDemoAccounts = useMemo(() => getDemoAccountsForPortal(portal), [portal]);
  const defaultDemo = portalDemoAccounts[0] ?? DEMO_ACCOUNTS[0];

  const [phone, setPhone] = useState(defaultDemo.phone);
  const [pin, setPin] = useState(defaultDemo.pin);
  const [error, setError] = useState('');

  useEffect(() => {
    setPhone(defaultDemo.phone);
    setPin(defaultDemo.pin);
    setError('');
  }, [portal, defaultDemo.phone, defaultDemo.pin]);

  const heading =
    portal === 'admin'
      ? { title: t('auth.adminSignIn'), sub: t('auth.adminSignInSub') }
      : portal === 'parent'
      ? { title: t('auth.parentSignIn'), sub: t('auth.parentSignInSub') }
      : portal === 'sponsor'
      ? { title: t('auth.sponsorSignIn'), sub: t('auth.sponsorSignInSub') }
      : portal === 'platform'
      ? { title: 'Platform Owner sign in', sub: 'Create and manage tenant schools across Cameroon.' }
      : { title: t('auth.teacherSignIn'), sub: t('auth.teacherSignInSub') };

  const [submitting, setSubmitting] = useState(false);

  const performServerLogin = async (targetPhone: string, targetPin: string) => {
    setError('');
    setSubmitting(true);
    try {
      const { token, session } = await authService.login(targetPhone, targetPin, portal);
      if (!isRoleAllowedInPortal(session.activeRole, portal)) {
        const expectedPortal = getDefaultPortalForRole(session.activeRole);
        const portalLabel = language === 'fr' ? PORTAL_LABELS[portal].fr : PORTAL_LABELS[portal].en;
        const expectedLabel =
          language === 'fr' ? PORTAL_LABELS[expectedPortal].fr : PORTAL_LABELS[expectedPortal].en;
        setError(
          `Access blocked: this account cannot sign in to the ${portalLabel}. Please use the ${expectedLabel}.`
        );
        return;
      }

      login({ ...session, schoolId: school.id }, true, token ?? undefined);
      navigate(getPortalHomePath(session.activeRole, portal));
    } catch (err) {
      if (navigator.onLine) {
        setError(err instanceof Error ? err.message : t('auth.invalidLogin'));
        return;
      }
      // Offline fallback only when device is disconnected from the network
      const digits = phoneDigits(targetPhone);
      const matched = DEMO_ACCOUNTS.find((a) => phoneDigits(a.phone) === digits && a.pin === targetPin.trim());
      if (matched && !navigator.onLine) {
        if (!isRoleAllowedInPortal(matched.role, portal)) {
          const expectedPortal = getDefaultPortalForRole(matched.role);
          const portalLabel = language === 'fr' ? PORTAL_LABELS[portal].fr : PORTAL_LABELS[portal].en;
          const expectedLabel =
            language === 'fr' ? PORTAL_LABELS[expectedPortal].fr : PORTAL_LABELS[expectedPortal].en;
          setError(
            `Access blocked: this account cannot sign in to the ${portalLabel}. Please use the ${expectedLabel}.`
          );
          return;
        }
        const roles: RoleKey[] =
          matched.role === 'principal'
            ? ['principal', 'vp', 'teacher']
            : matched.role === 'vp'
            ? ['vp', 'teacher']
            : matched.role === 'dm'
            ? ['dm', 'teacher']
            : matched.role === 'secretary'
            ? ['secretary', 'teacher']
            : matched.role === 'accountant'
            ? ['accountant', 'teacher']
            : matched.role === 'treasury'
            ? ['treasury', 'sponsor']
            : [matched.role];
        login(
          {
            userId: matched.userId,
            fullName: matched.name,
            phone: matched.phone,
            code: matched.code,
            roles,
            activeRole: matched.role,
            activeSection: 'secondary',
            initials: matched.initials,
            schoolId: school.id,
          },
          true,
          null
        );
        navigate(getPortalHomePath(matched.role, portal));
        return;
      }
      setError('Unable to reach sign-in server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const signInAccount = (acc: DemoAccount) => {
    setPhone(acc.phone);
    setPin(acc.pin);
    void performServerLogin(acc.phone, acc.pin);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void performServerLogin(phone, pin.trim());
  };

  return (
    <div className="min-h-screen grid grid-cols-1 md:grid-cols-2 bg-white">
      {/* Left desktop brand panel with auto-swiping portal-specific imagery & reduced-opacity theme overlay */}
      <div className="hidden md:flex relative overflow-hidden flex-col justify-between bg-[var(--hero-bg)] text-white p-10 lg:p-12">
        <CampusBackdropSlider portal={portal} variant="split" />
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-[12px] bg-white/15 backdrop-blur-sm border border-white/25 flex items-center justify-center">
            <LuHouse size={20} />
          </div>
          <div>
            <div className="text-[15px] font-extrabold leading-tight">{school.shortName}</div>
            <div className="text-xs text-white/85">{school.subtitle}</div>
          </div>
        </div>
        <div className="relative z-10 max-w-md">
          <h2 className="text-[30px] lg:text-[34px] font-extrabold leading-tight [text-wrap:balance]">
            {t('brand.sloganMarks1')}
            <br />
            {t('brand.sloganMarks2')}
          </h2>
          <p className="text-sm lg:text-[15px] text-white/90 mt-3 max-w-sm leading-relaxed">
            {t('brand.sloganMarksSub')}
          </p>
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex flex-col justify-center px-6 sm:px-12 py-10">
        <div className="max-w-[420px] w-full mx-auto flex flex-col gap-5">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="self-start inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--mut)] hover:text-[var(--ink)] cursor-pointer"
          >
            <LuArrowLeft size={14} /> {t('common.back')}
          </button>

          <div>
            <h1 className="text-2xl font-extrabold text-[var(--ink)]">{heading.title}</h1>
            <p className="text-sm text-[var(--mut)] mt-1">{heading.sub}</p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Field label={t('auth.phone')}>
              <TextInput
                icon={<LuPhone size={16} />}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                onBlur={() => setPhone(normalizeCmPhone(phone) || phone)}
                placeholder="+237 6 XX XX XX XX"
              />
            </Field>
            <Field label={t('auth.pin')} error={error || undefined}>
              <TextInput
                icon={<LuLock size={16} />}
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                placeholder="••••"
              />
            </Field>

            <Button type="submit" fullWidth disabled={submitting} icon={<LuArrowRight size={16} />}>
              {submitting ? 'Signing in…' : t('auth.signIn')}
            </Button>
          </form>

          <button
            type="button"
            onClick={() => navigate(`/activate?entry=${portal}`)}
            className="text-center text-xs font-bold text-[var(--p)] hover:underline cursor-pointer"
          >
            {t('auth.forgotActivate')}
          </button>

          {/* Portal-scoped dev quick sign-in buttons gated by VITE_DEMO */}
          {DEMO_ENABLED && portalDemoAccounts.length > 0 && (
            <div className="pt-4 mt-2 border-t border-[var(--line)]">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--mut)] mb-2.5">
                {t('common.demoMode')}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {portalDemoAccounts.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => signInAccount(acc)}
                    className="h-8 px-3 rounded-full text-[11px] font-semibold border border-[var(--line)] bg-[var(--bg)] text-[var(--ink)] hover:border-[var(--p)] hover:bg-[var(--tint)] hover:text-[var(--p)] cursor-pointer transition-colors"
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
