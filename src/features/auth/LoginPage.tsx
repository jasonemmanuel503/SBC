import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LuArrowLeft, LuArrowRight, LuHouse, LuLock, LuPhone } from 'react-icons/lu';
import type { DemoAccount, RoleKey } from '@/types/domain';
import { DEMO_ACCOUNTS, getHomePathForRole } from '@/lib/roleConfig';
import { normalizeCmPhone, phoneDigits } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';
import { Button } from '@/components/ui/primitives';
import { Field, TextInput } from '@/components/ui/forms';

const DEMO_ENABLED = import.meta.env.VITE_DEMO !== 'false';

export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const entry = params.get('entry') || 'teacher';
  const { school, login } = useAppStore();

  const defaultDemo =
    entry === 'parent'
      ? DEMO_ACCOUNTS.find((a) => a.role === 'parent')!
      : entry === 'admin'
      ? DEMO_ACCOUNTS.find((a) => a.role === 'principal')!
      : entry === 'sponsor'
      ? DEMO_ACCOUNTS.find((a) => a.role === 'sponsor')!
      : entry === 'platform'
      ? DEMO_ACCOUNTS.find((a) => a.role === 'platform')!
      : DEMO_ACCOUNTS.find((a) => a.role === 'teacher')!;

  const [phone, setPhone] = useState(defaultDemo.phone);
  const [pin, setPin] = useState(defaultDemo.pin);
  const [error, setError] = useState('');

  const heading =
    entry === 'admin'
      ? { title: t('auth.adminSignIn'), sub: t('auth.adminSignInSub') }
      : entry === 'parent'
      ? { title: t('auth.parentSignIn'), sub: t('auth.parentSignInSub') }
      : entry === 'sponsor'
      ? { title: t('auth.sponsorSignIn'), sub: t('auth.sponsorSignInSub') }
      : entry === 'platform'
      ? { title: 'Platform Owner sign in', sub: 'Create and manage tenant schools across Cameroon.' }
      : { title: t('auth.teacherSignIn'), sub: t('auth.teacherSignInSub') };

  const [submitting, setSubmitting] = useState(false);

  const performServerLogin = async (targetPhone: string, targetPin: string, fallbackRole?: RoleKey) => {
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: targetPhone, pin: targetPin }),
      });
      const json = (await res.json().catch(() => null)) as {
        token?: string;
        session?: Parameters<typeof login>[0];
        error?: string;
      } | null;

      if (!res.ok || !json?.session || !json?.token) {
        setError(json?.error || t('auth.invalidLogin'));
        return;
      }

      const activeRole = fallbackRole && json.session.roles.includes(fallbackRole)
        ? fallbackRole
        : json.session.activeRole;

      login(
        { ...json.session, activeRole, schoolId: school.id },
        true,
        json.token
      );
      navigate(getHomePathForRole(activeRole));
    } catch {
      // Offline fallback when server cannot be reached
      const digits = phoneDigits(targetPhone);
      const matched = DEMO_ACCOUNTS.find((a) => phoneDigits(a.phone) === digits && a.pin === targetPin.trim());
      if (matched && !navigator.onLine) {
        const roles: RoleKey[] =
          matched.role === 'vp'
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
        navigate(getHomePathForRole(matched.role));
        return;
      }
      setError('Unable to reach sign-in server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const signInAccount = (acc: DemoAccount) => {
    void performServerLogin(acc.phone, acc.pin, acc.role);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void performServerLogin(phone, pin.trim());
  };

  return (
    <div className="min-h-screen grid grid-cols-1 md:grid-cols-2 bg-white">
      {/* Left deep emerald brand panel matching 02-login.png */}
      <div className="hidden md:flex flex-col justify-between bg-[var(--p2)] text-white p-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[12px] bg-white/15 border border-white/20 flex items-center justify-center">
            <LuHouse size={20} />
          </div>
          <div>
            <div className="text-[15px] font-extrabold leading-tight">{school.shortName}</div>
            <div className="text-xs text-white/75">{school.subtitle}</div>
          </div>
        </div>
        <div>
          <h2 className="text-[30px] font-extrabold leading-tight">
            {t('brand.sloganMarks1')}
            <br />
            {t('brand.sloganMarks2')}
          </h2>
          <p className="text-sm text-white/80 mt-3 max-w-sm">{t('brand.sloganMarksSub')}</p>
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex flex-col justify-center px-6 sm:px-12 py-10">
        <div className="max-w-[420px] w-full mx-auto flex flex-col gap-5">
          <button
            type="button"
            onClick={() => navigate(entry === 'admin' ? '/sections' : '/')}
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
            onClick={() => navigate(`/activate?entry=${entry}`)}
            className="text-center text-xs font-bold text-[var(--p)] hover:underline cursor-pointer"
          >
            {t('auth.forgotActivate')}
          </button>

          {/* Dev-only role switcher gated by VITE_DEMO */}
          {DEMO_ENABLED && (
            <div className="pt-4 mt-2 border-t border-[var(--line)]">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--mut)] mb-2.5">
                {t('common.demoMode')}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {DEMO_ACCOUNTS.map((acc) => (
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
